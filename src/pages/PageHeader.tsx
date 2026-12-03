import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useI18n } from '@/core/i18n';
import { IconButton } from '@/ui';

export function PageHeader({ title, back, action }: { title: string; back?: boolean; action?: ReactNode }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <header className="mb-4 flex items-center gap-3">
      {back && <IconButton icon="back" label={t.common.back} onClick={() => navigate(-1)} />}
      <h1 className="flex-1 text-3xl">{title}</h1>
      {action}
    </header>
  );
}
