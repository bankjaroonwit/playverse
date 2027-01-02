/* eslint-disable react-refresh/only-export-components -- hasArt() lives beside the art it describes */
import type { ReactNode } from 'react';

/**
 * Cover art for game cards: a tiny scene of how each game plays, drawn in the app's
 * sticker style (ink outlines, flat colours). 160 × 96 artboard; games without art
 * (dev fixtures) fall back to their emoji.
 */
const I = '#231942';
const PINK = '#ff4d8d';
const SUN = '#ffc93c';
const PAPER = '#fff6e9';
const GREEN = '#2ec27e';
const BLUE = '#3a86ff';
const PURPLE = '#8b5cf6';
const ORANGE = '#ff6b3d';
const RED = '#e5383b';
const W = { stroke: I, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const Txt = ({
  x,
  y,
  size = 16,
  fill = I,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  fill?: string;
  children: ReactNode;
}) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    fontFamily="Mitr, Kanit, sans-serif"
    fontWeight={600}
    fill={fill}
    textAnchor="middle"
  >
    {children}
  </text>
);

const ART: Record<string, ReactNode> = {
  // Reaction Rush: wait for green, then slap
  'reaction-rush': (
    <>
      <rect x="50" y="12" width="60" height="74" rx="14" fill={PAPER} {...W} />
      <circle cx="80" cy="32" r="11" fill="#d9d3e6" {...W} />
      <circle cx="80" cy="64" r="15" fill={GREEN} {...W} />
      <path d="M84 54 l-9 12 h8 l-5 11 12 -15 h-8 z" fill={SUN} {...W} strokeWidth={2} />
      <path d="M30 30 l-12 -6 M28 48 h-14 M30 66 l-12 6 M130 30 l12 -6 M132 48 h14 M130 66 l12 6" {...W} />
    </>
  ),
  // Quiz Mayhem: four colour answers
  'quiz-mayhem': (
    <>
      <rect x="34" y="8" width="92" height="22" rx="8" fill={PAPER} {...W} />
      <Txt x={80} y={25}>
        ? ? ?
      </Txt>
      {[
        [34, 38, RED, 'A'],
        [84, 38, BLUE, 'B'],
        [34, 64, SUN, 'C'],
        [84, 64, GREEN, 'D'],
      ].map(([x, y, c, l]) => (
        <g key={l as string}>
          <rect x={x as number} y={y as number} width="42" height="22" rx="7" fill={c as string} {...W} />
          <Txt x={(x as number) + 21} y={(y as number) + 16} size={14} fill="#fff">
            {l}
          </Txt>
        </g>
      ))}
    </>
  ),
  // Physics Chaos: balls bumping on a shrinking arena
  'physics-chaos': (
    <>
      <ellipse cx="80" cy="64" rx="62" ry="22" fill={PAPER} {...W} />
      <circle cx="60" cy="52" r="13" fill={PINK} {...W} />
      <circle cx="98" cy="50" r="13" fill={BLUE} {...W} />
      <circle cx="82" cy="72" r="11" fill={SUN} {...W} />
      <path d="M74 40 l4 -9 M80 42 l7 -8 M70 44 l-3 -9" {...W} />
      <path d="M118 40 h12 M116 50 h16" {...W} />
    </>
  ),
  // Draw & Guess: a doodle and a pencil
  'draw-guess': (
    <>
      <rect x="22" y="10" width="92" height="76" rx="10" fill="#fff" {...W} />
      <path d="M40 66 l18 -20 18 20 z M44 66 v12 h28 v-12" fill="none" {...W} />
      <circle cx="94" cy="32" r="9" fill={SUN} {...W} />
      <g transform="rotate(35 128 50)">
        <rect x="120" y="22" width="14" height="48" rx="3" fill={SUN} {...W} />
        <path d="M120 70 l7 14 7 -14 z" fill={PAPER} {...W} />
      </g>
      <Txt x={138} y={24} size={20} fill={PINK}>
        ?
      </Txt>
    </>
  ),
  // Hot Potato: a bomb with a lit fuse
  'hot-potato': (
    <>
      <circle cx="78" cy="56" r="28" fill="#3b2f5c" {...W} />
      <rect x="84" y="22" width="14" height="10" rx="3" fill="#6b5b95" {...W} transform="rotate(25 91 27)" />
      <path d="M98 22 q8 -10 18 -6" fill="none" {...W} />
      <path d="M118 8 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 z" fill={SUN} {...W} strokeWidth={2} />
      <circle cx="68" cy="48" r="5" fill="#fff" opacity={0.5} />
      <path d="M24 70 q-8 -16 8 -26 M136 70 q8 -16 -8 -26" fill="none" {...W} />
      <path d="M28 40 l4 4 -6 2 M132 40 l-4 4 6 2" fill="none" {...W} />
    </>
  ),
  // Bluff It: truth or lie bubbles
  'bluff-it': (
    <>
      <path
        d="M18 14 h56 a8 8 0 0 1 8 8 v26 a8 8 0 0 1 -8 8 h-34 l-10 10 v-10 h-4 a8 8 0 0 1 -8 -8 v-26 a8 8 0 0 1 8 -8 z"
        fill={GREEN}
        {...W}
      />
      <Txt x={47} y={44} size={22} fill="#fff">
        ✓
      </Txt>
      <path
        d="M86 30 h56 a8 8 0 0 1 8 8 v26 a8 8 0 0 1 -8 8 h-4 v10 l-10 -10 h-34 a8 8 0 0 1 -8 -8 v-26 a8 8 0 0 1 8 -8 z"
        fill={PINK}
        {...W}
      />
      <Txt x={115} y={60} size={22} fill="#fff">
        ✗
      </Txt>
    </>
  ),
  // Memory Flip: card grid with a matching pair
  'memory-flip': (
    <>
      {[0, 1, 2, 3].map((c) =>
        [0, 1].map((r) => {
          const x = 22 + c * 30;
          const y = 12 + r * 38;
          const open = (c === 0 && r === 1) || (c === 3 && r === 0);
          return (
            <g key={`${c}${r}`}>
              <rect x={x} y={y} width="26" height="34" rx="5" fill={open ? '#fff' : PURPLE} {...W} />
              {open && <circle cx={x + 13} cy={y + 17} r="7" fill={RED} {...W} strokeWidth={2} />}
              {!open && (
                <Txt x={x + 13} y={y + 22} size={14} fill="#fff">
                  ?
                </Txt>
              )}
            </g>
          );
        }),
      )}
    </>
  ),
  // One Wrong Choice: three doors
  'one-wrong-choice': (
    <>
      {[30, 68, 106].map((x, i) => (
        <g key={x}>
          <rect x={x} y="16" width="26" height="66" rx="4" fill={i === 1 ? '#3b2f5c' : '#c2865a'} {...W} />
          <circle cx={x + 20} cy="50" r="2.5" fill={SUN} {...W} strokeWidth={1.5} />
        </g>
      ))}
      <Txt x={81} y={56} size={20} fill={SUN}>
        ?
      </Txt>
    </>
  ),
  // Aim Panic: targets and a crosshair
  'aim-panic': (
    <>
      <circle cx="60" cy="50" r="28" fill="#fff" {...W} />
      <circle cx="60" cy="50" r="19" fill={PINK} {...W} />
      <circle cx="60" cy="50" r="9" fill="#fff" {...W} />
      <circle cx="122" cy="30" r="12" fill={SUN} {...W} />
      <circle cx="122" cy="30" r="5" fill="#fff" {...W} strokeWidth={2} />
      <circle cx="118" cy="70" r="9" fill="#3b2f5c" {...W} />
      <path d="M60 14 v14 M60 72 v14 M24 50 h14 M82 50 h14" {...W} />
    </>
  ),
  // Dodge Master: falling rocks, a runner below
  'dodge-master': (
    <>
      <path d="M40 18 l12 -6 10 8 -4 12 -14 2 z" fill="#8d7b68" {...W} />
      <path d="M96 30 l14 -4 8 10 -8 10 -14 -4 z" fill="#8d7b68" {...W} />
      <path d="M128 10 l8 -2 4 6 -6 6 -7 -3 z" fill="#8d7b68" {...W} />
      <path d="M52 34 v8 M108 48 v8" {...W} />
      <circle cx="80" cy="64" r="9" fill={SUN} {...W} />
      <path d="M72 88 q8 -14 16 0" fill={PINK} {...W} />
      <path d="M20 90 h120" {...W} />
    </>
  ),
  // Perfect Stack: wobbly cake layers
  'perfect-stack': (
    <>
      <rect x="44" y="70" width="72" height="16" rx="4" fill={PINK} {...W} />
      <rect x="50" y="54" width="62" height="16" rx="4" fill={SUN} {...W} />
      <rect x="58" y="38" width="50" height="16" rx="4" fill="#fff" {...W} />
      <rect x="72" y="14" width="44" height="14" rx="4" fill={GREEN} {...W} />
      <path d="M60 22 h6 M122 20 h6" {...W} />
    </>
  ),
  // Obstacle Panic: runner jumping a block
  'obstacle-panic': (
    <>
      <path d="M10 82 h140" {...W} />
      <rect x="92" y="60" width="18" height="22" rx="3" fill={ORANGE} {...W} />
      <rect x="126" y="66" width="14" height="16" rx="3" fill={ORANGE} {...W} />
      <circle cx="62" cy="28" r="10" fill={SUN} {...W} />
      <path d="M62 38 l-4 16 M58 54 l-12 6 M58 54 l12 8 M60 44 l-12 -4 M60 44 l12 -6" fill="none" {...W} />
      <path d="M26 40 h14 M22 50 h14" {...W} />
    </>
  ),
  // Number Mayhem: number tiles
  'number-mayhem': (
    <>
      {[
        [14, 16, '3', SUN],
        [50, 16, '5', '#fff'],
        [86, 16, '2', BLUE],
        [32, 52, '7', PINK],
        [68, 52, '8', GREEN],
      ].map(([x, y, n, c]) => (
        <g key={`${x}${y}`}>
          <rect x={x as number} y={y as number} width="30" height="28" rx="7" fill={c as string} {...W} />
          <Txt x={(x as number) + 15} y={(y as number) + 21} size={18}>
            {n}
          </Txt>
        </g>
      ))}
      <Txt x={130} y={74} size={22}>
        =10
      </Txt>
    </>
  ),
  // Word Scramble: shuffled letter tiles
  'word-scramble': (
    <>
      {['ก', 'ล', 'า', 'ม'].map((l, i) => (
        <g key={l} transform={`rotate(${[-10, 8, -4, 12][i]} ${30 + i * 34} 48)`}>
          <rect
            x={14 + i * 34}
            y="32"
            width="30"
            height="32"
            rx="7"
            fill={[SUN, '#fff', PINK, BLUE][i]}
            {...W}
          />
          <Txt x={29 + i * 34} y={56} size={18}>
            {l}
          </Txt>
        </g>
      ))}
      <path d="M40 80 q40 14 80 0" fill="none" {...W} strokeDasharray="4 6" />
    </>
  ),
  // Logic Trap: a little maze with a tricky exit
  'logic-trap': (
    <>
      <rect x="30" y="10" width="100" height="76" rx="8" fill="#fff" {...W} />
      <path d="M30 34 h50 M100 10 v40 M54 58 h76 M54 58 v-12 M80 86 v-14" fill="none" {...W} />
      <circle cx="42" cy="22" r="6" fill={PINK} {...W} />
      <path d="M116 70 l4 -8 4 8 z" fill={SUN} {...W} />
      <Txt x={66} y={78} size={16} fill={PURPLE}>
        ?
      </Txt>
    </>
  ),
  // Clickageddon: the big red button and coins
  clickageddon: (
    <>
      <ellipse cx="74" cy="70" rx="40" ry="12" fill="#6b5b95" {...W} />
      <path d="M40 66 v-12 a34 12 0 0 1 68 0 v12" fill={RED} {...W} />
      <ellipse cx="74" cy="54" rx="34" ry="12" fill="#ff6b6b" {...W} />
      {[
        [124, 24],
        [138, 48],
        [116, 60],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="9" fill={SUN} {...W} />
          <Txt x={x!} y={y! + 5} size={12}>
            ฿
          </Txt>
        </g>
      ))}
    </>
  ),
  // Falling Floor: tiles cracking under the players
  'falling-floor': (
    <>
      {[0, 1, 2, 3, 4].map((c) =>
        [0, 1, 2].map((r) =>
          (c === 1 && r === 2) || (c === 3 && r === 0) ? null : (
            <rect
              key={`${c}${r}`}
              x={20 + c * 24}
              y={14 + r * 24}
              width="22"
              height="22"
              rx="4"
              fill={c === 2 && r === 1 ? '#e0c9a6' : PAPER}
              {...W}
              strokeWidth={2}
            />
          ),
        ),
      )}
      <path d="M68 40 l6 6 -4 4 6 6" fill="none" {...W} strokeWidth={2} />
      <circle cx="56" cy="26" r="7" fill={PINK} {...W} />
      <circle cx="104" cy="50" r="7" fill={BLUE} {...W} />
    </>
  ),
  // Random Disaster: island, volcano and a meteor
  'random-disaster': (
    <>
      <path d="M6 76 q74 -10 148 0 v16 h-148 z" fill={BLUE} {...W} />
      <path
        d="M20 84 q6 -4 12 0 M120 86 q6 -4 12 0"
        fill="none"
        stroke="#fff"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <path d="M30 78 l26 -36 h14 l26 36 z" fill="#8d6e63" {...W} />
      <path d="M56 42 q7 -14 14 0" fill={ORANGE} {...W} />
      <circle cx="124" cy="24" r="10" fill={ORANGE} {...W} />
      <path d="M116 32 l-14 14 M120 36 l-8 10 M130 32 l-6 10" {...W} />
      <circle cx="104" cy="70" r="6" fill={SUN} {...W} />
    </>
  ),
  // Unstable Tower: a crane dropping a block on a wobbly stack
  'unstable-tower': (
    <>
      <path d="M30 12 h96 M78 12 v14" {...W} />
      <rect x="66" y="26" width="26" height="14" rx="3" fill={SUN} {...W} />
      <rect x="56" y="70" width="44" height="14" rx="3" fill={PINK} {...W} />
      <rect x="62" y="56" width="34" height="14" rx="3" fill={BLUE} {...W} transform="rotate(-6 79 63)" />
      <rect x="64" y="44" width="28" height="12" rx="3" fill={GREEN} {...W} transform="rotate(8 78 50)" />
      <path d="M40 86 h80" {...W} />
    </>
  ),
  // Rage Quit: spikes, a jumper and the flag
  'rage-quit': (
    <>
      <path d="M10 80 h40 M70 80 h80" {...W} />
      <path d="M50 80 l5 -10 5 10 5 -10 5 10" fill="#cfd8dc" {...W} />
      <rect x="98" y="58" width="22" height="22" fill="#6b5b95" {...W} />
      <path d="M134 80 v-34" {...W} />
      <path d="M134 46 l14 6 -14 6 z" fill={GREEN} {...W} />
      <rect x="54" y="30" width="14" height="16" rx="3" fill={RED} {...W} />
      <path d="M44 50 l-6 4 M76 50 l6 4" {...W} />
      <Txt x={30} y={36} size={18} fill={RED}>
        !!
      </Txt>
    </>
  ),
  // Ohana Cards: a fan of cards
  'ohana-cards': (
    <>
      {[-24, -8, 8, 24].map((a, i) => (
        <g key={a} transform={`rotate(${a} 80 96)`}>
          <rect
            x="62"
            y="18"
            width="36"
            height="52"
            rx="6"
            fill={i === 3 ? '#fff' : i % 2 ? '#ff7aa8' : PINK}
            {...W}
          />
        </g>
      ))}
      <g transform="rotate(24 80 96)">
        <Txt x={72} y={38} size={13} fill={RED}>
          K
        </Txt>
        <circle cx="80" cy="50" r="7" fill={PINK} {...W} strokeWidth={2} />
        <circle cx="80" cy="50" r="2.5" fill={SUN} />
      </g>
    </>
  ),
  // Song Snap: headphones and notes
  'song-snap': (
    <>
      <path d="M48 62 v-14 a32 32 0 0 1 64 0 v14" fill="none" {...W} strokeWidth={5} />
      <rect x="38" y="54" width="18" height="28" rx="7" fill={PINK} {...W} />
      <rect x="104" y="54" width="18" height="28" rx="7" fill={PINK} {...W} />
      <path d="M74 50 v-18 l14 -4 v18" fill="none" {...W} />
      <circle cx="71" cy="51" r="4" fill={I} />
      <circle cx="85" cy="47" r="4" fill={I} />
      <rect x="124" y="12" width="26" height="16" rx="8" fill={SUN} {...W} />
      <Txt x={137} y={25} size={11}>
        2s
      </Txt>
    </>
  ),
  // Lyric Guess: a microphone and a speech bubble
  'lyric-guess': (
    <>
      <rect x="34" y="16" width="22" height="34" rx="11" fill="#cfd8dc" {...W} />
      <path d="M28 40 a17 17 0 0 0 34 0 M45 57 v14 M36 72 h18" fill="none" {...W} />
      <path
        d="M74 18 h66 a8 8 0 0 1 8 8 v28 a8 8 0 0 1 -8 8 h-46 l-12 12 v-12 h-8 a8 8 0 0 1 -8 -8 v-28 a8 8 0 0 1 8 -8 z"
        fill="#fff"
        {...W}
      />
      <path d="M84 32 h46 M84 44 h32" {...W} />
      <circle cx="130" cy="44" r="2" fill={I} />
      <circle cx="137" cy="44" r="2" fill={I} />
    </>
  ),
  // Word Search: a letter grid with a found word circled and a magnifier
  'word-search': (
    <>
      <rect x="22" y="8" width="84" height="80" rx="10" fill="#fff" {...W} />
      {['C A T Q', 'X D O G', 'B I R D', 'K F Z M'].map((row, r) =>
        row.split(' ').map((ch, c) => (
          <Txt key={`${r}${c}`} x={36 + c * 19} y={28 + r * 18} size={13}>
            {ch}
          </Txt>
        )),
      )}
      <rect x="45" y="37" width="54" height="16" rx="8" fill="none" stroke={PINK} strokeWidth={3} />
      <circle cx="122" cy="58" r="18" fill="#dbeafe" {...W} strokeWidth={4} />
      <path d="M135 71 l14 14" {...W} strokeWidth={7} />
      <Txt x={122} y={63} size={14} fill={PINK}>
        A
      </Txt>
    </>
  ),
  // Baccarat: Player (blue) and Banker (red) boxes, a natural nine beating a six
  baccarat: (
    <>
      <rect x="10" y="14" width="68" height="62" rx="10" fill="#fff" {...W} />
      <rect x="82" y="14" width="68" height="62" rx="10" fill="#fff" {...W} />
      <path d="M10 30 h68" stroke={BLUE} strokeWidth={4} />
      <path d="M82 30 h68" stroke={RED} strokeWidth={4} />
      <Txt x={44} y={27} size={11} fill={BLUE}>
        PLAYER
      </Txt>
      <Txt x={116} y={27} size={11} fill={RED}>
        BANKER
      </Txt>
      <rect x="20" y="36" width="22" height="32" rx="4" fill="#fff" {...W} strokeWidth={2} />
      <Txt x={31} y={57} size={13} fill={RED}>
        4
      </Txt>
      <rect x="46" y="36" width="22" height="32" rx="4" fill="#fff" {...W} strokeWidth={2} />
      <Txt x={57} y={57} size={13}>
        5
      </Txt>
      <rect x="92" y="36" width="22" height="32" rx="4" fill="#fff" {...W} strokeWidth={2} />
      <Txt x={103} y={57} size={13}>
        K
      </Txt>
      <rect x="118" y="36" width="22" height="32" rx="4" fill="#fff" {...W} strokeWidth={2} />
      <Txt x={129} y={57} size={13} fill={RED}>
        6
      </Txt>
      <circle cx="44" cy="86" r="8" fill={SUN} {...W} />
      <Txt x={44} y={90} size={10}>
        9
      </Txt>
      <circle cx="116" cy="86" r="8" fill="#fff" {...W} />
      <Txt x={116} y={90} size={10}>
        6
      </Txt>
    </>
  ),
  // Pok Deng: a pok nine (4 + 5 of hearts) beside the dealer's face-down pair
  'pok-deng': (
    <>
      <g transform="rotate(-10 40 60)">
        <rect x="22" y="26" width="34" height="48" rx="6" fill={PINK} {...W} />
      </g>
      <g transform="rotate(4 56 60)">
        <rect x="36" y="28" width="34" height="48" rx="6" fill="#ff7aa8" {...W} />
      </g>
      <g transform="rotate(-8 100 60)">
        <rect x="78" y="22" width="36" height="52" rx="6" fill="#fff" {...W} />
        <Txt x={88} y={38} size={13} fill={RED}>
          4
        </Txt>
        <Txt x={96} y={60} size={20} fill={RED}>
          ♥
        </Txt>
      </g>
      <g transform="rotate(10 120 60)">
        <rect x="98" y="22" width="36" height="52" rx="6" fill="#fff" {...W} />
        <Txt x={108} y={38} size={13} fill={RED}>
          5
        </Txt>
        <Txt x={116} y={60} size={20} fill={RED}>
          ♥
        </Txt>
      </g>
      <rect x="112" y="6" width="42" height="20" rx="10" fill={SUN} {...W} />
      <Txt x={133} y={21} size={13}>
        9!
      </Txt>
      <ellipse cx="80" cy="86" rx="14" ry="5" fill={GREEN} {...W} />
      <ellipse cx="80" cy="81" rx="14" ry="5" fill={SUN} {...W} />
    </>
  ),
  // Forehead Guess: a phone on a forehead showing the word; tip down = got it, up = skip
  'forehead-guess': (
    <>
      <circle cx="80" cy="66" r="26" fill="#f2c29b" {...W} />
      <circle cx="71" cy="70" r="2.5" fill={I} />
      <circle cx="89" cy="70" r="2.5" fill={I} />
      <path d="M72 80 q8 6 16 0" fill="none" {...W} />
      <rect x="60" y="6" width="40" height="50" rx="7" fill={I} {...W} />
      <rect x="64" y="12" width="32" height="38" rx="3" fill="#fff" />
      <Txt x={80} y={36} size={13} fill={PINK}>
        ช้าง
      </Txt>
      <circle cx="132" cy="34" r="14" fill={GREEN} {...W} />
      <path d="M125 34 l5 5 l9 -10" fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" />
      <path d="M118 62 q14 18 26 10" fill="none" {...W} strokeWidth={3} />
      <path d="M140 66 l4 6 l-7 2" fill="none" {...W} strokeWidth={3} />
      <circle cx="28" cy="62" r="14" fill={ORANGE} {...W} />
      <Txt x={28} y={67} size={13} fill="#fff">
        ⏭
      </Txt>
      <path d="M42 30 q-14 -14 -24 -2" fill="none" {...W} strokeWidth={3} />
      <path d="M18 22 l0 7 l7 0" fill="none" {...W} strokeWidth={3} />
    </>
  ),
  // Revolver Roulette: the in-game revolver (flat colours), a BANG burst and a "click!"
  'revolver-roulette': (
    <>
      <g
        transform="translate(-15.5 -1) scale(0.5)"
        stroke={I}
        strokeWidth={4.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M82 66 Q62 98 52 136 Q47 158 62 166 L94 170 Q110 170 112 154 Q115 128 126 106 L104 98 Z"
          fill="#c0753a"
        />
        <path d="M52 150 Q48 164 62 167 L94 171 Q108 171 111 160 Q96 162 52 150 Z" fill="#8e98ab" />
        <path
          d="M86 84 Q74 108 68 134 Q66 146 76 150 L90 152 Q98 150 100 140 Q103 118 112 102 Z"
          fill="#a85a26"
          strokeWidth={3}
        />
        <path d="M122 106 Q116 142 142 142 Q162 142 162 106" fill="none" strokeWidth={9} />
        <path d="M140 106 Q132 118 138 130" fill="none" strokeWidth={6} />
        <path d="M90 64 L80 42 Q74 30 82 24 L96 22 Q106 24 102 32 L98 36 L104 60 Z" fill="#8e98ab" />
        <path d="M80 64 L102 46 L170 44 L172 104 L156 110 L118 110 Q104 110 98 100 Z" fill="#b8c1d1" />
        <rect x="168" y="44" width="112" height="9" rx="3" fill="#8e98ab" />
        <path d="M266 44 L270 33 L278 33 L278 44 Z" fill="#8e98ab" />
        <rect x="168" y="51" width="112" height="21" rx="3" fill="#b8c1d1" />
        <path d="M176 58 L272 58" stroke="#fff" strokeWidth={4} />
        <path d="M168 72 L240 72 Q246 72 246 78 L246 82 Q246 87 240 87 L168 87 Z" fill="#8e98ab" />
        <rect x="276" y="47" width="10" height="28" rx="3" fill="#b8c1d1" />
        <rect x="112" y="50" width="52" height="54" rx="9" fill="#cfd6e3" />
        <rect x="122" y="56" width="32" height="10" rx="5" fill="#5d6578" strokeWidth={3} />
        <rect x="122" y="74" width="32" height="10" rx="5" fill="#5d6578" strokeWidth={3} />
        <rect x="122" y="92" width="32" height="8" rx="4" fill="#5d6578" strokeWidth={3} />
      </g>
      <polygon
        points="142,18 147,26 156,22 152,31 160,36 151,39 152,49 144,43 137,50 136,40 127,37 135,32 131,23 139,26"
        fill={SUN}
        {...W}
      />
      <Txt x={142} y={70} size={14} fill={PINK}>
        ปัง!
      </Txt>
      <rect x="62" y="2" width="42" height="17" rx="8.5" fill="#fff" {...W} />
      <Txt x={83} y={15} size={11}>
        แชะ!
      </Txt>
    </>
  ),
  // Word Crack: a mini board of coloured letter tiles, the last row cracked
  'word-crack': (
    <>
      {[
        ['C', '#9b93ad'],
        ['R', SUN],
        ['A', '#9b93ad'],
        ['N', '#9b93ad'],
        ['E', GREEN],
      ].map(([ch, fill], i) => (
        <g key={`a${i}`}>
          <rect x={22 + i * 24} y={8} width={20} height={20} rx={5} fill={fill} {...W} />
          <Txt x={32 + i * 24} y={23} size={13} fill="#fff">
            {ch}
          </Txt>
        </g>
      ))}
      {[
        ['W', '#9b93ad'],
        ['O', SUN],
        ['R', GREEN],
        ['L', '#9b93ad'],
        ['D', '#9b93ad'],
      ].map(([ch, fill], i) => (
        <g key={`b${i}`}>
          <rect x={22 + i * 24} y={36} width={20} height={20} rx={5} fill={fill} {...W} />
          <Txt x={32 + i * 24} y={51} size={13} fill="#fff">
            {ch}
          </Txt>
        </g>
      ))}
      {['M', 'O', 'R', 'S', 'E'].map((ch, i) => (
        <g key={`c${i}`} transform={`translate(0 ${i % 2 ? -3 : 0})`}>
          <rect x={22 + i * 24} y={64} width={20} height={20} rx={5} fill={GREEN} {...W} />
          <Txt x={32 + i * 24} y={79} size={13} fill="#fff">
            {ch}
          </Txt>
        </g>
      ))}
      <Txt x={150} y={50} size={16}>
        ✨
      </Txt>
    </>
  ),
  // Flag Planet: a smiling planet bristling with flags, one more flag on its way up.
  'flag-planet': (
    <>
      {[
        [14, 14],
        [140, 20],
        [24, 70],
        [146, 74],
        [120, 8],
        [40, 36],
      ].map(([x = 0, y = 0]) => (
        <path
          key={`s${x}`}
          d={`M${x} ${y - 4} L${x + 1.2} ${y - 1.2} L${x + 4} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 4} L${x - 1.2} ${y + 1.2} L${x - 4} ${y} L${x - 1.2} ${y - 1.2} Z`}
          fill="#fff"
          stroke={I}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      ))}
      <ellipse
        cx="80"
        cy="38"
        rx="66"
        ry="17"
        fill="none"
        stroke={I}
        strokeWidth={1.5}
        strokeDasharray="3 4"
        opacity={0.45}
      />
      {[200, 290, 20, 110].map((deg, i) => {
        const a = (deg * Math.PI) / 180;
        const x1 = 80 + Math.cos(a) * 18;
        const y1 = 38 + Math.sin(a) * 18;
        const x2 = 80 + Math.cos(a) * 42;
        const y2 = 38 + Math.sin(a) * 42;
        const px = -Math.sin(a) * 9;
        const py = Math.cos(a) * 9;
        const bx = Math.cos(a) * 9;
        const by = Math.sin(a) * 9;
        return (
          <g key={`f${deg}`}>
            <path d={`M${x1} ${y1} L${x2} ${y2}`} {...W} />
            <path
              d={`M${x2} ${y2} l${px} ${py} l${-bx} ${-by} l${-px} ${-py} z`}
              fill={i === 1 ? '#7cf06b' : [PINK, SUN, BLUE, PINK][i]}
              {...W}
              strokeWidth={2}
            />
          </g>
        );
      })}
      <circle cx="80" cy="38" r="22" fill={ORANGE} {...W} />
      <circle cx="72" cy="35" r="2.6" fill={I} />
      <circle cx="88" cy="35" r="2.6" fill={I} />
      <path d="M74 43 q6 5 12 0" fill="none" {...W} strokeWidth={2} />
      <circle cx="68" cy="27" r="4" fill="#fff" opacity="0.5" />
      <path d="M80 92 V70" {...W} />
      <path d="M80 92 l9 0 l0 -9 l-9 0 z" fill={PINK} {...W} strokeWidth={2} />
      <path d="M76 70 l4 -6 l4 6" fill={SUN} {...W} strokeWidth={2} />
      <path
        d="M116 40 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1 z"
        fill={SUN}
        {...W}
        strokeWidth={2}
      />
    </>
  ),
  // Four Colors: a fan of four-colour cards and a "last card!" call
  'four-colors': (
    <>
      <rect x="18" y="30" width="28" height="40" rx="5" fill="#5b3fd1" {...W} transform="rotate(-8 32 50)" />
      {[
        ['#ef3b45', '7', -24, 58],
        ['#2f7cf6', '⊘', -8, 74],
        ['#ffcf1f', '+2', 8, 90],
        ['#2a1f4f', '★', 24, 106],
      ].map(([fill, label, rot, x]) => (
        <g key={label as string} transform={`rotate(${rot} ${x} 92)`}>
          <rect x={(x as number) - 14} y="34" width="28" height="42" rx="5" fill={fill as string} {...W} />
          <circle cx={x as number} cy="55" r="9" fill="#fff" {...W} strokeWidth={2} />
          <Txt
            x={x as number}
            y={60}
            size={label === '+2' ? 10 : 13}
            fill={fill === '#2a1f4f' ? SUN : (fill as string)}
          >
            {label}
          </Txt>
        </g>
      ))}
      <rect x="112" y="10" width="44" height="18" rx="9" fill={PINK} {...W} strokeWidth={2} />
      <Txt x={134} y={23} size={10} fill="#fff">
        1 ใบ!
      </Txt>
    </>
  ),
  // X O: a 3×3 grid with a winning line of Xs
  'x-o': (
    <>
      <rect x="44" y="6" width="72" height="84" rx="10" fill="#fff" {...W} />
      <path d="M68 12 V84 M92 12 V84 M50 36 H110 M50 60 H110" {...W} strokeWidth={3} />
      {[
        [56, 24],
        [80, 48],
        [104, 72],
      ].map(([x = 0, y = 0]) => (
        <path
          key={`x${x}`}
          d={`M${x - 7} ${y - 7} L${x + 7} ${y + 7} M${x + 7} ${y - 7} L${x - 7} ${y + 7}`}
          stroke={PINK}
          strokeWidth={5}
          strokeLinecap="round"
        />
      ))}
      {[
        [104, 24],
        [56, 72],
      ].map(([x = 0, y = 0]) => (
        <circle key={`o${x}${y}`} cx={x} cy={y} r="7.5" fill="none" stroke={BLUE} strokeWidth={4.5} />
      ))}
      <path d="M52 20 L108 76" stroke={SUN} strokeWidth={4} strokeLinecap="round" opacity={0.9} />
    </>
  ),
  // หมากฮอส: a corner of the board, a jump over a red piece and a crowned king
  makhos: (
    <>
      <rect x="32" y="6" width="96" height="84" rx="8" fill="#f6e3b4" {...W} />
      {[0, 1, 2, 3].flatMap((r) =>
        [0, 1, 2, 3].map((c) =>
          (r + c) % 2 === 1 ? (
            <rect key={`${r}${c}`} x={36 + c * 22} y={10 + r * 19} width="22" height="19" fill="#8b5a3c" />
          ) : null,
        ),
      )}
      <circle cx="69" cy="58" r="8" fill="#e5383b" {...W} strokeWidth={2} />
      <circle cx="47" cy="77" r="8" fill="#fff4dc" {...W} strokeWidth={2} />
      <path
        d="M50 70 Q66 40 88 40"
        fill="none"
        stroke={SUN}
        strokeWidth={3}
        strokeDasharray="4 3"
        strokeLinecap="round"
      />
      <path
        d="M86 34 L92 40 L86 46"
        fill="none"
        stroke={SUN}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="113" cy="20" r="8" fill="#e5383b" {...W} strokeWidth={2} />
      <path
        d="M107 22 l1.5 -6 3 3 1.5 -4 1.5 4 3 -3 1.5 6 z"
        fill={SUN}
        stroke={I}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </>
  ),
  // กล้องนับรถ: a CCTV view down a road, a green count line and the red counter
  'cctv-count': (
    <>
      <rect x="20" y="6" width="120" height="84" rx="10" fill="#c7d1d6" {...W} />
      <path d="M22 88 L72 30 H88 L138 88 Z" fill="#4a4d52" />
      <path d="M22 88 L72 30 L58 30 L22 66 Z M138 88 L88 30 L102 30 L138 66 Z" fill="#b6b0a1" />
      <path d="M80 34 V40 M80 46 V54 M80 62 V74" stroke="#e8e6dc" strokeWidth={2} strokeLinecap="round" />
      <path d="M36 70 H124" stroke={GREEN} strokeWidth={3} strokeLinecap="round" />
      <rect x="86" y="50" width="22" height="14" rx="3" fill={RED} {...W} strokeWidth={1.8} />
      <rect x="89" y="52" width="16" height="5" rx="1.5" fill="#1b2533" />
      <circle cx="90" cy="61" r="1.6" fill="#fff5cc" />
      <circle cx="104" cy="61" r="1.6" fill="#fff5cc" />
      <rect x="62" y="62" width="6" height="13" rx="2" fill={BLUE} {...W} strokeWidth={1.5} />
      <circle cx="65" cy="60" r="3.2" fill="#fff" {...W} strokeWidth={1.5} />
      <path
        d="M58 46 h10 v12 h-10 z M95 36 h8 v9 h-8 z"
        fill="none"
        stroke={GREEN}
        strokeWidth={1.2}
        strokeDasharray="3 2"
      />
      <rect x="26" y="10" width="38" height="18" rx="5" fill="#141821" {...W} strokeWidth={1.8} />
      <Txt x={45} y={25} size={15} fill="#ff4646">
        45
      </Txt>
      <circle cx="128" cy="15" r="3.2" fill={RED} />
      <path d="M112 76 l6 -4 v8 z M120 72 h12 v8 h-12 z" fill={I} />
    </>
  ),
  // ชั่งให้เป๊ะ: a kitchen scale with rice pouring into the bowl and a target tag
  'weigh-it': (
    <>
      <rect x="44" y="56" width="72" height="34" rx="10" fill={PINK} {...W} />
      <rect x="50" y="50" width="60" height="8" rx="4" fill="#e8e6f0" {...W} strokeWidth={2} />
      <circle cx="66" cy="73" r="11" fill="#fff" {...W} strokeWidth={2} />
      <path d="M66 73 L72 66" stroke={RED} strokeWidth={2.5} strokeLinecap="round" />
      <rect x="82" y="66" width="26" height="14" rx="3" fill="#304a36" {...W} strokeWidth={2} />
      <path
        d="M54 50 Q54 30 80 30 Q106 30 106 50 Z"
        fill="#7ec8e3"
        fillOpacity={0.5}
        {...W}
        strokeWidth={2.5}
      />
      <path d="M58 46 Q80 34 102 46 L102 50 L58 50 Z" fill={PAPER} />
      <g transform="rotate(-35 40 18)">
        <rect x="22" y="2" width="34" height="30" rx="7" fill="#d9b98a" {...W} />
      </g>
      <path
        d="M56 22 Q66 24 74 36"
        stroke={PAPER}
        strokeWidth={3}
        strokeDasharray="2 3"
        strokeLinecap="round"
      />
      <rect x="112" y="10" width="40" height="22" rx="7" fill={SUN} {...W} strokeWidth={2} />
      <Txt x={132} y={26} size={12}>
        1.37
      </Txt>
    </>
  ),
  // แบ่งครึ่งให้เท่า: a heart cake cut in two, pieces sliding apart with their shares
  'fair-slice': (
    <>
      <rect x="30" y="12" width="100" height="76" rx="14" fill="#f3d9a8" {...W} />
      <path d="M78 34 C70 20 46 22 48 42 C50 56 66 66 76 76 Z" fill="#ff6b8b" {...W} />
      <path d="M84 30 C92 18 116 22 112 42 C110 56 94 66 86 74 Z" fill="#ff6b8b" {...W} />
      <path d="M81 6 L81 92" stroke="#fff" strokeWidth={3} strokeDasharray="5 4" strokeLinecap="round" />
      <rect x="40" y="78" width="34" height="14" rx="7" fill={GREEN} {...W} strokeWidth={2} />
      <Txt x={57} y={89} size={10} fill="#fff">
        50%
      </Txt>
      <rect x="88" y="78" width="34" height="14" rx="7" fill={GREEN} {...W} strokeWidth={2} />
      <Txt x={105} y={89} size={10} fill="#fff">
        50%
      </Txt>
      <path d="M118 10 L140 4 L136 14 Z" fill="#e8e6f0" {...W} strokeWidth={2} />
      <rect x="132" y="2" width="18" height="8" rx="3" transform="rotate(-15 141 6)" fill={I} />
    </>
  ),
  // หมากรุกสากล: a corner of the board with a knight checking a dark king
  chess: (
    <>
      <rect x="34" y="8" width="92" height="80" rx="8" fill="#f6e3b4" {...W} />
      {[0, 1, 2, 3].flatMap((r) =>
        [0, 1, 2, 3].map((c) =>
          (r + c) % 2 === 1 ? (
            <rect key={`${r}${c}`} x={38 + c * 21} y={12 + r * 18} width="21" height="18" fill="#b98a5a" />
          ) : null,
        ),
      )}
      <path
        d="M52 80 C52 70 56 66 61 63 C57 63 53 64 50 67 L47 62 C51 53 57 47 66 47 C73 47 77 54 77 63 C77 71 73 75 73 80 Z"
        fill={PAPER}
        {...W}
      />
      <circle cx="64" cy="55" r="2" fill={I} />
      <path d="M98 50 C96 41 100 36 108 36 C116 36 120 41 118 50 Z" fill="#3f3466" {...W} />
      <path d="M108 20 V33 M103 25 H113" stroke={I} strokeWidth={5} strokeLinecap="round" />
      <path d="M108 20 V33 M103 25 H113" stroke="#3f3466" strokeWidth={2} strokeLinecap="round" />
      <rect x="96" y="50" width="24" height="6" rx="2" fill="#3f3466" {...W} strokeWidth={2} />
      <path d="M80 54 L94 46" stroke={RED} strokeWidth={3} strokeLinecap="round" strokeDasharray="3 3" />
      <rect x="122" y="10" width="30" height="16" rx="8" fill={RED} {...W} strokeWidth={2} />
      <Txt x={137} y={22} size={10} fill="#fff">
        +
      </Txt>
    </>
  ),
  // โป๊กเกอร์: two hole cards (a pair of aces) over green felt with chips
  poker: (
    <>
      <ellipse cx="80" cy="62" rx="70" ry="28" fill="#1f8a5b" {...W} />
      <ellipse cx="80" cy="62" rx="58" ry="20" fill="none" stroke="#c79a5a" strokeWidth={2.5} />
      <g transform="rotate(-12 62 42)">
        <rect x="46" y="16" width="32" height="44" rx="5" fill="#fff" {...W} />
        <Txt x={62} y={36} size={13}>
          A
        </Txt>
        <Txt x={62} y={52} size={14}>
          ♠
        </Txt>
      </g>
      <g transform="rotate(10 96 42)">
        <rect x="80" y="16" width="32" height="44" rx="5" fill="#fff" {...W} />
        <Txt x={96} y={36} size={13} fill={RED}>
          A
        </Txt>
        <Txt x={96} y={52} size={14} fill={RED}>
          ♥
        </Txt>
      </g>
      {[
        [30, 70, RED],
        [36, 64, BLUE],
        [124, 72, SUN],
        [130, 66, GREEN],
      ].map(([x, y, c]) => (
        <ellipse
          key={`${x}${y}`}
          cx={x as number}
          cy={y as number}
          rx="9"
          ry="4"
          fill={c as string}
          {...W}
          strokeWidth={2}
        />
      ))}
    </>
  ),
  // ซ่อนแล้วหา: a night-market stall with a rubber duck peeking out from behind a crate
  'hide-seek': (
    <>
      <rect x="10" y="8" width="140" height="80" rx="10" fill="#2a2546" {...W} />
      <path d="M22 44 L30 22 H96 L104 44 Z" fill="#e8467c" {...W} />
      <path d="M44 44 L50 22 H58 L52 44 Z M72 44 L76 22 H84 L80 44 Z" fill="#fff" opacity={0.7} />
      <rect x="26" y="44" width="74" height="30" fill="#6e4f3a" {...W} />
      <circle cx="40" cy="40" r="5" fill="#ffc94a" />
      <circle cx="54" cy="40" r="5" fill="#2ec27e" />
      <circle cx="68" cy="40" r="5" fill="#ff8a3d" />
      <ellipse cx="118" cy="68" rx="9" ry="6" fill="#ffd21f" {...W} strokeWidth={2} />
      <circle cx="124" cy="60" r="5" fill="#ffd21f" {...W} strokeWidth={2} />
      <path d="M128 60 L134 62 L128 64 Z" fill="#ff8a1f" />
      <rect x="96" y="66" width="26" height="18" fill="#b07a4a" {...W} />
      <circle cx="130" cy="30" r="13" fill="#fff6e9" opacity={0.9} {...W} />
      <path d="M139 39 L150 50" stroke={I} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  'true-or-fake': (
    <>
      <rect x="40" y="10" width="80" height="44" rx="10" fill="#fff8e7" {...W} />
      <text x="80" y="40" textAnchor="middle" fontSize="26" fontWeight="bold" fill={I}>
        ?!
      </text>
      <path d="M70 54 L78 64 L86 54" fill="#fff8e7" {...W} />
      <rect x="14" y="62" width="58" height="26" rx="9" fill="#2a9d55" {...W} />
      <path
        d="M32 75 L39 81 L52 68"
        fill="none"
        stroke="#fff"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="88" y="62" width="58" height="26" rx="9" fill="#e63946" {...W} />
      <path d="M109 68 L125 82 M125 68 L109 82" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  'flash-number': (
    <>
      <rect x="30" y="12" width="100" height="58" rx="10" fill="#1f1a33" {...W} />
      <text
        x="80"
        y="52"
        textAnchor="middle"
        fontSize="28"
        fontWeight="bold"
        fill="#fffdf5"
        letterSpacing="2"
      >
        4709
      </text>
      <path
        d="M118 6 L104 30 H114 L100 54"
        fill="none"
        stroke="#ffc93c"
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <circle cx="56" cy="82" r="9" fill="#fff" {...W} />
      <circle cx="58" cy="82" r="4" fill={I} />
      <circle cx="104" cy="82" r="9" fill="#fff" {...W} />
      <circle cx="106" cy="82" r="4" fill={I} />
    </>
  ),
  'mix-right': (
    <>
      <ellipse cx="80" cy="64" rx="44" ry="30" fill="#c9ccd6" {...W} />
      <ellipse cx="80" cy="60" rx="34" ry="21" fill="#f2efe8" stroke={I} strokeWidth={2} />
      <circle cx="68" cy="58" r="10" fill="#3f6fce" />
      <circle cx="88" cy="56" r="11" fill="#f6e135" />
      <circle cx="80" cy="66" r="7" fill="#fafafa" />
      <path d="M62 60 Q80 44 98 60" fill="none" stroke="#558948" strokeWidth={5} strokeLinecap="round" />
      <rect x="18" y="12" width="40" height="22" rx="6" fill="#558948" {...W} />
      <text x="38" y="28" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#fff">
        98%
      </text>
      <path d="M122 10 L130 38" stroke={I} strokeWidth={4} strokeLinecap="round" />
      <path d="M126 36 Q133 46 128 54 Q120 50 124 38 Z" fill="#e74b76" {...W} />
    </>
  ),
  'ball-clash': (
    <>
      {/* Arena: night-blue floor, gold rim, centre line */}
      <rect x="14" y="6" width="132" height="84" rx="12" fill="#1b2350" {...W} />
      <rect
        x="19"
        y="11"
        width="122"
        height="74"
        rx="8"
        fill="none"
        stroke={SUN}
        strokeOpacity=".55"
        strokeWidth={1.2}
      />
      <path d="M22 48 H138" stroke="#ffffff" strokeOpacity=".18" strokeWidth={1.2} strokeDasharray="3 3" />
      <circle cx="80" cy="48" r="9" fill="none" stroke="#ffffff" strokeOpacity=".12" strokeWidth={1.2} />
      {/* HP bars */}
      <rect x="22" y="15" width="34" height="5" rx="2.5" fill="#0b1030" stroke={I} strokeWidth={1.2} />
      <rect x="22" y="15" width="25" height="5" rx="2.5" fill={PINK} />
      <rect x="104" y="15" width="34" height="5" rx="2.5" fill="#0b1030" stroke={I} strokeWidth={1.2} />
      <rect x="117" y="15" width="21" height="5" rx="2.5" fill="#22d3ee" />
      {/* Fire trail behind the pink-side ball, speed lines behind the cyan one */}
      <path
        d="M44 74 Q30 84 20 82 Q32 78 34 70 Q26 72 22 66 Q36 68 44 62 Z"
        fill={ORANGE}
        {...W}
        strokeWidth={1.8}
      />
      <path d="M44 72 Q34 78 28 77 Q36 74 38 68 Z" fill={SUN} />
      <path
        d="M120 26 L138 18 M122 34 L142 30 M116 20 L130 11"
        stroke="#a5f3fc"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeOpacity=".8"
      />
      {/* Team halos */}
      <circle cx="56" cy="62" r="20" fill={PINK} fillOpacity=".22" />
      <circle cx="104" cy="34" r="20" fill="#22d3ee" fillOpacity=".22" />
      {/* Pink side: a fiery ball, angry */}
      <circle cx="56" cy="62" r="15" fill="#e5383b" {...W} />
      <path d="M44 60 Q46 50 56 48" stroke="#ff8a7a" strokeWidth={3} strokeLinecap="round" fill="none" />
      <ellipse
        cx="50"
        cy="54"
        rx="4"
        ry="2.4"
        fill="#ffffff"
        fillOpacity=".75"
        transform="rotate(-30 50 54)"
      />
      <circle cx="58" cy="61" r="3" fill="#ffffff" stroke={I} strokeWidth={1.3} />
      <circle cx="66" cy="58" r="3" fill="#ffffff" stroke={I} strokeWidth={1.3} />
      <circle cx="59" cy="60.5" r="1.4" fill={I} />
      <circle cx="67" cy="57.5" r="1.4" fill={I} />
      <path d="M54 56 L61 58 M69 53 L63 56" stroke={I} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M58 68 Q62 66 66 66" stroke={I} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      {/* Cyan side: a steel ball with spinning blades */}
      <path
        d="M104 34 L126 46 M104 34 L92 12 M104 34 L84 44"
        stroke="#e2e8f0"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <path
        d="M104 34 L126 46 M104 34 L92 12 M104 34 L84 44"
        stroke={I}
        strokeWidth={1}
        strokeLinecap="round"
        strokeOpacity=".5"
      />
      <circle cx="104" cy="34" r="15" fill="#3a86ff" {...W} />
      <ellipse
        cx="98"
        cy="26"
        rx="4"
        ry="2.4"
        fill="#ffffff"
        fillOpacity=".75"
        transform="rotate(-30 98 26)"
      />
      <circle cx="98" cy="36" r="3" fill="#ffffff" stroke={I} strokeWidth={1.3} />
      <circle cx="106" cy="37" r="3" fill="#ffffff" stroke={I} strokeWidth={1.3} />
      <circle cx="97" cy="37" r="1.4" fill={I} />
      <circle cx="105" cy="38" r="1.4" fill={I} />
      <path d="M94 32 L100 34 M110 33 L104 34.5" stroke={I} strokeWidth={1.6} strokeLinecap="round" />
      {/* The clash: a big impact star, sparks and a damage number */}
      <path
        d="M80 34 L84 43 L94 40 L88 48 L97 53 L87 54 L89 64 L81 57 L73 64 L74 54 L64 52 L72 47 L67 39 L76 42 Z"
        fill={SUN}
        {...W}
        strokeWidth={2}
      />
      <path
        d="M80 41 L82 46 L87 45 L84 49 L88 52 L83 52 L84 57 L80 53 L76 57 L77 52 L72 51 L76 48 L74 44 L78 46 Z"
        fill="#ffffff"
      />
      <path
        d="M70 30 L66 25 M92 64 L97 70 M62 46 L56 45 M98 50 L104 52"
        stroke={SUN}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <circle cx="68" cy="34" r="1.6" fill="#ffffff" />
      <circle cx="95" cy="60" r="1.4" fill="#ffffff" />
      <Txt x={124} y={80} size={14} fill="#ffffff">
        -12
      </Txt>
    </>
  ),
  // Minesweeper: a grid with numbers, a flag and a mine.
  minesweeper: (
    <>
      <rect x="32" y="8" width="96" height="82" rx="8" fill={I} {...W} />
      {[0, 1, 2, 3, 4].map((c) =>
        [0, 1, 2, 3].map((r) => {
          const x = 37 + c * 18;
          const y = 13 + r * 19;
          const open = (c + r) % 3 !== 0 || (c === 2 && r === 3);
          const label = open ? ['1', '2', '', '1', '3', ''][(c * 4 + r) % 6] : '';
          return (
            <g key={`${c}${r}`}>
              <rect x={x} y={y} width="16" height="17" rx="3" fill={open ? PAPER : '#b9a6fb'} />
              {label && (
                <Txt x={x + 8} y={y + 13} size={11} fill={label === '1' ? BLUE : label === '2' ? GREEN : RED}>
                  {label}
                </Txt>
              )}
            </g>
          );
        }),
      )}
      <path
        d="M41 15 V27 M41 15 L49 19 L41 23"
        stroke={RED}
        strokeWidth={2.5}
        fill={RED}
        strokeLinejoin="round"
      />
      <circle cx="117" cy="79" r="6" fill={I} stroke={PAPER} strokeWidth={1.5} />
      <path d="M117 70 V73 M110 79 H113 M121 79 H124 M117 85 V88" stroke={PAPER} strokeWidth={1.5} />
    </>
  ),
  // Air hockey: a neon rink, two paddles and a speeding puck.
  'air-hockey': (
    <>
      <rect x="40" y="6" width="80" height="86" rx="10" fill="#141c5c" {...W} />
      <path d="M40 49 H120" stroke="#ffffff" strokeOpacity=".6" strokeWidth={1.5} />
      <circle cx="80" cy="49" r="10" fill="none" stroke="#ffffff" strokeOpacity=".5" strokeWidth={1.5} />
      <path d="M66 6 H94 M66 92 H94" stroke={SUN} strokeWidth={3} />
      <circle cx="62" cy="74" r="9" fill={BLUE} {...W} />
      <circle cx="62" cy="74" r="3.5" fill="#1e3a8a" />
      <circle cx="98" cy="24" r="9" fill={PINK} {...W} />
      <circle cx="98" cy="24" r="3.5" fill="#9d174d" />
      <path d="M70 64 L82 50" stroke="#a5f3fc" strokeWidth={4} strokeLinecap="round" strokeOpacity=".7" />
      <circle cx="85" cy="46" r="5" fill="#e2e8f0" {...W} strokeWidth={2} />
    </>
  ),
  'mini-golf': (
    <>
      <path d="M22 84 L22 30 Q22 12 40 12 L138 12 L138 50 L70 50 L70 84 Z" fill="#16a34a" {...W} />
      <path d="M30 70 L60 70" stroke="#ffffff" strokeOpacity=".15" strokeWidth={8} />
      <rect x="84" y="56" width="40" height="26" rx="8" fill="#0ea5e9" {...W} />
      <circle cx="118" cy="30" r="5" fill="#0f172a" />
      <path d="M118 30 V8" stroke="#ffffff" strokeWidth={2} />
      <path d="M118 8 L132 12 L118 16 Z" fill={PINK} {...W} strokeWidth={1.5} />
      <path d="M46 72 Q46 40 88 32" fill="none" stroke="#ffffff" strokeWidth={2} strokeDasharray="3 4" />
      <circle cx="46" cy="74" r="6" fill="#ffffff" {...W} />
    </>
  ),
  'eight-ball': (
    <>
      {/* A pool table corner: wood rail, green cloth, pockets */}
      <rect x="12" y="8" width="136" height="80" rx="10" fill="#7c3d12" {...W} />
      <rect x="22" y="17" width="116" height="62" rx="3" fill="#15803d" stroke="#0a4d24" strokeWidth={2} />
      <circle cx="22" cy="17" r="6" fill="#111" {...W} strokeWidth={2} />
      <circle cx="138" cy="17" r="6" fill="#111" {...W} strokeWidth={2} />
      <circle cx="22" cy="79" r="6" fill="#111" {...W} strokeWidth={2} />
      <circle cx="138" cy="79" r="6" fill="#111" {...W} strokeWidth={2} />
      <circle cx="80" cy="17" r="5" fill="#111" {...W} strokeWidth={2} />
      <circle cx="80" cy="79" r="5" fill="#111" {...W} strokeWidth={2} />
      {/* Aim line from the cue ball to the 8, heading for the corner */}
      <path d="M58 62 L104 38" stroke="#ffffff" strokeOpacity=".7" strokeWidth={1.4} strokeDasharray="3 3" />
      <path d="M112 34 L132 22" stroke="#fde047" strokeWidth={1.6} strokeLinecap="round" />
      {/* Other balls */}
      <circle cx="40" cy="36" r="6" fill="#facc15" {...W} strokeWidth={1.8} />
      <circle cx="98" cy="64" r="6" fill="#fff" {...W} strokeWidth={1.8} />
      <rect x="92.5" y="61" width="11" height="6" fill="#dc2626" />
      <circle cx="98" cy="64" r="6" fill="none" {...W} strokeWidth={1.8} />
      <circle cx="122" cy="58" r="6" fill="#2563eb" {...W} strokeWidth={1.8} />
      {/* The 8 */}
      <circle cx="109" cy="35" r="7" fill="#111827" {...W} strokeWidth={2} />
      <circle cx="109" cy="35" r="3.4" fill="#fff" />
      <text x="109" y="37.4" textAnchor="middle" fontSize="6" fontWeight={700} fill="#111">
        8
      </text>
      {/* Cue ball and the cue stick */}
      <path d="M50 66 L14 86" stroke="#d4a373" strokeWidth={4} strokeLinecap="round" />
      <path d="M50 66 L46 68" stroke="#3b82f6" strokeWidth={4} strokeLinecap="round" />
      <circle cx="57" cy="62" r="6" fill="#f8fafc" {...W} strokeWidth={1.8} />
      <circle cx="55" cy="60" r="1.6" fill="#ffffff" />
    </>
  ),
  'snakes-ladders': (
    <>
      {/* A corner of the board: checked squares, a ladder, a snake, a die */}
      <rect x="20" y="6" width="120" height="84" rx="8" fill="#3b2a1a" {...W} />
      {[0, 1, 2, 3, 4].map((c) =>
        [0, 1, 2].map((r) => (
          <rect
            key={`${c}-${r}`}
            x={24 + c * 22.4}
            y={10 + r * 25.4}
            width={22.4}
            height={25.4}
            fill={(c + r) % 2 ? '#fde68a' : '#bae6fd'}
          />
        )),
      )}
      <path d="M44 80 L76 18 M56 84 L88 22" stroke="#78350f" strokeWidth={3.5} strokeLinecap="round" />
      <path
        d="M50 70 L62 74 M56 58 L68 62 M62 46 L74 50 M68 34 L80 38"
        stroke="#b45309"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path
        d="M118 20 C 96 30, 132 52, 106 62 S 98 82, 120 84"
        fill="none"
        stroke={I}
        strokeWidth={9}
        strokeLinecap="round"
      />
      <path
        d="M118 20 C 96 30, 132 52, 106 62 S 98 82, 120 84"
        fill="none"
        stroke="#22c55e"
        strokeWidth={6}
        strokeLinecap="round"
      />
      <ellipse cx="119" cy="18" rx="8" ry="6.5" fill="#22c55e" {...W} strokeWidth={2} />
      <circle cx="117" cy="16" r="1.6" fill="#fff" />
      <circle cx="122" cy="16" r="1.6" fill="#fff" />
      <path
        d="M126 20 L132 22 M132 22 L134 19 M132 22 L134 25"
        stroke="#ef4444"
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <rect
        x="30"
        y="54"
        width="22"
        height="22"
        rx="5"
        fill="#fff"
        {...W}
        strokeWidth={2}
        transform="rotate(-12 41 65)"
      />
      <circle cx="36" cy="61" r="2" fill={I} />
      <circle cx="41" cy="65" r="2" fill={I} />
      <circle cx="46" cy="69" r="2" fill={I} />
      <circle cx="96" cy="70" r="6" fill={PINK} {...W} strokeWidth={2} />
    </>
  ),
  'thai-tycoon': (
    <>
      {/* A tilted red-and-gold board with a golden chedi, a Thai house and coins */}
      <path
        d="M30 78 L50 22 L110 22 L130 78 Z"
        fill="#7f1d1d"
        stroke="#fbbf24"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <path d="M30 78 L130 78 L130 84 L30 84 Z" fill="#451a03" {...W} strokeWidth={2} />
      <path
        d="M44 70 L58 30 L102 30 L116 70 Z"
        fill="#b91c1c"
        stroke="#fde68a"
        strokeWidth={1.5}
        strokeDasharray="3 2"
      />
      <path d="M80 18 L83 34 L88 46 L94 62 L66 62 L72 46 L77 34 Z" fill="#fbbf24" {...W} strokeWidth={2} />
      <rect x="62" y="62" width="36" height="6" fill="#f59e0b" {...W} strokeWidth={2} />
      <path d="M34 54 L44 46 L54 54 Z" fill="#dc2626" {...W} strokeWidth={1.8} />
      <path d="M44 46 L41 42 M44 46 L47 42" stroke="#fbbf24" strokeWidth={1.8} />
      <rect x="37" y="54" width="14" height="10" fill="#fde68a" {...W} strokeWidth={1.8} />
      <circle cx="120" cy="40" r="8" fill="#fbbf24" {...W} strokeWidth={2} />
      <circle cx="128" cy="52" r="7" fill="#fbbf24" {...W} strokeWidth={2} />
      <Txt x={120} y={44} size={10} fill="#7c2d12">
        ฿
      </Txt>
      <circle cx="108" cy="60" r="6" fill={PINK} {...W} strokeWidth={2} />
      <circle cx="100" cy="66" r="6" fill="#22d3ee" {...W} strokeWidth={2} />
    </>
  ),
  'on-the-dot': (
    <>
      {/* A stopwatch, a glowing "5.00" target and a big stop button */}
      <rect x="49" y="8" width="16" height="8" rx="2" fill={SUN} {...W} strokeWidth={2} />
      <path d="M82 22 L88 16" {...W} strokeWidth={4} />
      <circle cx="57" cy="54" r="34" fill={PAPER} {...W} strokeWidth={3} />
      <circle cx="57" cy="54" r="27" fill="#0b1026" {...W} strokeWidth={2} />
      <path d="M57 54 L57 33 A21 21 0 0 1 76 47 Z" fill="#38bdf8" opacity={0.55} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => (
        <path
          key={k}
          d={`M${57 + Math.sin((k * Math.PI) / 6) * 23} ${54 - Math.cos((k * Math.PI) / 6) * 23} L${57 + Math.sin((k * Math.PI) / 6) * 26} ${54 - Math.cos((k * Math.PI) / 6) * 26}`}
          stroke="#e0f2fe"
          strokeWidth={1.6}
        />
      ))}
      <path d="M57 54 L74 44" stroke={PINK} strokeWidth={3} strokeLinecap="round" />
      <circle cx="57" cy="54" r="3.5" fill={SUN} {...W} strokeWidth={1.5} />
      <rect x="98" y="16" width="52" height="26" rx="8" fill="#0b1026" {...W} />
      <Txt x={124} y={35} size={16} fill="#fde047">
        5.00
      </Txt>
      <circle cx="124" cy="68" r="18" fill={RED} {...W} strokeWidth={3} />
      <circle cx="124" cy="68" r="12" fill="#ff6b6b" opacity={0.7} />
      <Txt x={124} y={72} size={10} fill="#fff">
        STOP
      </Txt>
      <path
        d="M98 58 L92 54 M96 68 L89 68 M98 78 L92 82"
        stroke={I}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </>
  ),
  'missing-piece': (
    <>
      {/* A song's waveform with a hole in it, a puzzle piece dropping in, and clips A–D */}
      <rect x="8" y="14" width="144" height="52" rx="12" fill="#2a1745" {...W} />
      {[16, 22, 28, 34, 40, 46, 52, 58, 64, 100, 106, 112, 118, 124, 130, 136, 142].map((x, i) => {
        const h = [10, 18, 26, 16, 30, 22, 12, 24, 18, 14, 28, 20, 32, 16, 24, 12, 20][i]!;
        return (
          <rect key={x} x={x - 2} y={40 - h / 2} width="4" height={h} rx="2" fill={i % 3 ? PINK : SUN} />
        );
      })}
      <rect
        x="70"
        y="22"
        width="24"
        height="36"
        rx="5"
        fill="none"
        stroke={SUN}
        strokeWidth={2.5}
        strokeDasharray="4 3"
      />
      <g transform="rotate(-14 84 14)">
        <path d="M74 4 h7 a4 4 0 1 1 6 0 h7 v8 a4 4 0 1 0 0 6 v8 h-20 z" fill={SUN} {...W} strokeWidth={2} />
      </g>
      <path
        d="M82 30 L82 46 M76 40 L82 47 L88 40"
        stroke="#fff"
        strokeWidth={2.5}
        strokeLinecap="round"
        fill="none"
      />
      {['A', 'B', 'C', 'D'].map((l, i) => (
        <g key={l}>
          <rect
            x={22 + i * 31}
            y="72"
            width="24"
            height="18"
            rx="6"
            fill={i === 2 ? SUN : PAPER}
            {...W}
            strokeWidth={2}
          />
          <Txt x={34 + i * 31} y={85} size={11}>
            {l}
          </Txt>
        </g>
      ))}
    </>
  ),
  'mystery-auction': (
    <>
      {/* A question-mark box with a diamond and a bomb peeking out, a gavel and a falling price */}
      <path d="M46 34 L58 20 L70 34 L58 48 Z" fill="#7dd3fc" {...W} />
      <path d="M46 34 H70 M58 20 L53 34 L58 48 L63 34 Z" fill="none" {...W} strokeWidth={1.6} />
      <circle cx="90" cy="35" r="12" fill="#374151" {...W} />
      <path d="M96 25 q4 -9 11 -5" fill="none" {...W} />
      <circle cx="108" cy="20" r="3.5" fill={ORANGE} {...W} strokeWidth={1.8} />
      <path d="M36 44 L112 44 L118 34 L132 40 L120 52 Z" fill="#d97706" {...W} />
      <path d="M36 44 L30 34 L16 40 L28 52 Z" fill="#d97706" {...W} />
      <rect x="30" y="44" width="88" height="44" rx="4" fill="#f59e0b" {...W} />
      <path d="M30 56 H118" {...W} strokeWidth={1.8} />
      <Txt x={74} y={82} size={26} fill="#fff">
        ?
      </Txt>
      <g transform="rotate(28 136 66)">
        <rect x="133" y="60" width="6" height="30" rx="3" fill="#92400e" {...W} strokeWidth={2} />
        <rect x="122" y="48" width="28" height="15" rx="4" fill="#b45309" {...W} />
      </g>
      <path d="M12 8 V24 M6 18 L12 25 L18 18" fill="none" {...W} stroke={RED} strokeWidth={3} />
      <circle cx="30" cy="16" r="8" fill={SUN} {...W} strokeWidth={2} />
    </>
  ),
  'fast-cashier': (
    <>
      {/* A till with its drawer open, a note flying out, coins, and a clock ticking */}
      <g transform="rotate(-14 38 26)">
        <rect x="12" y="14" width="52" height="26" rx="3" fill={RED} {...W} />
        <circle cx="38" cy="27" r="8" fill={PAPER} {...W} strokeWidth={2} />
        <path d="M18 20 h6 M52 34 h6" {...W} strokeWidth={2} />
      </g>
      <rect x="74" y="14" width="46" height="18" rx="4" fill={I} {...W} />
      <Txt x={97} y={28} size={13} fill={GREEN}>
        37฿
      </Txt>
      <path d="M60 38 H126 L134 66 H52 Z" fill={BLUE} {...W} />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect
            key={`${r}${c}`}
            x={70 + c * 15 - r}
            y={42 + r * 7.5}
            width="10"
            height="5"
            rx="1.5"
            fill={c === 2 ? SUN : PAPER}
            {...W}
            strokeWidth={1.4}
          />
        )),
      )}
      <rect x="44" y="66" width="98" height="20" rx="4" fill={PURPLE} {...W} />
      {[56, 76, 96].map((x, i) => (
        <circle key={x} cx={x} cy="74" r="7" fill={i === 1 ? PAPER : SUN} {...W} strokeWidth={2} />
      ))}
      <rect x="110" y="69" width="24" height="10" rx="2" fill={GREEN} {...W} strokeWidth={2} />
      <circle cx="24" cy="66" r="13" fill={PAPER} {...W} />
      <path d="M24 58 V66 L30 70 M20 50 h8" fill="none" {...W} stroke={ORANGE} />
    </>
  ),
  'mosquito-net': (
    <>
      {/* A kitten asleep under a hand-drawn net, mosquitoes closing in by moonlight */}
      <path d="M0 0 H160 V100 H0 Z" fill="#312e81" />
      <circle cx={132} cy={20} r={11} fill="#fef3c7" />
      <path d="M0 84 H160 V100 H0 Z" fill={GREEN} {...W} />
      <path d="M61 52 L64 36 L75 45 M99 52 L96 36 L85 45" fill={ORANGE} {...W} />
      <circle cx={80} cy={62} r={22} fill={ORANGE} {...W} />
      <ellipse cx={80} cy={71} rx={11} ry={8} fill={PAPER} />
      <path d="M66 59 q5 5 10 0 M84 59 q5 5 10 0 M80 67 v3 M75 71 q3 4 5 0 q3 4 5 0" fill="none" {...W} />
      <path d="M38 84 Q34 20 80 22 Q126 20 122 84" fill="none" {...W} strokeWidth={9} />
      <path
        d="M38 84 Q34 20 80 22 Q126 20 122 84"
        fill="none"
        stroke={PAPER}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <path
        d="M38 84 Q34 20 80 22 Q126 20 122 84"
        fill="none"
        stroke={BLUE}
        strokeWidth={3}
        strokeDasharray="3 6"
      />
      <g transform="translate(20 34) scale(1 1)">
        <path
          d="M-2 -3 q-8 -12 -12 -5 q2 7 12 5 M2 -3 q2 -13 9 -9 q2 7 -9 9"
          fill={PAPER}
          {...W}
          strokeWidth={2}
        />
        <path d="M-4 3 l-4 7 M1 4 l-2 7 M5 3 l1 7" fill="none" {...W} strokeWidth={2} />
        <path d="M-13 2 q9 -7 19 -2 q-4 6 -19 2 Z" fill="#64748b" {...W} strokeWidth={2} />
        <circle cx={9} cy={-1} r={5} fill="#64748b" {...W} strokeWidth={2} />
        <path d="M13 1 l9 4" fill="none" {...W} stroke={RED} strokeWidth={3} />
      </g>
      <g transform="translate(142 52) scale(-1 1)">
        <path
          d="M-2 -3 q-8 -12 -12 -5 q2 7 12 5 M2 -3 q2 -13 9 -9 q2 7 -9 9"
          fill={PAPER}
          {...W}
          strokeWidth={2}
        />
        <path d="M-4 3 l-4 7 M1 4 l-2 7 M5 3 l1 7" fill="none" {...W} strokeWidth={2} />
        <path d="M-13 2 q9 -7 19 -2 q-4 6 -19 2 Z" fill="#64748b" {...W} strokeWidth={2} />
        <circle cx={9} cy={-1} r={5} fill="#64748b" {...W} strokeWidth={2} />
        <path d="M13 1 l9 4" fill="none" {...W} stroke={RED} strokeWidth={3} />
      </g>
      <path d="M92 30 h6 l-6 7 h6 M103 36 h4 l-4 5 h4" fill="none" stroke={PAPER} strokeWidth={2} />
    </>
  ),
  'reverse-talk': (
    <>
      {/* A talking mouth, its sound wave running backwards into a puzzled ear */}
      <path d="M6 50 Q22 26 38 38 Q54 26 70 50 Q54 80 38 80 Q22 80 6 50 Z" fill={RED} {...W} />
      <path d="M16 50 Q38 42 60 50 Q50 68 38 68 Q26 68 16 50 Z" fill={I} {...W} />
      <path d="M22 48.5 Q38 44 54 48.5 L51 54 H25 Z" fill={PAPER} />
      <path d="M28 65 Q38 56 48 65 Q38 71 28 65 Z" fill={PINK} />
      <path
        d="M80 42 V58 M88 32 V68 M96 40 V60 M104 24 V76 M112 36 V64"
        fill="none"
        {...W}
        stroke={PURPLE}
        strokeWidth={5}
      />
      <path
        d="M124 60 Q116 22 138 20 Q158 22 152 46 Q150 56 144 62 Q142 78 132 76 Q124 74 124 60 Z"
        fill="#ffe0bd"
        {...W}
      />
      <path d="M130 44 Q128 30 138 30 Q147 31 144 43 Q138 46 138 54" fill="none" {...W} />
      <path
        d="M112 94 H62 M76 84 L62 94 L76 100 M96 84 L82 94"
        fill="none"
        {...W}
        stroke={ORANGE}
        strokeWidth={5}
      />
      <path d="M84 8 q8 -8 14 0 q2 6 -6 9 v3 M92 25 v1" fill="none" {...W} stroke={BLUE} strokeWidth={4} />
    </>
  ),
  'parking-jam': (
    <>
      {/* A pink taxi hemmed in by parked cars, with the open gate just ahead */}
      <path d="M4 6 H122 V94 H4 Z" fill="#94a3b8" {...W} />
      <path d="M122 38 H160 V66 H122 Z" fill="#94a3b8" />
      <path
        d="M34 6 V32 M64 6 V32 M94 6 V32 M34 70 V94 M64 70 V94 M94 70 V94"
        fill="none"
        stroke={PAPER}
        strokeWidth={2.5}
      />
      <path
        d="M72 52 H150 M142 44 l9 8 -9 8"
        fill="none"
        {...W}
        stroke={SUN}
        strokeWidth={5}
        strokeDasharray="10 7"
      />
      <g transform="translate(12 40)">
        <rect x={0} y={0} width={48} height={24} rx={7} fill={PINK} {...W} />
        <path d="M31 4 h5 q5 8 0 16 h-5 Z M12 4 h-4 q-3 8 0 16 h4 Z" fill="#cfe8ff" {...W} strokeWidth={2} />
        <rect x={17} y={7} width={13} height={10} rx={2.5} fill={SUN} {...W} strokeWidth={2} />
      </g>
      <g transform="translate(92 9) rotate(90)">
        <rect x={0} y={0} width={46} height={24} rx={7} fill={BLUE} {...W} />
        <path d="M29 4 h5 q5 8 0 16 h-5 Z M12 4 h-4 q-3 8 0 16 h4 Z" fill="#cfe8ff" {...W} strokeWidth={2} />
      </g>
      <g transform="translate(120 70) rotate(90)">
        <rect x={0} y={0} width={34} height={24} rx={7} fill={GREEN} {...W} />
        <path d="M17 4 h5 q5 8 0 16 h-5 Z M12 4 h-4 q-3 8 0 16 h4 Z" fill="#cfe8ff" {...W} strokeWidth={2} />
      </g>
      <g transform="translate(10 72)">
        <rect x={0} y={0} width={46} height={24} rx={7} fill={ORANGE} {...W} />
        <path d="M29 4 h5 q5 8 0 16 h-5 Z M12 4 h-4 q-3 8 0 16 h4 Z" fill="#cfe8ff" {...W} strokeWidth={2} />
      </g>
      <g transform="translate(8 10)">
        <rect x={0} y={0} width={48} height={24} rx={7} fill={PURPLE} {...W} />
        <path d="M31 4 h5 q5 8 0 16 h-5 Z M12 4 h-4 q-3 8 0 16 h4 Z" fill="#cfe8ff" {...W} strokeWidth={2} />
      </g>
      <path d="M122 30 v10 M122 66 v10" fill="none" {...W} strokeWidth={7} />
      <path d="M124 34 L146 12" fill="none" {...W} strokeWidth={8} />
      <path d="M124 34 L146 12" fill="none" {...W} stroke={RED} strokeWidth={4} strokeDasharray="6 6" />
    </>
  ),
  'safe-cracker': (
    <>
      {/* A safe with a big wheel, a row of gems for its code, and clue lamps */}
      <path d="M26 94 h16 v6 h-16 Z M88 94 h16 v6 h-16 Z" fill={I} />
      <rect x={12} y={8} width={106} height={87} rx={10} fill="#64748b" {...W} />
      <rect x={21} y={17} width={88} height={69} rx={7} fill="#a8b5c6" {...W} />
      <rect x={28} y={23} width={74} height={21} rx={6} fill={I} />
      <circle cx={39} cy={33.5} r={6.5} fill={RED} />
      <path d="M50 27 h13 v13 h-13 Z" fill={BLUE} />
      <path d="M75 26 l8 14 h-16 Z" fill={GREEN} />
      <path d="M92 26 l7 7.5 -7 7.5 -7 -7.5 Z" fill={SUN} />
      <circle cx={65} cy={66} r={15} fill={PAPER} {...W} strokeWidth={5} />
      <path d="M65 47 V85 M48.5 56.5 L81.5 75.5 M81.5 56.5 L48.5 75.5" fill="none" {...W} strokeWidth={5} />
      <circle cx={65} cy={66} r={5} fill={SUN} {...W} />
      <circle cx={133} cy={24} r={7} fill={GREEN} {...W} />
      <circle cx={133} cy={44} r={7} fill={GREEN} {...W} />
      <circle cx={133} cy={64} r={7} fill={PAPER} {...W} stroke={SUN} strokeWidth={5} />
      <circle cx={133} cy={84} r={7} fill={PAPER} {...W} />
    </>
  ),
  'laser-mirror': (
    <>
      {/* A red beam bouncing off two mirrors into a glowing crystal */}
      <path d="M0 0 H160 V100 H0 Z" fill="#312e81" />
      <path
        d="M40 0 V100 M80 0 V100 M120 0 V100 M0 33 H160 M0 67 H160"
        fill="none"
        stroke="#4c46b0"
        strokeWidth={2}
      />
      <path
        d="M30 78 H84 V24 H128"
        fill="none"
        stroke={RED}
        strokeWidth={13}
        strokeLinejoin="round"
        opacity={0.4}
      />
      <path d="M30 78 H84 V24 H128" fill="none" stroke="#ff8a94" strokeWidth={5} strokeLinejoin="round" />
      <path d="M6 64 H28 L36 71 V85 L28 92 H6 Z" fill={PAPER} {...W} />
      <circle cx={18} cy={78} r={6} fill={RED} {...W} />
      <path d="M70 92 L98 64 M70 38 L98 10" fill="none" {...W} strokeWidth={11} />
      <path d="M70 92 L98 64 M70 38 L98 10" fill="none" {...W} stroke="#cfe8ff" strokeWidth={5} />
      <path d="M136 4 L152 18 L146 42 H126 L120 18 Z" fill={SUN} {...W} />
      <path d="M120 18 H152 M136 4 L130 18 L136 42 L142 18 Z" fill="none" {...W} strokeWidth={2} />
      <path
        d="M112 8 l-6 -4 M110 26 l-8 2 M114 46 l-6 6 M136 52 v8 M154 48 l4 6"
        fill="none"
        {...W}
        stroke={SUN}
        strokeWidth={4}
      />
      <path d="M124 74 h26 v20 h-26 Z M124 84 h26 M137 74 v10 M131 84 v10 M143 84 v10" fill={ORANGE} {...W} />
    </>
  ),
  'pipe-rush': (
    <>
      {/* Water racing down a bent pipe into a tub with a duck, one joint still to turn */}
      <path d="M36 0 V26 Q36 48 58 48 H92 Q116 48 116 60 V64" fill="none" stroke={I} strokeWidth={27} />
      <path d="M36 0 V26 Q36 48 58 48 H92 Q116 48 116 60 V64" fill="none" stroke={PAPER} strokeWidth={21} />
      <path d="M36 0 V26 Q36 48 58 48 H92 Q104 48 110 53" fill="none" stroke={BLUE} strokeWidth={13} />
      <path
        d="M36 4 V26 Q38 46 58 47 H90"
        fill="none"
        stroke="#bfe3ff"
        strokeWidth={3}
        strokeDasharray="8 9"
      />
      <path d="M20 16 H52 V26 H20 Z M66 32 H76 V64 H66 Z M100 58 H132 V68 H100 Z" fill={ORANGE} {...W} />
      <path d="M84 90 Q80 76 92 74 H104 Q110 72 111 66 Q117 84 106 92 H88 Z" fill={SUN} {...W} />
      <circle cx="91" cy="68" r="9" fill={SUN} {...W} />
      <circle cx="89" cy="66" r="1.8" fill={I} />
      <path d="M83 66 l-9 3 l9 4 Z" fill={ORANGE} {...W} />
      <path d="M70 84 H146 V91 H142 Q141 100 132 100 H86 Q75 100 74 91 H70 Z" fill={PAPER} {...W} />
      <path d="M8 60 H46 V94 H8 Z" fill={GREEN} {...W} />
      <path d="M27 60 V68 Q27 77 36 77 H46" fill="none" stroke={I} strokeWidth={15} />
      <path d="M27 60 V68 Q27 77 36 77 H46" fill="none" stroke={PAPER} strokeWidth={9} />
      <path d="M140 12 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 Z" fill={SUN} {...W} />
      <path d="M82 14 q7 10 0 14 q-7 -4 0 -14 Z M104 22 q5 7 0 10 q-5 -3 0 -10 Z" fill={BLUE} {...W} />
    </>
  ),
  whodunit: (
    <>
      {/* A police line-up: two crossed out, the masked one caught under the magnifying glass */}
      <path d="M0 22 H160 M0 44 H160 M0 66 H160" fill="none" stroke={PAPER} strokeWidth={3} />
      <path d="M4 98 Q4 76 24 76 Q44 76 44 98 Z" fill={GREEN} {...W} />
      <circle cx="24" cy="58" r="17" fill="#f3c190" {...W} />
      <path d="M7 56 Q6 36 24 36 Q42 36 41 56 Q34 46 24 46 Q14 46 7 56 Z" fill={ORANGE} {...W} />
      <path d="M17 60 v2 M31 60 v2 M19 69 h10" fill="none" {...W} />
      <path d="M116 98 Q116 76 136 76 Q156 76 156 98 Z" fill={SUN} {...W} />
      <circle cx="136" cy="58" r="17" fill="#ffe0bd" {...W} />
      <path d="M119 52 Q119 34 136 34 Q153 34 153 52 Z" fill={BLUE} {...W} />
      <path d="M129 60 v2 M143 60 v2 M131 70 q5 -4 10 0" fill="none" {...W} />
      <path
        d="M8 42 L40 74 M40 42 L8 74 M120 42 L152 74 M152 42 L120 74"
        fill="none"
        {...W}
        stroke={RED}
        strokeWidth={6}
      />
      <path d="M52 98 Q52 74 78 74 Q104 74 104 98 Z" fill={I} {...W} />
      <path d="M58 82 H98 M54 91 H102" fill="none" stroke={PAPER} strokeWidth={4} />
      <path d="M98 62 L116 84" fill="none" {...W} strokeWidth={11} />
      <path d="M98 62 L116 84" fill="none" {...W} stroke={ORANGE} strokeWidth={6} />
      <circle cx="78" cy="42" r="31" fill={PAPER} {...W} strokeWidth={5} />
      <circle cx="78" cy="44" r="21" fill="#f3c190" {...W} />
      <path d="M57 40 Q56 20 78 20 Q100 20 99 40 Q88 30 78 30 Q68 30 57 40 Z" fill={PURPLE} {...W} />
      <path d="M57 38 Q78 34 99 38 L97 48 Q86 54 78 47 Q70 54 59 48 Z" fill={I} {...W} />
      <circle cx="69" cy="44" r="3.5" fill={PAPER} />
      <circle cx="87" cy="44" r="3.5" fill={PAPER} />
      <path d="M69 55 Q80 63 89 53" fill="none" {...W} />
    </>
  ),
  'snake-turf': (
    <>
      {/* A crowned snake coiled round the golden patch, another one charging at its body */}
      <ellipse cx="62" cy="52" rx="34" ry="25" fill={SUN} {...W} strokeDasharray="9 6" />
      <path d="M18 70 Q4 34 40 20 Q86 6 100 40 Q108 72 66 76" fill="none" {...W} strokeWidth={19} />
      <path
        d="M18 70 Q4 34 40 20 Q86 6 100 40 Q108 72 66 76"
        fill="none"
        {...W}
        stroke={BLUE}
        strokeWidth={14}
      />
      <path
        d="M18 70 Q4 34 40 20 Q86 6 100 40 Q108 72 66 76"
        fill="none"
        {...W}
        stroke={PAPER}
        strokeWidth={5}
        strokeDasharray="1 13"
      />
      <ellipse cx="60" cy="72" rx="14" ry="11" fill={BLUE} {...W} />
      <path d="M46 74 h-9 l-5 -4 M37 74 l-5 4" fill="none" {...W} stroke={RED} strokeWidth={2.5} />
      <circle cx="55" cy="67" r="4.5" fill={PAPER} {...W} strokeWidth={2} />
      <circle cx="54" cy="67" r="1.8" fill={I} />
      <path d="M54 59 L51 46 L58 52 L63 43 L68 52 L75 46 L71 60 Z" fill={SUN} {...W} />
      <path d="M160 22 Q146 14 136 30" fill="none" {...W} strokeWidth={18} />
      <path d="M160 22 Q146 14 136 30" fill="none" {...W} stroke={ORANGE} strokeWidth={13} />
      <ellipse cx="131" cy="36" rx="12" ry="10" fill={ORANGE} {...W} />
      <circle cx="127" cy="32" r="4.5" fill={PAPER} {...W} strokeWidth={2} />
      <circle cx="126" cy="33" r="1.8" fill={I} />
      <path d="M118 52 l6 5 M122 62 h8 M112 60 l3 8" fill="none" {...W} />
      <circle cx="140" cy="70" r="7" fill={RED} {...W} />
      <path d="M140 63 q1 -5 6 -5" fill="none" {...W} />
    </>
  ),
  'chicken-cross': (
    <>
      {/* A startled chicken mid-hop over a road, a car bearing down, feathers in the air */}
      <rect x="0" y="52" width="160" height="38" fill="#57534e" />
      <path d="M0 52 H160" {...W} />
      <path
        d="M6 71 h18 M42 71 h18 M78 71 h18 M114 71 h18 M150 71 h10"
        {...W}
        stroke={PAPER}
        strokeWidth={3}
      />
      <path d="M96 58 L102 44 H130 L138 58 Z" fill={BLUE} {...W} />
      <path
        d="M103 56 L107 48 H116 V56 Z M120 48 H128 L133 56 H120 Z"
        fill={PAPER}
        {...W}
        strokeWidth={1.8}
      />
      <rect x="86" y="57" width="64" height="16" rx="6" fill={BLUE} {...W} />
      <circle cx="91" cy="64" r="3" fill={SUN} {...W} strokeWidth={1.8} />
      <circle cx="101" cy="74" r="7" fill={I} />
      <circle cx="136" cy="74" r="7" fill={I} />
      <circle cx="101" cy="74" r="3" fill={PAPER} />
      <circle cx="136" cy="74" r="3" fill={PAPER} />
      <path d="M38 60 l-4 9 M52 60 l4 9" {...W} stroke={ORANGE} strokeWidth={3} />
      <path d="M28 44 Q12 40 12 26 Q24 30 32 38 Z M62 44 Q78 40 78 26 Q66 30 58 38 Z" fill="#fff" {...W} />
      <circle cx="45" cy="46" r="17" fill="#fff" {...W} />
      <circle cx="39" cy="15" r="5" fill={RED} {...W} strokeWidth={2} />
      <circle cx="46" cy="12" r="6" fill={RED} {...W} strokeWidth={2} />
      <circle cx="53" cy="15" r="5" fill={RED} {...W} strokeWidth={2} />
      <circle cx="45" cy="27" r="13" fill="#fff" {...W} />
      <circle cx="40" cy="25" r="2.6" fill={I} />
      <circle cx="51" cy="25" r="2.6" fill={I} />
      <path d="M41 30 h9 l-4.500 8 z" fill={SUN} {...W} strokeWidth={2} />
      <path
        d="M84 14 q8 -6 12 2 q-7 4 -12 -2 M16 62 q6 -7 11 0 q-6 5 -11 0"
        fill="#fff"
        {...W}
        strokeWidth={1.8}
      />
    </>
  ),
  blackjack: (
    <>
      {/* An ace and a king fanned out, a 21 burst and a stack of chips */}
      <g transform="rotate(-10 48 50)">
        <rect x="24" y="14" width="46" height="66" rx="7" fill="#fff" {...W} />
        <Txt x={35} y={32} size={16}>
          A
        </Txt>
        <Txt x={48} y={64} size={32}>
          ♠
        </Txt>
      </g>
      <g transform="rotate(9 84 50)">
        <rect x="62" y="14" width="46" height="66" rx="7" fill="#fff" {...W} />
        <Txt x={73} y={32} size={16} fill={RED}>
          K
        </Txt>
        <Txt x={86} y={64} size={32} fill={RED}>
          ♥
        </Txt>
      </g>
      <path
        d="M130 6 l5 9 10 -3 -2 10 10 4 -8 7 5 9 -10 0 -3 10 -8 -7 -8 7 -3 -10 -10 0 5 -9 -8 -7 10 -4 -2 -10 10 3 z"
        fill={SUN}
        {...W}
      />
      <Txt x={129} y={35} size={16}>
        21
      </Txt>
      <ellipse cx="132" cy="82" rx="19" ry="7" fill={BLUE} {...W} />
      <ellipse cx="132" cy="75" rx="19" ry="7" fill={PINK} {...W} />
      <ellipse cx="132" cy="68" rx="19" ry="7" fill={PURPLE} {...W} />
      <ellipse cx="132" cy="68" rx="9" ry="3" fill="#fff" {...W} strokeWidth={1.8} />
    </>
  ),
};

export function hasArt(id: string): boolean {
  return id in ART;
}

/** The cover art for a game, or its emoji when there is none. */
export function GameArt({ id, emoji, className }: { id: string; emoji: string; className?: string }) {
  const art = ART[id];
  if (!art) return <span className={className}>{emoji}</span>;
  return (
    <svg viewBox="0 0 160 96" className={className} role="img" aria-hidden="true">
      {art}
    </svg>
  );
}
