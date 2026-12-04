import type { ReactNode } from 'react';
import { useI18n } from '@/core/i18n';
import { Card } from './Card';

/** Honest marker for screens whose features land in a later roadmap stage. */
export function StageNotice({ stage, children }: { stage: number; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <Card className="border-2 border-dashed border-line bg-surface-2 shadow-none">
      <p className="font-display text-lg">🚧 {t.common.comingInStage(stage)}</p>
      {children && <div className="mt-1 text-ink-soft">{children}</div>}
    </Card>
  );
}
