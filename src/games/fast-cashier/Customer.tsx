import type { Kind } from './logic';

const LOOK: Record<Kind, { skin: string; hair: string; top: string; trim: string }> = {
  granny: { skin: '#f6c9a0', hair: '#e5e7eb', top: '#c084fc', trim: '#fde68a' },
  auntie: { skin: '#f3bd8d', hair: '#4a2511', top: '#fb7185', trim: '#fff' },
  uncle: { skin: '#dfa06c', hair: '#374151', top: '#60a5fa', trim: '#1e3a8a' },
  student: { skin: '#fcd3a8', hair: '#1f2937', top: '#ffffff', trim: '#1d4ed8' },
  office: { skin: '#f7c79b', hair: '#292524', top: '#334155', trim: '#ef4444' },
  rider: { skin: '#e5ac78', hair: '#16a34a', top: '#22c55e', trim: '#fef08a' },
};

const INK = '#231942';
const L = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export function CustomerArt({ kind, mood }: { kind: Kind; mood: number }) {
  const c = LOOK[kind];
  return (
    <svg viewBox="0 0 130 150" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden>
      {/* Body */}
      <path d="M10 152 Q8 106 46 100 H84 Q122 106 120 152 Z" fill={c.top} {...L} />
      {kind === 'office' && (
        <>
          <path d="M50 100 L65 118 L80 100 Z" fill="#fff" {...L} strokeWidth={2} />
          <path d="M65 116 L59 124 L65 148 L71 124 Z" fill={c.trim} {...L} strokeWidth={2} />
        </>
      )}
      {kind === 'student' && (
        <path d="M52 101 L65 116 L78 101 M65 116 V150" fill="none" {...L} stroke={c.trim} />
      )}
      {kind === 'uncle' && (
        <path d="M30 112 V150 M100 112 V150" fill="none" {...L} stroke={c.trim} strokeWidth={6} />
      )}
      {kind === 'granny' && (
        <path
          d="M44 103 Q65 126 86 103"
          fill="none"
          {...L}
          stroke={c.trim}
          strokeWidth={5}
          strokeDasharray="1 8"
        />
      )}
      {kind === 'auntie' &&
        [30, 52, 78, 100].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 136 : 122} r="5" fill={c.trim} />)}
      {kind === 'rider' && <path d="M14 128 H116" fill="none" {...L} stroke={c.trim} strokeWidth={8} />}
      <rect x="54" y="84" width="22" height="20" rx="8" fill={c.skin} {...L} />

      {/* Hair behind */}
      {kind === 'auntie' && <circle cx="65" cy="44" r="41" fill={c.hair} {...L} />}
      {kind === 'granny' && <circle cx="65" cy="12" r="13" fill={c.hair} {...L} />}

      {/* Head */}
      <circle cx="30" cy="58" r="7" fill={c.skin} {...L} />
      <circle cx="100" cy="58" r="7" fill={c.skin} {...L} />
      <circle
        cx="65"
        cy="56"
        r="35"
        fill={mood === 2 ? '#f98f72' : c.skin}
        {...L}
        style={{ transition: 'fill .4s' }}
      />

      {/* Hair or hat in front */}
      {kind === 'rider' ? (
        <>
          <path d="M28 50 Q26 12 65 12 Q104 12 102 50 Z" fill={c.hair} {...L} />
          <path d="M30 40 H100" {...L} stroke={c.trim} strokeWidth={5} />
        </>
      ) : kind === 'uncle' ? (
        <path
          d="M31 48 Q36 30 46 28 M99 48 Q94 30 84 28"
          fill="none"
          {...L}
          stroke={c.hair}
          strokeWidth={8}
        />
      ) : (
        <path d="M30 50 Q28 14 65 14 Q102 14 100 50 Q90 32 70 34 Q46 34 30 50 Z" fill={c.hair} {...L} />
      )}

      {/* Eyes and brows */}
      {mood === 2 && <path d="M43 46 L57 52 M87 46 L73 52" fill="none" {...L} strokeWidth={4} />}
      <circle className="fc-eye" cx="52" cy="58" r="4" fill={INK} />
      <circle className="fc-eye" cx="78" cy="58" r="4" fill={INK} />
      {(kind === 'granny' || kind === 'office') && (
        <path
          d="M42 58 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 M68 58 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 M62 58 H68"
          fill="rgba(255,255,255,.25)"
          {...L}
          strokeWidth={2}
        />
      )}
      {kind === 'uncle' && (
        <path d="M50 69 Q58 64 65 69 Q72 64 80 69" fill="none" {...L} stroke={c.hair} strokeWidth={5} />
      )}
      {mood === 0 && <path d="M53 74 Q65 86 77 74 Z" fill="#b91c1c" {...L} />}
      {mood === 1 && <path d="M55 77 H75" fill="none" {...L} />}
      {mood === 2 && <path d="M53 81 Q65 69 77 81" fill="none" {...L} />}
      {mood === 0 && (
        <>
          <circle cx="40" cy="70" r="5" fill="#fb7185" opacity="0.55" />
          <circle cx="90" cy="70" r="5" fill="#fb7185" opacity="0.55" />
        </>
      )}
      {mood === 1 && <path d="M97 28 q7 10 0 14 q-7 -4 0 -14" fill="#7dd3fc" {...L} strokeWidth={2} />}
    </svg>
  );
}
