import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { LOBBY_IMAGE } from '../../utils/roomImages';

export default function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block">
        <img
          src={LOBBY_IMAGE}
          alt="The StayBook lobby"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/20"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <span className="mb-5 block h-px w-12 bg-gold" aria-hidden="true" />
          <p className="max-w-sm font-display text-3xl leading-snug text-white">
            The best mornings begin slowly.
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.22em] text-white/55">
            StayBook · Old town
          </p>
        </div>
      </div>

      <div className="flex flex-col bg-canvas">
        <div className="flex items-center justify-between px-6 py-6 sm:px-10">
          <Link
            to="/"
            className="flex items-center gap-2 font-display text-2xl tracking-tight text-ink"
            aria-label="StayBook home"
          >
            StayBook
            <span
              className="mt-1.5 h-1 w-1 rounded-full bg-gold"
              aria-hidden="true"
            />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-16 pt-4 sm:px-10">
          <div className="w-full max-w-sm animate-fade-up">{children}</div>
        </div>

        <p className="px-6 pb-6 text-center text-[11px] text-ink-muted sm:px-10">
          Quiet rooms, easy booking.
        </p>
      </div>
    </div>
  );
}
