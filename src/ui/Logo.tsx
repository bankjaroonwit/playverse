import { cx } from './cx';

/**
 * PLAYVERSE logo: a play button inside an orbit ring ("a universe of games"),
 * drawn in the app's sticker style (ink outline, pop pink, sun yellow).
 * The same mark is used for the favicon (public/favicon.svg).
 */
export function LogoMark({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      <rect x="3" y="6" width="56" height="55" rx="17" fill="#231942" />
      <rect x="3" y="3" width="56" height="55" rx="17" fill="#FF4D8D" stroke="#231942" strokeWidth="3" />
      {/* back half of the orbit */}
      <path
        d="M8.5 37.5 A25 8.5 -22 0 1 54.5 18.8"
        fill="none"
        stroke="#231942"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path
        d="M8.5 37.5 A25 8.5 -22 0 1 54.5 18.8"
        fill="none"
        stroke="#FFC93C"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* play button */}
      <path
        d="M24 17.5 L44 30.5 L24 43.5 Z"
        fill="#FFF6E9"
        stroke="#231942"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* front half of the orbit passes over the button */}
      <path
        d="M54.5 18.8 A25 8.5 -22 0 1 8.5 37.5"
        fill="none"
        stroke="#231942"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path
        d="M54.5 18.8 A25 8.5 -22 0 1 8.5 37.5"
        fill="none"
        stroke="#FFC93C"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* a little planet and a sparkle */}
      <circle cx="51" cy="45" r="4" fill="#FFC93C" stroke="#231942" strokeWidth="2.5" />
      <path d="M14 13 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z" fill="#FFF6E9" />
    </svg>
  );
}

/** Mark + wordmark, for the home screen header. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cx('inline-flex items-center', compact ? 'gap-2' : 'gap-2.5', className)}>
      <LogoMark size={compact ? 38 : 52} />
      <span className={cx('font-display tracking-tight', compact ? 'text-2xl' : 'text-4xl')}>
        PLAY<span className="text-pop">VERSE</span>
      </span>
    </span>
  );
}
