import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { buttonClass } from '../components/ui/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');

  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center pb-16 pt-32 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 max-w-md text-4xl leading-tight text-ink sm:text-5xl">
        This page has checked out.
      </h1>
      <p className="mt-3 max-w-sm text-sm text-ink-muted">
        The link may be old, or the page may have moved.
      </p>
      <Link to="/" className={buttonClass({ className: 'mt-7' })}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back home
      </Link>
    </div>
  );
}
