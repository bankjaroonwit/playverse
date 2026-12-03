/**
 * PLAYVERSE Game Contract — the only platform module a game imports types from
 * (together with @/core/services). Spec: docs/GAME_CONTRACT.md.
 */
import type { Locale, LocalizedText } from '@/core/i18n/types';
import type { InputService, ZoneHandlers, ZonePointer, ZoneRect } from '@/core/input';
import type {
  AudioService,
  Disposer,
  FrameCallback,
  HapticsService,
  SeededRng,
  TimerService,
} from '@/core/services';
import type { TurnService } from '@/core/turn';
import type { PlayerShape } from '@/ui/tokens';

export type {
  Locale,
  LocalizedText,
  InputService,
  ZoneRect,
  ZoneHandlers,
  ZonePointer,
  TurnService,
  AudioService,
  HapticsService,
};

export type Mode = 'solo' | 'passAndPlay' | 'sameScreen' | 'hybrid';
export type Orientation = 'portrait' | 'landscape';
export type Category = 'chaos' | 'party' | 'skill' | 'brain' | 'weird' | 'cards' | 'music';
export type Engine = 'dom' | 'canvas2d' | 'physics';

export const MODES: readonly Mode[] = ['solo', 'passAndPlay', 'sameScreen', 'hybrid'];
export const CATEGORIES: readonly Category[] = [
  'chaos',
  'party',
  'skill',
  'brain',
  'weird',
  'cards',
  'music',
];

export interface ModeSupport {
  minPlayers: number;
  maxPlayers: number;
}

export interface GameSettingDef {
  id: string;
  label: LocalizedText;
  options: { value: string; label: LocalizedText }[];
  default: string;
}

export interface ModifierDef {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
}

export interface GameManifest {
  /** Unique kebab-case id, also the URL slug. */
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  category: Category;
  modes: Partial<Record<Mode, ModeSupport>>;
  orientations: Orientation[];
  input: {
    /** Simultaneous touch points the game needs. */
    minTouchPoints: number;
    drawing?: boolean;
    textEntry?: boolean;
    keyboardOptional?: boolean;
  };
  engine: Engine;
  assets: { preload?: string[]; locales: Locale[] };
  settings?: GameSettingDef[];
  modifiers?: ModifierDef[];
  /** Typical session length in seconds: [min, max]. */
  sessionLengthSec: [number, number];
  /** Show live per-player scores in the HUD (default true). Off for e.g. time-based games. */
  hudScores?: boolean;
  /** Emoji used on cards until real artwork exists. */
  emoji: string;
  /** Developer test fixture — never shown in production builds. */
  dev?: boolean;
  /** Dynamic import of the implementation (its own chunk). */
  load: () => Promise<GameModule>;
}

/** A player as seen by a game. Built by the platform's player/session systems. */
export interface SessionPlayer {
  id: string;
  name: string;
  /** Avatar id from the platform avatar set (render with <Avatar> from @/ui). */
  avatarId: string;
  color: { hex: string; onHex: string; shape: PlayerShape };
}

export interface GameResult {
  /** Placement may repeat for ties. */
  rankings: { playerId: string; rawScore: number; placement: number }[];
  scoreUnit: 'points' | 'ms' | 'count' | 'level';
  lowerIsBetter?: boolean;
  stats?: Record<string, number>;
}

/** Platform HUD the game can drive (the HUD is drawn by the platform, outside the play area). */
export interface HudService {
  /** Show a countdown/clock in the HUD; null hides it. */
  setTimer(ms: number | null): void;
}

export interface GameContext {
  readonly players: readonly SessionPlayer[];
  readonly mode: Mode;
  readonly settings: Readonly<Record<string, string>>;
  readonly modifiers: readonly string[];
  readonly rng: SeededRng;
  readonly locale: Locale;
  /** Current orientation (changes while playing; also observe host resizes). */
  readonly orientation: Orientation;
  /** Game-time timers: they freeze while paused. */
  readonly timer: TimerService;
  /** Register resources for automatic cleanup on dispose. */
  readonly disposer: Disposer;
  readonly hud: HudService;
  /** Same-screen zones, pointer ownership, device touch capability. */
  readonly input: InputService;
  /** Turn order and the pass-the-phone screen. */
  readonly turns: TurnService;
  readonly audio: AudioService;
  /** Vibration; a no-op where unsupported (e.g. iPhone). */
  readonly haptics: HapticsService;
  /** Per-frame callback, called only while running. dt is clamped (see MAX_FRAME_MS). */
  onFrame(cb: FrameCallback): () => void;
  reportScore(playerId: string, delta: number): void;
  /** End the game with a result. */
  finish(result: GameResult): void;
  /** Ask the platform to pause (shows the pause menu). */
  requestPause(): void;
}

export interface GameInstance {
  start(): void;
  pause(): void;
  resume(): void;
  /** Back to the ready state with the same configuration (rematch / restart). */
  reset(): void;
  /** Release everything not registered on ctx.disposer. */
  dispose(): void;
}

export interface GameModule {
  mount(host: HTMLElement, ctx: GameContext): Promise<GameInstance> | GameInstance;
}
