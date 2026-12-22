// @vitest-environment jsdom
/**
 * Multiplayer playthroughs: every real game, in every multiplayer mode, with 2 players
 * (3 where a game needs it), played from start to the results by a "monkey" that taps
 * random buttons and spots on the play area. It checks that:
 *  - the game reaches the end (onFinish),
 *  - every player gets a turn (handoffs reach player 2),
 *  - nothing throws.
 * Catches bugs like "player 2's run ends instantly and jumps to the results".
 * Runs on a simulated clock; no browser needed.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameManifest, GameResult, Mode, SessionPlayer } from '@/core/game/contract';
import { GameController, type FrameScheduler } from '@/core/game/controller';
import { createRng } from '@/core/services';
import { SONGS } from '@/games/_shared/songs';
import { manifests } from '@/games';

const W = 375;
const H = 700;

beforeAll(() => {
  // A phone-sized layout for every element (jsdom has no layout engine).
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => W });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => H });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => W });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => H });
  Element.prototype.getBoundingClientRect = function () {
    return {
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: W,
      bottom: H,
      width: W,
      height: H,
      toJSON: () => ({}),
    } as DOMRect;
  };
  // Canvas: a 2D context that accepts every call.
  const ctx2d = new Proxy(
    {},
    {
      get: (_t, prop) =>
        prop === 'measureText'
          ? () => ({ width: 10 })
          : prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern'
            ? () => ({ addColorStop: () => {} })
            : prop === 'getImageData'
              ? () => ({ data: new Uint8ClampedArray(4) })
              : () => {},
      set: () => true,
    },
  );
  HTMLCanvasElement.prototype.getContext = (() => ctx2d) as unknown as HTMLCanvasElement['getContext'];
  HTMLCanvasElement.prototype.toDataURL = () => '';
  window.matchMedia = ((q: string) => ({
    matches: q.includes('portrait'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  document.elementFromPoint = () => null;
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => {};
  HTMLMediaElement.prototype.load = () => {};
  // Network: iTunes previews and lyrics answer instantly.
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('itunes.apple.com/lookup')) {
      const ids = new URL(url).searchParams.get('id')!.split(',').map(Number);
      return new Response(
        JSON.stringify({
          results: ids.map((trackId) => ({
            trackId,
            previewUrl: `https://x/${trackId}.m4a`,
            artworkUrl100: '',
          })),
        }),
      );
    }
    if (url.includes('lrclib.net')) {
      const title = new URL(url).searchParams.get('track_name') ?? '';
      return new Response(JSON.stringify([{ trackName: title, artistName: 'x', plainLyrics: 'la la la' }]));
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
});

function scheduler() {
  let queue = new Map<number, (t: number) => void>();
  let next = 1;
  let time = 0;
  const s: FrameScheduler = {
    request: (cb) => {
      queue.set(next, cb);
      return next++;
    },
    cancel: (h) => void queue.delete(h),
  };
  return {
    s,
    /** Advance one frame; returns whether the game loop was running. */
    frame(dt: number) {
      time += dt;
      const q = queue;
      queue = new Map();
      q.forEach((cb) => cb(time));
      return q.size > 0;
    },
  };
}

const COLORS = ['#ff4d8d', '#3a86ff', '#2ec27e', '#ffc93c'];
const makePlayers = (n: number): SessionPlayer[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `P${i + 1}`,
    avatarId: 'blob',
    color: { hex: COLORS[i]!, onHex: '#fff', shape: 'circle' },
  }));

/** Buttons that would end the session early instead of playing it. */
const QUIT = /ออกจากเกม|จบเกม|จบทัวร์|End game|Exit|ไม่รู้จักเพลงนี้/;

const flush = () => new Promise((r) => setTimeout(r, 0));

interface Outcome {
  finished: GameResult | null;
  handoffs: string[];
  /** Game time of each handoff (the start of a player's turn). */
  handoffAt: number[];
  turns: string[];
  gameMs: number;
  errors: unknown[];
}

async function playthrough(
  game: GameManifest,
  mode: Mode,
  playerCount: number,
  maxGameMs: number,
): Promise<Outcome> {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const frames = scheduler();
  const out: Outcome = { finished: null, handoffs: [], handoffAt: [], turns: [], gameMs: 0, errors: [] };
  const settings = Object.fromEntries((game.settings ?? []).map((s) => [s.id, s.options[0]!.value]));
  const controller = new GameController({
    manifest: game,
    host,
    session: { players: makePlayers(playerCount), mode, settings, modifiers: [], seed: 42 },
    locale: 'th',
    getOrientation: () => game.orientations[0]!,
    scheduler: frames.s,
    onFinish: (r) => (out.finished = r),
    onHandoff: async (p) => {
      out.handoffs.push(p.id);
      out.handoffAt.push(out.gameMs);
    },
    onTurn: (id) => out.turns.push(id),
    onState: (s, info) => s === 'error' && out.errors.push(info.error),
  });
  await controller.load();
  controller.start();
  const rng = createRng(7);
  const DT = 50;
  let sinceAct = 0;
  for (let step = 0; out.gameMs < maxGameMs && !out.finished && out.errors.length === 0; step++) {
    if (frames.frame(DT)) out.gameMs += DT;
    sinceAct += DT;
    if (sinceAct >= 250 || step % 5 === 0) {
      sinceAct = 0;
      await flush();
      const buttons = [...host.querySelectorAll('button')].filter(
        (b) => !(b as HTMLButtonElement).disabled && !QUIT.test(b.textContent ?? ''),
      );
      const spots = [...host.querySelectorAll('canvas, div')];
      if (buttons.length && rng.chance(0.75)) {
        const b = rng.pick(buttons);
        b.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 180, clientY: 350 }));
        b.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 180, clientY: 350 }));
        b.click();
      } else if (spots.length) {
        const el = rng.pick(spots);
        const o = { bubbles: true, clientX: rng.int(20, W - 20), clientY: rng.int(80, H - 40) };
        el.dispatchEvent(new MouseEvent('pointerdown', o));
        el.dispatchEvent(new MouseEvent('pointermove', o));
        el.dispatchEvent(new MouseEvent('pointerup', o));
        el.dispatchEvent(new MouseEvent('click', o));
      }
      await flush();
    }
  }
  controller.dispose();
  await flush();
  host.remove();
  return out;
}

/**
 * Games where each player takes a timed run in turn: the whole session must last about
 * players × run time (catches a later player's run ending the moment it starts).
 */
const TIMED_RUNS = new Set([
  'aim-panic',
  'clickageddon',
  'fast-cashier',
  'logic-trap',
  'number-mayhem',
  'rage-quit',
  'word-scramble',
]);

/** Pass & play games where the whole group plays together around one phone. */
const ALL_AT_ONCE = new Set(['song-snap', 'baccarat']);

const MULTI: Mode[] = ['passAndPlay', 'sameScreen', 'hybrid'];
const cases = manifests
  .filter((g) => !g.dev)
  .flatMap((g) =>
    MULTI.filter((m) => g.modes[m]).map((m) => ({
      game: g,
      mode: m,
      players: Math.max(2, g.modes[m]!.minPlayers),
    })),
  );

afterEach(() => {
  document.body.replaceChildren();
});

describe('multiplayer playthroughs (2+ players, start to results)', () => {
  it('covers every multiplayer game', () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
    expect(SONGS.length).toBeGreaterThan(100);
  });

  for (const c of cases) {
    it(`${c.game.id} · ${c.mode} · ${c.players} players`, { timeout: 120_000 }, async () => {
      const r = await playthrough(c.game, c.mode, c.players, 30 * 60_000);
      expect(r.errors, String(r.errors[0])).toEqual([]);
      expect(r.finished, `not finished after ${Math.round(r.gameMs / 1000)} s of game time`).not.toBeNull();
      expect(r.finished!.rankings).toHaveLength(c.players);
      if (TIMED_RUNS.has(c.game.id)) {
        // Each player's turn runs from their handoff to the next one (or the end).
        const runMs = Number(c.game.settings!.find((x) => x.id === 'time')!.options[0]!.value) * 1000;
        const starts = r.handoffAt;
        if (c.mode === 'sameScreen') {
          // Everyone runs at once, with no handoffs: the session lasts one full run.
          expect(r.gameMs, 'the shared run was cut short').toBeGreaterThanOrEqual(runMs);
        } else {
          const runs = starts.map((t, i) => (starts[i + 1] ?? r.gameMs) - t);
          expect(runs.length, 'every player should get a run').toBeGreaterThanOrEqual(c.players - 1);
          for (const ms of runs)
            expect(ms, "a player's run was cut short").toBeGreaterThanOrEqual(runMs * 0.3);
        }
      }
      // Everyone-at-once games keep the phone in the middle: no handoffs to check.
      if (c.mode !== 'sameScreen' && !ALL_AT_ONCE.has(c.game.id)) {
        // Pass & play / hybrid: the phone must reach player 2 at some point.
        const reached = new Set([...r.handoffs, ...r.turns]);
        expect([...reached], 'player 2 never got a turn').toContain('p2');
      }
    });
  }
});

describe('song snap: answers are revealed before anyone gets points', () => {
  it('shows no player buttons until the reveal, then asks who got it', async () => {
    const game = manifests.find((g) => g.id === 'song-snap')!;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const frames = scheduler();
    const controller = new GameController({
      manifest: game,
      host,
      session: {
        players: makePlayers(2),
        mode: 'passAndPlay',
        settings: { songs: 'mix', count: '10' },
        modifiers: [],
        seed: 3,
      },
      locale: 'th',
      getOrientation: () => 'portrait',
      scheduler: frames.s,
    });
    await controller.load();
    controller.start();
    const tick = async (n = 10) => {
      for (let i = 0; i < n; i++) frames.frame(50);
      await flush();
      await flush();
    };
    const button = (text: string) =>
      [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
    for (let i = 0; i < 40 && !button('พร้อม!'); i++) await tick(5); // previews load first
    button('พร้อม!')!.click();
    await tick();
    expect(button('P1'), 'player buttons must not show before the reveal').toBeUndefined();
    button('เฉลย')!.click();
    await tick();
    expect(host.textContent).toMatch(/ใครตอบถูก/);
    expect(button('P1')).toBeDefined();
    expect(button('ไม่มีใครตอบถูก')).toBeDefined();
    button('P2')!.click();
    await tick();
    expect(host.textContent).toMatch(/P2 \+3 แต้ม/);
    controller.dispose();
  });
});

describe('lyric guess: the DJ sees the lyrics', () => {
  it('loads lyrics for the secret song on the DJ screen', async () => {
    const game = manifests.find((g) => g.id === 'lyric-guess')!;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const frames = scheduler();
    const controller = new GameController({
      manifest: game,
      host,
      session: { players: makePlayers(2), mode: 'passAndPlay', settings: {}, modifiers: [], seed: 5 },
      locale: 'th',
      getOrientation: () => 'portrait',
      scheduler: frames.s,
      onHandoff: async () => {},
    });
    await controller.load();
    controller.start();
    for (let i = 0; i < 40 && !host.textContent?.includes('la la la'); i++) {
      for (let f = 0; f < 5; f++) frames.frame(50);
      await flush();
    }
    expect(host.textContent).toContain('ท่อนที่ต้องพูด (ดีเจดูคนเดียว)');
    expect(host.textContent).toContain('la la la');
    controller.dispose();
  });
});
