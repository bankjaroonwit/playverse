import {
  INTRO_SECONDS,
  audioContext,
  musicPlaying,
  playIntro,
  playSound,
  startMusic,
  stopMusic,
  unlockAudio,
} from '@/core/services';
import { useSettings } from '@/stores/settings';

/**
 * App-wide sound outside the games: the intro jingle when the app opens, a click on
 * menu buttons, and the menu music. Browsers only allow audio after the first tap, so
 * where the jingle can't play straight away it plays on that tap instead. The music
 * stops during a game (games have their own sounds, and the song games need quiet).
 */

/** Things that sound like a button when tapped. */
const CLICKABLE =
  'button, a[href], [role="button"], [role="switch"], [role="radio"], [role="tab"], [role="checkbox"], summary, select';

/** Pure, unit-tested: should the menu music play right now? */
export function wantsMusic(opts: {
  enabled: boolean;
  unlocked: boolean;
  introPlaying: boolean;
  path: string;
  hidden: boolean;
}): boolean {
  return opts.enabled && opts.unlocked && !opts.introPlaying && !opts.hidden && !isGamePath(opts.path);
}

export function isGamePath(path: string): boolean {
  return /(^|\/)play\//.test(path);
}

export function startAppAudio(getPath: () => string, onPathChange: (cb: () => void) => void): void {
  let introDone = false;
  let introPlaying = false;
  let unlocked = false;

  const sync = () => {
    const want = wantsMusic({
      enabled: useSettings.getState().music,
      unlocked,
      introPlaying,
      path: getPath(),
      hidden: document.visibilityState === 'hidden',
    });
    if (want && !musicPlaying()) startMusic();
    else if (!want && musicPlaying()) stopMusic();
  };

  const intro = () => {
    if (introDone) return;
    introDone = true;
    if (!useSettings.getState().sound || isGamePath(getPath())) return;
    introPlaying = true;
    playIntro();
    window.setTimeout(() => {
      introPlaying = false;
      sync();
    }, INTRO_SECONDS * 1000);
  };

  const onUnlocked = (ok: boolean) => {
    if (!ok) return;
    unlocked = true;
    intro();
    sync();
  };

  // Some browsers already allow sound (e.g. an installed app opened again): try now.
  if (audioContext()?.state === 'running') onUnlocked(true);

  window.addEventListener(
    'pointerdown',
    () => {
      if (!unlocked) void unlockAudio().then(onUnlocked);
    },
    { capture: true, passive: true },
  );

  // Menu clicks (the game screen makes its own sounds).
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest(CLICKABLE) : null;
      if (!el || isGamePath(getPath()) || el.matches(':disabled, [aria-disabled="true"]')) return;
      if (useSettings.getState().sound) playSound('click');
    },
    { capture: true },
  );

  document.addEventListener('visibilitychange', sync);
  onPathChange(sync);
  useSettings.subscribe(sync);
}
