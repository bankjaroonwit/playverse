import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '@/core/i18n';
import { useOrientation, getOrientation } from '@/core/orientation';
import { createWakeLock, playSound } from '@/core/services';
import type { HandoffOptions } from '@/core/turn';
import { Avatar, Button, Icon, IconButton, Shape, Sheet, cx } from '@/ui';
import type { GameManifest, GameResult, SessionPlayer } from './contract';
import { GameController, type PauseReason, type PlatformOptions, type SessionConfig } from './controller';
import type { LifecycleState } from './lifecycle';

const COUNTDOWN_STEP_MS = 650;

/**
 * Mounts a game and renders the platform chrome around it: HUD, countdown, pause menu,
 * rotate prompt, loading and error states (docs/UX_SPECIFICATION.md §4).
 */
export function GameHost({
  manifest,
  session,
  platform,
  onExit,
  onFinish,
}: {
  manifest: GameManifest;
  session: SessionConfig;
  platform: PlatformOptions;
  onExit: () => void;
  onFinish: (result: GameResult) => void;
}) {
  const { t, locale } = useI18n();
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<GameController | null>(null);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const [state, setState] = useState<LifecycleState>('idle');
  const [pauseReason, setPauseReason] = useState<PauseReason | undefined>();
  const [scores, setScores] = useState<Record<string, number>>({});
  const [timerMs, setTimerMs] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [turnId, setTurnId] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<{
    player: SessionPlayer;
    options: HandoffOptions;
    done: () => void;
  } | null>(null);
  const platformRef = useRef(platform);
  useEffect(() => {
    platformRef.current = platform;
  }, [platform]);
  const sound = (name: Parameters<typeof playSound>[0]) =>
    platformRef.current.soundEnabled() && playSound(name);

  const orientation = useOrientation();
  const wrongOrientation = !manifest.orientations.includes(orientation);

  // Create / dispose the controller. Locale is fixed for the lifetime of one game.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const controller = new GameController({
      manifest,
      host,
      session,
      locale,
      getOrientation,
      // Read live preferences so toggling sound mid-game takes effect immediately.
      platform: {
        maxTouchPoints: platformRef.current.maxTouchPoints,
        soundEnabled: () => platformRef.current.soundEnabled(),
        hapticsEnabled: () => platformRef.current.hapticsEnabled(),
      },
      onState: (s, info) => {
        setState(s);
        setPauseReason(s === 'paused' ? info.pauseReason : undefined);
        if (s === 'ready' || s === 'disposed' || s === 'error') setHandoff(null);
      },
      onTurn: setTurnId,
      onHandoff: (player, options) =>
        new Promise<void>((resolve) => {
          setHandoff({ player, options, done: resolve });
        }),
      onScores: setScores,
      onTimer: setTimerMs,
      onFinish: (r) => onFinishRef.current(r),
    });
    controllerRef.current = controller;
    void controller.load();
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- locale/platform read once or via ref
  }, [manifest, session]);

  // Countdown whenever the game becomes ready (first start and every restart).
  useEffect(() => {
    if (state !== 'ready' || wrongOrientation) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    [3, 2, 1, 0].forEach((n, i) =>
      timers.push(
        setTimeout(() => {
          setCountdown(n);
          sound(n === 0 ? 'go' : 'countdown');
        }, i * COUNTDOWN_STEP_MS),
      ),
    );
    timers.push(
      setTimeout(() => {
        setCountdown(null);
        controllerRef.current?.start();
      }, 4 * COUNTDOWN_STEP_MS),
    );
    return () => {
      timers.forEach(clearTimeout);
      setCountdown(null);
    };
  }, [state, wrongOrientation]);

  // Auto-pause: wrong orientation, or app sent to background.
  useEffect(() => {
    if (wrongOrientation) controllerRef.current?.pause('orientation');
  }, [wrongOrientation, state]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') controllerRef.current?.pause('hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Keep the screen awake only while actually playing.
  useEffect(() => {
    if (state !== 'running') return;
    const lock = createWakeLock();
    void lock.acquire();
    return () => lock.release();
  }, [state]);

  const c = () => controllerRef.current;
  const showPauseMenu = state === 'paused' && !wrongOrientation;
  // Keep every player's chip on screen: shorter names from 3 players; just the player's
  // colour shape + score from 5 players, or from 3 when the timer also needs room.
  const playerCount = session.players.length;
  const compact = playerCount >= 3;
  const tiny = playerCount >= 5 || (compact && timerMs !== null);

  return (
    <div
      className="fixed inset-0 flex flex-col bg-canvas"
      data-game-state={state}
      data-pause-reason={pauseReason}
    >
      {/* HUD — outside the play area */}
      <header className="pt-safe px-safe flex items-center gap-2 pb-2">
        <div
          className={cx('scrollbar-none flex min-w-0 flex-1 overflow-x-auto', compact ? 'gap-1' : 'gap-1.5')}
        >
          {session.players.map((p) => (
            <div
              key={p.id}
              aria-current={turnId === p.id && session.mode !== 'sameScreen' && session.players.length > 1}
              className={cx(
                'flex shrink-0 items-center rounded-pill border-2 border-ink py-1 pl-1.5 transition-colors',
                compact ? 'gap-1 pr-2' : 'gap-1.5 pr-3',
                turnId === p.id && session.mode !== 'sameScreen' && session.players.length > 1
                  ? 'bg-sun'
                  : 'bg-surface',
              )}
            >
              {tiny ? (
                <Avatar id={p.avatarId} color={p.color.hex} size={22} />
              ) : (
                <Shape shape={p.color.shape} color={p.color.hex} size={18} />
              )}
              {!tiny && (
                <span className={cx('truncate text-sm', compact ? 'max-w-12' : 'max-w-24')}>{p.name}</span>
              )}
              {manifest.hudScores !== false && (
                <span className="font-display text-base tabular-nums" aria-label={t.play.score}>
                  {scores[p.id] ?? 0}
                </span>
              )}
            </div>
          ))}
        </div>
        {timerMs !== null && (
          <div
            className="flex items-center gap-1 rounded-pill bg-ink px-3 py-1 font-display text-white tabular-nums"
            aria-label={t.play.time}
          >
            <Icon name="clock" size={18} />
            {Math.ceil(timerMs / 1000)}
          </div>
        )}
        {state === 'idle' || state === 'loading' || state === 'ready' ? (
          // Before play starts there is nothing to pause, but players can always leave.
          <IconButton icon="exit" label={t.play.exit} onClick={onExit} />
        ) : (
          <IconButton
            icon="pause"
            label={t.play.pause}
            disabled={state !== 'running'}
            onClick={() => c()?.pause('user')}
          />
        )}
      </header>

      {/* Play area — the game owns everything inside hostRef */}
      <main className="px-safe pb-safe relative min-h-0 flex-1">
        <div
          ref={hostRef}
          className="play-surface relative h-full w-full overflow-hidden rounded-card border-2 border-ink bg-surface"
          onContextMenu={(e) => e.preventDefault()}
        />

        {(state === 'idle' || state === 'loading') && (
          <Overlay>
            <div className="size-12 animate-spin rounded-full border-4 border-line border-t-pop" />
            <p className="mt-3 text-ink-soft">{t.common.loading}</p>
          </Overlay>
        )}

        {countdown !== null && (
          <Overlay transparent>
            <span
              key={countdown}
              className="animate-pop-in font-display text-8xl text-pop drop-shadow-[0_4px_0_#231942]"
            >
              {countdown === 0 ? t.play.go : countdown}
            </span>
          </Overlay>
        )}

        {state === 'error' && (
          <Overlay>
            <p className="text-5xl">😵</p>
            <h2 className="mt-2 text-2xl">{t.play.loadError}</h2>
            <div className="mt-5 flex gap-3">
              <Button icon="restart" onClick={() => void c()?.load()}>
                {t.common.retry}
              </Button>
              <Button variant="secondary" icon="exit" onClick={onExit}>
                {t.play.exit}
              </Button>
            </div>
          </Overlay>
        )}
      </main>

      {wrongOrientation && state !== 'error' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-canvas p-8 text-center">
          <Icon name="rotate" size={72} className="animate-wiggle text-pop" />
          <h2 className="mt-4 text-2xl">{t.play.rotateTitle}</h2>
          <p className="mt-1 text-ink-soft">
            {t.play.rotateBody(manifest.orientations.map((o) => t.orientation[o]).join(' / '))}
          </p>
          <Button variant="ghost" icon="exit" className="mt-6" onClick={onExit}>
            {t.play.exit}
          </Button>
        </div>
      )}

      {handoff && !wrongOrientation && state !== 'error' && (
        <button
          type="button"
          className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 p-8 text-center"
          style={{ backgroundColor: handoff.player.color.hex, color: handoff.player.color.onHex }}
          onClick={() => {
            if (state !== 'running') return; // paused: resume first
            sound('handoff');
            const done = handoff.done;
            setHandoff(null);
            done();
          }}
        >
          <span className="text-lg opacity-90">{t.play.passTo}</span>
          <span className="animate-pop-in rounded-full border-4 border-ink bg-surface p-3">
            <Avatar id={handoff.player.avatarId} color={handoff.player.color.hex} size={112} />
          </span>
          <span className="font-display text-5xl">{handoff.player.name}</span>
          {handoff.options.message && <span className="max-w-xs text-lg">{handoff.options.message}</span>}
          <span className="mt-4 rounded-pill border-2 border-ink bg-surface px-6 py-3 font-display text-xl text-ink shadow-pop-sm">
            {t.play.tapWhenReady}
          </span>
        </button>
      )}

      <Sheet open={showPauseMenu} onClose={() => c()?.resume()} labelledBy="pause-title">
        <h2 id="pause-title" className="text-center text-2xl">
          {t.play.paused}
        </h2>
        <div className="mt-5 flex flex-col gap-3">
          <Button size="lg" icon="play" block onClick={() => c()?.resume()}>
            {t.play.resume}
          </Button>
          <Button size="lg" variant="secondary" icon="restart" block onClick={() => c()?.reset()}>
            {t.play.restart}
          </Button>
          <Button size="lg" variant="ghost" icon="exit" block onClick={onExit}>
            {t.play.exit}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function Overlay({ children, transparent }: { children: ReactNode; transparent?: boolean }) {
  return (
    <div
      className={
        'absolute inset-0 flex flex-col items-center justify-center text-center ' +
        (transparent ? 'pointer-events-none' : 'bg-canvas/90')
      }
    >
      {children}
    </div>
  );
}
