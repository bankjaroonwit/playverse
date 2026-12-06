import { useId, type ReactElement, type ReactNode, type SVGProps } from 'react';
import { INK } from '../_shared/ui';
import type { PieceType, Side } from './logic';

/**
 * Chess pieces drawn for Playverse: classic Staunton-like silhouettes in the app's
 * sticker style (ink outline), with a soft light-to-shade gradient, a two-tier base,
 * carved details and a small contact shadow. 45 × 45 artboard.
 */

const BODY: Record<Side, string> = { 0: '#fff8ec', 1: '#3d3263' };
const DETAIL: Record<Side, string> = { 0: '#8a6a4a', 1: '#cfc4ff' };
const ACCENT: Record<Side, string> = { 0: '#f2c14e', 1: '#ff8fb8' };

type El = ReactElement<SVGProps<SVGElement>>;

export function PieceArt({ type, side }: { type: PieceType; side: Side }) {
  const uid = useId().replace(/:/g, '');
  const shade = `ps${uid}`;
  const body = BODY[side];
  const detail = DETAIL[side];
  const accent = ACCENT[side];

  /** Each solid part: flat colour, then the light/shade wash, then the ink outline on top. */
  const solid = (key: string, el: El, fill = body) => {
    const Tag = el.type as 'path';
    const p = el.props as SVGProps<SVGPathElement>;
    return (
      <g key={key}>
        <Tag {...p} fill={fill} stroke="none" />
        <Tag {...p} fill={`url(#${shade})`} stroke="none" />
        <Tag {...p} fill="none" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
      </g>
    );
  };
  const line = (d: string, color = detail, w = 1.6) => (
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  );

  const base = (
    <>
      {solid('base1', <rect x="9" y="36" width="27" height="5" rx="2.5" />)}
      {solid('base2', <rect x="12" y="32.2" width="21" height="4.6" rx="2" />)}
    </>
  );

  let art: ReactNode;
  switch (type) {
    case 'p':
      art = (
        <>
          {solid('body', <path d="M16 32.5 C16.4 26.5 18.8 22.8 22.5 21.2 C26.2 22.8 28.6 26.5 29 32.5 Z" />)}
          {solid('collar', <ellipse cx="22.5" cy="20.4" rx="7" ry="2.3" />)}
          {solid('head', <circle cx="22.5" cy="12.8" r="6.4" />)}
          {base}
        </>
      );
      break;
    case 'r':
      art = (
        <>
          {solid('body', <path d="M15.5 32.5 L16.6 18.5 H28.4 L29.5 32.5 Z" />)}
          {solid('band', <rect x="14.2" y="16.2" width="16.6" height="3.4" rx="1.2" />)}
          {solid('top', <path d="M13 16.6 V8.2 H17.3 V11.4 H20.6 V8.2 H24.4 V11.4 H27.7 V8.2 H32 V16.6 Z" />)}
          {line('M21 23.5 V28.5 M24 23.5 V28.5')}
          {base}
        </>
      );
      break;
    case 'n':
      art = (
        <>
          {solid(
            'body',
            <path d="M13.2 32.5 C13.2 26.2 15.6 22.6 19.6 20.2 C17.1 20.9 14.7 22.2 12.7 24.2 C11 23.6 9.9 21.9 10.4 20 C12 14.8 15.6 10.6 20 9.1 L19.6 5.6 L23.2 8.2 L25.6 5.2 L26.9 9.2 C31.6 11.1 34.6 16.2 34.6 22.6 C34.6 26.6 33.1 29.6 32.1 32.5 Z" />,
          )}
          {line('M27.5 11.5 C30.5 14 31.8 18 31.6 22.5 M29.5 13 C32 16 32.8 19.5 32.6 24', detail, 1.4)}
          <circle cx="21.2" cy="14.2" r="1.7" fill={side === 0 ? INK : '#fff'} />
          <circle cx="12.6" cy="20.4" r="0.9" fill={side === 0 ? INK : '#fff'} />
          {line('M15.5 18 C17.5 17 19.5 17.4 20.6 18.6', detail, 1.3)}
          {base}
        </>
      );
      break;
    case 'b':
      art = (
        <>
          {solid(
            'mitre',
            <path d="M22.5 9.6 C15.8 14.4 15 21.6 17.6 27 H27.4 C30 21.6 29.2 14.4 22.5 9.6 Z" />,
          )}
          {solid('collar', <ellipse cx="22.5" cy="28.2" rx="7.4" ry="2.4" />)}
          {solid('neck', <path d="M17.5 30 H27.5 L28.6 32.6 H16.4 Z" />)}
          {solid('ball', <circle cx="22.5" cy="7" r="2.7" />, accent)}
          {line('M25.2 14 L20.6 20', side === 0 ? INK : '#fff', 2)}
          {base}
        </>
      );
      break;
    case 'q':
      art = (
        <>
          {solid(
            'crown',
            <path d="M12 27.5 L9 13.6 L14.6 19.4 L16.6 9.6 L20 18 L22.5 7.8 L25 18 L28.4 9.6 L30.4 19.4 L36 13.6 L33 27.5 Z" />,
          )}
          {solid('band', <rect x="11.4" y="26.6" width="22.2" height="5.4" rx="1.8" />)}
          {[
            [9, 12.2],
            [16.6, 8.2],
            [22.5, 6.4],
            [28.4, 8.2],
            [36, 12.2],
          ].map(([x, y]) => solid(`b${x}`, <circle cx={x} cy={y} r="2.2" />, accent))}
          <circle cx="17" cy="29.3" r="1.1" fill={detail} />
          <circle cx="22.5" cy="29.3" r="1.3" fill={accent} stroke={INK} strokeWidth={0.8} />
          <circle cx="28" cy="29.3" r="1.1" fill={detail} />
          {base}
        </>
      );
      break;
    default:
      art = (
        <>
          {solid(
            'body',
            <path d="M12.6 27.5 C10.2 21 14 15.6 18 15.6 C20 15.6 21.5 16.6 22.5 18.2 C23.5 16.6 25 15.6 27 15.6 C31 15.6 34.8 21 32.4 27.5 Z" />,
          )}
          {line('M22.5 18.6 V26.4')}
          {solid('band', <rect x="11.8" y="26.6" width="21.4" height="5.4" rx="1.8" />)}
          {solid('crossV', <rect x="21" y="2.4" width="3" height="11" rx="1" />, accent)}
          {solid('crossH', <rect x="17.8" y="5.2" width="9.4" height="3" rx="1" />, accent)}
          {solid('cap', <ellipse cx="22.5" cy="15" rx="3.2" ry="1.6" />)}
          {base}
        </>
      );
  }

  return (
    <svg viewBox="0 0 45 45" style={{ width: '100%', height: '100%', overflow: 'visible' }} aria-hidden>
      <defs>
        <linearGradient id={shade} x1="0" y1="0" x2="1" y2="0.25">
          <stop offset="0" stopColor="#fff" stopOpacity={side === 0 ? 0.75 : 0.32} />
          <stop offset="0.38" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={side === 0 ? 0.2 : 0.35} />
        </linearGradient>
      </defs>
      <ellipse cx="22.5" cy="42" rx="13" ry="2.2" fill="rgba(35,25,66,.22)" />
      {art}
    </svg>
  );
}
