import type { Profile } from '@/core/storage';
import { ACHIEVEMENTS, profileStats, type ProgressData } from '@/features/achievements/achievements';
import { xpToNext } from '@/features/achievements/progression';

/** One line printed in the console. */
export interface ConsoleLine {
  kind: 'in' | 'out' | 'ok' | 'err';
  text: string;
}

export interface AdminContext {
  authed: boolean;
  profiles: readonly Profile[];
  games: readonly { id: string; name: string; emoji: string }[];
  loadProgress(): Promise<ProgressData>;
  navigate(path: string): void;
  login(code: string): boolean;
  logout(): void;
  setPasscode(code: string): void;
  addXp(profileId: string, amount: number): void;
  grantAchievements(profileId: string, ids: string[]): void;
  clearGrants(profileId?: string): void;
  close(): void;
  clear(): void;
}

interface Command {
  usage: string;
  help: string;
  /** Usable before logging in. */
  open?: boolean;
  run(args: string[], ctx: AdminContext): ConsoleLine[] | Promise<ConsoleLine[]>;
}

const ok = (text: string): ConsoleLine => ({ kind: 'ok', text });
const out = (text: string): ConsoleLine => ({ kind: 'out', text });
const err = (text: string): ConsoleLine => ({ kind: 'err', text });

const PAGES: Record<string, string> = {
  home: '/',
  library: '/library',
  tournament: '/tournament',
  profiles: '/profiles',
  settings: '/settings',
};

/** Profile by exact name, else by unique name prefix (case-insensitive). */
export function findProfile(
  query: string,
  profiles: readonly Profile[],
): { profile: Profile } | { error: string } {
  const q = query.trim().toLowerCase();
  if (!q) return { error: 'ใส่ชื่อโปรไฟล์ด้วย' };
  const exact = profiles.filter((p) => p.name.toLowerCase() === q);
  if (exact.length === 1) return { profile: exact[0]! };
  const prefix = profiles.filter((p) => p.name.toLowerCase().startsWith(q));
  if (prefix.length === 1) return { profile: prefix[0]! };
  if (!prefix.length && !exact.length) return { error: `ไม่พบโปรไฟล์ "${query}" (พิมพ์ profiles เพื่อดูรายชื่อ)` };
  return { error: `"${query}" ตรงกับหลายโปรไฟล์: ${(exact.length ? exact : prefix).map((p) => p.name).join(', ')}` };
}

/** "all" → every profile; otherwise one profile by name. */
function targets(query: string, ctx: AdminContext): Profile[] | string {
  if (query.toLowerCase() === 'all') return ctx.profiles.length ? [...ctx.profiles] : 'ยังไม่มีโปรไฟล์';
  const found = findProfile(query, ctx.profiles);
  return 'error' in found ? found.error : [found.profile];
}

/** Total XP needed to stand at the start of `level`. */
export function xpForLevel(level: number): number {
  let xp = 0;
  for (let l = 1; l < level; l++) xp += xpToNext(l);
  return xp;
}

export const COMMANDS: Record<string, Command> = {
  help: {
    usage: 'help',
    help: 'ดูคำสั่งทั้งหมด',
    open: true,
    run: (_a, ctx) => [
      out('คำสั่งที่ใช้ได้:'),
      ...Object.values(COMMANDS)
        .filter((c) => ctx.authed || c.open)
        .map((c) => out(`  ${c.usage}  —  ${c.help}`)),
      ...(ctx.authed ? [] : [out('ใส่รหัสก่อนด้วย login <รหัส> ถึงจะเห็นคำสั่งแอดมิน')]),
    ],
  },
  login: {
    usage: 'login <รหัส>',
    help: 'เข้าสู่โหมดแอดมิน',
    open: true,
    run: (args, ctx) => {
      if (ctx.authed) return [ok('เข้าสู่โหมดแอดมินอยู่แล้ว')];
      return ctx.login(args.join(' '))
        ? [ok('เข้าสู่โหมดแอดมินแล้ว พิมพ์ help เพื่อดูคำสั่ง')]
        : [err('รหัสไม่ถูกต้อง')];
    },
  },
  logout: {
    usage: 'logout',
    help: 'ออกจากโหมดแอดมิน',
    run: (_a, ctx) => {
      ctx.logout();
      return [ok('ออกจากโหมดแอดมินแล้ว')];
    },
  },
  passcode: {
    usage: 'passcode <รหัสใหม่>',
    help: 'เปลี่ยนรหัสแอดมินของเครื่องนี้',
    run: (args, ctx) => {
      const code = args.join(' ').trim();
      if (code.length < 4) return [err('รหัสต้องยาวอย่างน้อย 4 ตัว')];
      ctx.setPasscode(code);
      return [ok('เปลี่ยนรหัสแล้ว อย่าลืมจำไว้นะ')];
    },
  },
  profiles: {
    usage: 'profiles',
    help: 'รายชื่อโปรไฟล์พร้อมเลเวลและ XP',
    run: async (_a, ctx) => {
      if (!ctx.profiles.length) return [out('ยังไม่มีโปรไฟล์')];
      const data = await ctx.loadProgress();
      return ctx.profiles.map((p) => {
        const s = profileStats(p.id, data);
        const bonus = data.admin?.xp[p.id];
        const granted = data.admin?.achievements[p.id]?.length;
        const extra = [bonus ? `โบนัส ${bonus > 0 ? '+' : ''}${bonus} XP` : '', granted ? `ให้ความสำเร็จ ${granted}` : '']
          .filter(Boolean)
          .join(', ');
        return out(`  ${p.name} · Lv ${s.level} · ${s.xp} XP · เล่น ${s.games} ชนะ ${s.wins}${extra ? ` (${extra})` : ''}`);
      });
    },
  },
  xp: {
    usage: 'xp <ชื่อ|all> <จำนวน>',
    help: 'เพิ่ม XP (ติดลบเพื่อลด)',
    run: (args, ctx) => {
      const amount = Number(args.at(-1));
      if (args.length < 2 || !Number.isInteger(amount) || amount === 0)
        return [err('ใช้แบบนี้: xp <ชื่อ|all> <จำนวน> เช่น xp บอส 500')];
      if (Math.abs(amount) > 1_000_000) return [err('ทีละไม่เกิน 1,000,000 XP')];
      const who = targets(args.slice(0, -1).join(' '), ctx);
      if (typeof who === 'string') return [err(who)];
      for (const p of who) ctx.addXp(p.id, amount);
      return [ok(`${amount > 0 ? 'เพิ่ม' : 'ลด'} ${Math.abs(amount)} XP ให้ ${who.map((p) => p.name).join(', ')}`)];
    },
  },
  level: {
    usage: 'level <ชื่อ|all> <เลเวล>',
    help: 'ตั้งเลเวล (ปรับ XP โบนัสให้พอดี)',
    run: async (args, ctx) => {
      const level = Number(args.at(-1));
      if (args.length < 2 || !Number.isInteger(level) || level < 1 || level > 200)
        return [err('ใช้แบบนี้: level <ชื่อ|all> <1-200> เช่น level บอส 10')];
      const who = targets(args.slice(0, -1).join(' '), ctx);
      if (typeof who === 'string') return [err(who)];
      const data = await ctx.loadProgress();
      const earnedOnly = { ...data, admin: undefined };
      const target = xpForLevel(level);
      for (const p of who) {
        // Already inside the wanted level: leave the progress bar where it is.
        if (profileStats(p.id, data).level === level) continue;
        const earned = profileStats(p.id, earnedOnly).xp;
        const bonus = data.admin?.xp[p.id] ?? 0;
        ctx.addXp(p.id, target - earned - bonus);
      }
      return [ok(`ตั้ง ${who.map((p) => p.name).join(', ')} เป็นเลเวล ${level}`)];
    },
  },
  achievements: {
    usage: 'achievements',
    help: 'รหัสความสำเร็จทั้งหมด',
    run: () => ACHIEVEMENTS.map((a) => out(`  ${a.emoji} ${a.id}  —  ${a.name.th}`)),
  },
  unlock: {
    usage: 'unlock <ชื่อ|all> <รหัส|all>',
    help: 'ปลดล็อกความสำเร็จ',
    run: (args, ctx) => {
      const id = args.at(-1)?.toLowerCase() ?? '';
      if (args.length < 2) return [err('ใช้แบบนี้: unlock <ชื่อ|all> <รหัสความสำเร็จ|all>')];
      const ids = id === 'all' ? ACHIEVEMENTS.map((a) => a.id) : [id];
      if (!ACHIEVEMENTS.some((a) => a.id === ids[0]))
        return [err(`ไม่พบความสำเร็จ "${id}" (พิมพ์ achievements เพื่อดูรหัส)`)];
      const who = targets(args.slice(0, -1).join(' '), ctx);
      if (typeof who === 'string') return [err(who)];
      for (const p of who) ctx.grantAchievements(p.id, ids);
      const what = id === 'all' ? 'ความสำเร็จทั้งหมด' : ACHIEVEMENTS.find((a) => a.id === id)!.name.th;
      return [ok(`ปลดล็อก ${what} ให้ ${who.map((p) => p.name).join(', ')}`)];
    },
  },
  undo: {
    usage: 'undo <ชื่อ|all>',
    help: 'ยกเลิก XP และความสำเร็จที่แอดมินให้',
    run: (args, ctx) => {
      if (!args.length) return [err('ใช้แบบนี้: undo <ชื่อ|all>')];
      const query = args.join(' ');
      if (query.toLowerCase() === 'all') {
        ctx.clearGrants();
        return [ok('ยกเลิกของที่แอดมินให้ทุกโปรไฟล์แล้ว (ประวัติการเล่นจริงไม่ถูกแตะ)')];
      }
      const found = findProfile(query, ctx.profiles);
      if ('error' in found) return [err(found.error)];
      ctx.clearGrants(found.profile.id);
      return [ok(`ยกเลิกของที่แอดมินให้ ${found.profile.name} แล้ว`)];
    },
  },
  games: {
    usage: 'games',
    help: 'รายชื่อเกมพร้อมรหัส',
    run: (_a, ctx) => ctx.games.map((g) => out(`  ${g.emoji} ${g.id}  —  ${g.name}`)),
  },
  play: {
    usage: 'play <รหัสเกม>',
    help: 'เปิดหน้าเกม',
    run: (args, ctx) => {
      const q = (args[0] ?? '').toLowerCase();
      const game = ctx.games.find((g) => g.id === q) ?? ctx.games.find((g) => q && g.id.startsWith(q));
      if (!game) return [err(`ไม่พบเกม "${args[0] ?? ''}" (พิมพ์ games เพื่อดูรหัส)`)];
      ctx.navigate(`/games/${game.id}`);
      ctx.close();
      return [ok(`ไปที่ ${game.name}`)];
    },
  },
  go: {
    usage: 'go <home|library|tournament|profiles|settings>',
    help: 'ไปหน้าต่าง ๆ',
    run: (args, ctx) => {
      const path = PAGES[(args[0] ?? '').toLowerCase()];
      if (!path) return [err(`ไปได้แค่: ${Object.keys(PAGES).join(', ')}`)];
      ctx.navigate(path);
      ctx.close();
      return [ok(`ไปที่ ${args[0]}`)];
    },
  },
  clear: {
    usage: 'clear',
    help: 'ล้างหน้าจอคอนโซล',
    open: true,
    run: (_a, ctx) => {
      ctx.clear();
      return [];
    },
  },
  close: {
    usage: 'close',
    help: 'ปิดคอนโซล (หรือกด Esc)',
    open: true,
    run: (_a, ctx) => {
      ctx.close();
      return [];
    },
  },
};

/** Run one typed line. A leading "/" is optional. */
export async function runCommand(line: string, ctx: AdminContext): Promise<ConsoleLine[]> {
  const parts = line.trim().replace(/^\//, '').split(/\s+/).filter(Boolean);
  const name = parts[0]?.toLowerCase();
  if (!name) return [];
  const cmd = COMMANDS[name];
  if (!cmd) return [err(`ไม่รู้จักคำสั่ง "${name}" พิมพ์ help เพื่อดูคำสั่ง`)];
  if (!cmd.open && !ctx.authed) return [err('ต้อง login <รหัส> ก่อน')];
  try {
    return await cmd.run(parts.slice(1), ctx);
  } catch (e) {
    return [err(`ผิดพลาด: ${e instanceof Error ? e.message : String(e)}`)];
  }
}
