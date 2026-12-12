import { AlertCircle, CalendarClock, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import Badge from '../ui/Badge';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateRange, nightsBetween, toDateInput } from '../../utils/formatDate';
import { roomName } from '../../utils/roomContent';
import { getRoomThumb } from '../../utils/roomImages';
import { buttonClass } from '../ui/Button';

const STATUS_TONE = {
  confirmed: 'confirmed',
  cancelled: 'cancelled',
  completed: 'completed',
};

export default function BookingCard({
  booking,
  actions,
  conflict,
  onUseNextAvailable,
}) {
  const room = booking.room || {};
  const nights = nightsBetween(booking.checkIn, booking.checkOut);

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface transition-shadow duration-250 hover:shadow-soft">
      <div className="flex flex-col sm:flex-row">
        <Link
          to={`/rooms/${room._id}`}
          className="block shrink-0 overflow-hidden sm:w-52"
        >
          <img
            src={getRoomThumb(room)}
            alt={`${roomName(room)} ${room.roomNumber || ''}`}
            loading="lazy"
            className="aspect-[16/9] w-full object-cover transition-transform duration-500 hover:scale-[1.02] sm:h-full sm:aspect-auto"
          />
        </Link>

        <div className="flex flex-1 flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl text-ink">
                {roomName(room)}
                {room.roomNumber ? (
                  <span className="ml-2 font-sans text-sm text-ink-muted">
                    No. {room.roomNumber}
                  </span>
                ) : null}
              </h3>
              <Badge tone={STATUS_TONE[booking.status] || 'neutral'}>
                {booking.status}
              </Badge>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                {formatDateRange(booking.checkIn, booking.checkOut)}
              </span>
              <span className="text-ink-muted">
                {nights} {nights === 1 ? 'night' : 'nights'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}
              </span>
            </div>

            {booking.status === 'cancelled' ? (
              <p className="mt-2 text-xs text-ink-muted">
                Cancelled bookings cannot be changed.
              </p>
            ) : null}

            {conflict ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-danger/5 px-3 py-2 text-xs text-danger">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{conflict}</span>
                {onUseNextAvailable ? (
                  <button
                    type="button"
                    onClick={onUseNextAvailable}
                    className="font-medium underline underline-offset-2"
                  >
                    Use next available dates
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line/70 pt-4 lg:border-0 lg:pt-0">
            <div className="lg:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Total
              </p>
              <p className="font-display text-xl text-ink">
                {formatCurrency(booking.totalPrice)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions ||
                (booking.status === 'confirmed' ? (
                  <Link
                    to={`/bookings/${booking._id}`}
                    className={buttonClass({ variant: 'secondary', size: 'sm' })}
                  >
                    View
                  </Link>
                ) : null)}
            </div>
          </div>
        </div>
      </div>

      {booking.status !== 'cancelled' ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/70 px-5 py-2 text-[11px] text-ink-muted">
          <span>Booked {toDateInput(booking.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>Ref {String(booking._id).slice(-6).toUpperCase()}</span>
        </div>
      ) : null}
    </article>
  );
}
