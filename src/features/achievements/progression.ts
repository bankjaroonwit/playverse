import type { LocalizedText } from '@/core/i18n/types';
import type { HistoryEntry } from '@/core/storage';
import { champions } from '@/features/tournament/tournament';
import type { ProgressData } from './achievements';

/**
 * Profile levels. XP is derived from saved records like achievements are, so it needs
 * no storage, existing profiles get their level straight away, and it only ever grows
 * (every source is a record that is never taken back).
 */
export const XP = {
  /** Every finished game. */
  play: 20,
  /** Multiplayer: per opponent who placed below you. */
  beat: 5,
  /** Multiplayer: sole or shared first place. */
  win: 10,
  /** First time this profile plays a game. */
  newGame: 15,
  /** Each day the Daily Challenge was played. */
  daily: 20,
  tournamentFinished: 30,
  tournamentWon: 60,
} as const;

/** XP one finished game is worth to one player (without the first-time bonus). */
export function matchXp(h: HistoryEntry, sessionPlayerId: string): number {
  let xp = XP.play;
  if (h.players.length < 2) return xp;
  const mine = h.result.rankings.find((r) => r.playerId === sessionPlayerId);
  if (!mine) return xp;
  xp += XP.beat * h.result.rankings.filter((r) => r.placement > mine.placement).length;
  if (mine.placement === 1) xp += XP.win;
  return xp;
}

/** Total XP of a saved profile. */
export function profileXp(profileId: string, data: ProgressData): number {
  let xp = 0;
  const seen = new Set<string>();
  for (const h of data.history) {
    const me = h.players.find((p) => p.profileId === profileId);
    if (!me) continue;
    xp += matchXp(h, me.id);
    if (!seen.has(h.gameId)) {
      seen.add(h.gameId);
      xp += XP.newGame;
    }
  }
  xp += XP.daily * data.daily.filter((d) => d.entries.some((e) => e.profileId === profileId)).length;
  for (const t of data.tournaments) {
    const me = t.players.find((p) => p.profileId === profileId);
    if (!me || t.finishedAt === null || !t.matches.some((m) => m.rankings?.length)) continue;
    xp += XP.tournamentFinished;
    if (champions(t).includes(me.id)) xp += XP.tournamentWon;
  }
  return Math.max(0, xp + (data.admin?.xp[profileId] ?? 0));
}

/** XP needed to go from `level` to the next one: 100, 150, 200… */
export function xpToNext(level: number): number {
  return 100 + 50 * (level - 1);
}

export interface LevelInfo {
  level: number;
  /** XP gathered inside the current level. */
  into: number;
  /** XP the current level needs in total. */
  need: number;
}

export function levelFor(xp: number): LevelInfo {
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  while (left >= xpToNext(level)) {
    left -= xpToNext(level);
    level += 1;
  }
  return { level, into: left, need: xpToNext(level) };
}

export interface Rank {
  from: number;
  emoji: string;
  name: LocalizedText;
  /** Badge colour. */
  hex: string;
}

/** Titles by level, lowest first. */
export const RANKS: readonly Rank[] = [
  { from: 1, emoji: '🌱', name: { th: 'มือใหม่', en: 'Rookie' }, hex: '#86efac' },
  { from: 5, emoji: '🎮', name: { th: 'นักเล่น', en: 'Player' }, hex: '#7dd3fc' },
  { from: 10, emoji: '🔥', name: { th: 'ตัวตึง', en: 'Hotshot' }, hex: '#fdba74' },
  { from: 15, emoji: '💎', name: { th: 'เซียน', en: 'Pro' }, hex: '#c4b5fd' },
  { from: 20, emoji: '👑', name: { th: 'ปรมาจารย์', en: 'Master' }, hex: '#fcd34d' },
  { from: 30, emoji: '🌟', name: { th: 'ตำนาน', en: 'Legend' }, hex: '#f9a8d4' },
];

export function rankFor(level: number): Rank {
  return [...RANKS].reverse().find((r) => level >= r.from) ?? RANKS[0]!;
}

/** One profile's record in one game. */
export interface GameRecord {
  gameId: string;
  plays: number;
  /** Games played with at least one other player. */
  versus: number;
  wins: number;
  lastAt: number;
}

/** Per-game records of a profile, most played first. */
export function gameRecords(profileId: string, history: readonly HistoryEntry[]): GameRecord[] {
  const map = new Map<string, GameRecord>();
  for (const h of history) {
    const me = h.players.find((p) => p.profileId === profileId);
    if (!me) continue;
    const r = map.get(h.gameId) ?? { gameId: h.gameId, plays: 0, versus: 0, wins: 0, lastAt: 0 };
    r.plays += 1;
    r.lastAt = Math.max(r.lastAt, h.playedAt);
    if (h.players.length > 1) {
      r.versus += 1;
      if (h.result.rankings.some((x) => x.playerId === me.id && x.placement === 1)) r.wins += 1;
    }
    map.set(h.gameId, r);
  }
  return [...map.values()].sort((a, b) => b.plays - a.plays || b.lastAt - a.lastAt);
}

export interface Rival {
  name: string;
  profileId: string | null;
  avatarId: string;
  colorId: string;
  /** Games together where the rival placed above this profile. */
  lostTo: number;
  /** Games together where this profile placed above the rival. */
  beat: number;
}

/** The opponent who placed above this profile most often (ties: most games together). */
export function nemesis(profileId: string, history: readonly HistoryEntry[]): Rival | null {
  const map = new Map<string, Rival>();
  for (const h of history) {
    const me = h.players.find((p) => p.profileId === profileId);
    if (!me || h.players.length < 2) continue;
    const myPlace = h.result.rankings.find((r) => r.playerId === me.id)?.placement;
    if (myPlace === undefined) continue;
    for (const o of h.players) {
      if (o.id === me.id) continue;
      const place = h.result.rankings.find((r) => r.playerId === o.id)?.placement;
      if (place === undefined) continue;
      // Guests are told apart by name; profiles by id (names can change).
      const key = o.profileId ?? `guest:${o.name}`;
      const r = map.get(key) ?? {
        name: o.name,
        profileId: o.profileId,
        avatarId: o.avatarId,
        colorId: o.colorId,
        lostTo: 0,
        beat: 0,
      };
      if (place < myPlace) r.lostTo += 1;
      if (place > myPlace) r.beat += 1;
      map.set(key, r);
    }
  }
  const best = [...map.values()]
    .filter((r) => r.lostTo > 0)
    .sort((a, b) => b.lostTo - a.lostTo || b.lostTo + b.beat - (a.lostTo + a.beat));
  return best[0] ?? null;
}
