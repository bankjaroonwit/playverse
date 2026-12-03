import { useI18n } from '@/core/i18n';
import { StageNotice } from '@/ui';
import { PageHeader } from './PageHeader';

/** Screens whose systems land in later stages (docs/DEVELOPMENT_ROADMAP.md). */
export function PlayerSetupPage() {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t.setup.title} back />
      <StageNotice stage={2} />
    </div>
  );
}

export function GameConfigPage() {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t.configure.title} back />
      <StageNotice stage={2} />
    </div>
  );
}

export function TournamentPage() {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t.tournament.title} />
      <StageNotice stage={5} />
    </div>
  );
}

export function ProfilesPage() {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t.profiles.title} />
      <StageNotice stage={2} />
    </div>
  );
}
