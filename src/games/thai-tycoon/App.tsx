import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resultFromScores } from '@/core/score';
import type { GameAppProps } from '../_shared/react';
import { SOFT, Title, center } from '../_shared/ui';
import { Board, type Flight, type Float, type Landed, type Target, type Token } from './Board';
import {
  CHARS,
  CHAR_IDS,
  LANDMARK,
  REGIONS,
  START_CASH,
  SEASONS,
  TICKET,
  TILES,
  buildCost,
  buyTicket,
  cpuChoice,
  decide,
  endTurn,
  newGame,
  ranking,
  rent,
  roll,
  takeoverPrice,
  winProgress,
  worth,
  type Card,
  type Char,
  type Decision,
  type EndReason,
  type Event,
  type Game,
  type Options,
  type Season,
  type Tile,
} from './logic';
import { TEXT } from './text';

const DISPLAY = 'Mitr, Kanit, sans-serif';
const CPU_WAIT = 900;
const IDLE_MS = 12000;
const DUEL_MS = 3000;
const END_MS = 3600;

type Phase = 'roll' | 'busy' | 'decide' | 'duel' | 'end';

interface Seat {
  id: string;
  name: string;
  cpu: boolean;
  char: Char;
  color: string;
}

interface Overlay {
  kind: 'card' | 'lottery' | 'festival' | 'bankrupt' | 'season' | 'landmark';
  tile?: number;
  n: number;
  card?: Card;
  who?: number;
  number?: number;
  winners?: number[];
  amount?: number;
  festival?: string;
  season?: Season;
}

export function ThaiTycoon({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const solo = ctx.mode === 'solo';
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  // Seats: the players (and computers in solo), each with a character.
  const [seats] = useState<Seat[]>(() => {
    const chars = ctx.rng.shuffle([...CHAR_IDS]);
    const humans = ctx.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      cpu: false,
      char: chars[i]!,
      color: p.color.hex,
    }));
    if (!solo) return humans;
    const n = Number(ctx.settings.cpus ?? '2');
    return [
      ...humans,
      ...Array.from({ length: n }, (_, i) => {
        const char = chars[i + 1]!;
        return { id: `cpu${i}`, name: t.chars[char].name, cpu: true, char, color: CHARS[char].color };
      }),
    ];
  });
  const firstSeat = Math.max(
    0,
    seats.findIndex((s) => s.id === ctx.turns.current),
  );

  const game = useRef<Game | null>(null);
  // Nothing can be pressed until the game is set up.
  const phaseRef = useRef<Phase>('busy');
  const queue = useRef<Event[]>([]);
  const after = useRef<(() => void) | null>(null);
  const pending = useRef<Decision | null>(null);
  const rolledDoubles = useRef(false);
  const idle = useRef(0);
  const duelRef = useRef<{ taps: [number, number]; until: number; cpu: [boolean, boolean] } | null>(null);
  const idSeq = useRef(0);

  const [phase, setPhase] = useState<Phase>('busy');
  const [turn, setTurn] = useState(firstSeat);
  const [cash, setCash] = useState<number[]>(() => seats.map(() => START_CASH));
  const [owner, setOwner] = useState<number[]>(() => TILES.map(() => -1));
  const [houses, setHouses] = useState<number[]>(() => TILES.map(() => 0));
  const [tokens, setTokens] = useState<Token[]>(() =>
    seats.map((s, i) => ({
      icon: CHARS[s.char].icon,
      color: s.color,
      pos: 0,
      hop: 0,
      active: i === firstSeat,
      out: false,
    })),
  );
  const [jail, setJail] = useState<number[]>(() => seats.map(() => 0));
  const [tickets, setTickets] = useState<(number | null)[]>(() => seats.map(() => null));
  const [floats, setFloats] = useState<Float[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [dice, setDice] = useState<[number, number]>([6, 6]);
  const [diceKey, setDiceKey] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [toast, setToast] = useState<{ text: string; color: string; n: number } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [season, setSeason] = useState<Season>('cool');
  const [pots, setPots] = useState({ lottery: 1000, temple: 0 });
  const [round, setRound] = useState(1);
  const [duel, setDuel] = useState<{
    taps: [number, number];
    left: number;
    owner: number;
    payer: number;
  } | null>(null);
  const [winner, setWinner] = useState<number | null>(null);
  const [endReason, setEndReason] = useState<EndReason | null>(null);
  /** The square the last move ended on, lit up in the mover's colour. */
  const [landed, setLanded] = useState<Landed | null>(null);
  /** Where the dice say the token is going, shown as soon as they land. */
  const [target, setTarget] = useState<Target | null>(null);
  /** The rules in play, and figures worked out from the game for the screen. */
  const [opts, setOpts] = useState<Options | null>(null);
  const [view, setView] = useState<{
    rent: number[];
    build: number[];
    take: number[];
    progress: { regions: number; landmarks: number }[];
    out: boolean[];
    worth: number[];
    order: number[];
  }>(() => ({
    rent: TILES.map(() => 0),
    build: TILES.map(() => 0),
    take: TILES.map(() => 0),
    progress: seats.map(() => ({ regions: 0, landmarks: 0 })),
    out: seats.map(() => false),
    worth: seats.map(() => 0),
    order: seats.map((_, i) => i),
  }));

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const g = () => game.current!;
  const nm = (tile: Tile) =>
    tile.kind === 'prop' || tile.kind === 'transport' ? (ctx.locale === 'th' ? tile.th : tile.en) : '';
  const say = (text: string, color = '#fde68a') => {
    setToast((x) => ({ text, color, n: (x?.n ?? 0) + 1 }));
    setLog((l) => [text, ...l].slice(0, 3));
  };
  const float = (tile: number, text: string, color: string) => {
    const id = ++idSeq.current;
    setFloats((f) => [...f, { id, tile, text, color }]);
    ctx.timer.after(1400, () => setFloats((f) => f.filter((x) => x.id !== id)));
  };
  const fly = (from: number, to: number) => {
    const id = ++idSeq.current;
    setFlights((f) => [...f, { id, from, to }]);
    ctx.timer.after(1300, () => setFlights((f) => f.filter((x) => x.id !== id)));
  };
  const posOf = (i: number) => g().players[i]!.pos;
  const money = (n: number) => `฿${n.toLocaleString()}`;
  const syncAll = () => {
    const gg = g();
    setCash(gg.players.map((p) => p.cash));
    setOwner([...gg.owner]);
    setHouses([...gg.houses]);
    setJail(gg.players.map((p) => p.jail));
    setTickets(gg.players.map((p) => p.ticket));
    setPots({ lottery: gg.lotteryPot, temple: gg.templePot });
    setTokens((ts) =>
      ts.map((tk, i) => ({ ...tk, pos: gg.players[i]!.pos, out: gg.players[i]!.out, active: i === gg.turn })),
    );
    derive();
  };
  const derive = () => {
    const gg = g();
    setView({
      rent: TILES.map((_, i) => rent(gg, i)),
      build: TILES.map((_, i) => buildCost(gg, gg.owner[i]! >= 0 ? gg.owner[i]! : gg.turn, i)),
      take: TILES.map((_, i) => (gg.owner[i]! >= 0 ? takeoverPrice(gg, i) : 0)),
      progress: gg.players.map((_, i) => winProgress(gg, i)),
      out: gg.players.map((p) => p.out),
      worth: gg.players.map((_, i) => worth(gg, i)),
      order: ranking(gg),
    });
  };

  /** Play events back one by one, then carry on. */
  const play = (ev: Event[], then: () => void) => {
    queue.current.push(...ev);
    after.current = then;
    go('busy');
    next();
  };
  const next = () => {
    const e = queue.current.shift();
    if (!e) {
      syncAll();
      const then = after.current;
      after.current = null;
      then?.();
      return;
    }
    ctx.timer.after(beat(e), next);
  };

  /** One event's effects; returns how long it takes. */
  const beat = (e: Event): number => {
    const gg = g();
    switch (e.kind) {
      case 'dice': {
        setLanded(null);
        setDice(e.dice);
        setDiceKey((k) => k + 1);
        ctx.audio.play('tick');
        ctx.haptics.vibrate('light');
        // Look ahead at the move the dice make (it may be split at Start) to show where it ends.
        const trail: number[] = [];
        for (const x of queue.current) {
          if (x.kind === 'move' && x.who === e.who) trail.push(...x.path);
          else if (!(x.kind === 'salary' && x.who === e.who)) break;
        }
        const dest = trail[trail.length - 1];
        if (dest === undefined) {
          setTarget(null);
          return 650;
        }
        ctx.timer.after(350, () => {
          setTarget((x) => ({
            tile: dest,
            trail,
            color: seats[e.who]!.color,
            n: (x?.n ?? 0) + 1,
            sum: e.dice[0] + e.dice[1],
          }));
          ctx.audio.play('countdown');
        });
        return 1150;
      }
      case 'move': {
        e.path.forEach((p, i) =>
          ctx.timer.after(i * 170, () => {
            setTokens((ts) => ts.map((tk, j) => (j === e.who ? { ...tk, pos: p, hop: tk.hop + 1 } : tk)));
            setFocus(p);
            ctx.audio.play('tap');
          }),
        );
        const last = e.path[e.path.length - 1];
        // Only the final stop of a move lights up (a move split at Start carries on).
        if (last === 0)
          ctx.timer.after(e.path.length * 170, () => setTarget((x) => (x?.tile === 0 ? null : x)));
        if (last !== undefined && last !== 0)
          ctx.timer.after(e.path.length * 170, () => {
            setTarget(null);
            setLanded((l) => ({ tile: last, color: seats[e.who]!.color, n: (l?.n ?? 0) + 1 }));
            const tl = TILES[last]!;
            say(
              t.landed(seats[e.who]!.name, nm(tl) || t.corners[tl.kind as keyof typeof t.corners]),
              seats[e.who]!.color,
            );
            ctx.audio.play('click');
            ctx.haptics.vibrate('light');
          });
        return e.path.length * 170 + 250;
      }
      case 'salary':
        setCash((c) => c.map((v, i) => (i === e.who ? v + e.amount : v)));
        float(0, `+${money(e.amount)}`, '#4ade80');
        say(t.salary(seats[e.who]!.name, money(e.amount)), '#4ade80');
        ctx.audio.play('score');
        return 700;
      case 'gain':
        setCash((c) => c.map((v, i) => (i === e.who ? v + e.amount : v)));
        float(posOf(e.who), `+${money(e.amount)}`, '#4ade80');
        if (e.why in t.why)
          say(`${seats[e.who]!.name} ${t.why[e.why as keyof typeof t.why]} +${money(e.amount)}`, '#4ade80');
        ctx.audio.play('score');
        return 650;
      case 'pay':
        setCash((c) => c.map((v, i) => (i === e.who ? v - e.amount : i === e.to ? v + e.amount : v)));
        fly(posOf(e.who), e.to === null ? -1 : posOf(e.to));
        float(posOf(e.who), `-${money(e.amount)}`, '#f87171');
        say(
          e.to === null
            ? `${seats[e.who]!.name} ${t.paid} ${money(e.amount)}`
            : t.payTo(seats[e.who]!.name, seats[e.to]!.name, money(e.amount)),
          '#fca5a5',
        );
        ctx.audio.play('click');
        ctx.haptics.vibrate('light');
        return 950;
      case 'buy':
        setCash((c) => c.map((v, i) => (i === e.who ? v - e.price : v)));
        setOwner((o) => o.map((v, i) => (i === e.tile ? e.who : v)));
        float(e.tile, `🚩 ${t.bought}`, '#fde68a');
        say(t.buys(seats[e.who]!.name, nm(TILES[e.tile]!), money(e.price)));
        ctx.audio.play('score');
        ctx.haptics.vibrate('medium');
        return 800;
      case 'build':
        setCash((c) => c.map((v, i) => (i === e.who ? v - e.cost : v)));
        setHouses((h) => h.map((v, i) => (i === e.tile ? e.level : v)));
        if (e.level === LANDMARK) {
          float(e.tile, `🏯 ${t.landmark}!`, '#fde047');
          say(t.landmarkUp(seats[e.who]!.name, nm(TILES[e.tile]!)), '#fde047');
          setOverlay({ kind: 'landmark', n: ++idSeq.current, who: e.who, tile: e.tile });
          ctx.audio.play('win');
          ctx.timer.after(500, () => ctx.audio.play('score'));
          ctx.haptics.vibrate('success');
          return 2000;
        }
        float(e.tile, `🏠×${e.level} ${t.house}!`, '#fde047');
        say(t.builds(seats[e.who]!.name, nm(TILES[e.tile]!)));
        ctx.audio.play('win');
        ctx.haptics.vibrate('medium');
        return 900;
      case 'takeover':
        setCash((c) => c.map((v, i) => (i === e.who ? v - e.price : i === e.from ? v + e.price : v)));
        setOwner((o) => o.map((v, i) => (i === e.tile ? e.who : v)));
        fly(e.tile, posOf(e.from));
        float(e.tile, `🤝 ${t.takenFrom}`, '#c4b5fd');
        say(
          t.takeovers(seats[e.who]!.name, seats[e.from]!.name, nm(TILES[e.tile]!), money(e.price)),
          '#c4b5fd',
        );
        ctx.audio.play('score');
        ctx.timer.after(250, () => ctx.audio.play('bang'));
        ctx.haptics.vibrate('heavy');
        return 1100;
      case 'sell':
        setCash((c) => c.map((v, i) => (i === e.who ? v + e.amount : v)));
        setOwner([...gg.owner]);
        setHouses([...gg.houses]);
        float(e.tile, `${t.sold} +${money(e.amount)}`, '#fdba74');
        ctx.audio.play('dryfire');
        return 600;
      case 'card':
        setOverlay({ kind: 'card', n: ++idSeq.current, card: e.card, who: e.who });
        ctx.audio.play('cock');
        return 2000;
      case 'jail':
        setTokens((ts) =>
          ts.map((tk, j) => (j === e.who ? { ...tk, pos: gg.players[e.who]!.pos, hop: tk.hop + 1 } : tk)),
        );
        setJail((j) => j.map((v, i) => (i === e.who ? 3 : v)));
        say(t.jailed(seats[e.who]!.name), '#93c5fd');
        ctx.audio.play('bang');
        ctx.haptics.vibrate('heavy');
        return 1000;
      case 'free':
        setJail((j) => j.map((v, i) => (i === e.who ? 0 : v)));
        say(t.free(seats[e.who]!.name, t.freeHow[e.how]), '#86efac');
        return 700;
      case 'stay':
        say(t.stay(seats[e.who]!.name), '#93c5fd');
        return 700;
      case 'bankrupt':
        setOverlay({ kind: 'bankrupt', n: ++idSeq.current, who: e.who });
        setOwner([...gg.owner]);
        setHouses([...gg.houses]);
        setTokens((ts) => ts.map((tk, j) => (j === e.who ? { ...tk, out: true } : tk)));
        ctx.audio.play('miss');
        ctx.haptics.vibrate('heavy');
        return 1600;
      case 'season':
        setSeason(e.season);
        setOverlay({ kind: 'season', n: ++idSeq.current, season: e.season });
        ctx.audio.play('countdown');
        return 1500;
      case 'lottery':
        setOverlay({
          kind: 'lottery',
          n: ++idSeq.current,
          number: e.number,
          winners: e.winners,
          amount: e.amount,
        });
        if (e.winners.length) setCash((c) => c.map((v, i) => (e.winners.includes(i) ? v + e.amount : v)));
        ctx.audio.play('countdown');
        ctx.timer.after(1600, () => ctx.audio.play(e.winners.length ? 'win' : 'miss'));
        return 3200;
      case 'ticket':
        setCash((c) => c.map((v, i) => (i === e.who ? v - TICKET : v)));
        setTickets((tk) => tk.map((v, i) => (i === e.who ? e.number : v)));
        say(t.ticket(seats[e.who]!.name, String(e.number).padStart(2, '0')), '#fde047');
        ctx.audio.play('click');
        return 600;
      case 'festival':
        setOverlay({ kind: 'festival', n: ++idSeq.current, festival: e.name });
        ctx.audio.play('go');
        return 1500;
      case 'temple':
        setCash((c) => c.map((v, i) => (i === e.who ? v + e.amount : v)));
        float(posOf(e.who), `🙏 +${money(e.amount)}`, '#fde047');
        say(t.merit(seats[e.who]!.name, money(e.amount)), '#fde047');
        ctx.audio.play('win');
        return 900;
      case 'again':
        say(t.again(seats[e.who]!.name), '#86efac');
        return 600;
      case 'round':
        setRound(e.round);
        return 300;
      case 'end':
        setEndReason(e.reason);
        return 100;
    }
  };

  /** A new turn: the computer rolls by itself; a person taps the dice. */
  const beginTurn = () => {
    const gg = g();
    if (gg.winner !== null) return finish();
    setTurn(gg.turn);
    setTokens((ts) => ts.map((tk, i) => ({ ...tk, active: i === gg.turn })));
    setDecision(null);
    setFocus(gg.players[gg.turn]!.pos);
    derive();
    idle.current = 0;
    go('roll');
  };

  const buy = () => {
    if (phaseRef.current !== 'roll' || !game.current) return;
    const ev: Event[] = [];
    buyTicket(g(), ctx.rng, ev);
    if (ev.length) play(ev, () => go('roll'));
  };

  const doRoll = () => {
    if (phaseRef.current !== 'roll' || !game.current) return;
    const gg = g();
    const ev: Event[] = [];
    const d = roll(gg, ctx.rng, ev);
    const dc = ev.find((x) => x.kind === 'dice') as Extract<Event, { kind: 'dice' }> | undefined;
    rolledDoubles.current = !!dc && dc.dice[0] === dc.dice[1];
    pending.current = d;
    play(ev, present);
  };

  /** Put the pending decision to the player (the computer answers by itself). */
  const present = () => {
    const gg = g();
    if (gg.winner !== null) return finish();
    const dd = pending.current;
    if (!dd || gg.players[gg.turn]!.out) return wrapUp();
    setFocus(dd.tile);
    derive();
    if (seats[gg.turn]!.cpu) {
      const c = cpuChoice(gg, dd, ctx.rng);
      if (dd.kind === 'rent' && c.haggle) return startDuel(dd);
      ctx.timer.after(dd.kind === 'rent' ? 500 : 800, () => resolve(c.choice, 1, c.level));
      return;
    }
    setDecision(dd);
    idle.current = 0;
    go('decide');
  };

  const resolve = (choice: boolean, factor: number, level?: number) => {
    const d = pending.current;
    pending.current = null;
    setDecision(null);
    if (!d) return wrapUp();
    const ev: Event[] = [];
    const nxt = decide(g(), d, choice, ev, factor, level);
    pending.current = nxt;
    play(ev, () => (nxt ? present() : wrapUp()));
  };

  /** Haggling: payer and owner tap as fast as they can for 3 seconds. */
  const startDuel = (d: Decision) => {
    if (d.kind !== 'rent') return resolve(true, 1);
    const gg = g();
    const payer = gg.turn;
    const cpu: [boolean, boolean] = [seats[payer]!.cpu, seats[d.owner]!.cpu];
    if (cpu[0] && cpu[1]) {
      const f = ctx.rng.pick([0.5, 1, 1.5]);
      say(
        f < 1 ? t.haggleWon(seats[payer]!.name) : f > 1 ? t.haggleLost(seats[payer]!.name) : t.haggleTie,
        '#fde68a',
      );
      ctx.timer.after(600, () => resolve(true, f));
      return;
    }
    pending.current = d;
    setDecision(null);
    duelRef.current = { taps: [0, 0], until: DUEL_MS + 1200, cpu };
    setDuel({ taps: [0, 0], left: DUEL_MS + 1200, owner: d.owner, payer });
    ctx.audio.play('countdown');
    go('duel');
  };
  const tap = (sideIdx: 0 | 1) => {
    const dl = duelRef.current;
    if (!dl || phaseRef.current !== 'duel' || dl.cpu[sideIdx] || dl.until > DUEL_MS) return;
    dl.taps[sideIdx]++;
    setDuel((x) => (x ? { ...x, taps: [...dl.taps], left: dl.until } : x));
    ctx.audio.play('tap');
    ctx.haptics.vibrate('light');
  };
  const endDuel = () => {
    const dl = duelRef.current!;
    duelRef.current = null;
    const [a, b] = dl.taps;
    const f = a > b ? 0.5 : b > a ? 1.5 : 1;
    const payer = seats[g().turn]!.name;
    say(
      f < 1 ? t.haggleWon(payer) : f > 1 ? t.haggleLost(payer) : t.haggleTie,
      f < 1 ? '#86efac' : f > 1 ? '#fca5a5' : '#fde68a',
    );
    ctx.audio.play(f === 1 ? 'click' : 'score');
    setDuel(null);
    resolve(true, f);
  };

  /** The turn is over: next player, maybe a new round with its events. */
  const wrapUp = () => {
    const gg = g();
    if (gg.winner !== null) return finish();
    const before = gg.turn;
    const ev: Event[] = [];
    endTurn(gg, ctx.rng, rolledDoubles.current, ev);
    rolledDoubles.current = false;
    play(ev, () => {
      if (gg.winner !== null) return finish();
      if (!solo) {
        const steps = (gg.turn - before + seats.length) % seats.length;
        for (let i = 0; i < steps; i++) ctx.turns.next();
      }
      if (gg.turn !== before) {
        ctx.audio.play('handoff');
        say(t.turn(seats[gg.turn]!.name), seats[gg.turn]!.color);
      }
      beginTurn();
    });
  };

  const finish = () => {
    if (phaseRef.current === 'end') return;
    const gg = g();
    syncAll();
    go('end');
    setWinner(gg.winner);
    setOverlay(null);
    ctx.audio.play('win');
    ctx.haptics.vibrate('success');
    ctx.timer.after(END_MS, () => {
      const scores = Object.fromEntries(
        seats
          .map((s, i) => [s.id, worth(gg, i)] as const)
          .filter(([id]) => ctx.players.some((p) => p.id === id)),
      );
      ctx.finish({
        ...resultFromScores(scores, { scoreUnit: 'points' }),
        stats: { won: gg.winner === 0 ? 1 : 0, rounds: gg.round, place: ranking(gg).indexOf(0) + 1 },
      });
    });
  };

  /** The computer's turn: maybe a lottery ticket, then the dice. */
  const cpuStart = () => {
    const gg = g();
    if (gg.opts.lottery && gg.players[gg.turn]!.ticket === null && ctx.rng.chance(0.4)) {
      const ev: Event[] = [];
      buyTicket(gg, ctx.rng, ev);
      if (ev.length)
        return play(ev, () => {
          go('roll');
          doRoll();
        });
    }
    doRoll();
  };

  const loop = useRef({ beginTurn, doRoll, resolve, endDuel, buy, cpuStart });
  useEffect(() => {
    loop.current = { beginTurn, doRoll, resolve, endDuel, buy, cpuStart };
  });

  useEffect(() => {
    if (!running) return;
    if (!game.current) {
      const s = ctx.settings;
      const on = (k: string) => (s[k] ?? 'on') === 'on';
      const gg = newGame(
        seats.map((x) => ({ name: x.name, cpu: x.cpu, char: x.char })),
        {
          rounds: Number(s.rounds ?? '10'),
          chars: on('chars'),
          seasons: on('seasons'),
          lottery: on('lottery'),
          haggle: on('haggle'),
          songkran: ctx.modifiers.includes('songkran'),
          angpao: ctx.modifiers.includes('angpao'),
          loykratong: ctx.modifiers.includes('loykratong'),
          merit: ctx.modifiers.includes('merit'),
        },
      );
      gg.turn = firstSeat;
      game.current = gg;
      setOpts(gg.opts);
      say(t.turn(seats[firstSeat]!.name), seats[firstSeat]!.color);
      loop.current.beginTurn();
    }
    return ctx.onFrame((dt) => {
      const p = phaseRef.current;
      const gg = game.current!;
      if (p === 'roll') {
        idle.current += dt;
        const cpu = seats[gg.turn]!.cpu;
        if (cpu && idle.current > CPU_WAIT) {
          idle.current = -1e9;
          loop.current.cpuStart();
        } else if (!cpu && idle.current > IDLE_MS) loop.current.doRoll();
      } else if (p === 'decide' && (idle.current += dt) > IDLE_MS) {
        // Thinking too long: the cautious choice is made (pay without haggling, skip buying).
        loop.current.resolve(false, 1);
      } else if (p === 'duel') {
        const dl = duelRef.current;
        if (!dl) return;
        dl.until -= dt;
        // Computer taps at a human-ish pace.
        if (dl.until <= DUEL_MS)
          for (const sIdx of [0, 1] as const)
            if (dl.cpu[sIdx] && ctx.rng.chance((dt / 1000) * 7.5)) dl.taps[sIdx]++;
        setDuel((x) => (x ? { ...x, taps: [...dl.taps], left: dl.until } : x));
        if (dl.until <= 0) loop.current.endDuel();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, [running, ctx]);

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 64 }}>🏯🛺</div>
        <Title size={22}>{t.howTo}</Title>
        <div style={{ color: SOFT, fontSize: 15 }}>{t.goal(Number(ctx.settings.rounds ?? '10'))}</div>
      </div>
    );
  }

  const me = seats[turn]!;
  const myTurnHuman = !me.cpu && phase === 'roll';
  const boomRegions = opts?.seasons ? SEASONS[season].boom : [];
  const focusTile = decision ? decision.tile : focus;
  const ft = focusTile !== null ? TILES[focusTile] : null;

  return (
    <div
      data-full-motion
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        fontFamily: DISPLAY,
        color: '#fff',
        display: 'grid',
        gridTemplateColumns: 'minmax(120px, 22%) 1fr minmax(150px, 26%)',
        gap: 8,
        padding: '8px 10px',
        boxSizing: 'border-box',
        background:
          'radial-gradient(ellipse at 50% 35%, #9b1c1c 0%, transparent 62%), radial-gradient(ellipse at 50% 120%, #6b2a07 0%, transparent 60%), #2a0b0b',
      }}
    >
      <style>{CSS}</style>
      <div className="tt-clouds" />
      {/* Players */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minHeight: 0, zIndex: 2 }}>
        {seats.map((s, i) => {
          const active = i === turn && phase !== 'end';
          const out = view.out[i];
          return (
            <div key={s.id} className={`tt-pc${active ? ' on' : ''}`} style={{ opacity: out ? 0.4 : 1 }}>
              {active && <span className="tt-ribbon">{t.yourTurn}</span>}
              <span className="tt-badge" style={{ '--c': s.color } as CSSProperties}>
                {CHARS[s.char].icon}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {s.name}
                  {!s.cpu && seats.some((x) => x.cpu) ? ` ${t.you}` : ''}
                </div>
                <div
                  style={{ fontSize: 12, color: '#fde68a', display: 'flex', alignItems: 'center', gap: 3 }}
                >
                  <span className="tt-coin-s" />
                  {out ? t.broke : cash[i]!.toLocaleString()}
                </div>
                <div
                  style={{ display: 'flex', gap: 2, marginTop: 2, alignItems: 'center', flexWrap: 'wrap' }}
                >
                  {TILES.map((tl, k) =>
                    owner[k] === i && tl.kind === 'prop' ? (
                      <i
                        key={k}
                        style={{
                          width: 8,
                          height: 5,
                          borderRadius: 2,
                          background: REGIONS[tl.region].color,
                          display: 'block',
                        }}
                      />
                    ) : null,
                  )}
                  {(view.progress[i]!.regions > 0 || view.progress[i]!.landmarks > 0) && (
                    <em style={{ fontStyle: 'normal', fontSize: 9, color: '#fde68a' }} title={t.progress}>
                      👑{view.progress[i]!.regions}/3 🏯{view.progress[i]!.landmarks}/3
                    </em>
                  )}
                  {jail[i]! > 0 && (
                    <em style={{ fontStyle: 'normal', fontSize: 9, color: '#93c5fd' }}>🏛️{jail[i]}</em>
                  )}
                  {tickets[i] !== null && (
                    <em style={{ fontStyle: 'normal', fontSize: 9, color: '#fde047' }}>
                      🎫{String(tickets[i]).padStart(2, '0')}
                    </em>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div className="tt-log">
          {log.map((l, i) => (
            <div key={i} style={{ opacity: 1 - i * 0.3 }}>
              {l}
            </div>
          ))}
        </div>
      </div>

      {/* Board */}
      <div style={{ position: 'relative', minWidth: 0, minHeight: 0 }}>
        <Board
          owner={owner}
          houses={houses}
          ownerColors={seats.map((s) => s.color)}
          tokens={tokens}
          floats={floats}
          flights={flights}
          focus={focusTile}
          names={nm}
          cornerLabels={t.corners}
          title={t.title}
          boomRegions={boomRegions}
          landed={landed}
          target={target}
        />
      </div>

      {/* Right panel */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          minHeight: 0,
          zIndex: 2,
          // A last resort on very short screens: the panel scrolls rather than hiding buttons.
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          touchAction: 'pan-y',
        }}
      >
        <div style={{ display: 'flex', gap: 4, fontSize: 11 }}>
          <span className="tt-pill" style={{ borderColor: '#fde68a' }}>
            {t.round(round, opts?.rounds ?? 10)}
          </span>
          {opts?.seasons && (
            <span className="tt-pill" style={{ borderColor: '#7dd3fc', flex: 1 }}>
              {SEASONS[season].icon} {t.seasons[season]} ×2
            </span>
          )}
        </div>
        {opts?.lottery && (
          <span className="tt-pill" style={{ borderColor: '#fde047', fontSize: 11 }}>
            🎫 {t.pot} <b style={{ color: '#fde047' }}>{money(pots.lottery)}</b>
            {opts?.merit && pots.temple > 0 && (
              <span style={{ marginLeft: 4 }}>· 🛕 {money(pots.temple)}</span>
            )}
          </span>
        )}
        {/* While the dice's destination is shown, it takes the deed's place. */}
        {!target && ft && (ft.kind === 'prop' || ft.kind === 'transport') && focusTile !== null && (
          <div className="tt-deed">
            <div
              className="tt-deed-head"
              style={{ background: ft.kind === 'prop' ? REGIONS[ft.region].color : '#57534e' }}
            >
              <span style={{ fontSize: 16 }}>{ft.icon}</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.1 }}>{nm(ft)}</div>
                <div style={{ fontSize: 9.5, opacity: 0.9 }}>
                  {ft.kind === 'prop'
                    ? ctx.locale === 'th'
                      ? REGIONS[ft.region].th
                      : REGIONS[ft.region].en
                    : t.transport}
                </div>
              </div>
            </div>
            <div className="tt-row">
              <span>{t.price}</span>
              <b>{money(ft.price)}</b>
            </div>
            <div className="tt-row">
              <span>{t.rentNow}</span>
              <b>{owner[focusTile]! >= 0 ? money(view.rent[focusTile]!) : '—'}</b>
            </div>
            {ft.kind === 'prop' && houses[focusTile]! < LANDMARK && (
              <div className="tt-row tt-opt">
                <span>
                  {houses[focusTile]! === 3 ? '🏯' : '🏠'} {t.houseCost}
                </span>
                <b>{money(view.build[focusTile]!)}</b>
              </div>
            )}
            {ft.kind === 'prop' && houses[focusTile]! >= LANDMARK && (
              <div className="tt-row tt-opt" style={{ color: '#b45309', fontWeight: 700 }}>
                <span>🏯 {t.landmark}</span>
                <b>✨</b>
              </div>
            )}
            {owner[focusTile]! >= 0 && view.take[focusTile]! > 0 && (
              <div className="tt-row tt-opt">
                <span>🤝 {t.takeover}</span>
                <b>{money(view.take[focusTile]!)}</b>
              </div>
            )}
            <div className="tt-row">
              <span>{t.ownerLbl}</span>
              <b style={{ color: owner[focusTile]! >= 0 ? seats[owner[focusTile]!]!.color : '#16a34a' }}>
                {owner[focusTile]! >= 0 ? seats[owner[focusTile]!]!.name : t.forSale}
              </b>
            </div>
          </div>
        )}
        <div
          key={`dice${diceKey}`}
          style={{
            // Room is short on a phone: the dice step aside while you decide.
            display: phase === 'decide' && decision && !me.cpu ? 'none' : 'flex',
            flexShrink: 0,
            gap: 8,
            justifyContent: 'center',
            animation: diceKey ? 'tt-roll .6s ease-out both' : undefined,
          }}
        >
          <Die n={dice[0]} />
          <Die n={dice[1]} />
        </div>
        {target && (
          <div
            key={`goto${target.n}`}
            className="tt-goto"
            style={{ borderColor: target.color, boxShadow: `0 0 12px ${target.color}` }}
          >
            <b className="tt-sum">{target.sum}</b>
            <span style={{ opacity: 0.8 }}>{t.goesTo}</span>
            <b style={{ color: '#fde68a', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {TILES[target.tile]!.icon}{' '}
              {nm(TILES[target.tile]!) || t.corners[TILES[target.tile]!.kind as keyof typeof t.corners]}
            </b>
          </div>
        )}
        {/* Actions */}
        <div style={{ display: 'grid', gap: 5, marginTop: 'auto', flexShrink: 0 }}>
          {phase === 'decide' && decision && !me.cpu ? (
            decision.kind === 'buy' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 5 }}>
                <button
                  type="button"
                  className="tt-btn"
                  style={{ background: 'linear-gradient(#22c55e,#15803d)' }}
                  onClick={() => loop.current.resolve(true, 1)}
                >
                  {t.buy} {money(decision.price)}
                  <small>{t.left(money(cash[turn]! - decision.price))}</small>
                </button>
                <button
                  type="button"
                  className="tt-btn"
                  style={{ background: 'linear-gradient(#78716c,#57534e)' }}
                  onClick={() => loop.current.resolve(false, 1)}
                >
                  {t.pass}
                </button>
              </div>
            ) : decision.kind === 'build' ? (
              // One compact row of choices with "not now" under it, so it fits a short phone screen.
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    decision.options[0]?.level === LANDMARK
                      ? '1.4fr 1fr'
                      : `repeat(${decision.options.length}, 1fr)`,
                  gap: 4,
                }}
              >
                {decision.options.map((o) => (
                  <button
                    key={o.level}
                    type="button"
                    className={`tt-btn tt-sm${o.level === LANDMARK ? ' tt-lm-btn' : ''}`}
                    style={{
                      background:
                        o.level === LANDMARK
                          ? 'linear-gradient(#fde047,#d97706 55%,#92400e)'
                          : 'linear-gradient(#f59e0b,#b45309)',
                    }}
                    onClick={() => loop.current.resolve(true, 1, o.level)}
                  >
                    {o.level === LANDMARK ? `🏯 ${t.landmark}` : `🏠${o.level}`}
                    <small>{money(o.cost)}</small>
                  </button>
                ))}
                <button
                  type="button"
                  className="tt-btn tt-sm"
                  style={{
                    background: 'linear-gradient(#78716c,#57534e)',
                    gridColumn: decision.options[0]?.level === LANDMARK ? undefined : '1 / -1',
                  }}
                  onClick={() => loop.current.resolve(false, 1)}
                >
                  {t.notNow}
                </button>
              </div>
            ) : decision.kind === 'takeover' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 5 }}>
                <button
                  type="button"
                  className="tt-btn"
                  style={{ background: 'linear-gradient(#a78bfa,#6d28d9)' }}
                  onClick={() => loop.current.resolve(true, 1)}
                >
                  🤝 {t.takeover} {money(decision.price)}
                  <small>{t.takeoverHint(seats[decision.owner]!.name)}</small>
                </button>
                <button
                  type="button"
                  className="tt-btn"
                  style={{ background: 'linear-gradient(#78716c,#57534e)' }}
                  onClick={() => loop.current.resolve(false, 1)}
                >
                  {t.pass}
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: opts?.haggle ? '1fr 1fr' : '1fr', gap: 5 }}>
                <button
                  type="button"
                  className="tt-btn"
                  style={{ background: 'linear-gradient(#ef4444,#b91c1c)' }}
                  onClick={() => loop.current.resolve(true, 1)}
                >
                  {t.payBtn} {money(decision.amount)}
                </button>
                {opts?.haggle && (
                  <button
                    type="button"
                    className="tt-btn"
                    style={{ background: 'linear-gradient(#a855f7,#7e22ce)' }}
                    onClick={() => startDuel(decision)}
                  >
                    💬 {t.haggle}
                    <small>{t.haggleOdds}</small>
                  </button>
                )}
              </div>
            )
          ) : (
            <>
              {opts?.lottery && (
                <button
                  type="button"
                  className="tt-btn"
                  disabled={!myTurnHuman || tickets[turn] !== null}
                  style={{
                    background: 'linear-gradient(#eab308,#a16207)',
                    fontSize: 13,
                    opacity: myTurnHuman && tickets[turn] === null ? 1 : 0.45,
                  }}
                  onClick={() => loop.current.buy()}
                >
                  🎫 {t.buyTicket}
                </button>
              )}
              <button
                type="button"
                className="tt-btn"
                disabled={!myTurnHuman}
                onClick={() => loop.current.doRoll()}
                style={{
                  background: myTurnHuman
                    ? `linear-gradient(${me.color}, color-mix(in srgb, ${me.color} 60%, #000))`
                    : '#57534e',
                  opacity: myTurnHuman ? 1 : 0.6,
                  animation: myTurnHuman ? 'tt-pulse 1.2s ease-in-out infinite' : undefined,
                }}
              >
                {phase === 'roll'
                  ? me.cpu
                    ? t.cpuRolls(me.name)
                    : `🎲 ${t.roll}`
                  : phase === 'end'
                    ? t.gameOver
                    : t.wait}
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div
          key={`toast${toast.n}`}
          className="tt-toast"
          style={{ borderColor: toast.color, color: toast.color }}
        >
          {toast.text}
        </div>
      )}

      {overlay && phase !== 'end' && (
        <OverlayView
          key={`ov${overlay.n}`}
          o={overlay}
          seats={seats}
          t={t}
          onDone={() => setOverlay(null)}
          ctx={ctx}
        />
      )}

      {duel && (
        <div className="tt-duel">
          {([0, 1] as const).map((side) => {
            const who = side === 0 ? duel.payer : duel.owner;
            const s = seats[who]!;
            const total = duel.taps[0] + duel.taps[1] || 1;
            return (
              <div
                key={side}
                className="tt-half"
                style={{ gridColumn: side === 0 ? 1 : 3 }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  tap(side);
                }}
              >
                <div style={{ fontSize: 14 }}>
                  {CHARS[s.char].icon} {s.name} · {side === 0 ? t.payer : t.ownerLbl}
                </div>
                <div
                  className="tt-tapzone"
                  style={{
                    borderColor: s.color,
                    background: `radial-gradient(circle, color-mix(in srgb, ${s.color} 55%, #000), #1c0a03)`,
                  }}
                >
                  {s.cpu ? '🤖 ' : ''}
                  {t.tap} ×{duel.taps[side]}
                </div>
                <div className="tt-bar">
                  <i style={{ width: `${(duel.taps[side] / total) * 100}%`, background: s.color }} />
                </div>
                <div style={{ fontSize: 11.5, color: '#fde68a' }}>
                  {side === 0 ? t.payerWins : t.ownerWins}
                </div>
              </div>
            );
          })}
          <div className="tt-half" style={{ gridColumn: 2, gridRow: 1 }}>
            <div
              style={{
                fontSize: 44,
                fontWeight: 800,
                color: '#fde68a',
                textShadow: '0 0 18px #f59e0b, 0 3px 0 #7c2d12',
              }}
            >
              VS
            </div>
            <div className="tt-count">
              {duel.left > DUEL_MS ? Math.ceil((duel.left - DUEL_MS) / 400) : Math.ceil(duel.left / 1000)}
            </div>
            <div style={{ fontSize: 11, color: '#fde68a' }}>{duel.left > DUEL_MS ? t.ready : t.go}</div>
          </div>
        </div>
      )}

      {winner !== null && (
        <div className="tt-win">
          {endReason && (
            <div style={{ fontSize: 14, color: '#fdba74', textAlign: 'center' }}>{t.ends[endReason]}</div>
          )}
          <div style={{ fontSize: 30 }}>
            🏆{' '}
            {endReason === 'regions' || endReason === 'landmarks'
              ? t.winsBy(seats[winner]!.name)
              : t.wins(seats[winner]!.name)}
          </div>
          {view.order.map((i, k) => (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 20,
                fontSize: 15,
                opacity: 1 - k * 0.12,
              }}
            >
              <span>
                {k + 1}. {CHARS[seats[i]!.char].icon} {seats[i]!.name}
              </span>
              <b style={{ color: '#fde68a' }}>{view.out[i] ? t.broke : money(view.worth[i]!)}</b>
            </div>
          ))}
          <div className="tt-confetti">
            {Array.from({ length: 50 }, (_, i) => (
              <span
                key={i}
                style={{
                  left: `${(i * 37) % 100}%`,
                  background: ['#fde047', '#f59e0b', '#fb7185', '#fdba74', '#facc15'][i % 5],
                  animationDelay: `${(i % 10) * 0.12}s`,
                  animationDuration: `${2 + (i % 4) * 0.4}s`,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function OverlayView({
  o,
  seats,
  t,
  onDone,
  ctx,
}: {
  o: Overlay;
  seats: Seat[];
  t: (typeof TEXT)[keyof typeof TEXT];
  onDone: () => void;
  ctx: GameAppProps['ctx'];
}) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const a = ctx.timer.after(700, () => setStage(1));
    const b = ctx.timer.after(
      o.kind === 'lottery' ? 3000 : o.kind === 'card' || o.kind === 'landmark' ? 1900 : 1400,
      onDone,
    );
    return () => {
      a();
      b();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per overlay
  }, []);
  if (o.kind === 'card' && o.card) {
    return (
      <div className="tt-ov">
        <div style={{ fontSize: 14, color: '#fde68a' }}>{t.siamsi(seats[o.who!]!.name)}</div>
        {stage === 0 ? (
          <div style={{ fontSize: 64, animation: 'tt-shake .2s linear infinite' }}>🎋</div>
        ) : (
          <div className="tt-card">
            <div style={{ fontSize: 13, color: '#9a3412' }}>{t.stick}</div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>{t.cards[o.card.id as keyof typeof t.cards]}</div>
          </div>
        )}
      </div>
    );
  }
  if (o.kind === 'lottery') {
    const num = String(o.number ?? 0).padStart(2, '0');
    return (
      <div className="tt-ov">
        <div style={{ fontSize: 20, color: '#fde68a' }}>🎫 {t.draw}</div>
        <div style={{ display: 'flex', gap: 12 }}>
          {[0, 1].map((k) => (
            <div
              key={k}
              className="tt-ball"
              style={{
                animation: stage
                  ? 'tt-popin .4s cubic-bezier(.3,1.7,.5,1) both'
                  : 'tt-spinball .25s linear infinite',
                animationDelay: stage ? `${k * 0.35}s` : undefined,
              }}
            >
              {stage ? num[k] : '?'}
            </div>
          ))}
        </div>
        {stage === 1 && (
          <div style={{ fontSize: 16, animation: 'tt-popin .4s .8s both' }}>
            {o.winners?.length
              ? t.lotteryWin(
                  o.winners.map((w) => seats[w]!.name).join(', '),
                  `฿${o.amount!.toLocaleString()}`,
                )
              : t.lotteryNone}
          </div>
        )}
      </div>
    );
  }
  if (o.kind === 'festival') {
    const f = o.festival as keyof typeof t.festivals;
    return (
      <div className="tt-ov" style={{ background: 'rgba(20,6,3,.55)' }}>
        <div style={{ fontSize: 60, animation: 'tt-popin .5s cubic-bezier(.3,1.7,.5,1) both' }}>
          {t.festivals[f].icon}
        </div>
        <div style={{ fontSize: 24, color: '#fde68a' }}>{t.festivals[f].name}</div>
        <div style={{ fontSize: 14 }}>{t.festivals[f].text}</div>
        <div className="tt-confetti">
          {Array.from({ length: 30 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 41) % 100}%`,
                background: f === 'songkran' ? '#7dd3fc' : f === 'angpao' ? '#ef4444' : '#fde047',
                borderRadius: f === 'songkran' ? '50%' : 2,
                animationDelay: `${(i % 8) * 0.1}s`,
              }}
            />
          ))}
        </div>
      </div>
    );
  }
  if (o.kind === 'landmark' && o.tile !== undefined) {
    const tl = TILES[o.tile]!;
    return (
      <div className="tt-ov" style={{ background: 'rgba(20,6,3,.5)' }}>
        <div className="tt-rays" />
        <div style={{ fontSize: 72, animation: 'tt-rise-in .7s cubic-bezier(.3,1.6,.5,1) both', zIndex: 1 }}>
          🏯
        </div>
        <div
          style={{
            fontSize: 26,
            color: '#fde047',
            textShadow: '0 0 16px #f59e0b, 0 3px 0 #7c2d12',
            zIndex: 1,
          }}
        >
          {t.landmark}!
        </div>
        <div style={{ fontSize: 15, zIndex: 1 }}>
          {seats[o.who!]!.name} · {tl.kind === 'prop' ? (ctx.locale === 'th' ? tl.th : tl.en) : ''}
        </div>
        <div className="tt-confetti">
          {Array.from({ length: 36 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 29) % 100}%`,
                background: ['#fde047', '#fbbf24', '#fff7cc'][i % 3],
                borderRadius: i % 2 ? '50%' : 2,
                animationDelay: `${(i % 9) * 0.08}s`,
              }}
            />
          ))}
        </div>
      </div>
    );
  }
  if (o.kind === 'season' && o.season) {
    return (
      <div className="tt-ov" style={{ background: 'rgba(20,6,3,.45)' }}>
        <div style={{ fontSize: 56, animation: 'tt-popin .5s cubic-bezier(.3,1.7,.5,1) both' }}>
          {SEASONS[o.season].icon}
        </div>
        <div style={{ fontSize: 22, color: '#bae6fd' }}>{t.seasonNow(t.seasons[o.season])}</div>
        <div style={{ fontSize: 14 }}>
          {t.seasonBoom(SEASONS[o.season].boom.map((r) => t.regions[r]).join(' · '))}
        </div>
      </div>
    );
  }
  return (
    <div className="tt-ov">
      <div
        style={{
          fontSize: 64,
          fontWeight: 800,
          color: '#f87171',
          textShadow: '0 4px 0 #450a0a',
          animation: 'tt-popin .5s cubic-bezier(.3,1.7,.5,1) both',
        }}
      >
        {t.bankrupt}
      </div>
      <div style={{ fontSize: 16 }}>{seats[o.who!]!.name} 😭</div>
    </div>
  );
}

function Die({ n }: { n: number }) {
  const P: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [
      [0, 0],
      [2, 2],
    ],
    3: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    4: [
      [0, 0],
      [2, 0],
      [0, 2],
      [2, 2],
    ],
    5: [
      [0, 0],
      [2, 0],
      [1, 1],
      [0, 2],
      [2, 2],
    ],
    6: [
      [0, 0],
      [2, 0],
      [0, 1],
      [2, 1],
      [0, 2],
      [2, 2],
    ],
  };
  return (
    <div className="tt-die">
      {(P[n] ?? []).map(([x, y], i) => (
        <b
          key={i}
          style={{ left: 3.5 + x * 7.5, top: 3.5 + y * 7.5, background: n === 1 ? '#dc2626' : '#1c0a03' }}
        />
      ))}
    </div>
  );
}

const CSS = `
.tt-clouds { position: absolute; inset: 0; opacity: .14; pointer-events: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='60'%3E%3Cpath d='M10 40 q8-14 20-6 q4-12 16-8 q10-10 20 2 q12-2 12 10 q-6 8-16 4 q-8 8-18 2 q-10 6-18-2 q-12 6-16-2z' fill='none' stroke='%23fbbf24' stroke-width='1.6'/%3E%3C/svg%3E"); }
.tt-pc { position: relative; display: flex; gap: 6px; align-items: center; padding: 5px 6px; border-radius: 11px; background: linear-gradient(180deg, rgba(60,14,6,.92), rgba(30,8,4,.92)); border: 1.5px solid rgba(251,191,36,.35); transition: all 200ms; }
.tt-pc.on { border-color: #fbbf24; background: linear-gradient(135deg, rgba(180,83,9,.75), rgba(60,14,6,.95)); box-shadow: 0 0 14px rgba(251,191,36,.5); }
.tt-ribbon { position: absolute; right: 6px; top: -8px; font-size: 9px; padding: 0 6px; border-radius: 4px; background: linear-gradient(#fde68a, #f59e0b); color: #7c2d12; font-weight: 700; border: 1px solid #7c2d12; }
.tt-badge { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: 16px; flex-shrink: 0; position: relative;
  background: radial-gradient(circle at 32% 28%, #fff 0 8%, var(--c) 42%, color-mix(in srgb, var(--c) 55%, #000) 100%); box-shadow: 0 0 0 2px #fbbf24, 0 0 0 3.5px #1c0a03, 0 3px 6px rgba(0,0,0,.5); }
.tt-coin-s { width: 10px; height: 10px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff7d6, #fbbf24 50%, #b45309); border: 1px solid #7c2d12; display: inline-block; }
.tt-log { margin-top: auto; padding: 5px 7px; border-radius: 9px; background: rgba(20,6,3,.7); border: 1px solid rgba(251,191,36,.2); font-size: 10px; line-height: 1.5; color: #fde68a; min-height: 44px; overflow: hidden; }
.tt-pill { flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px; padding: 3px 7px; border-radius: 10px; background: linear-gradient(180deg, rgba(60,14,6,.92), rgba(30,8,4,.92)); border: 1.5px solid; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-deed { border-radius: 9px; background: linear-gradient(#fffaf0, #f6dfb4); color: #431407; border: 2px solid #b45309; box-shadow: 0 0 0 2px #fde68a, 0 6px 12px rgba(0,0,0,.45); overflow: hidden; font-size: 10px; flex-shrink: 1; min-height: 0; line-height: 1.35; }
.tt-deed-head { display: flex; align-items: center; gap: 6px; padding: 4px 7px; color: #fff; border-bottom: 2px solid #fde68a; }
.tt-row { display: flex; justify-content: space-between; padding: 1px 7px; }
.tt-row:last-child { padding-bottom: 4px; }
.tt-die { width: 30px; height: 30px; border-radius: 9px; background: linear-gradient(145deg,#fff,#e5e7eb); border: 2.5px solid #1c0a03; position: relative; transform: rotateX(18deg); box-shadow: 0 5px 0 #9ca3af, 0 7px 10px rgba(0,0,0,.5); }
.tt-die b { position: absolute; width: 5px; height: 5px; border-radius: 50%; }
.tt-btn { position: relative; font-family: Mitr, Kanit, sans-serif; font-size: 15px; font-weight: 600; padding: 7px 6px; border-radius: 12px; border: 2.5px solid #1c0a03; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.35); box-shadow: 0 4px 0 #1c0a03, inset 0 0 0 1.5px rgba(253,230,138,.7); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; touch-action: manipulation; cursor: pointer; }
.tt-btn.tt-sm { font-size: 13px; padding: 4px 3px; border-radius: 10px; box-shadow: 0 3px 0 #1c0a03, inset 0 0 0 1.5px rgba(253,230,138,.7); }
.tt-btn.tt-sm small { font-size: 10px; }
@media (max-height: 400px) {
  .tt-deed { font-size: 9px; line-height: 1.25; }
  .tt-opt { display: none; }
  .tt-deed-head { padding: 2px 6px; }
  .tt-btn { font-size: 13px; padding: 5px 5px; }
}
.tt-btn small { display: block; font-size: 9.5px; font-weight: 400; opacity: .9; }
.tt-toast { position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); padding: 4px 12px; border-radius: 14px; font-size: 12.5px; background: rgba(20,6,3,.9); border: 1.5px solid; white-space: nowrap; max-width: 60%; overflow: hidden; text-overflow: ellipsis; z-index: 4; animation: tt-toast 2.4s ease both; pointer-events: none; }
.tt-ov { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: rgba(20,6,3,.72); z-index: 6; pointer-events: none; text-align: center; }
.tt-card { padding: 14px 22px; border-radius: 14px; background: linear-gradient(#fffaf0, #f6dfb4); color: #431407; border: 3px solid #b45309; box-shadow: 0 0 0 3px #fde68a, 0 10px 24px rgba(0,0,0,.5); animation: tt-flip .5s ease-out both; max-width: 70%; }
.tt-ball { width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; font-size: 48px; font-weight: 700; color: #7c2d12; background: radial-gradient(circle at 35% 30%, #fff, #fde047 45%, #ca8a04); border: 4px solid #7c2d12; box-shadow: 0 0 26px #fde047; }
.tt-duel { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 130px 1fr; background: rgba(20,6,3,.85); z-index: 7; }
.tt-half { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; touch-action: none; user-select: none; }
.tt-tapzone { width: 86%; height: 56%; border-radius: 22px; display: grid; place-items: center; font-size: 28px; font-weight: 700; border: 3px solid; box-shadow: inset 0 0 0 2px rgba(253,230,138,.4); }
.tt-bar { width: 86%; height: 12px; border-radius: 6px; background: rgba(255,255,255,.12); overflow: hidden; border: 1.5px solid #1c0a03; }
.tt-bar i { display: block; height: 100%; transition: width 120ms; }
.tt-count { width: 56px; height: 56px; border-radius: 50%; border: 4px solid #fde68a; display: grid; place-items: center; font-size: 30px; font-weight: 700; background: #7c2d12; box-shadow: 0 0 14px #f59e0b; }
.tt-win { position: absolute; left: 50%; top: 50%; padding: 16px 26px; border-radius: 20px; background: linear-gradient(180deg, #4a1206, #1e0804); border: 3px solid #fbbf24; box-shadow: 0 0 40px rgba(251,191,36,.6); z-index: 8; display: flex; flex-direction: column; gap: 6px; animation: tt-winin .6s cubic-bezier(.3,1.6,.5,1) both; overflow: visible; }
.tt-confetti { position: absolute; inset: -40vh -40vw; pointer-events: none; overflow: hidden; }
.tt-confetti span { position: absolute; top: -10px; width: 8px; height: 12px; animation: tt-fall 2.4s ease-in both; }
@keyframes tt-roll { 0% { transform: rotate(-200deg) scale(.6) } 70% { transform: rotate(15deg) scale(1.1) } 100% { transform: none } }
@keyframes tt-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.04) } }
@keyframes tt-toast { 0% { opacity: 0; transform: translate(-50%, 10px) } 10%, 80% { opacity: 1; transform: translate(-50%, 0) } 100% { opacity: 0 } }
@keyframes tt-shake { 0%, 100% { transform: rotate(-12deg) } 50% { transform: rotate(12deg) } }
@keyframes tt-flip { 0% { transform: rotateY(90deg) scale(.6) } 100% { transform: none } }
@keyframes tt-spinball { 0% { transform: rotate(0) } 100% { transform: rotate(360deg) } }
@keyframes tt-popin { 0% { transform: scale(0); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
@keyframes tt-winin { 0% { transform: translate(-50%, -50%) scale(.3); opacity: 0 } 100% { transform: translate(-50%, -50%) scale(1); opacity: 1 } }
.tt-rays { position: absolute; left: 50%; top: 50%; width: 520px; height: 520px; margin: -300px 0 0 -260px; border-radius: 50%; background: repeating-conic-gradient(rgba(253,224,71,.35) 0 10deg, transparent 10deg 24deg); animation: tt-spin-r 6s linear infinite; mask: radial-gradient(circle, #000 20%, transparent 65%); -webkit-mask: radial-gradient(circle, #000 20%, transparent 65%); }
.tt-goto { display: flex; align-items: center; justify-content: center; gap: 5px; padding: 3px 8px; border-radius: 12px; border: 2px solid; background: rgba(20,6,3,.85); font-size: 12.5px; white-space: nowrap; animation: tt-popin .35s cubic-bezier(.3,1.7,.5,1) both; }
.tt-sum { display: grid; place-items: center; min-width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff7d6, #fbbf24 55%, #b45309); color: #7c2d12; font-size: 13px; border: 1.5px solid #1c0a03; }
.tt-lm-btn { animation: tt-pulse 1s ease-in-out infinite; box-shadow: 0 4px 0 #1c0a03, 0 0 14px #fde047, inset 0 0 0 1.5px rgba(255,255,255,.8); }
@keyframes tt-spin-r { to { transform: rotate(360deg) } }
@keyframes tt-rise-in { 0% { transform: translateY(60px) scale(.3); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes tt-fall { 0% { transform: translateY(0) rotate(0) } 100% { transform: translateY(120vh) rotate(720deg) } }
`;
