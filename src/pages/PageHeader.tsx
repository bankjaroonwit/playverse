import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useI18n } from '@/core/i18n';
import { IconButton } from '@/ui';

/** Back one page; opened straight from a link (first page of the visit)? Go home instead of leaving the app. */
export function BackButton({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <IconButton
      icon="back"
      label={t.common.back}
      className={className}
      onClick={() => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/'))}
    />
  );
}

export function PageHeader({ title, back, action }: { title: string; back?: boolean; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-center gap-3">
      {back && <BackButton />}
      <h1 className="flex-1 text-3xl">{title}</h1>
      {action}
    </header>
  );
}
