import { CATEGORIES, MODES, type GameManifest, type Mode, type Orientation } from './contract';

/**
 * Most players that can share the screen at once (docs/LOCAL_MULTIPLAYER.md §2).
 * Decided in D-007 (product owner, 2026-12-03).
 */
export const SAME_SCREEN_MAX_PLAYERS = 4;
export const MAX_PLAYERS = 8;

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Returns a list of problems; empty means valid. */
export function validateManifest(m: GameManifest): string[] {
  const errors: string[] = [];
  const at = (msg: string) => errors.push(`[${m.id || '?'}] ${msg}`);

  if (!ID_PATTERN.test(m.id)) at('id must be kebab-case');
  for (const field of ['name', 'description'] as const) {
    if (!m[field]?.th?.trim() || !m[field]?.en?.trim()) at(`${field} needs both th and en`);
  }
  if (!CATEGORIES.includes(m.category)) at(`unknown category "${m.category}"`);
  if (typeof m.load !== 'function') at('load must be a function');

  const modes = Object.entries(m.modes) as [Mode, { minPlayers: number; maxPlayers: number }][];
  if (modes.length === 0) at('must support at least one mode');
  for (const [mode, s] of modes) {
    if (!MODES.includes(mode)) at(`unknown mode "${mode}"`);
    if (!Number.isInteger(s.minPlayers) || !Number.isInteger(s.maxPlayers))
      at(`${mode}: player counts must be integers`);
    if (s.minPlayers > s.maxPlayers) at(`${mode}: minPlayers > maxPlayers`);
    if (mode === 'solo' && (s.minPlayers !== 1 || s.maxPlayers !== 1)) at('solo must be exactly 1 player');
    if (mode !== 'solo' && s.minPlayers < 2) at(`${mode}: needs at least 2 players`);
    if (s.maxPlayers > MAX_PLAYERS) at(`${mode}: more than ${MAX_PLAYERS} players`);
    if (mode === 'sameScreen' && s.maxPlayers > SAME_SCREEN_MAX_PLAYERS)
      at(`sameScreen: more than ${SAME_SCREEN_MAX_PLAYERS} simultaneous players`);
  }

  if (m.orientations.length === 0) at('must declare at least one orientation');
  if (new Set(m.orientations).size !== m.orientations.length) at('duplicate orientation');
  if (m.input.minTouchPoints < 1) at('input.minTouchPoints must be >= 1');
  if (m.assets.locales.length === 0) at('assets.locales must list at least one locale');

  const [lo, hi] = m.sessionLengthSec;
  if (!(lo > 0 && hi >= lo)) at('sessionLengthSec must be [min > 0, max >= min]');

  const bilingual = (t: { th?: string; en?: string } | undefined) => !!t?.th?.trim() && !!t.en?.trim();
  for (const s of m.settings ?? []) {
    if (!s.options.some((o) => o.value === s.default)) at(`setting "${s.id}" default is not an option`);
    if (!bilingual(s.label)) at(`setting "${s.id}" label needs both th and en`);
    for (const o of s.options)
      if (!bilingual(o.label)) at(`setting "${s.id}" option "${o.value}" needs both th and en`);
  }
  for (const mod of m.modifiers ?? []) {
    if (!bilingual(mod.name) || !bilingual(mod.description))
      at(`modifier "${mod.id}" needs name and description in both th and en`);
  }
  return errors;
}

export interface ConfigCheck {
  mode: Mode;
  players: number;
  orientation?: Orientation;
}

export type SupportResult = { ok: true } | { ok: false; reason: 'mode' | 'players' | 'orientation' };

/** Capability check the platform runs before letting players start a configuration. */
export function supports(m: GameManifest, { mode, players, orientation }: ConfigCheck): SupportResult {
  const s = m.modes[mode];
  if (!s) return { ok: false, reason: 'mode' };
  if (players < s.minPlayers || players > s.maxPlayers) return { ok: false, reason: 'players' };
  if (orientation && !m.orientations.includes(orientation)) return { ok: false, reason: 'orientation' };
  return { ok: true };
}

/** Overall player range across all modes, for cards and filters. */
export function playerRange(m: GameManifest): [number, number] {
  const all = Object.values(m.modes);
  return [Math.min(...all.map((s) => s.minPlayers)), Math.max(...all.map((s) => s.maxPlayers))];
}

export class GameRegistry {
  private readonly byId = new Map<string, GameManifest>();

  constructor(manifests: readonly GameManifest[], options: { includeDev: boolean }) {
    const problems: string[] = [];
    for (const m of manifests) {
      if (m.dev && !options.includeDev) continue;
      problems.push(...validateManifest(m));
      if (this.byId.has(m.id)) problems.push(`[${m.id}] duplicate id`);
      this.byId.set(m.id, m);
    }
    if (problems.length) throw new Error(`Invalid game manifests:\n${problems.join('\n')}`);
  }

  list(): GameManifest[] {
    return [...this.byId.values()];
  }

  get(id: string): GameManifest | undefined {
    return this.byId.get(id);
  }

  get size(): number {
    return this.byId.size;
  }
}
