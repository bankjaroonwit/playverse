import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GameAppProps } from '../_shared/react';
import { useLatest } from '../_shared/hooks';
import { IDLE_LOOK, drawBallArt } from './art';
import { BALLS, BALL_IDS, ROLES, type BallId } from './balls';
import {
  CPU,
  HEARTS,
  ROUNDS_PER_TURN,
  bracketResult,
  draftOptions,
  newBracket,
  nextMatch,
  recordWin,
  type Bracket,
} from './bracket';
import { ArenaView, HAZARD_COLOR, toArena, type AimState } from './render';
import { sfx, type Sfx } from './sfx';
import { SIDE_COLORS, THEME } from './theme';
import {
  ARENA,
  Battle,
  CHEER_COOLDOWN,
  HATCH_S,
  HAZARD_KINDS,
  SUDDEN_S,
  type BattleEvent,
  type Fighter,
} from './sim';

const T = {
  th: {
    turn: (n: number) => `ตาที่ ${n}`,
    turnRound: (turn: number, round: number) => `ตา ${turn} · รอบ ${round}/${ROUNDS_PER_TURN}`,
    reroll: '🎲 สุ่มใหม่',
    rerollHint: 'สุ่ม 3 ลูกใหม่ได้ตาละ 1 ครั้ง',
    free: '⭐ เลือกอิสระ',
    freeHint: 'เลือกลูกไหนก็ได้ในเกม ตาละ 1 ครั้ง',
    freeTitle: (name: string) => `${name} เลือกอิสระ`,
    back: 'กลับ',
    confirmFree: (ball: string) => `⭐ เลือก ${ball}`,
    heartLost: (name: string, left: number) => (left > 0 ? `${name} เสีย 1 หัวใจ` : `${name} หัวใจหมด ตกรอบ!`),
    nextRound: 'รอบต่อไป',
    nextTurn: 'ตาต่อไป',
    steps: ['เลือกลูก', 'เล็ง', 'สู้!'],
    pick: (name: string) => `${name} เลือกลูกบอล`,
    pickHint: 'แตะการ์ดเพื่อดู แล้วกดยืนยัน',
    confirm: (ball: string) => `เลือก ${ball}`,
    tapCard: 'แตะการ์ดก่อน',
    cpu: 'คอม',
    stats: { speed: 'ความเร็ว' },
    vs: 'VS',
    aimHint: 'ลากนิ้วในครึ่งสนามของคุณเพื่อเล็ง แล้วกดพร้อม',
    ready: 'พร้อม!',
    waiting: 'รอเพื่อน…',
    autoIn: (s: number) => `ปล่อยเองใน ${s}`,
    cheer: 'แตะครึ่งสนามของคุณเพื่อดันลูก',
    hotIn: (s: number) => `🔥 สนามร้อนใน ${s} วิ`,
    hot: '🔥 สนามร้อน! เสียเลือดทุกวินาที',
    wins: (name: string) => `${name} ชนะ!`,
    time: 'เวลา',
    damage: 'ดาเมจที่ทำ',
    next: 'ไฟต์ต่อไป',
    finalResult: 'ดูผล',
    champion: (name: string) => `${name} แชมป์!`,
    results: 'ดูอันดับ',
    bye: (name: string) => `${name} ได้บาย พักตานี้`,
    upNext: (a: string, b: string) => `${a} ปะทะ ${b}`,
    callUp: (foe: string, bottom: boolean) => `ไฟต์ต่อไปเจอ ${foe} · คุณอยู่ฝั่ง${bottom ? 'ล่าง' : 'บน'}ของจอ`,
    status: {
      frozen: '❄️ แข็ง',
      stun: '💫 มึน',
      hide: '🛡️ หลบในกระดอง',
      trap: '🫧 ติดฟอง',
      heat: (n: number) => `🔥 ร้อน ${n}/5`,
      shell: '🥥 มีเปลือก',
      lives: (n: number) => `❤️ เหลือ ${n} ชีวิต`,
      egg: (s: number) => `🥚 ฟักใน ${s}`,
      dino: '🦖 ไดโน!',
      mask: (used: boolean) => (used ? '🎭 ใช้แล้ว' : '🎭 พร้อมสลับ'),
      steals: (n: number) => `🦝 ขโมย ${n}/5`,
      beats: (n: number) => `🥁 ${'♪'.repeat(n)}`,
      foresight: '👁️ พร้อมหลบ',
      stance: '⚔️ ตั้งท่า',
      charging: '🌊 ชาร์จพลัง',
      shielded: '🛡️ บาเรีย',
      webbed: '🕸️ ติดใย',
      silenced: '🤐 ใบ้',
      airborne: '🦘 ลอยอยู่',
      hasty: '🍄 วิ่งเร็ว',
      face: (n: number) => `🎲 ${n}`,
      aiming: '🎯 เล็งอยู่',
      body: (n: number) => `🐍 ยาว ${n}`,
      burst: '🍉 แตกแล้ว',
    },
    hazard: {
      vortex: 'หลุมดำโผล่!',
      lightning: 'พายุฟ้าผ่า!',
      ice: 'พื้นน้ำแข็ง!',
      mushroom: 'เห็ดวิเศษ!',
    },
    boon: { heal: '❤️ +15', haste: '💨 เร็วขึ้น!', shield: '✨ อมตะ!' },
  },
  en: {
    turn: (n: number) => `Turn ${n}`,
    turnRound: (turn: number, round: number) => `Turn ${turn} · Round ${round}/${ROUNDS_PER_TURN}`,
    reroll: '🎲 Reroll',
    rerollHint: 'Draw three new balls, once per turn',
    free: '⭐ Free pick',
    freeHint: 'Pick any ball in the game, once per turn',
    freeTitle: (name: string) => `${name}: free pick`,
    back: 'Back',
    confirmFree: (ball: string) => `⭐ Pick ${ball}`,
    heartLost: (name: string, left: number) =>
      left > 0 ? `${name} loses a heart` : `${name} is out of hearts!`,
    nextRound: 'Next round',
    nextTurn: 'Next turn',
    steps: ['Pick', 'Aim', 'Fight!'],
    pick: (name: string) => `${name}, pick a ball`,
    pickHint: 'Tap a card to look, then confirm',
    confirm: (ball: string) => `Pick ${ball}`,
    tapCard: 'Tap a card',
    cpu: 'CPU',
    stats: { speed: 'Speed' },
    vs: 'VS',
    aimHint: 'Drag in your half to aim, then press Ready',
    ready: 'Ready!',
    waiting: 'Waiting…',
    autoIn: (s: number) => `Auto launch in ${s}`,
    cheer: 'Tap your half to push your ball',
    hotIn: (s: number) => `🔥 Arena heats up in ${s}s`,
    hot: '🔥 Hot arena! Losing HP every second',
    wins: (name: string) => `${name} wins!`,
    time: 'Time',
    damage: 'Damage dealt',
    next: 'Next fight',
    finalResult: 'See result',
    champion: (name: string) => `${name} is the champion!`,
    results: 'See rankings',
    bye: (name: string) => `${name} sits this turn out`,
    upNext: (a: string, b: string) => `${a} vs ${b}`,
    callUp: (foe: string, bottom: boolean) =>
      `Next fight: against ${foe} · you take the ${bottom ? 'bottom' : 'top'} half`,
    status: {
      frozen: '❄️ Frozen',
      stun: '💫 Stunned',
      hide: '🛡️ In shell',
      trap: '🫧 Bubbled',
      heat: (n: number) => `🔥 Heat ${n}/5`,
      shell: '🥥 Shell up',
      lives: (n: number) => `❤️ ${n} lives left`,
      egg: (s: number) => `🥚 Hatches in ${s}`,
      dino: '🦖 Dino!',
      mask: (used: boolean) => (used ? '🎭 Used' : '🎭 Swap ready'),
      steals: (n: number) => `🦝 Stolen ${n}/5`,
      beats: (n: number) => `🥁 ${'♪'.repeat(n)}`,
      foresight: '👁️ Foresight',
      stance: '⚔️ Stance',
      charging: '🌊 Charging',
      shielded: '🛡️ Barrier',
      webbed: '🕸️ Webbed',
      silenced: '🤐 Silenced',
      airborne: '🦘 Airborne',
      hasty: '🍄 Speedy',
      face: (n: number) => `🎲 ${n}`,
      aiming: '🎯 Aiming',
      body: (n: number) => `🐍 Length ${n}`,
      burst: '🍉 Burst',
    },
    hazard: {
      vortex: 'VORTEX!',
      lightning: 'LIGHTNING!',
      ice: 'ICE RINK!',
      mushroom: 'MAGIC MUSHROOM!',
    },
    boon: { heal: '❤️ +15', haste: '💨 Speed up!', shield: '✨ Invincible!' },
  },
} as const;
type Text = (typeof T)[keyof typeof T];

const INK = THEME.ink;
const VS_MS = 1800;
const KO_DELAY_MS = 1400;
const AIM_LIMIT_MS = 15000;
const COUNTDOWN_MS = 2400;

const CSS = `
@keyframes bc-pop { 0% { transform: scale(.6); opacity: 0 } 70% { transform: scale(1.06); opacity: 1 } 100% { transform: none } }
@keyframes bc-up { 0% { transform: translateY(18px); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes bc-in-l { 0% { transform: translateX(-130%) rotate(-240deg) } 70% { transform: translateX(6%) rotate(12deg) } 100% { transform: none } }
@keyframes bc-in-r { 0% { transform: translateX(130%) rotate(240deg) } 70% { transform: translateX(-6%) rotate(-12deg) } 100% { transform: none } }
@keyframes bc-vs { 0%, 35% { transform: scale(0) rotate(-20deg) } 60% { transform: scale(1.4) rotate(6deg) } 100% { transform: scale(1) } }
@keyframes bc-float { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
@keyframes bc-count { 0% { transform: scale(2.2); opacity: 0 } 25% { transform: scale(1); opacity: 1 } 100% { transform: scale(.85); opacity: 0 } }
@keyframes bc-glow { 0%, 100% { box-shadow: 0 0 0 0 #ffd23f00 } 50% { box-shadow: 0 0 26px 6px #ffd23f88 } }
@keyframes bc-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.05) } }
.bc-press { transition: transform .12s ease, box-shadow .12s ease; -webkit-tap-highlight-color: transparent; }
.bc-press:active:not(:disabled) { transform: translateY(2px) scale(.98); }
`;

type Stage =
  | { kind: 'callup'; match: [string, string]; prev: string[] }
  | {
      kind: 'draft';
      match: [string, string];
      options: [BallId[], BallId[]];
      picks: [BallId | null, BallId | null];
    }
  | { kind: 'vs'; match: [string, string]; picks: [BallId, BallId] }
  | { kind: 'aim'; match: [string, string]; picks: [BallId, BallId] }
  | { kind: 'fight'; match: [string, string]; picks: [BallId, BallId] }
  | { kind: 'ko'; match: [string, string]; picks: [BallId, BallId]; winner: 0 | 1 }
  | { kind: 'done'; champion: string };

const STEP_OF: Partial<Record<Stage['kind'], number>> = { draft: 0, vs: 0, aim: 1, fight: 2, ko: 2 };

export function BallClash({ ctx, life }: GameAppProps) {
  const t = T[ctx.locale];
  const running = life.phase === 'running';
  const started = life.phase !== 'ready';

  const [bracket, setBracket] = useState<Bracket>(() =>
    newBracket(
      ctx.rng,
      ctx.players.map((p) => p.id),
    ),
  );
  const [stage, setStage] = useState<Stage>(() => openMatch(nextMatch(bracket)!, bracket));
  const [focus, setFocus] = useState<BallId | null>(null);
  const [aim, setAim] = useState<AimState>({ angles: [-Math.PI / 2, Math.PI / 2], ready: [false, false] });
  const [aimStart, setAimStart] = useState(0);
  const [launchAt, setLaunchAt] = useState<number | null>(null);
  const [fights, setFights] = useState(0);
  const [, setTick] = useState(0);
  const battle = useRef<Battle | null>(null);
  const view = useRef<ArenaView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aimRef = useRef(aim);
  /** Set the moment both are ready, so a second Ready in the same tick can't restart it. */
  const launchRef = useRef<number | null>(null);
  const koScheduled = useRef(false);

  /** Knockouts call the next pair to the screen first; series go straight to the draft. */
  function openMatch(match: [string, string], b: Bracket, prev: string[] = []): Stage {
    return b.kind === 'knockout' ? { kind: 'callup', match, prev } : draftFor(match);
  }

  function draftFor(match: [string, string]): Stage {
    const options: [BallId[], BallId[]] = [draftOptions(ctx.rng), draftOptions(ctx.rng)];
    // The computer picks in secret up front: the player only sees its ball at the VS intro.
    const cpuPick = (side: 0 | 1) => (match[side] === CPU ? ctx.rng.pick(options[side]) : null);
    return { kind: 'draft', match, options, picks: [cpuPick(0), cpuPick(1)] };
  }

  const nameOf = (id: string) => (id === CPU ? t.cpu : (ctx.players.find((p) => p.id === id)?.name ?? '?'));
  const colorOf = (id: string, side: 0 | 1) =>
    id === CPU ? '#9aa0bd' : (ctx.players.find((p) => p.id === id)?.color.hex ?? SIDE_COLORS[side]);
  const isCpu = (s: Stage, side: 0 | 1) => 'match' in s && s.match[side] === CPU;

  // --- call the next pair to the screen (knockout) ---
  useEffect(() => {
    if (stage.kind !== 'callup' || !started) return;
    let alive = true;
    // Call whoever is joining (both at the very first fight), telling each which half is theirs.
    const joining = ([0, 1] as const).filter((side) => !stage.prev.includes(stage.match[side]));
    const calls = joining.length ? joining : ([0] as const);
    void (async () => {
      for (const side of calls) {
        const foe = stage.match[side === 0 ? 1 : 0];
        await ctx.turns.handoff(stage.match[side], { message: t.callUp(nameOf(foe), side === 0) });
        if (!alive) return;
      }
      setStage(draftFor(stage.match));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per call-up
  }, [stage, started]);

  // --- draft ---
  const draftSide: 0 | 1 | null = stage.kind === 'draft' ? (stage.picks[0] ? 1 : 0) : null;

  // Once per turn each player may reroll their three options, and once take any ball (a free pick).
  const [perks, setPerks] = useState<{ turn: number; reroll: string[]; free: string[] }>({
    turn: 0,
    reroll: [],
    free: [],
  });
  const perkLeft = (kind: 'reroll' | 'free', id: string) =>
    !(perks.turn === bracket.turn && perks[kind].includes(id));
  const spendPerk = (kind: 'reroll' | 'free', id: string) =>
    setPerks((cur) => {
      const base = cur.turn === bracket.turn ? cur : { turn: bracket.turn, reroll: [], free: [] };
      return { ...base, [kind]: [...base[kind], id] };
    });

  const pick = (side: 0 | 1, ball: BallId, free = false) => {
    if (stage.kind !== 'draft' || stage.picks[side] || !running) return;
    if (free) {
      if (!perkLeft('free', stage.match[side])) return;
      spendPerk('free', stage.match[side]);
    }
    const picks: [BallId | null, BallId | null] = [...stage.picks];
    picks[side] = ball;
    setFocus(null);
    play('select');
    ctx.haptics.vibrate('light');
    if (picks[0] && picks[1]) setStage({ kind: 'vs', match: stage.match, picks: [picks[0], picks[1]] });
    else setStage({ ...stage, picks });
  };

  const reroll = (side: 0 | 1) => {
    if (stage.kind !== 'draft' || stage.picks[side] || !running) return;
    if (!perkLeft('reroll', stage.match[side])) return;
    spendPerk('reroll', stage.match[side]);
    const options: [BallId[], BallId[]] = [...stage.options];
    options[side] = draftOptions(ctx.rng, stage.options[side]);
    setFocus(null);
    play('gacha');
    ctx.haptics.vibrate('light');
    setStage({ ...stage, options });
  };

  // --- vs intro → aim (solo), or straight into the fight in random directions (2+ players) ---
  useEffect(() => {
    if (!running || stage.kind !== 'vs') return;
    sfx(ctx.audio, 'whoosh-in');
    const slam = ctx.timer.after(500, () => sfx(ctx.audio, 'impact', 1));
    const toAim = ctx.timer.after(VS_MS, () => {
      const hazards = HAZARD_KINDS.filter((k) => ctx.modifiers.includes(k));
      const b = new Battle(stage.picks[0], stage.picks[1], ctx.rng, hazards);
      battle.current = b;
      view.current = new ArenaView();
      koScheduled.current = false;
      if (!stage.match.includes(CPU)) {
        const spin = () => ctx.rng.range(0, Math.PI * 2);
        b.launch(spin(), spin());
        sfx(ctx.audio, 'go');
        ctx.haptics.vibrate('medium');
        setStage({ kind: 'fight', match: stage.match, picks: stage.picks });
        return;
      }
      const toward = (side: 0 | 1) => {
        const me = b.f[side];
        const foe = b.f[side === 0 ? 1 : 0];
        return Math.atan2(foe.y - me.y, foe.x - me.x);
      };
      const next: AimState = {
        angles: [isCpu(stage, 0) ? b.autoAim(0) : toward(0), isCpu(stage, 1) ? b.autoAim(1) : toward(1)],
        ready: [isCpu(stage, 0), isCpu(stage, 1)],
      };
      aimRef.current = next;
      launchRef.current = null;
      setAim(next);
      setAimStart(ctx.timer.now());
      setLaunchAt(null);
      setStage({ kind: 'aim', match: stage.match, picks: stage.picks });
    });
    return () => {
      slam();
      toAim();
    };
  }, [running, stage, ctx]);

  const updateAim = (next: AimState) => {
    aimRef.current = next;
    setAim(next);
    if (next.ready[0] && next.ready[1] && launchRef.current === null) {
      launchRef.current = ctx.timer.now() + COUNTDOWN_MS;
      setLaunchAt(launchRef.current);
      play('beep');
      ctx.timer.after(800, () => play('beep'));
      ctx.timer.after(1600, () => play('beep'));
    }
  };
  const setReady = (side: 0 | 1) => {
    // Read the latest aim (both players may tap Ready in the same instant).
    const cur = aimRef.current;
    if (stage.kind !== 'aim' || cur.ready[side] || !running) return;
    const ready: [boolean, boolean] = [...cur.ready];
    ready[side] = true;
    play('select');
    ctx.haptics.vibrate('light');
    updateAim({ ...cur, ready });
  };
  const updateAimRef = useLatest(updateAim);

  // Aiming has a time limit; then the countdown, then launch.
  useEffect(() => {
    if (!running || stage.kind !== 'aim') return;
    if (launchAt === null) {
      return ctx.timer.after(Math.max(0, AIM_LIMIT_MS - (ctx.timer.now() - aimStart)), () =>
        updateAimRef.current({ ...aimRef.current, ready: [true, true] }),
      );
    }
    return ctx.timer.after(Math.max(0, launchAt - ctx.timer.now()), () => {
      battle.current?.launch(aimRef.current.angles[0], aimRef.current.angles[1]);
      sfx(ctx.audio, 'go');
      ctx.haptics.vibrate('medium');
      setStage({ kind: 'fight', match: stage.match, picks: stage.picks });
    });
  }, [running, stage, launchAt, aimStart, ctx, updateAimRef]);

  const play = (name: Sfx, power?: number) => sfx(ctx.audio, name, power);
  const sounds = (events: readonly BattleEvent[]) => {
    for (const e of events) {
      switch (e.kind) {
        case 'bump':
          play('impact', Math.min(1, e.power / 110));
          break;
        case 'hit':
          if (e.src === 'blade' || e.src === 'thorns' || (e.src === 'bump' && e.by === 'cat')) play('shing');
          else if (e.src === 'boomerang') play('pop');
          else if (e.src === 'hook') play('zip');
          else if (e.src === 'bubble' || e.src === 'clone') play('pop');
          else if (e.src === 'slam') {
            play('impact', 1);
            play('crack');
          } else if (e.src === 'bump' && e.by === 'brick') play('impact', 1);
          if (e.big) ctx.haptics.vibrate('medium');
          break;
        case 'crit':
          play('crit');
          break;
        case 'wall':
          if (e.power > 55) play('wall', Math.min(1, e.power / 150));
          break;
        case 'explode':
          play('explode');
          ctx.haptics.vibrate('medium');
          break;
        case 'heal':
          if (battle.current?.f[e.side].def.id !== 'mosquito') play('heal');
          break;
        case 'shell-break':
          play('crack');
          break;
        case 'hide':
        case 'trap':
          play('pop');
          break;
        case 'shockwave':
          play('shockwave');
          break;
        case 'dash':
        case 'yank':
          play(e.kind === 'dash' ? 'whoosh' : 'zip');
          break;
        case 'stun':
          play('impact', 0.7);
          break;
        case 'freeze':
          play('freeze');
          break;
        case 'math':
          play('select');
          break;
        case 'cast':
          play(
            e.what === 'hook'
              ? 'zip'
              : e.what === 'bolt'
                ? 'twang'
                : e.what === 'bubble'
                  ? 'pop'
                  : e.what === 'boomerang'
                    ? 'whoosh'
                    : 'whoosh-in',
          );
          break;
        case 'gacha':
          play('gacha');
          break;
        case 'hatch':
          play('roar');
          ctx.haptics.vibrate('medium');
          break;
        case 'revive':
          play('revive');
          break;
        case 'cheer':
          play('cheer');
          break;
        case 'zap':
          play('zap');
          break;
        case 'polarity':
          play('whoosh-in');
          break;
        case 'phase':
          play('boo');
          break;
        case 'poison':
          play('pop');
          break;
        case 'laser':
          play('laser');
          break;
        case 'spin':
          play('whoosh');
          break;
        case 'rewind':
          play('rewind');
          break;
        case 'meteor-call':
          play('whoosh-in');
          break;
        case 'meteor':
          play('explode');
          ctx.haptics.vibrate('medium');
          break;
        case 'puff':
          play('pop');
          break;
        case 'swish':
          play('cheer');
          break;
        case 'mask':
        case 'swap':
          play('magic');
          break;
        case 'backstab':
          play('bite');
          break;
        case 'steal':
          play('coin');
          break;
        case 'echo':
          play('bell');
          break;
        case 'beat':
          play('drum');
          break;
        case 'grow':
          play('pop');
          break;
        case 'foresee':
          play('eye');
          break;
        case 'dodge':
          play('shunpo');
          ctx.haptics.vibrate('medium');
          break;
        case 'stance':
          play('select');
          break;
        case 'iai':
          play('shunpo');
          ctx.haptics.vibrate('medium');
          break;
        case 'punch':
          play('zip');
          play('impact', 1);
          break;
        case 'charge':
          play('charge');
          break;
        case 'wave':
          play('blast');
          ctx.haptics.vibrate('heavy');
          break;
        case 'barrier':
          play('shield');
          break;
        case 'web':
          play('zip');
          break;
        case 'web-snap':
          play('twang');
          break;
        case 'ink':
          play('splat');
          break;
        case 'jump':
          play('boing');
          break;
        case 'stomp':
          play('impact', 1);
          if (e.hit) play('crack');
          ctx.haptics.vibrate('medium');
          break;
        case 'reflect':
          play('twang');
          break;
        case 'sudden':
          play('alarm');
          break;
        case 'dice':
          play('gacha');
          break;
        case 'dice-hit':
          if (e.face === 1) play('boo');
          else if (e.face >= 5) play('crit');
          break;
        case 'flip':
          play('coin');
          break;
        case 'aim':
          play('beep');
          break;
        case 'snipe':
          play('blast');
          if (e.hit) {
            play('impact', 1);
            ctx.haptics.vibrate('medium');
          }
          break;
        case 'quills':
          play('shing');
          break;
        case 'tail-bite':
          play('bite');
          break;
        case 'cracker':
          play('pop');
          play('impact', e.hit ? 0.9 : 0.4);
          break;
        case 'split':
          play('splat');
          play('explode');
          ctx.haptics.vibrate('medium');
          break;
        case 'shell-block':
          play('wall');
          break;
        case 'curse':
          play('magic');
          break;
        case 'portal':
          play('shunpo');
          break;
        case 'hazard':
          play('magic');
          play('alarm');
          view.current?.announce(t.hazard[e.hazard], HAZARD_COLOR[e.hazard]);
          ctx.haptics.vibrate('medium');
          break;
        case 'strike-call':
          play('beep');
          break;
        case 'strike':
          play('zap');
          play('impact', e.hit ? 1 : 0.5);
          if (e.hit) ctx.haptics.vibrate('heavy');
          break;
        case 'boon':
          play(e.boon === 'heal' ? 'heal' : e.boon === 'shield' ? 'shield' : 'whoosh');
          view.current?.label(e.x, e.y, t.boon[e.boon], '#ffffff');
          ctx.haptics.vibrate('light');
          break;
        case 'ko':
          play('ko');
          ctx.haptics.vibrate('heavy');
          break;
        default:
          break;
      }
    }
  };
  const soundsRef = useLatest(sounds);

  // --- physics, effects and drawing every frame (aiming and fighting) ---
  useEffect(() => {
    if (!running || (stage.kind !== 'fight' && stage.kind !== 'aim')) return;
    const solo = stage.match.includes(CPU);
    let cpuCheerIn = 2;
    return ctx.onFrame((dt) => {
      const b = battle.current;
      const v = view.current;
      if (!b || !v) return;
      if (solo && b.launched && !b.over) {
        cpuCheerIn -= dt / 1000;
        if (cpuCheerIn <= 0) {
          const cpuSide = stage.match[0] === CPU ? 0 : 1;
          const at = b.cheerPoint(cpuSide);
          b.cheer(cpuSide, at.x, at.y);
          cpuCheerIn = ctx.rng.range(1.6, 3.2);
        }
      }
      // Hit-stop and the knockout slow-motion come from the view.
      b.update(dt * v.timeScale());
      const events = b.drain();
      v.feed(events, b);
      soundsRef.current(events);
      v.update(dt, b);
      const canvas = canvasRef.current;
      const g = canvas?.getContext('2d');
      if (canvas && g) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
        if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        v.draw(g, w, h, b, b.launched ? null : aimRef.current);
      }
      setTick((n) => n + 1);
      if (b.over && !koScheduled.current) {
        koScheduled.current = true;
        const winner = b.winner!;
        ctx.timer.after(KO_DELAY_MS, () =>
          setStage({ kind: 'ko', match: stage.match, picks: stage.picks, winner }),
        );
      }
    });
  }, [running, stage, ctx, soundsRef]);

  const arenaPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return toArena(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };
  const onArenaPointer = (e: React.PointerEvent<HTMLCanvasElement>, down: boolean) => {
    const b = battle.current;
    if (!running || !b) return;
    if (!down && e.buttons === 0) return;
    const p = arenaPoint(e);
    const side: 0 | 1 = p.y > ARENA.H / 2 ? 0 : 1;
    if (isCpu(stage, side)) return;
    if (stage.kind === 'aim') {
      const cur = aimRef.current;
      if (cur.ready[side] || launchAt !== null) return;
      const me = b.f[side];
      const angles: [number, number] = [...cur.angles];
      angles[side] = Math.atan2(p.y - me.y, p.x - me.x);
      updateAim({ ...cur, angles });
    } else if (stage.kind === 'fight' && down) {
      if (b.cheer(side, p.x, p.y)) ctx.haptics.vibrate('light');
    }
  };

  const advance = () => {
    if (stage.kind !== 'ko') return;
    const winnerId = stage.match[stage.winner];
    const loserId = stage.match[stage.winner === 0 ? 1 : 0];
    const next = recordWin(ctx.rng, bracket, winnerId, loserId);
    setBracket(next);
    setFights(fights + 1);
    const m = nextMatch(next);
    play('select');
    if (!m) setStage({ kind: 'done', champion: next.champion! });
    // The same pair plays on: straight to a fresh pick, no call-up.
    else if (next.round > 1) setStage(draftFor(stage.match));
    else setStage(openMatch(m, next, stage.match));
  };

  const heartsOf = (id: string) => bracket.hearts[id] ?? 0;

  // What the KO card's button leads to (the bracket still holds the round just played).
  const koNext = (() => {
    if (stage.kind !== 'ko') return t.next;
    const loser = stage.match[stage.winner === 0 ? 1 : 0];
    const out = heartsOf(loser) <= 1;
    if (out && bracket.alive.length <= 2 && bracket.queue.length <= 1) return t.finalResult;
    if (!out && bracket.round < ROUNDS_PER_TURN) return t.nextRound;
    return bracket.kind === 'series' || bracket.queue.length <= 1 ? t.nextTurn : t.next;
  })();

  const finish = () => ctx.finish(bracketResult(bracket, { fights }));

  // ---------- rendering ----------
  const b = battle.current;
  const step = STEP_OF[stage.kind];

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '46px 10px 10px',
        boxSizing: 'border-box',
        background: `linear-gradient(180deg, ${THEME.bgTop} 0%, ${THEME.bgBottom} 100%)`,
        color: '#fff',
        fontFamily: THEME.font,
        overflow: 'hidden',
      }}
    >
      <style>{CSS}</style>

      {/* Header: where we are in the bracket, and the step of this fight. */}
      {step !== undefined && 'match' in stage && (
        <div style={{ display: 'grid', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div
              style={{
                fontSize: 12,
                opacity: 0.85,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
              }}
            >
              {t.turnRound(bracket.turn, bracket.round)}
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {t.steps.map((label, i) =>
                // Only solo play has an aiming step.
                i === 1 && !stage.match.includes(CPU) ? null : (
                  <span
                    key={label}
                    style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 999,
                      whiteSpace: 'nowrap',
                      background: 'transparent',
                      color: i === step ? THEME.gold : THEME.muted,
                      boxShadow: i === step ? `inset 0 -2px 0 ${THEME.gold}` : 'none',
                      fontWeight: i === step ? 700 : 400,
                    }}
                  >
                    {label}
                  </span>
                ),
              )}
            </div>
          </div>
          {/* Hearts of the pair playing now. */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
            }}
          >
            {([0, 1] as const).map((side) => (
              <span
                key={side}
                style={{
                  gridColumn: side === 0 ? 1 : 3,
                  display: 'flex',
                  gap: 6,
                  alignItems: 'center',
                  justifyContent: side === 0 ? 'flex-end' : 'flex-start',
                  flexDirection: side === 0 ? 'row' : 'row-reverse',
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    color: SIDE_COLORS[side],
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {nameOf(stage.match[side])}
                </span>
                <Hearts n={heartsOf(stage.match[side])} />
              </span>
            ))}
            <span style={{ gridColumn: 2, gridRow: 1, color: THEME.muted, fontSize: 11 }}>{t.vs}</span>
          </div>
        </div>
      )}

      {stage.kind === 'callup' && (
        <Center>
          <div style={{ fontSize: 14, opacity: 0.7 }}>{t.turn(bracket.turn)}</div>
          <div style={{ fontFamily: THEME.font, fontSize: 26 }}>
            {t.upNext(nameOf(stage.match[0]), nameOf(stage.match[1]))}
          </div>
        </Center>
      )}

      {stage.kind === 'draft' && draftSide !== null && (
        <Draft
          key={`${bracket.turn}-${bracket.round}-${draftSide}-${stage.match.join()}`}
          t={t}
          locale={ctx.locale}
          title={t.pick(nameOf(stage.match[draftSide]))}
          color={colorOf(stage.match[draftSide], draftSide)}
          options={stage.options[draftSide]}
          cpu={isCpu(stage, draftSide)}
          focus={focus && stage.options[draftSide].includes(focus) ? focus : null}
          onFocus={setFocus}
          onPick={(id, free) => pick(draftSide, id, free)}
          canReroll={perkLeft('reroll', stage.match[draftSide])}
          onReroll={() => reroll(draftSide)}
          canFree={perkLeft('free', stage.match[draftSide])}
          freeTitle={t.freeTitle(nameOf(stage.match[draftSide]))}
          note={
            <>
              {/* Picks stay hidden until the VS screen, so nobody can counter-pick. */}
              {bracket.kind === 'knockout' && bracket.bye && <span> · {t.bye(nameOf(bracket.bye))}</span>}
            </>
          }
        />
      )}

      {stage.kind === 'vs' && (
        <Center>
          <VsBall
            id={stage.picks[1]}
            name={nameOf(stage.match[1])}
            color={SIDE_COLORS[1]}
            locale={ctx.locale}
            anim="bc-in-r"
          />
          <div
            style={{
              fontFamily: THEME.font,
              fontSize: 58,
              lineHeight: 1,
              color: THEME.gold,
              textShadow: '0 0 24px rgba(255,209,102,0.35)',
              animation: 'bc-vs .9s ease-out both',
              margin: '10px 0',
            }}
          >
            {t.vs}
          </div>
          <VsBall
            id={stage.picks[0]}
            name={nameOf(stage.match[0])}
            color={SIDE_COLORS[0]}
            locale={ctx.locale}
            anim="bc-in-l"
          />
        </Center>
      )}

      {(stage.kind === 'aim' || stage.kind === 'fight' || stage.kind === 'ko') && b && (
        <>
          <FighterBar
            t={t}
            f={b.f[1]}
            b={b}
            trail={view.current?.trail[1] ?? b.f[1].hp}
            name={nameOf(stage.match[1])}
            cpu={isCpu(stage, 1)}
            aiming={stage.kind === 'aim'}
            ready={aim.ready[1]}
            onReady={() => setReady(1)}
          />
          <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => onArenaPointer(e, true)}
              onPointerMove={(e) => onArenaPointer(e, false)}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
            />
            <Banner>
              {stage.kind === 'aim'
                ? launchAt === null
                  ? `${t.aimHint} · ${t.autoIn(Math.max(0, Math.ceil((AIM_LIMIT_MS - (ctx.timer.now() - aimStart)) / 1000)))}`
                  : null
                : b.t >= SUDDEN_S
                  ? t.hot
                  : SUDDEN_S - b.t < 10
                    ? t.hotIn(Math.ceil(SUDDEN_S - b.t))
                    : b.t < 4
                      ? t.cheer
                      : null}
            </Banner>
            {stage.kind === 'aim' && launchAt !== null && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'grid',
                  placeItems: 'center',
                  pointerEvents: 'none',
                }}
              >
                <div
                  key={Math.ceil((launchAt - ctx.timer.now()) / 800)}
                  style={{
                    fontFamily: THEME.font,
                    fontSize: 84,
                    color: THEME.gold,
                    textShadow: '0 0 24px rgba(255,209,102,0.35)',
                    animation: 'bc-count .8s ease-out both',
                  }}
                >
                  {Math.max(1, Math.ceil((launchAt - ctx.timer.now()) / 800))}
                </div>
              </div>
            )}
            {stage.kind === 'ko' && (
              <KoCard
                t={t}
                locale={ctx.locale}
                b={b}
                winner={stage.winner}
                names={[nameOf(stage.match[0]), nameOf(stage.match[1])]}
                hearts={[heartsOf(stage.match[0]), heartsOf(stage.match[1])]}
                next={koNext}
                onNext={advance}
              />
            )}
          </div>
          <FighterBar
            t={t}
            f={b.f[0]}
            b={b}
            trail={view.current?.trail[0] ?? b.f[0].hp}
            name={nameOf(stage.match[0])}
            cpu={isCpu(stage, 0)}
            aiming={stage.kind === 'aim'}
            ready={aim.ready[0]}
            onReady={() => setReady(0)}
          />
        </>
      )}

      {stage.kind === 'done' && (
        <Center>
          <div
            style={{
              ...card,
              padding: '22px 28px',
              animation: 'bc-pop .5s cubic-bezier(.3,1.5,.5,1) both, bc-glow 1.6s ease-in-out infinite .5s',
            }}
          >
            <div style={{ fontSize: 64, lineHeight: 1 }}>🏆</div>
            <div style={{ fontFamily: THEME.font, fontSize: 26, marginTop: 8 }}>
              {t.champion(nameOf(stage.champion))}
            </div>
            <button
              className="bc-press"
              onClick={finish}
              style={{
                ...primaryBtn,
                marginTop: 16,
                color: INK,
              }}
            >
              {t.results} ›
            </button>
          </div>
        </Center>
      )}
    </div>
  );
}

// ---------- pieces ----------

const card: CSSProperties = {
  background: THEME.panelStrong,
  color: THEME.text,
  borderRadius: 22,
  border: `1px solid ${THEME.line}`,
  boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
  textAlign: 'center',
};

const primaryBtn: CSSProperties = {
  padding: '12px 26px',
  borderRadius: 14,
  border: 'none',
  background: THEME.gold,
  color: THEME.ink,
  fontFamily: THEME.font,
  fontSize: 17,
  fontWeight: 600,
  cursor: 'pointer',
};

/** Hearts left out of {@link HEARTS}; `lost` makes the heart just lost pop. */
function Hearts({ n, lost = false }: { n: number; lost?: boolean }) {
  return (
    <span style={{ letterSpacing: 1, whiteSpace: 'nowrap' }}>
      {Array.from({ length: HEARTS }, (_, i) => (
        <span
          key={i}
          style={{
            opacity: i < n ? 1 : 0.28,
            filter: i < n ? 'none' : 'grayscale(1)',
            display: 'inline-block',
            animation: lost && i === n ? 'bc-pop .5s ease-out both' : undefined,
          }}
        >
          ❤️
        </span>
      ))}
    </span>
  );
}

function Center({ children }: { children: ReactNode }) {
  return (
    <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
      <div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  );
}

function Banner({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: 10,
        transform: 'translateX(-50%)',
        maxWidth: '86%',
        textAlign: 'center',
        pointerEvents: 'none',
        fontSize: 12,
        padding: '4px 10px',
        borderRadius: 999,
        background: 'rgba(0,0,0,0.3)',
        color: THEME.muted,
      }}
    >
      {children}
    </div>
  );
}

/** A ball drawn with its arena artwork, for cards and bars. */
function BallIcon({ id, size, hatched = false }: { id: BallId; size: number; hatched?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr;
    c.height = size * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    g.translate(size / 2, size / 2);
    // Balls with long reach (blades, thorns) are drawn smaller so they fit.
    const scale = id === 'dagger' ? 0.18 : id === 'durian' ? 0.28 : 0.3;
    drawBallArt(g, id, size * scale, { ...IDLE_LOOK, hatched });
  }, [id, size, hatched]);
  return <canvas ref={ref} style={{ width: size, height: size, flexShrink: 0 }} />;
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
      <span style={{ width: 52, opacity: 0.7 }}>{label}</span>
      <span style={{ flex: 1, height: 4, borderRadius: 2, background: '#ffffff14', overflow: 'hidden' }}>
        <span
          style={{
            display: 'block',
            width: `${Math.round(value * 100)}%`,
            height: '100%',
            background: color,
            borderRadius: 3,
          }}
        />
      </span>
    </div>
  );
}

const statOf = (id: BallId) => {
  const d = BALLS[id];
  return { speed: Math.min(1, d.speed / 62) };
};

function Draft({
  t,
  locale,
  title,
  color,
  options,
  cpu,
  focus,
  onFocus,
  onPick,
  canReroll,
  onReroll,
  canFree,
  freeTitle,
  note,
}: {
  t: Text;
  locale: 'th' | 'en';
  title: string;
  color: string;
  options: BallId[];
  cpu: boolean;
  focus: BallId | null;
  onFocus(id: BallId): void;
  onPick(id: BallId, free: boolean): void;
  canReroll: boolean;
  onReroll(): void;
  canFree: boolean;
  freeTitle: string;
  note: ReactNode;
}) {
  const [browsing, setBrowsing] = useState(false);
  const [freeFocus, setFreeFocus] = useState<BallId | null>(null);
  const chosen = browsing ? freeFocus : (focus ?? null);
  const perkBtn = (on: boolean): CSSProperties => ({
    ...primaryBtn,
    flex: 1,
    padding: '9px 10px',
    fontSize: 14,
    background: 'transparent',
    color: on ? THEME.text : THEME.muted,
    border: `1px solid ${THEME.line}`,
    opacity: on ? 1 : 0.45,
    whiteSpace: 'nowrap',
  });
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        minHeight: 0,
        maxWidth: 480,
        width: '100%',
        margin: '0 auto',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          key={title}
          style={{
            fontFamily: THEME.font,
            fontSize: 'clamp(20px, 6vw, 26px)',
            color,
            animation: 'bc-up .35s ease-out both',
          }}
        >
          {browsing ? freeTitle : title}
        </div>
        <div style={{ fontSize: 12, opacity: 0.65 }}>{cpu ? '' : browsing ? t.freeHint : t.pickHint}</div>
        {note && <div style={{ fontSize: 12, opacity: 0.8 }}>{note}</div>}
      </div>
      {browsing && <FreeGrid locale={locale} t={t} chosen={freeFocus} onFocus={setFreeFocus} />}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: browsing ? 'none' : 'grid',
          gridTemplateRows: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
        }}
      >
        {options.map((id, i) => {
          const b = BALLS[id];
          const role = ROLES[b.role];
          const s = statOf(id);
          const on = chosen === id;
          return (
            <button
              key={`${title}-${id}`}
              className="bc-press"
              disabled={cpu}
              onClick={() => onFocus(id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 12px',
                borderRadius: 18,
                border: `1px solid ${on ? THEME.gold : THEME.line}`,
                background: on ? 'rgba(255,209,102,0.09)' : THEME.panel,
                color: THEME.text,
                textAlign: 'left',
                fontFamily: THEME.font,
                cursor: cpu ? 'default' : 'pointer',
                animation: `bc-up .35s ease-out ${i * 70}ms both`,
                minHeight: 0,
                overflow: 'hidden',
              }}
            >
              <span
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 16,
                  background: `${b.color}26`,
                  padding: 2,
                }}
              >
                <BallIcon id={id} size={64} />
              </span>
              <span style={{ minWidth: 0, flex: 1, display: 'grid', gap: 3 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: THEME.font, fontSize: 18, lineHeight: 1.1 }}>
                    {b.name[locale]}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      padding: '1px 7px',
                      borderRadius: 999,
                      background: role.color,
                      color: '#fff',
                    }}
                  >
                    {role[locale]}
                  </span>
                </span>
                <span
                  style={{
                    fontSize: 12,
                    lineHeight: 1.3,
                    opacity: 0.85,
                    display: '-webkit-box',
                    WebkitLineClamp: on ? 4 : 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {b.ability[locale]}
                </span>
                <StatBar label={t.stats.speed} value={s.speed} color={SIDE_COLORS[1]} />
              </span>
            </button>
          );
        })}
      </div>
      {!cpu && !browsing && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="bc-press"
            disabled={!canReroll}
            onClick={onReroll}
            title={t.rerollHint}
            style={perkBtn(canReroll)}
          >
            {t.reroll} ×{canReroll ? 1 : 0}
          </button>
          <button
            className="bc-press"
            disabled={!canFree}
            onClick={() => setBrowsing(true)}
            title={t.freeHint}
            style={perkBtn(canFree)}
          >
            {t.free} ×{canFree ? 1 : 0}
          </button>
        </div>
      )}
      {!cpu && (
        <div style={{ display: 'flex', gap: 8 }}>
          {browsing && (
            <button
              className="bc-press"
              onClick={() => {
                setBrowsing(false);
                setFreeFocus(null);
              }}
              style={perkBtn(true)}
            >
              {t.back}
            </button>
          )}
          <button
            className="bc-press"
            disabled={!chosen}
            onClick={() => chosen && onPick(chosen, browsing)}
            style={{ ...primaryBtn, opacity: chosen ? 1 : 0.45, flex: browsing ? 2 : 1, minWidth: 0 }}
          >
            {chosen
              ? browsing
                ? t.confirmFree(BALLS[chosen].name[locale])
                : t.confirm(BALLS[chosen].name[locale])
              : t.tapCard}
          </button>
        </div>
      )}
    </div>
  );
}

/** Every ball in the game, for the once-per-turn free pick. */
function FreeGrid({
  t,
  locale,
  chosen,
  onFocus,
}: {
  t: Text;
  locale: 'th' | 'en';
  chosen: BallId | null;
  onFocus(id: BallId): void;
}) {
  const d = chosen ? BALLS[chosen] : null;
  const s = chosen ? statOf(chosen) : null;
  return (
    <>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))',
          alignContent: 'start',
          gap: 6,
          padding: 2,
        }}
      >
        {BALL_IDS.map((id) => {
          const on = id === chosen;
          return (
            <button
              key={id}
              className="bc-press"
              onClick={() => onFocus(id)}
              style={{
                display: 'grid',
                justifyItems: 'center',
                gap: 2,
                padding: '6px 2px',
                borderRadius: 14,
                border: `1px solid ${on ? THEME.gold : THEME.line}`,
                background: on ? 'rgba(255,209,102,0.09)' : THEME.panel,
                color: THEME.text,
                fontFamily: THEME.font,
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              <BallIcon id={id} size={44} />
              <span
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {BALLS[id].name[locale]}
              </span>
            </button>
          );
        })}
      </div>
      {d && s && (
        <div
          style={{
            borderRadius: 14,
            padding: '8px 12px',
            background: THEME.panel,
            border: `1px solid ${THEME.line}`,
            display: 'grid',
            gap: 3,
            fontSize: 12,
          }}
        >
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <b style={{ fontSize: 15 }}>{d.name[locale]}</b>
            <span
              style={{
                fontSize: 10,
                padding: '1px 7px',
                borderRadius: 999,
                background: ROLES[d.role].color,
                color: '#fff',
              }}
            >
              {ROLES[d.role][locale]}
            </span>
          </span>
          <span style={{ opacity: 0.85, lineHeight: 1.3 }}>{d.ability[locale]}</span>
          <StatBar label={t.stats.speed} value={s.speed} color={SIDE_COLORS[1]} />
        </div>
      )}
    </>
  );
}

function VsBall({
  id,
  name,
  color,
  locale,
  anim,
}: {
  id: BallId;
  name: string;
  color: string;
  locale: 'th' | 'en';
  anim: string;
}) {
  const b = BALLS[id];
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 2, animation: `${anim} .7s ease-out both` }}>
      <span
        style={{
          borderRadius: '50%',
          boxShadow: `0 0 22px ${color}44`,
          animation: 'bc-float 1.4s ease-in-out infinite .7s',
        }}
      >
        <BallIcon id={id} size={120} />
      </span>
      <div style={{ fontFamily: THEME.font, fontSize: 22, color }}>{name}</div>
      <div style={{ fontSize: 13, opacity: 0.75 }}>
        {b.name[locale]} · {ROLES[b.role][locale]}
      </div>
    </div>
  );
}

function statusOf(t: Text, f: Fighter, b: Battle): string[] {
  const s: string[] = [];
  const now = b.t;
  if (now < f.frozenUntil) s.push(t.status.frozen);
  if (now < f.stunUntil) s.push(t.status.stun);
  if (now < f.hideUntil) s.push(t.status.hide);
  if (now < f.trappedUntil) s.push(t.status.trap);
  if (f.def.id === 'chili' && f.heat > 0) s.push(t.status.heat(f.heat));
  if (f.def.id === 'coconut' && f.shell > 0) s.push(t.status.shell);
  if (f.def.id === 'cat') s.push(t.status.lives(f.lives));
  if (f.def.id === 'egg')
    s.push(f.hatched ? t.status.dino : t.status.egg(Math.max(0, Math.ceil(HATCH_S - now))));
  if (f.def.id === 'mask') s.push(t.status.mask(f.masked));
  if (f.def.id === 'raccoon' && f.steals > 0) s.push(t.status.steals(f.steals));
  if (f.def.id === 'drum' && f.beats > 0) s.push(t.status.beats(f.beats));
  if (f.def.id === 'seer' && f.foresight) s.push(t.status.foresight);
  if (f.def.id === 'samurai' && f.stance) s.push(t.status.stance);
  if (now < f.chargeUntil) s.push(t.status.charging);
  if (now < f.barrierUntil) s.push(t.status.shielded);
  if (now < f.webUntil) s.push(t.status.webbed);
  if (now < f.silenceUntil) s.push(t.status.silenced);
  if (now < f.jumpUntil) s.push(t.status.airborne);
  if (now < f.hasteUntil) s.push(t.status.hasty);
  if (f.def.id === 'dice' && f.face > 0) s.push(t.status.face(f.face));
  if (now < f.aimUntil) s.push(t.status.aiming);
  if (f.def.id === 'snake') s.push(t.status.body(f.segs));
  if (f.split) s.push(t.status.burst);
  return s;
}

function FighterBar({
  t,
  f,
  b,
  trail,
  name,
  cpu,
  aiming,
  ready,
  onReady,
}: {
  t: Text;
  f: Fighter;
  b: Battle;
  trail: number;
  name: string;
  cpu: boolean;
  aiming: boolean;
  ready: boolean;
  onReady(): void;
}) {
  const color = SIDE_COLORS[f.side];
  const pct = Math.max(0, Math.min(1, f.hp / f.maxHp));
  const trailPct = Math.max(pct, Math.min(1, trail / f.maxHp));
  const cheerReady = b.launched && b.t >= f.cheerReadyAt;
  const cheerPct = b.launched ? Math.min(1, 1 - (f.cheerReadyAt - b.t) / CHEER_COOLDOWN) : 0;
  const status = statusOf(t, f, b);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 8px',
        borderRadius: 14,
        background: THEME.panel,
        borderLeft: `3px solid ${color}`,
      }}
    >
      <BallIcon id={f.def.id} size={40} hatched={f.hatched} />
      <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 3 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 6,
            fontSize: 13,
          }}
        >
          <span
            style={{
              fontFamily: THEME.font,
              color,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {name}{' '}
            <span style={{ color: '#fff', opacity: 0.7, fontFamily: THEME.font, fontSize: 11 }}>
              {f.def.name.th === name ? '' : f.def.emoji}
            </span>
          </span>
          <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12 }}>
            <b>{Math.max(0, Math.ceil(f.hp))}</b>
            <span style={{ opacity: 0.6 }}>/{Math.round(f.maxHp)}</span>
          </span>
        </div>
        <div
          style={{
            position: 'relative',
            height: 10,
            borderRadius: 5,
            background: '#ffffff14',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              width: `${trailPct * 100}%`,
              background: '#ffffffcc',
              borderRadius: 5,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              width: `${pct * 100}%`,
              borderRadius: 5,
              background: pct > 0.5 ? THEME.hpHigh : pct > 0.25 ? THEME.hpMid : THEME.hpLow,
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 4, minHeight: 16, overflow: 'hidden', flexWrap: 'nowrap' }}>
          {status.map((s) => (
            <span
              key={s}
              style={{
                fontSize: 10,
                padding: '1px 6px',
                borderRadius: 999,
                background: '#ffffff10',
                color: THEME.muted,
                whiteSpace: 'nowrap',
              }}
            >
              {s}
            </span>
          ))}
        </div>
      </div>
      {aiming && !cpu ? (
        <button
          className="bc-press"
          onClick={onReady}
          disabled={ready}
          style={{
            padding: '8px 12px',
            borderRadius: 12,
            border: 'none',
            background: ready ? THEME.hpHigh : THEME.gold,
            color: INK,
            fontFamily: THEME.font,
            fontSize: 15,
            boxShadow: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {ready ? '✓' : t.ready}
        </button>
      ) : !cpu && b.launched ? (
        <span
          title="cheer"
          style={{
            width: 30,
            height: 30,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            fontSize: 14,
            background: cheerReady ? color : `conic-gradient(${color} ${cheerPct * 360}deg, #ffffff22 0)`,
            boxShadow: 'none',
            opacity: cheerReady ? 1 : 0.7,
          }}
        >
          👆
        </span>
      ) : null}
    </div>
  );
}

function KoCard({
  t,
  locale,
  b,
  winner,
  names,
  hearts,
  next,
  onNext,
}: {
  t: Text;
  locale: 'th' | 'en';
  b: Battle;
  winner: 0 | 1;
  names: [string, string];
  /** Hearts before this round's loss is taken off. */
  hearts: [number, number];
  next: string;
  onNext(): void;
}) {
  const w = b.f[winner];
  const loser = winner === 0 ? 1 : 0;
  const after: [number, number] = [...hearts];
  after[loser] = Math.max(0, after[loser] - 1);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        background: 'rgba(8,6,24,0.55)',
        backdropFilter: 'blur(3px)',
      }}
    >
      <div
        style={{
          ...card,
          padding: '16px 22px',
          minWidth: 240,
          animation: 'bc-pop .45s cubic-bezier(.3,1.5,.5,1) both',
        }}
      >
        <div
          style={{ display: 'grid', placeItems: 'center', animation: 'bc-float 1.4s ease-in-out infinite' }}
        >
          <BallIcon id={w.def.id} size={96} hatched={w.hatched} />
        </div>
        <div
          style={{
            fontFamily: THEME.font,
            fontSize: 26,
            color: SIDE_COLORS[winner],
          }}
        >
          {t.wins(names[winner])}
        </div>
        <div style={{ fontSize: 13, opacity: 0.7 }}>{w.def.name[locale]}</div>
        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, margin: '10px 0', fontSize: 12 }}
        >
          {([0, 1] as const).map((side) => (
            <div key={side} style={{ borderRadius: 12, padding: '6px 8px', background: '#ffffff0a' }}>
              <div
                style={{
                  fontFamily: THEME.font,
                  color: SIDE_COLORS[side],
                }}
              >
                {names[side]}
              </div>
              <div>
                {t.damage}: <b>{Math.round(b.f[side].dealt)}</b>
              </div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 14, color: THEME.hpLow, marginBottom: 4 }}>
          {t.heartLost(names[loser], after[loser])}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, fontSize: 13 }}>
          {([0, 1] as const).map((side) => (
            <span key={side} style={{ color: SIDE_COLORS[side] }}>
              <Hearts n={after[side]} lost={side === loser} />
            </span>
          ))}
        </div>
        <div style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>
          {t.time} {Math.round(b.t)} s
        </div>
        <button className="bc-press" onClick={onNext} style={{ ...primaryBtn, marginTop: 12 }}>
          {next} ›
        </button>
      </div>
    </div>
  );
}
