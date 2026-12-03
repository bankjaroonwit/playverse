import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  canAddPlayer,
  cleanName,
  moveEntry,
  newId,
  pickAvatar,
  pickColor,
  type RosterEntry,
} from '@/core/players';
import { profilesRepo, type Profile } from '@/core/storage';

/**
 * Profiles live in IndexedDB; the roster (who is playing right now) is a lightweight
 * preference kept in LocalStorage so the party survives a reload.
 */
interface PlayersState {
  profiles: Profile[];
  profilesLoaded: boolean;
  roster: RosterEntry[];

  loadProfiles(): Promise<void>;
  createProfile(input: { name: string; avatarId: string; colorId: string }): Promise<Profile>;
  updateProfile(id: string, patch: Partial<Pick<Profile, 'name' | 'avatarId' | 'colorId'>>): Promise<void>;
  deleteProfile(id: string): Promise<void>;

  addGuest(name: string): void;
  addProfileToRoster(profileId: string): void;
  updateGuest(key: string, patch: Partial<{ name: string; avatarId: string }>): void;
  setColor(key: string, colorId: string): void;
  removeFromRoster(key: string): void;
  moveInRoster(key: string, dir: -1 | 1): void;
  clearRoster(): void;
}

export const usePlayers = create<PlayersState>()(
  persist(
    (set, get) => ({
      profiles: [],
      profilesLoaded: false,
      roster: [],

      async loadProfiles() {
        try {
          const profiles = await profilesRepo.list();
          set({ profiles, profilesLoaded: true });
        } catch (error) {
          console.error('[PLAYVERSE] could not load profiles', error);
          set({ profilesLoaded: true });
        }
      },

      async createProfile({ name, avatarId, colorId }) {
        const now = Date.now();
        const profile: Profile = {
          id: newId(),
          name: cleanName(name),
          avatarId,
          colorId,
          createdAt: now,
          updatedAt: now,
        };
        await profilesRepo.put(profile);
        set({ profiles: [...get().profiles, profile] });
        return profile;
      },

      async updateProfile(id, patch) {
        const current = get().profiles.find((p) => p.id === id);
        if (!current) return;
        const next: Profile = {
          ...current,
          ...patch,
          name: patch.name !== undefined ? cleanName(patch.name) || current.name : current.name,
          updatedAt: Date.now(),
        };
        await profilesRepo.put(next);
        set({ profiles: get().profiles.map((p) => (p.id === id ? next : p)) });
      },

      async deleteProfile(id) {
        await profilesRepo.remove(id);
        set({
          profiles: get().profiles.filter((p) => p.id !== id),
          roster: get().roster.filter((e) => !(e.kind === 'profile' && e.profileId === id)),
        });
      },

      addGuest(name) {
        const { roster } = get();
        if (!canAddPlayer(roster)) return;
        const usedAvatars = roster.map((e) => (e.kind === 'guest' ? e.avatarId : ''));
        set({
          roster: [
            ...roster,
            {
              key: newId('g-'),
              kind: 'guest',
              name: cleanName(name),
              avatarId: pickAvatar(usedAvatars, roster.length),
              colorId: pickColor(roster.map((e) => e.colorId)),
            },
          ],
        });
      },

      addProfileToRoster(profileId) {
        const { roster, profiles } = get();
        const profile = profiles.find((p) => p.id === profileId);
        if (!profile || !canAddPlayer(roster)) return;
        if (roster.some((e) => e.kind === 'profile' && e.profileId === profileId)) return;
        set({
          roster: [
            ...roster,
            {
              key: newId('p-'),
              kind: 'profile',
              profileId,
              colorId: pickColor(
                roster.map((e) => e.colorId),
                profile.colorId,
              ),
            },
          ],
        });
      },

      updateGuest(key, patch) {
        set({
          roster: get().roster.map((e) =>
            e.key === key && e.kind === 'guest'
              ? { ...e, ...patch, name: patch.name !== undefined ? cleanName(patch.name) || e.name : e.name }
              : e,
          ),
        });
      },

      setColor(key, colorId) {
        // Swap with whoever already has that colour, so colours stay unique.
        const roster = get().roster;
        const target = roster.find((e) => e.key === key);
        if (!target) return;
        set({
          roster: roster.map((e) =>
            e.key === key ? { ...e, colorId } : e.colorId === colorId ? { ...e, colorId: target.colorId } : e,
          ),
        });
      },

      removeFromRoster(key) {
        set({ roster: get().roster.filter((e) => e.key !== key) });
      },

      moveInRoster(key, dir) {
        set({ roster: moveEntry(get().roster, key, dir) });
      },

      clearRoster() {
        set({ roster: [] });
      },
    }),
    {
      name: 'playverse.roster',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ roster: s.roster }),
    },
  ),
);
