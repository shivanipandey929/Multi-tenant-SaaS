import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { NotFoundIllustration } from '../components/Illustrations';
import { usePageTitle } from '../utils/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page Not Found');

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <NotFoundIllustration className="h-32 w-32" />
      <p
        className="mt-4 font-display text-xs font-extrabold uppercase tracking-widest"
        style={{ color: 'var(--accent)' }}
      >
        404 · Page Not Found
      </p>
      <h1 className="mt-2 font-display text-2xl font-extrabold">This page doesn&apos;t exist</h1>
      <p className="mt-2 max-w-md text-sm" style={{ color: 'var(--muted)' }}>
        The link may be broken or the workspace view you requested could not be found.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>
    </div>
  );
}
