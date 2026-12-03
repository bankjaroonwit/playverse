import type { ReactNode } from 'react';

/**
 * PLAYVERSE avatar set (D-004): original SVG characters drawn in a 64×64 box.
 * The body takes the player's colour; outlines and faces use ink, so every avatar
 * stays readable on all eight player colours.
 */
const INK = '#231942';
const S = {
  stroke: INK,
  strokeWidth: 2.5,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
};

function Eyes({ y = 30, gap = 9, r = 3.2 }: { y?: number; gap?: number; r?: number }) {
  return (
    <>
      <circle cx={32 - gap} cy={y} r={r} fill={INK} />
      <circle cx={32 + gap} cy={y} r={r} fill={INK} />
      <circle cx={32 - gap + 1} cy={y - 1.2} r={r * 0.35} fill="#fff" />
      <circle cx={32 + gap + 1} cy={y - 1.2} r={r * 0.35} fill="#fff" />
    </>
  );
}

function Smile({ y = 40, w = 7 }: { y?: number; w?: number }) {
  return <path d={`M${32 - w} ${y} Q32 ${y + 6} ${32 + w} ${y}`} fill="none" {...S} />;
}

function Cheeks({ y = 37 }: { y?: number }) {
  return (
    <>
      <ellipse cx={18} cy={y} rx={3.5} ry={2.2} fill="#ff8fab" opacity={0.7} />
      <ellipse cx={46} cy={y} rx={3.5} ry={2.2} fill="#ff8fab" opacity={0.7} />
    </>
  );
}

type Draw = (c: string) => ReactNode;

const AVATARS = {
  blob: (c) => (
    <>
      <path d="M12 40c0-16 9-28 20-28s20 12 20 28c0 9-8 13-20 13s-20-4-20-13z" fill={c} {...S} />
      <Eyes y={32} />
      <Smile y={41} />
      <Cheeks y={38} />
    </>
  ),
  cat: (c) => (
    <>
      <path d="M14 26 12 8l14 10M50 26l2-18-14 10" fill={c} {...S} />
      <circle cx={32} cy={34} r={20} fill={c} {...S} />
      <Eyes y={32} />
      <path d="M30 38h4l-2 2.5z" fill={INK} />
      <path
        d="M32 40.5q-3 3-6 1M32 40.5q3 3 6 1M10 34h9M10 39l9-2M54 34h-9M54 39l-9-2"
        fill="none"
        {...S}
        strokeWidth={1.8}
      />
    </>
  ),
  bear: (c) => (
    <>
      <circle cx={15} cy={17} r={7} fill={c} {...S} />
      <circle cx={49} cy={17} r={7} fill={c} {...S} />
      <circle cx={32} cy={35} r={20} fill={c} {...S} />
      <ellipse cx={32} cy={42} rx={9} ry={7} fill="#fff" fillOpacity={0.7} {...S} />
      <Eyes y={31} gap={8} />
      <ellipse cx={32} cy={39.5} rx={3} ry={2} fill={INK} />
      <path d="M32 41.5v2.5" {...S} />
    </>
  ),
  frog: (c) => (
    <>
      <circle cx={20} cy={19} r={8} fill={c} {...S} />
      <circle cx={44} cy={19} r={8} fill={c} {...S} />
      <ellipse cx={32} cy={38} rx={22} ry={16} fill={c} {...S} />
      <circle cx={20} cy={19} r={4} fill="#fff" />
      <circle cx={44} cy={19} r={4} fill="#fff" />
      <circle cx={20} cy={19.5} r={2.3} fill={INK} />
      <circle cx={44} cy={19.5} r={2.3} fill={INK} />
      <path d="M18 40q14 10 28 0" fill="none" {...S} />
      <Cheeks y={36} />
    </>
  ),
  robot: (c) => (
    <>
      <path d="M32 14V7" {...S} />
      <circle cx={32} cy={6} r={3} fill="#ffc93c" {...S} />
      <rect x={13} y={14} width={38} height={34} rx={8} fill={c} {...S} />
      <rect x={8} y={26} width={5} height={10} rx={2} fill={c} {...S} />
      <rect x={51} y={26} width={5} height={10} rx={2} fill={c} {...S} />
      <rect x={19} y={23} width={10} height={8} rx={2} fill="#fff" {...S} />
      <rect x={35} y={23} width={10} height={8} rx={2} fill="#fff" {...S} />
      <circle cx={24} cy={27} r={2} fill={INK} />
      <circle cx={40} cy={27} r={2} fill={INK} />
      <path d="M22 39h20M26 39v3M32 39v3M38 39v3" {...S} strokeWidth={2} />
    </>
  ),
  ghost: (c) => (
    <>
      <path d="M13 54V30a19 19 0 0 1 38 0v24l-6.3-5-6.4 5-6.3-5-6.4 5-6.3-5z" fill={c} {...S} />
      <ellipse cx={24} cy={30} rx={3.5} ry={5} fill={INK} />
      <ellipse cx={40} cy={30} rx={3.5} ry={5} fill={INK} />
      <ellipse cx={32} cy={41} rx={3.5} ry={3} fill={INK} />
    </>
  ),
  alien: (c) => (
    <>
      <path d="M22 16 16 6M42 16l6-10" {...S} />
      <circle cx={16} cy={6} r={2.5} fill={c} {...S} />
      <circle cx={48} cy={6} r={2.5} fill={c} {...S} />
      <ellipse cx={32} cy={33} rx={20} ry={21} fill={c} {...S} />
      <ellipse cx={32} cy={29} rx={9} ry={8} fill="#fff" {...S} />
      <circle cx={33} cy={30} r={4.5} fill={INK} />
      <circle cx={34.5} cy={28.5} r={1.4} fill="#fff" />
      <Smile y={43} w={5} />
    </>
  ),
  bunny: (c) => (
    <>
      <ellipse cx={23} cy={14} rx={5} ry={13} fill={c} {...S} />
      <ellipse cx={41} cy={14} rx={5} ry={13} fill={c} {...S} />
      <ellipse cx={23} cy={15} rx={2} ry={8} fill="#ff8fab" opacity={0.7} />
      <ellipse cx={41} cy={15} rx={2} ry={8} fill="#ff8fab" opacity={0.7} />
      <circle cx={32} cy={38} r={18} fill={c} {...S} />
      <Eyes y={35} gap={7} />
      <path d="M30 41h4l-2 2z" fill={INK} />
      <path d="M30 46h4" {...S} strokeWidth={2} />
      <Cheeks y={42} />
    </>
  ),
  owl: (c) => (
    <>
      <path d="M12 16l8 6M52 16l-8 6" {...S} />
      <path d="M12 16c0 0 2 32 20 38c18-6 20-38 20-38c-6 4-12 5-20 5s-14-1-20-5z" fill={c} {...S} />
      <circle cx={23} cy={30} r={8} fill="#fff" {...S} />
      <circle cx={41} cy={30} r={8} fill="#fff" {...S} />
      <circle cx={23} cy={30} r={3.5} fill={INK} />
      <circle cx={41} cy={30} r={3.5} fill={INK} />
      <path d="M29 37h6l-3 5z" fill="#ffc93c" {...S} strokeWidth={2} />
    </>
  ),
  dino: (c) => (
    <>
      <path d="M20 16l4-7 4 6 4-7 4 7 4-6 4 7" fill="#ffc93c" {...S} />
      <path d="M14 34c0-12 8-20 18-20s18 8 18 20v6c0 8-8 13-18 13s-18-5-18-13z" fill={c} {...S} />
      <Eyes y={30} gap={9} />
      <path d="M20 42l4 3 4-3 4 3 4-3 4 3 4-3" fill="none" {...S} strokeWidth={2} />
    </>
  ),
  star: (c) => (
    <>
      <path
        d="M32 6l7.6 15.4 17 2.5-12.3 12 2.9 16.9L32 44.8l-15.2 8 2.9-16.9-12.3-12 17-2.5z"
        fill={c}
        {...S}
      />
      <Eyes y={29} gap={6} r={2.8} />
      <Smile y={35} w={5} />
    </>
  ),
  octo: (c) => (
    <>
      <path d="M14 34a18 18 0 0 1 36 0v7H14z" fill={c} {...S} />
      <path
        d="M14 41c0 3-4 4-4 8M22 41c0 4-2 6-2 10M32 41v11M42 41c0 4 2 6 2 10M50 41c0 3 4 4 4 8"
        fill="none"
        {...S}
      />
      <Eyes y={30} gap={7} />
      <Smile y={36} w={4} />
    </>
  ),
} satisfies Record<string, Draw>;

export type AvatarId = keyof typeof AVATARS;
// eslint-disable-next-line react-refresh/only-export-components
export const AVATAR_IDS = Object.keys(AVATARS) as AvatarId[];

// eslint-disable-next-line react-refresh/only-export-components
export function isAvatarId(id: string): id is AvatarId {
  return id in AVATARS;
}

export function Avatar({
  id,
  color,
  size = 48,
  className,
  title,
}: {
  id: string;
  color: string;
  size?: number;
  className?: string;
  title?: string;
}) {
  const draw: Draw = isAvatarId(id) ? AVATARS[id] : AVATARS.blob;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {draw(color)}
    </svg>
  );
}
