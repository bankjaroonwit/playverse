import { memo } from 'react';
import type { Suspect } from './logic';

const SKIN = ['#ffe0bd', '#f3c190', '#d99a63', '#a86b3c'];
const HAIR: Record<string, string> = {
  black: '#25202e',
  brown: '#8a4b20',
  blond: '#ffd43b',
  red: '#f4622c',
  white: '#f1f3f5',
};
const SHIRT: Record<string, string> = {
  red: '#ef3340',
  blue: '#38a3ff',
  green: '#2fb765',
  yellow: '#ffd022',
};
const HATS = ['#7c3aed', '#0f766e', '#be185d'];
const INK = '#231942';
const L = {
  stroke: INK,
  strokeWidth: 2.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** One suspect, head and shoulders. `mood` replaces the expression for the reveal. */
export const Face = memo(function Face({ s, mood }: { s: Suspect; mood?: 'laugh' | 'cry' }) {
  const skin = SKIN[s.skin]!;
  const hair = HAIR[s.hairColor]!;
  const face = mood ?? s.mood;
  const hat = s.hat === 'yes';
  const bald = s.hair === 'bald';
  return (
    <svg viewBox="0 0 100 104" preserveAspectRatio="xMidYMax meet" className="wd-face" aria-hidden="true">
      {/* Hair behind the head */}
      {s.hair === 'long' && <path d="M22 46 Q20 14 50 14 Q80 14 78 46 L84 86 H16 Z" fill={hair} {...L} />}
      {s.hair === 'curly' && (
        <g fill={hair} {...L}>
          {[
            [22, 58],
            [78, 58],
            [17, 43],
            [83, 43],
            [24, 28],
            [76, 28],
            [39, 18],
            [61, 18],
          ].map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r="13" />
          ))}
        </g>
      )}
      {s.hair === 'pigtails' && (
        <g fill={hair} {...L}>
          <path d="M24 44 Q2 38 6 62 Q8 76 17 80 Q18 66 27 58 Z" />
          <path d="M76 44 Q98 38 94 62 Q92 76 83 80 Q82 66 73 58 Z" />
          <circle cx="23" cy="49" r="4.5" fill="#ff4d8d" />
          <circle cx="77" cy="49" r="4.5" fill="#ff4d8d" />
        </g>
      )}
      {/* Shoulders */}
      <path d="M12 106 Q12 84 36 81 H64 Q88 84 88 106 Z" fill={SHIRT[s.shirt]} {...L} />
      <path d="M41 70 V82 Q50 91 59 82 V70 Z" fill={skin} {...L} />
      {/* Head */}
      <circle cx="24" cy="51" r="6" fill={skin} {...L} />
      <circle cx="76" cy="51" r="6" fill={skin} {...L} />
      <path d="M25 44 Q25 20 50 20 Q75 20 75 44 V54 Q75 78 50 78 Q25 78 25 54 Z" fill={skin} {...L} />
      {bald && !hat && (
        <path d="M36 29 Q42 25 48 25" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      )}
      {/* Hair in front */}
      {s.hair === 'short' && (
        <path
          d="M23 46 Q19 13 50 13 Q81 13 77 46 L72 45 Q71 34 62 31 Q46 36 34 30 Q28 36 28 45 Z"
          fill={hair}
          {...L}
        />
      )}
      {s.hair === 'long' && (
        <path d="M25 44 Q26 17 50 17 Q74 17 75 44 Q66 32 50 24 Q38 36 25 44 Z" fill={hair} {...L} />
      )}
      {s.hair === 'curly' && (
        <g fill={hair} {...L}>
          <circle cx="34" cy="26" r="8" />
          <circle cx="50" cy="22" r="9" />
          <circle cx="66" cy="26" r="8" />
        </g>
      )}
      {s.hair === 'pigtails' && (
        <path d="M24 46 Q22 15 50 15 Q78 15 76 46 Q71 33 50 29 Q29 33 24 46 Z" fill={hair} {...L} />
      )}
      {/* Eyes */}
      {face === 'smile' || face === 'laugh' ? (
        <path d="M33 50 Q38 43 43 50 M57 50 Q62 43 67 50" fill="none" {...L} strokeWidth={3.2} />
      ) : face === 'shocked' ? (
        <g>
          <circle cx="38" cy="48" r="6.5" fill="#fff" {...L} />
          <circle cx="62" cy="48" r="6.5" fill="#fff" {...L} />
          <circle cx="38" cy="48" r="2" fill={INK} />
          <circle cx="62" cy="48" r="2" fill={INK} />
          <path d="M32 37 Q37 33 42 36 M58 36 Q63 33 68 37" fill="none" {...L} />
        </g>
      ) : (
        <g>
          <circle cx="38" cy="50" r="3.4" fill={INK} />
          <circle cx="62" cy="50" r="3.4" fill={INK} />
          <path
            d={face === 'cry' ? 'M31 44 L43 39 M69 44 L57 39' : 'M31 40 L44 45 M69 40 L56 45'}
            fill="none"
            {...L}
            strokeWidth={3.4}
          />
        </g>
      )}
      {face === 'cry' && (
        <g className="wd-tears" fill="#5cc8ff" stroke={INK} strokeWidth="1.5">
          <path d="M34 54 q-5 8 0 10 q5 -2 0 -10 Z" />
          <path d="M66 54 q-5 8 0 10 q5 -2 0 -10 Z" />
        </g>
      )}
      <path d="M50 51 Q46 58 51 58" fill="none" {...L} />
      {/* Moustache, or a full beard with one */}
      {s.beard === 'yes' && s.style % 2 === 1 && (
        <path
          d="M26 54 Q28 64 36 62 Q50 56 64 62 Q72 64 74 54 Q76 84 50 86 Q24 84 26 54 Z"
          fill={bald ? '#4a3b35' : hair}
          {...L}
        />
      )}
      {s.beard === 'yes' && s.style % 2 === 0 && (
        <path
          d="M50 60 Q42 56 36 62 Q32 66 27 62 Q30 71 40 69 Q47 68 50 64 Q53 68 60 69 Q70 71 73 62 Q68 66 64 62 Q58 56 50 60 Z"
          fill={bald ? '#4a3b35' : hair}
          {...L}
        />
      )}
      {/* Mouth */}
      {face === 'smile' ? (
        <path d="M40 67 Q50 77 60 67 Z" fill="#fff" {...L} />
      ) : face === 'laugh' ? (
        <path d="M37 65 H63 Q61 79 50 79 Q39 79 37 65 Z" fill="#c1121f" {...L} />
      ) : face === 'shocked' ? (
        <ellipse cx="50" cy="71" rx="4.5" ry="5.5" fill="#7a1022" {...L} />
      ) : (
        <path d="M41 73 Q50 65 59 73" fill="none" {...L} strokeWidth={3.4} />
      )}
      {s.glasses === 'yes' && (
        <g fill="rgba(190,235,255,.35)" stroke={INK} strokeWidth="3.4">
          {s.style < 3 ? (
            <>
              <circle cx="38" cy="49" r="10" />
              <circle cx="62" cy="49" r="10" />
            </>
          ) : (
            <>
              <rect x="27" y="41" width="20" height="16" rx="3" />
              <rect x="53" y="41" width="20" height="16" rx="3" />
            </>
          )}
          <path d="M47 48 Q50 45 53 48" fill="none" />
        </g>
      )}
      {hat &&
        (s.style % 3 === 0 ? (
          <g fill={HATS[0]} {...L}>
            <path d="M24 32 Q24 6 50 6 Q76 6 76 32 Z" />
            <path d="M22 32 H86 Q94 32 92 38 H24 Q20 38 22 32 Z" />
          </g>
        ) : s.style % 3 === 1 ? (
          <g fill={HATS[1]} {...L}>
            <path d="M24 33 Q22 8 50 8 Q78 8 76 33 Z" />
            <rect x="21" y="27" width="58" height="10" rx="5" fill="#5eead4" />
            <circle cx="50" cy="7" r="6" fill="#fff" />
          </g>
        ) : (
          <g fill={HATS[2]} {...L}>
            <path d="M31 31 L34 8 Q50 1 66 8 L69 31 Z" />
            <ellipse cx="50" cy="32" rx="37" ry="6" />
            <path d="M32 24 H68" fill="none" stroke="#fff" strokeWidth="4" />
          </g>
        ))}
      {s.earring === 'yes' && (
        <g fill="#ffd60a" stroke={INK} strokeWidth="2">
          <circle cx="22" cy="63" r="5" />
          <circle cx="78" cy="63" r="5" />
        </g>
      )}
    </svg>
  );
});
