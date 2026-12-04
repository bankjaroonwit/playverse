// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { profilesRepo } from '@/core/storage';
import ProfilesPage from '@/pages/ProfilesPage';
import { usePlayers } from '@/stores/players';

// Node's own localStorage is off without a flag: give zustand's persist a working one
// before the stores are created.
vi.hoisted(() => {
  const mem = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, String(v)),
      removeItem: (k: string) => void mem.delete(k),
      clear: () => mem.clear(),
      key: (i: number) => [...mem.keys()][i] ?? null,
      get length() {
        return mem.size;
      },
    },
  });
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wait = (ms = 100) => new Promise((r) => setTimeout(r, ms));

function button(root: HTMLElement, text: string) {
  const b = [...root.querySelectorAll('button')].find((x) => x.textContent?.trim() === text);
  if (!b) throw new Error(`no button "${text}"`);
  return b;
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Profiles page', () => {
  it('creates a profile from the form and shows it', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(MemoryRouter, { initialEntries: ['/profiles'] }, createElement(ProfilesPage)),
      );
    });
    await act(async () => {
      button(host, 'สร้างโปรไฟล์').click();
    });
    const dialog = host.querySelector<HTMLElement>('[role=dialog]')!;
    expect(dialog).toBeTruthy();
    await act(async () => {
      type(dialog.querySelector('input')!, 'มะลิ');
    });
    await act(async () => {
      button(dialog, 'บันทึก').click();
      await wait();
    });
    expect(host.querySelector('[role=dialog]')).toBeNull();
    expect(usePlayers.getState().profiles.map((p) => p.name)).toContain('มะลิ');
    expect((await profilesRepo.list()).map((p) => p.name)).toContain('มะลิ');
    expect(host.textContent).toContain('มะลิ');
    act(() => root.unmount());
  });
});
