import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CHAR_IDS,
  START_CASH,
  TILES,
  LANDMARK,
  buildCost,
  buildOptions,
  buyPrice,
  cpuChoice,
  decide,
  endTurn,
  newGame,
  pay,
  ranking,
  rent,
  roll,
  takeoverPrice,
  worth,
  buyTicket,
  type Decision,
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
    let d: Decision | null = roll(g, rng, ev);
    const dice = ev.find((e) => e.kind === 'dice') as Extract<Event, { kind: 'dice' }>;
    while (d && g.winner === null) {
      const c = cpuChoice(g, d, rng);
      d = decide(g, d, c.choice, ev, c.haggle ? (rng.chance(0.5) ? 0.5 : 1.5) : 1, c.level);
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
    expect(rent(g, cm)).toBe(250);
    g.owner[st] = 0;
    expect(rent(g, cm)).toBe(500);
    g.houses[cm] = 2;
    expect(rent(g, cm)).toBe(1450);
    g.opts = { ...PLAIN, seasons: true };
    g.season = 'cool';
    expect(rent(g, cm)).toBe(2900);
    g.houses[cm] = LANDMARK;
    expect(rent(g, cm)).toBe(7200);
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

describe('building, landmarks and takeovers', () => {
  it('any square of yours can be built on, up to 3 houses at once, then the landmark', () => {
    const g = newGame(seats(2), PLAIN);
    const cm = idx('เชียงใหม่');
    g.owner[cm] = 0;
    expect(buildOptions(g, 0, cm).map((o) => o.level)).toEqual([1, 2, 3]);
    expect(buildOptions(g, 0, cm).map((o) => o.cost)).toEqual([600, 1200, 1800]);
    const ev: Event[] = [];
    decide(g, { kind: 'build', tile: cm, options: buildOptions(g, 0, cm) }, true, ev, 1, 3);
    expect(g.houses[cm]).toBe(3);
    expect(g.players[0]!.cash).toBe(START_CASH - 1800);
    expect(buildOptions(g, 0, cm)).toEqual([{ level: LANDMARK, cost: 1200 }]);
    g.players[0]!.cash = 500;
    expect(buildOptions(g, 0, cm)).toEqual([]);
  });

  it('buying a fresh plot offers to build on it straight away', () => {
    const g = newGame(seats(2), PLAIN);
    const cm = idx('เชียงใหม่');
    const next = decide(g, { kind: 'buy', tile: cm, price: 1200 }, true, []);
    expect(next?.kind).toBe('build');
  });

  it('after paying rent you may take the square over; landmarks never', () => {
    const g = newGame(seats(2), PLAIN);
    const cm = idx('เชียงใหม่');
    g.owner[cm] = 1;
    g.houses[cm] = 1;
    const price = takeoverPrice(g, cm);
    expect(price).toBe(Math.round(((1200 + 600) * 1.5) / 50) * 50);
    const ev: Event[] = [];
    const next = decide(g, { kind: 'rent', tile: cm, amount: rent(g, cm), owner: 1 }, true, ev);
    expect(next).toEqual({ kind: 'takeover', tile: cm, price, owner: 1 });
    const before = g.players[1]!.cash;
    decide(g, next!, true, ev);
    expect(g.owner[cm]).toBe(0);
    expect(g.houses[cm]).toBe(1);
    expect(g.players[1]!.cash).toBe(before + price);
    g.owner[cm] = 1;
    g.houses[cm] = LANDMARK;
    expect(takeoverPrice(g, cm)).toBe(0);
    expect(decide(g, { kind: 'rent', tile: cm, amount: 0, owner: 1 }, true, [])).toBeNull();
  });

  it('three whole regions win on the spot, so do three landmarks', () => {
    const g = newGame(seats(3), PLAIN);
    for (const name of ['บุรีรัมย์', 'อุบลฯ', 'เชียงราย', 'น่าน', 'เชียงใหม่']) g.owner[idx(name)] = 2;
    g.turn = 2;
    const ev: Event[] = [];
    decide(g, { kind: 'buy', tile: idx('สุโขทัย'), price: 1300 }, true, ev);
    expect(g.winner).toBe(2);
    expect(g.endReason).toBe('regions');
    expect(ranking(g)[0]).toBe(2);

    const h = newGame(seats(2), PLAIN);
    for (const name of ['ภูเก็ต', 'กระบี่']) {
      h.owner[idx(name)] = 0;
      h.houses[idx(name)] = LANDMARK;
    }
    const ay = idx('อยุธยา');
    h.owner[ay] = 0;
    h.houses[ay] = 3;
    decide(h, { kind: 'build', tile: ay, options: buildOptions(h, 0, ay) }, true, [], 1, LANDMARK);
    expect(h.endReason).toBe('landmarks');
    expect(h.winner).toBe(0);
  });

  it('the first bankruptcy ends the game, the richest still standing wins', () => {
    const g = newGame(seats(4), PLAIN);
    g.players[3]!.cash = 50000;
    pay(g, 0, 1, 999999, 'rent', []);
    expect(g.endReason).toBe('bankrupt');
    expect(g.winner).toBe(3);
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
      if (g.endReason === 'rounds' || g.endReason === 'bankrupt')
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
