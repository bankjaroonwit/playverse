import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { registry } from '@/app/registry';
import { loadProgress } from '@/features/achievements/progress';
import { useAdmin } from '@/stores/admin';
import { usePlayers } from '@/stores/players';
import { cx } from '@/ui';
import { COMMANDS, runCommand, type AdminContext, type ConsoleLine } from './commands';

const COLORS: Record<ConsoleLine['kind'], string> = {
  in: 'text-white',
  out: 'text-slate-300',
  ok: 'text-emerald-300',
  err: 'text-rose-300',
};

/** Typed admin commands. Loaded only when opened, so it costs players nothing. */
export default function AdminConsole() {
  const navigate = useNavigate();
  const admin = useAdmin();
  const profiles = usePlayers((s) => s.profiles);
  const profilesLoaded = usePlayers((s) => s.profilesLoaded);
  const loadProfiles = usePlayers((s) => s.loadProfiles);
  const [lines, setLines] = useState<ConsoleLine[]>(() => [
    { kind: 'out', text: admin.authed ? 'โหมดแอดมิน · พิมพ์ help เพื่อดูคำสั่ง' : 'พิมพ์ login <รหัส> เพื่อเข้าโหมดแอดมิน' },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(0);
  const past = useRef<string[]>([]);
  /** Commands run one after another, so output always follows its own line. */
  const queue = useRef<Promise<void>>(Promise.resolve());
  const cursor = useRef(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profilesLoaded) void loadProfiles();
  }, [profilesLoaded, loadProfiles]);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [lines]);
  const setOpen = admin.setOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  function submit() {
    const line = input.trim();
    if (!line) return;
    setInput('');
    past.current = [line, ...past.current.filter((l) => l !== line)].slice(0, 30);
    cursor.current = -1;
    // Never echo a passcode back onto the screen.
    const echo = /^\/?(login|passcode)\s/i.test(line) ? line.replace(/\s.*/, ' ••••') : line;
    let cleared = false;
    const ctx: AdminContext = {
      authed: useAdmin.getState().authed,
      profiles,
      games: registry
        .list()
        .filter((g) => !g.dev)
        .map((g) => ({ id: g.id, name: g.name.th, emoji: g.emoji })),
      loadProgress,
      navigate: (path) => void navigate(path),
      login: admin.login,
      logout: admin.logout,
      setPasscode: admin.setPasscode,
      addXp: admin.addXp,
      grantAchievements: admin.grantAchievements,
      clearGrants: admin.clearGrants,
      close: () => admin.setOpen(false),
      clear: () => (cleared = true),
    };
    setBusy((n) => n + 1);
    queue.current = queue.current.then(async () => {
      ctx.authed = useAdmin.getState().authed;
      const result = await runCommand(line, ctx);
      setBusy((n) => n - 1);
      setLines((l) => (cleared ? [] : [...l, { kind: 'in', text: `> ${echo}` }, ...result]));
    });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') return void submit();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.max(-1, Math.min(past.current.length - 1, cursor.current + (e.key === 'ArrowUp' ? 1 : -1)));
      cursor.current = next;
      setInput(next === -1 ? '' : past.current[next]!);
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const word = input.trim().replace(/^\//, '').toLowerCase();
      const match = Object.keys(COMMANDS).filter((c) => c.startsWith(word));
      if (word && match.length === 1) setInput(`${match[0]} `);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3 backdrop-blur-sm sm:items-center"
      onPointerDown={(e) => e.target === e.currentTarget && admin.setOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Admin console"
        className="flex h-[min(32rem,80dvh)] w-full max-w-2xl animate-pop-in flex-col overflow-hidden rounded-2xl bg-[#0d1020] shadow-lift ring-1 ring-white/10"
      >
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
          <span className={cx('size-2.5 rounded-full', admin.authed ? 'bg-emerald-400' : 'bg-amber-400')} />
          <span className="font-mono text-sm text-slate-200">
            PLAYVERSE admin {admin.authed ? '· เข้าสู่ระบบแล้ว' : '· ยังไม่ได้เข้าสู่ระบบ'}
          </span>
          <button
            type="button"
            onClick={() => admin.setOpen(false)}
            className="ml-auto rounded-md px-2 py-0.5 font-mono text-sm text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="close"
          >
            ✕
          </button>
        </div>
        <div
          className="flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed"
          onClick={() => inputRef.current?.focus()}
        >
          {lines.map((l, i) => (
            <div key={i} className={cx('whitespace-pre-wrap break-words', COLORS[l.kind])}>
              {l.text}
            </div>
          ))}
          {busy > 0 && <div className="animate-pulse text-slate-500">…</div>}
          <div ref={endRef} />
        </div>
        <div className="flex items-center gap-2 border-t border-white/10 px-4 py-3">
          <span className="font-mono text-emerald-400">&gt;</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            type={/^\/?(login|passcode)\s/i.test(input) ? 'password' : 'text'}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            placeholder={admin.authed ? 'พิมพ์คำสั่ง เช่น xp บอส 500' : 'login <รหัส>'}
            className="min-w-0 flex-1 bg-transparent font-mono text-sm text-white outline-none placeholder:text-slate-600"
          />
        </div>
      </div>
    </div>
  );
}
