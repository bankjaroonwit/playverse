import type { LocalizedText } from '@/core/i18n/types';
import { placementPoints } from '@/core/score';
import type { DailyRecord, HighScoreTable, HistoryEntry, TournamentRecord } from '@/core/storage';
import { longestStreak } from '@/features/daily-challenge/daily';
import { champions } from '@/features/tournament/tournament';
import type { AdminGrants } from '@/stores/admin';
import { levelFor, profileXp } from './progression';

/**
 * Achievements (Stage 5). Derived from saved records every time — nothing extra is stored,
 * so they survive backups and can never drift out of sync with history.
 * Only saved profiles earn achievements (guests have no long-term identity).
 */
export interface ProgressData {
  history: readonly HistoryEntry[];
  tournaments: readonly TournamentRecord[];
  daily: readonly DailyRecord[];
  highScores: readonly HighScoreTable[];
  /** gameId → category, for "play every category". */
  categories: Readonly<Record<string, string>>;
  /** Admin console grants (bonus XP, granted achievements), when any. */
  admin?: Readonly<AdminGrants>;
}

export interface ProfileStats {
  games: number;
  wins: number;
  distinctGames: number;
  categories: number;
  totalCategories: number;
  totalGames: number;
  biggestParty: number;
  bestWinStreak: number;
  tournamentsFinished: number;
  tournamentsWon: number;
  dailyDays: number;
  dailyBestStreak: number;
  records: number;
  xp: number;
  level: number;
  /** Games started between midnight and 5 am (local time). */
  nightGames: number;
  /** Most games played on one calendar day. */
  bestDay: number;
  /** Most plays of a single game. */
  mostOneGame: number;
  /** Different people played with (profiles by id, guests by name). */
  people: number;
  /** How many of solo, pass & play and same screen were played. */
  modes: number;
}

export interface Achievement {
  id: string;
  emoji: string;
  name: LocalizedText;
  description: LocalizedText;
  unlocked(s: ProfileStats): boolean;
}

const A = (
  id: string,
  emoji: string,
  th: string,
  en: string,
  dth: string,
  den: string,
  unlocked: (s: ProfileStats) => boolean,
): Achievement => ({ id, emoji, name: { th, en }, description: { th: dth, en: den }, unlocked });

export const ACHIEVEMENTS: readonly Achievement[] = [
  A('first-game', '🎮', 'มือใหม่', 'First game', 'เล่นเกมแรก', 'Play your first game', (s) => s.games >= 1),
  A(
    'first-win',
    '🏆',
    'ชนะครั้งแรก',
    'First win',
    'ชนะเกมที่เล่นกับเพื่อน',
    'Win a game against friends',
    (s) => s.wins >= 1,
  ),
  A('regular', '🔥', 'ขาประจำ', 'Regular', 'เล่นครบ 25 เกม', 'Play 25 games', (s) => s.games >= 25),
  A('veteran', '💯', 'ตำนาน', 'Veteran', 'เล่นครบ 100 เกม', 'Play 100 games', (s) => s.games >= 100),
  A('winner', '👑', 'นักล่าชัยชนะ', 'Serial winner', 'ชนะครบ 10 ครั้ง', 'Win 10 games', (s) => s.wins >= 10),
  A(
    'hat-trick',
    '⚡',
    'แฮตทริก',
    'Hat-trick',
    'ชนะเพื่อนติดกัน 3 เกม',
    'Win 3 games in a row against friends',
    (s) => s.bestWinStreak >= 3,
  ),
  A(
    'explorer',
    '🧭',
    'นักสำรวจ',
    'Explorer',
    'ลองเล่น 10 เกมที่ไม่ซ้ำกัน',
    'Try 10 different games',
    (s) => s.distinctGames >= 10,
  ),
  A(
    'completionist',
    '🌈',
    'ครบทุกเกม',
    'Completionist',
    'ลองเล่นครบทุกเกมในคลัง',
    'Play every game in the library',
    (s) => s.totalGames > 0 && s.distinctGames >= s.totalGames,
  ),
  A(
    'all-rounder',
    '🎨',
    'รอบด้าน',
    'All-rounder',
    'เล่นครบทุกหมวดเกม',
    'Play a game from every category',
    (s) => s.totalCategories > 0 && s.categories >= s.totalCategories,
  ),
  A(
    'party',
    '🎉',
    'สายปาร์ตี้',
    'Party animal',
    'เล่นเกมเดียวกับเพื่อน 4 คนขึ้นไป',
    'Play a game with 4 or more players',
    (s) => s.biggestParty >= 4,
  ),
  A(
    'full-house',
    '🥳',
    'บ้านแตก',
    'Full house',
    'เล่นเกมเดียวกัน 8 คน',
    'Play an 8-player game',
    (s) => s.biggestParty >= 8,
  ),
  A(
    'tournament',
    '🏟️',
    'ลงสนาม',
    'Contender',
    'เล่นทัวร์นาเมนต์จนจบ',
    'Finish a tournament',
    (s) => s.tournamentsFinished >= 1,
  ),
  A('champion', '🥇', 'แชมป์', 'Champion', 'ชนะทัวร์นาเมนต์', 'Win a tournament', (s) => s.tournamentsWon >= 1),
  A(
    'daily',
    '📅',
    'ภารกิจแรก',
    'Daily debut',
    'เล่นภารกิจประจำวันครั้งแรก',
    'Play a Daily Challenge',
    (s) => s.dailyDays >= 1,
  ),
  A(
    'daily-3',
    '🗓️',
    'มาทุกวัน',
    'Three in a row',
    'เล่นภารกิจประจำวันติดกัน 3 วัน',
    'Play the Daily Challenge 3 days in a row',
    (s) => s.dailyBestStreak >= 3,
  ),
  A(
    'daily-7',
    '🌟',
    'ครบสัปดาห์',
    'Full week',
    'เล่นภารกิจประจำวันติดกัน 7 วัน',
    'Play the Daily Challenge 7 days in a row',
    (s) => s.dailyBestStreak >= 7,
  ),
  A(
    'record',
    '🏅',
    'เจ้าของสถิติ',
    'Record holder',
    'ครองอันดับ 1 ของตาราง high score เกมใดเกมหนึ่ง',
    'Hold the #1 high score of any game',
    (s) => s.records >= 1,
  ),
  A('level-5', '⭐', 'นักเล่นตัวจริง', 'Rising star', 'ถึงเลเวล 5', 'Reach level 5', (s) => s.level >= 5),
  A('level-10', '🔥', 'ตัวตึง', 'Hotshot', 'ถึงเลเวล 10', 'Reach level 10', (s) => s.level >= 10),
  A('level-20', '👑', 'ปรมาจารย์', 'Grandmaster', 'ถึงเลเวล 20', 'Reach level 20', (s) => s.level >= 20),
  A(
    'unstoppable',
    '🌪️',
    'หยุดไม่อยู่',
    'Unstoppable',
    'ชนะเพื่อนติดกัน 5 เกม',
    'Win 5 games in a row against friends',
    (s) => s.bestWinStreak >= 5,
  ),
  A(
    'specialist',
    '🎯',
    'ผู้เชี่ยวชาญ',
    'Specialist',
    'เล่นเกมเดิมครบ 20 ครั้ง',
    'Play the same game 20 times',
    (s) => s.mostOneGame >= 20,
  ),
  A(
    'marathon',
    '🏃',
    'มาราธอน',
    'Marathon',
    'เล่น 10 เกมในวันเดียว',
    'Play 10 games in one day',
    (s) => s.bestDay >= 10,
  ),
  A(
    'night-owl',
    '🦉',
    'นกฮูกราตรี',
    'Night owl',
    'เล่นเกมตอนเที่ยงคืนถึงตี 5',
    'Play a game between midnight and 5 am',
    (s) => s.nightGames >= 1,
  ),
  A(
    'social',
    '🤝',
    'เพื่อนเยอะ',
    'Social butterfly',
    'เล่นกับคนไม่ซ้ำกัน 10 คน',
    'Play with 10 different people',
    (s) => s.people >= 10,
  ),
  A(
    'all-modes',
    '🔀',
    'เล่นได้ทุกแบบ',
    'Mode master',
    'เล่นครบทั้งคนเดียว ผลัดกันเล่น และจอเดียวกัน',
    'Play solo, pass & play and same screen',
    (s) => s.modes >= 3,
  ),
];

/** Is this a win that counts (at least two players, sole or shared first place)? */
function wonMatch(h: HistoryEntry, sessionPlayerId: string): boolean {
  return (
    h.players.length > 1 && h.result.rankings.some((r) => r.playerId === sessionPlayerId && r.placement === 1)
  );
}

export function profileStats(profileId: string, data: ProgressData): ProfileStats {
  const mine = data.history
    .filter((h) => h.players.some((p) => p.profileId === profileId))
    .sort((a, b) => a.playedAt - b.playedAt);
  let wins = 0;
  let streak = 0;
  let bestWinStreak = 0;
  let biggestParty = 0;
  const games = new Set<string>();
  const cats = new Set<string>();
  const perGame = new Map<string, number>();
  const perDay = new Map<string, number>();
  const people = new Set<string>();
  const modes = new Set<string>();
  let nightGames = 0;
  for (const h of mine) {
    const me = h.players.find((p) => p.profileId === profileId)!;
    games.add(h.gameId);
    perGame.set(h.gameId, (perGame.get(h.gameId) ?? 0) + 1);
    const at = new Date(h.playedAt);
    const day = at.toDateString();
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
    if (at.getHours() < 5) nightGames += 1;
    if (h.mode === 'solo' || h.mode === 'passAndPlay' || h.mode === 'sameScreen') modes.add(h.mode);
    for (const o of h.players) if (o.id !== me.id) people.add(o.profileId ?? `guest:${o.name}`);
    const cat = data.categories[h.gameId];
    if (cat) cats.add(cat);
    biggestParty = Math.max(biggestParty, h.players.length);
    if (h.players.length > 1) {
      const won = wonMatch(h, me.id);
      if (won) wins += 1;
      streak = won ? streak + 1 : 0;
      bestWinStreak = Math.max(bestWinStreak, streak);
    }
  }
  const finished = data.tournaments.filter(
    (t) =>
      t.finishedAt !== null &&
      t.players.some((p) => p.profileId === profileId) &&
      t.matches.some((m) => m.rankings?.length),
  );
  const tournamentsWon = finished.filter((t) => {
    const me = t.players.find((p) => p.profileId === profileId)!;
    return champions(t).includes(me.id);
  }).length;
  const dailyDates = data.daily
    .filter((d) => d.entries.some((e) => e.profileId === profileId))
    .map((d) => d.date);
  const xp = profileXp(profileId, data);
  return {
    xp,
    level: levelFor(xp).level,
    nightGames,
    bestDay: Math.max(0, ...perDay.values()),
    mostOneGame: Math.max(0, ...perGame.values()),
    people: people.size,
    modes: modes.size,
    games: mine.length,
    wins,
    distinctGames: games.size,
    categories: cats.size,
    totalCategories: new Set(Object.values(data.categories)).size,
    totalGames: Object.keys(data.categories).length,
    biggestParty,
    bestWinStreak,
    tournamentsFinished: finished.length,
    tournamentsWon,
    dailyDays: dailyDates.length,
    dailyBestStreak: longestStreak(dailyDates),
    records: data.highScores.filter((t) => t.entries[0]?.profileId === profileId).length,
  };
}

/** Ids of the achievements a profile has unlocked, in display order. */
export function unlockedAchievements(profileId: string, data: ProgressData): string[] {
  const s = profileStats(profileId, data);
  const granted = new Set(data.admin?.achievements[profileId] ?? []);
  return ACHIEVEMENTS.filter((a) => granted.has(a.id) || a.unlocked(s)).map((a) => a.id);
}

export function achievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Combined score across all saved games (docs/GAME_CONTRACT.md §5: placement points only),
 * for profiles that played at least one multiplayer game.
 */
export function overallPoints(history: readonly HistoryEntry[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const h of history) {
    if (h.players.length < 2) continue;
    const pts = placementPoints(h.result.rankings);
    for (const p of h.players)
      if (p.profileId && pts[p.id] !== undefined)
        out.set(p.profileId, (out.get(p.profileId) ?? 0) + pts[p.id]!);
  }
  return out;
}
