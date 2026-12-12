import { CalendarCheck, Users } from 'lucide-react';
import Badge from '../ui/Badge';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateRange, nightsBetween, toDateInput } from '../../utils/formatDate';
import { roomName, roomTypeLabel } from '../../utils/roomContent';
import { getRoomThumb } from '../../utils/roomImages';

export default function BookingSummary({ booking }) {
  const room = booking.room || {};
  const nights = nightsBetween(booking.checkIn, booking.checkOut);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-col sm:flex-row">
        <img
          src={getRoomThumb(room)}
          alt={`${roomName(room)} ${room.roomNumber || ''}`}
          className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:w-44"
        />
        <div className="flex-1 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl text-ink">
                {roomName(room)}
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                {roomTypeLabel(room.type)}
                {room.roomNumber ? ` · No. ${room.roomNumber}` : ''}
              </p>
            </div>
            <Badge tone={booking.status}>{booking.status}</Badge>
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Stay
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-ink">
                <CalendarCheck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                {formatDateRange(booking.checkIn, booking.checkOut)}
                <span className="text-ink-muted">
                  · {nights} {nights === 1 ? 'night' : 'nights'}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Guests
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-ink">
                <Users className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Reference
              </dt>
              <dd className="mt-1 text-ink">
                SB-{String(booking._id).slice(-6).toUpperCase()}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Booked on
              </dt>
              <dd className="mt-1 text-ink">{toDateInput(booking.createdAt)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line bg-canvas/60 px-5 py-4">
        <span className="text-sm text-ink-soft">Total</span>
        <span className="font-display text-2xl text-ink">
          {formatCurrency(booking.totalPrice)}
        </span>
      </div>
    </div>
  );
}
