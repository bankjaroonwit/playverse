import { useI18n } from '@/core/i18n';
import { AVATAR_IDS, Avatar, PLAYER_COLORS, Shape, cx } from '@/ui';

export function AvatarPicker({
  value,
  color,
  onChange,
}: {
  value: string;
  color: string;
  onChange: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t.profile.avatar} className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {AVATAR_IDS.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          aria-label={id}
          onClick={() => onChange(id)}
          className={cx(
            'flex aspect-square items-center justify-center rounded-2xl border-2',
            value === id ? 'border-ink bg-sun/40' : 'border-line bg-surface',
          )}
        >
          <Avatar id={id} color={color} size={44} />
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({
  value,
  onChange,
  taken = [],
}: {
  value: string;
  onChange: (id: string) => void;
  /** Colours used by other players (still selectable: choosing one swaps). */
  taken?: string[];
}) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t.profile.color} className="flex flex-wrap gap-2">
      {PLAYER_COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={value === c.id}
          aria-label={c.id}
          onClick={() => onChange(c.id)}
          className={cx(
            'flex size-11 items-center justify-center rounded-full border-2 transition-transform',
            value === c.id ? 'scale-110 border-ink' : 'border-transparent',
            taken.includes(c.id) && value !== c.id && 'opacity-40',
          )}
          style={{ backgroundColor: c.hex }}
        >
          <Shape shape={c.shape} color="#ffffff" size={18} />
        </button>
      ))}
    </div>
  );
}
