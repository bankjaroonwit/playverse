import { isRouteErrorResponse, useRouteError } from 'react-router';
import { useI18n } from '@/core/i18n';
import { buttonClass } from '@/ui';

/** Route-level error boundary: keeps a crash on one screen from blanking the app. */
export function ErrorPage() {
  const error = useRouteError();
  const { t } = useI18n();
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : String(error);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-6xl">🙃</p>
      <h1 className="text-2xl">{t.play.runtimeError}</h1>
      <pre className="max-w-full overflow-auto rounded-xl bg-surface-2 p-3 text-left text-xs text-ink-soft">
        {message}
      </pre>
      <a href={import.meta.env.BASE_URL} className={buttonClass({})}>
        {t.nav.home}
      </a>
    </div>
  );
}
