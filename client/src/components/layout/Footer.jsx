import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-20 bg-forest-deep text-white/70 print:hidden">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <p className="flex items-center gap-2 font-display text-2xl text-white">
            StayBook
            <span className="mt-1.5 h-1 w-1 rounded-full bg-gold" aria-hidden="true" />
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed">
            Ten quiet rooms, warm light and a slower pace. A small hotel, considered.
          </p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
            Explore
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link to="/" className="transition-colors hover:text-white">
                Home
              </Link>
            </li>
            <li>
              <Link to="/rooms" className="transition-colors hover:text-white">
                Rooms
              </Link>
            </li>
            <li>
              <Link to="/bookings" className="transition-colors hover:text-white">
                My bookings
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
            Visit
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
              14 Linden Lane, Old Town
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
              +1 (555) 014 2210
            </li>
          </ul>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
            Write
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
              <a
                href="mailto:stay@staybook.test"
                className="transition-colors hover:text-white"
              >
                stay@staybook.test
              </a>
            </li>
          </ul>
          <p className="mt-5 text-xs text-white/60">Reception, 7am – 11pm daily.</p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} StayBook. All rights reserved.</p>
          <p>Made for slow mornings.</p>
        </div>
      </div>
    </footer>
  );
}
