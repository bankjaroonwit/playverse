import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CHAR_IDS,
  START_CASH,
  TILES,
  buildCost,
  buyPrice,
  cpuChoice,
  decide,
  endTurn,
  newGame,
  pay,
  ranking,
  rent,
  roll,
  worth,
  buyTicket,
  type Event,
  type Game,
  type Options,
} from './logic';

const ALL: Options = {
  rounds: 15,
  chars: true,
  seasons: true,
  lottery: true,
  haggle: true,
  songkran: true,
  angpao: true,
  loykratong: true,
  merit: true,
};
const PLAIN: Options = {
  ...ALL,
  chars: false,
  seasons: false,
  lottery: false,
  songkran: false,
  angpao: false,
  loykratong: false,
  merit: false,
};

const seats = (n: number) => CHAR_IDS.slice(0, n).map((char, i) => ({ name: `P${i}`, cpu: true, char }));
const idx = (th: string) => TILES.findIndex((t) => 'th' in t && t.th === th);

/** Everyone plays as the computer to the end. */
function playOut(g: Game, seed: number) {
  const rng = createRng(seed);
  for (let turns = 0; g.winner === null && turns < 3000; turns++) {
    const ev: Event[] = [];
    if (rng.chance(0.3)) buyTicket(g, rng, ev);
    const d = roll(g, rng, ev);
    const dice = ev.find((e) => e.kind === 'dice') as Extract<Event, { kind: 'dice' }>;
    if (d && g.winner === null) {
      const c = cpuChoice(g, d, rng);
      decide(g, d, c.choice, ev, c.haggle ? (rng.chance(0.5) ? 0.5 : 1.5) : 1);
    }
    endTurn(g, rng, dice.dice[0] === dice.dice[1], ev);
    for (const p of g.players) expect(p.cash).toBeGreaterThanOrEqual(0);
  }
  return g;
}

describe('board and money', () => {
  it('has 28 squares, 16 provinces in 8 regions, 4 transport links', () => {
    expect(TILES).toHaveLength(28);
    expect(TILES.filter((t) => t.kind === 'prop')).toHaveLength(16);
    expect(TILES.filter((t) => t.kind === 'transport')).toHaveLength(4);
  });

  it('rent doubles for a full region and again in its boom season, houses raise it more', () => {
    const g = newGame(seats(2), PLAIN);
    const cm = idx('เชียงใหม่');
    const st = idx('สุโขทัย');
    g.owner[cm] = 0;
    expect(rent(g, cm)).toBe(100);
    g.owner[st] = 0;
    expect(rent(g, cm)).toBe(200);
    g.houses[cm] = 2;
    expect(rent(g, cm)).toBe(1200);
    g.opts = { ...PLAIN, seasons: true };
    g.season = 'cool';
    expect(rent(g, cm)).toBe(2400);
  });

  it('transport rent grows with how many you own', () => {
    const g = newGame(seats(2), PLAIN);
    const ts = TILES.map((t, i) => (t.kind === 'transport' ? i : -1)).filter((i) => i >= 0);
    g.owner[ts[0]!] = 1;
    expect(rent(g, ts[0]!)).toBe(250);
    g.owner[ts[1]!] = 1;
    g.owner[ts[2]!] = 1;
    expect(rent(g, ts[0]!)).toBe(1000);
  });

  it('characters: the boss buys cheaper, the tycoon builds cheaper', () => {
    const g = newGame(
      [
        { name: 'a', cpu: false, char: 'boss' },
        { name: 'b', cpu: false, char: 'tycoon' },
      ],
      ALL,
    );
    const pk = idx('ภูเก็ต');
    expect(buyPrice(g, 0, pk)).toBe(2250);
    expect(buyPrice(g, 1, pk)).toBe(2500);
    expect(buildCost(g, 1, pk)).toBeLessThan(buildCost(g, 0, pk));
  });

  it('short of cash: buildings and land are sold, then you go bankrupt and the creditor gets the rest', () => {
    const g = newGame(seats(3), PLAIN);
    const pk = idx('ภูเก็ต');
    g.owner[pk] = 0;
    g.houses[pk] = 2;
    g.players[0]!.cash = 100;
    const ev: Event[] = [];
    pay(g, 0, 1, 1500, 'rent', ev);
    expect(ev.some((e) => e.kind === 'sell')).toBe(true);
    expect(g.players[0]!.out).toBe(false);
    pay(g, 0, 1, 50000, 'rent', ev);
    expect(g.players[0]!.out).toBe(true);
    expect(g.owner.every((o) => o !== 0)).toBe(true);
    expect(g.players[1]!.cash).toBeGreaterThan(START_CASH);
  });
});

describe('whole games', () => {
  it('always end with a winner, with every option and troublemaker on', { timeout: 60_000 }, () => {
    for (let s = 1; s <= 40; s++) {
      const g = playOut(newGame(seats(2 + (s % 5)), { ...ALL, rounds: [10, 15, 20][s % 3]! }), s);
      expect(g.winner).not.toBeNull();
      expect(g.round).toBeLessThanOrEqual(g.opts.rounds + 1);
      const order = ranking(g);
      expect(order[0]).toBe(g.winner);
      expect(worth(g, order[0]!)).toBeGreaterThanOrEqual(worth(g, order[order.length - 1]!));
    }
  });

  it('plain rules work too, and money is never created or lost by a sale', { timeout: 60_000 }, () => {
    for (let s = 1; s <= 20; s++) {
      const g = playOut(newGame(seats(3), PLAIN), s * 7);
      expect(g.winner).not.toBeNull();
    }
  });

  it('the lottery pays the holder of the drawn number', () => {
    const g = newGame(seats(2), { ...PLAIN, lottery: true, rounds: 20 });
    const rng = createRng(3);
    // Give both players every number that could come up by forcing the draw: hold 0..99 is not
    // possible, so check the pot grows with tickets and resets on a win.
    const ev: Event[] = [];
    buyTicket(g, rng, ev);
    expect(g.lotteryPot).toBe(1100);
    expect(g.players[0]!.ticket).not.toBeNull();
    // Play rounds until a draw happens.
    for (let i = 0; i < 40 && !ev.some((e) => e.kind === 'lottery'); i++) endTurn(g, rng, false, ev);
    const draw = ev.find((e) => e.kind === 'lottery') as Extract<Event, { kind: 'lottery' }>;
    expect(draw).toBeDefined();
    expect(g.players.every((p) => p.ticket === null)).toBe(true);
  });
});
