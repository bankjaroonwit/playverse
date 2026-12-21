import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Admin console state. Everything is local to this device: PLAYVERSE has no server, so
 * the passcode only keeps the console away from casual players, it is not real security.
 * Grants are kept apart from history so they can be removed again without touching records.
 */
export interface AdminGrants {
  /** profile id → bonus XP added on top of the XP earned from records (may be negative). */
  xp: Record<string, number>;
  /** profile id → achievement ids granted regardless of stats. */
  achievements: Record<string, string[]>;
}

interface AdminState {
  /** Hash of a custom passcode; null means the default one. */
  passHash: string | null;
  grants: AdminGrants;
  /** Console visible (not persisted). */
  open: boolean;
  /** Logged in for this tab (kept in sessionStorage, not with the rest). */
  authed: boolean;

  setOpen(open: boolean): void;
  login(code: string): boolean;
  logout(): void;
  setPasscode(code: string): void;
  addXp(profileId: string, amount: number): void;
  grantAchievements(profileId: string, ids: string[]): void;
  clearGrants(profileId?: string): void;
}

/** FNV-1a: keeps the passcode out of plain sight in storage and source. Not cryptographic. */
export function hashCode(code: string): string {
  let h = 0x811c9dc5;
  for (const ch of code.trim()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Hash of the default passcode "pv-admin". */
export const DEFAULT_PASS_HASH = hashCode('pv-admin');

const AUTH_KEY = 'playverse.admin.authed';
const readAuthed = () => {
  try {
    return sessionStorage.getItem(AUTH_KEY) === '1';
  } catch {
    return false;
  }
};
const writeAuthed = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(AUTH_KEY, '1');
    else sessionStorage.removeItem(AUTH_KEY);
  } catch {
    /* private mode: stay logged in for this page only */
  }
};

export const useAdmin = create<AdminState>()(
  persist(
    (set, get) => ({
      passHash: null,
      grants: { xp: {}, achievements: {} },
      open: false,
      authed: typeof window !== 'undefined' && readAuthed(),

      setOpen: (open) => set({ open }),
      login(code) {
        const ok = hashCode(code) === (get().passHash ?? DEFAULT_PASS_HASH);
        if (ok) {
          writeAuthed(true);
          set({ authed: true });
        }
        return ok;
      },
      logout() {
        writeAuthed(false);
        set({ authed: false });
      },
      setPasscode: (code) => set({ passHash: hashCode(code) }),
      addXp(profileId, amount) {
        const { grants } = get();
        const next = (grants.xp[profileId] ?? 0) + Math.trunc(amount);
        const xp = { ...grants.xp, [profileId]: next };
        if (next === 0) delete xp[profileId];
        set({ grants: { ...grants, xp } });
      },
      grantAchievements(profileId, ids) {
        const { grants } = get();
        const had = grants.achievements[profileId] ?? [];
        const merged = [...new Set([...had, ...ids])];
        set({ grants: { ...grants, achievements: { ...grants.achievements, [profileId]: merged } } });
      },
      clearGrants(profileId) {
        if (!profileId) return set({ grants: { xp: {}, achievements: {} } });
        const { grants } = get();
        const xp = { ...grants.xp };
        const achievements = { ...grants.achievements };
        delete xp[profileId];
        delete achievements[profileId];
        set({ grants: { xp, achievements } });
      },
    }),
    {
      name: 'playverse.admin',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ passHash: s.passHash, grants: s.grants }),
    },
  ),
);
