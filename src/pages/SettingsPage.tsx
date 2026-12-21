import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { LOCALES } from '@/core/i18n/types';
import { useI18n } from '@/core/i18n';
import { hapticsSupported } from '@/core/services';
import { exportBackup, parseBackup, requestPersistentStorage, restoreBackup } from '@/core/storage';
import { usePlayers } from '@/stores/players';
import { useSettings } from '@/stores/settings';
import { Button, Card, Chip, Icon, cx } from '@/ui';
import { PageHeader } from './PageHeader';
import { secretTap } from '@/features/admin/secretTap';

const LOCALE_LABEL = { th: 'ไทย', en: 'English' } as const;

export default function SettingsPage() {
  const { t, locale } = useI18n();
  const s = useSettings();
  const loadProfiles = usePlayers((p) => p.loadProfiles);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    void requestPersistentStorage().then(setPersisted);
  }, []);

  const doExport = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `playverse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const doImport = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      if (!window.confirm(t.settings.confirmImport)) return;
      await restoreBackup(backup);
      await loadProfiles();
      setMessage(t.settings.importDone);
    } catch {
      setMessage(t.settings.importFailed);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t.settings.title} />
      <Card className="shadow-none">
        <h2 className="text-lg">{t.settings.language}</h2>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label={t.settings.language}>
          {LOCALES.map((l) => (
            <Chip
              key={l}
              role="radio"
              aria-checked={locale === l}
              active={locale === l}
              onClick={() => s.setLocale(l)}
            >
              {LOCALE_LABEL[l]}
            </Chip>
          ))}
        </div>
      </Card>

      <Card className="flex flex-col gap-3 shadow-none">
        <Toggle label={t.settings.sound} checked={s.sound} onChange={s.setSound} />
        <Toggle label={t.settings.music} checked={s.music} onChange={s.setMusic} />
        <Toggle
          label={t.settings.haptics}
          checked={s.haptics && hapticsSupported()}
          disabled={!hapticsSupported()}
          hint={hapticsSupported() ? undefined : t.settings.hapticsUnsupported}
          onChange={s.setHaptics}
        />
        <Link
          to="/settings/touch"
          className="flex min-h-12 items-center justify-between rounded-2xl bg-surface-2 px-3"
        >
          <span>
            <span className="block">{t.settings.touchTest}</span>
            <span className="text-sm text-ink-soft">
              {s.measuredTouchPoints
                ? t.settings.touchResult(s.measuredTouchPoints)
                : t.settings.touchNotTested}
            </span>
          </span>
          <Icon name="back" className="rotate-180" />
        </Link>
      </Card>

      <Card className="flex flex-col gap-3 shadow-none">
        <h2 className="text-lg">{t.settings.data}</h2>
        <p className="text-sm text-ink-soft">{t.settings.dataHint}</p>
        {persisted !== null && (
          <p className={cx('text-sm', persisted ? 'text-ink-soft' : 'text-pop-ink')}>
            {persisted ? '✓ ' + t.settings.persisted : '⚠ ' + t.settings.notPersisted}
          </p>
        )}
        <Button variant="secondary" onClick={() => void doExport()}>
          {t.settings.exportData}
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          {t.settings.importData}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void doImport(f);
          }}
        />
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </Card>

      {/* Tapping the version seven times opens the admin console. */}
      <p className="select-none text-center text-sm text-ink-soft" onClick={secretTap}>
        {t.settings.version} {__APP_VERSION__}
      </p>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className={cx('flex min-h-12 items-center justify-between gap-3', disabled && 'opacity-50')}>
      <span>
        <span className="block">{label}</span>
        {hint && <span className="text-sm text-ink-soft">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative h-8 w-14 shrink-0 rounded-pill transition-colors',
          checked ? 'bg-mint' : 'bg-line',
        )}
      >
        <span
          className={cx(
            'absolute top-1 size-6 rounded-full bg-surface shadow-pop-sm transition-[left]',
            checked ? 'left-7' : 'left-1',
          )}
        />
      </button>
    </label>
  );
}
