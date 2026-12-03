import type { SessionPlayer } from '@/core/game/contract';
import { MAX_PLAYERS } from '@/core/game/registry';
import type { Profile } from '@/core/storage/schema';
import { AVATAR_IDS } from '@/ui/Avatar';
import { PLAYER_COLORS, type PlayerColor } from '@/ui/tokens';

/**
 * Player System (docs/ARCHITECTURE.md §3). A roster is the ordered list of people about
 * to play: saved profiles (D-003) and one-off guests. Colours are unique within a roster.
 */
export type RosterEntry =
  | { key: string; kind: 'profile'; profileId: string; colorId: string }
  | { key: string; kind: 'guest'; name: string; avatarId: string; colorId: string };

/** A roster entry resolved to everything the UI and games need. */
export interface RosterPlayer extends SessionPlayer {
  key: string;
  kind: RosterEntry['kind'];
  profileId: string | null;
  avatarId: string;
  colorId: string;
}

export const NAME_MAX_LENGTH = 16;

export function colorById(id: string): PlayerColor {
  return PLAYER_COLORS.find((c) => c.id === id) ?? PLAYER_COLORS[0]!;
}

/** First colour not in `used`, preferring `preferred`. Falls back to wrapping when all 8 are taken. */
export function pickColor(used: readonly string[], preferred?: string): string {
  if (preferred && !used.includes(preferred)) return preferred;
  return (
    PLAYER_COLORS.find((c) => !used.includes(c.id)) ?? PLAYER_COLORS[used.length % PLAYER_COLORS.length]!
  ).id;
}

export function pickAvatar(used: readonly string[], seed = 0): string {
  const free = AVATAR_IDS.filter((a) => !used.includes(a));
  const pool = free.length ? free : AVATAR_IDS;
  return pool[seed % pool.length]!;
}

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX_LENGTH);
}

export function canAddPlayer(roster: readonly RosterEntry[]): boolean {
  return roster.length < MAX_PLAYERS;
}

/** Resolve entries against profiles. Entries whose profile was deleted are dropped. */
export function resolveRoster(roster: readonly RosterEntry[], profiles: readonly Profile[]): RosterPlayer[] {
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const out: RosterPlayer[] = [];
  for (const e of roster) {
    const profile = e.kind === 'profile' ? byId.get(e.profileId) : undefined;
    if (e.kind === 'profile' && !profile) continue;
    const c = colorById(e.colorId);
    out.push({
      key: e.key,
      kind: e.kind,
      id: e.kind === 'profile' ? `profile:${e.profileId}` : `guest:${e.key}`,
      profileId: profile?.id ?? null,
      name: profile?.name ?? (e.kind === 'guest' ? e.name : '?'),
      avatarId: profile?.avatarId ?? (e.kind === 'guest' ? e.avatarId : 'blob'),
      colorId: c.id,
      color: { hex: c.hex, onHex: c.onHex, shape: c.shape },
    });
  }
  return out;
}

/** Move an entry one step up (-1) or down (+1). */
export function moveEntry<T extends { key: string }>(list: readonly T[], key: string, dir: -1 | 1): T[] {
  const i = list.findIndex((e) => e.key === key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

export function newId(prefix = ''): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return prefix + rand;
}
