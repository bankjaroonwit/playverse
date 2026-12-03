import { LOCALES } from '@/core/i18n/types';
import { useI18n } from '@/core/i18n';
import { useSettings } from '@/stores/settings';
import { Card, Chip } from '@/ui';
import { PageHeader } from './PageHeader';

const LOCALE_LABEL = { th: 'ไทย', en: 'English' } as const;

export default function SettingsPage() {
  const { t, locale } = useI18n();
  const setLocale = useSettings((s) => s.setLocale);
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
              onClick={() => setLocale(l)}
            >
              {LOCALE_LABEL[l]}
            </Chip>
          ))}
        </div>
      </Card>
      <p className="text-center text-sm text-ink-soft">
        {t.settings.version} {__APP_VERSION__}
      </p>
    </div>
  );
}
