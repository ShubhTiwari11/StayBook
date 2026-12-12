import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { roomName, roomTypeLabel } from '../../utils/roomContent';
import { getRoomThumb } from '../../utils/roomImages';
import Skeleton from '../ui/Skeleton';

export default function RoomCard({ room, className, stayQuery }) {
  return (
    <article
      className={`group overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-250 hover:-translate-y-0.5 hover:shadow-lift ${className || ''}`}
    >
      <Link to={{ pathname: `/rooms/${room._id}`, search: stayQuery }} className="block h-full">
        <div className="relative aspect-[4/3] overflow-hidden bg-line/40">
          <img
            src={getRoomThumb(room)}
            alt={`${roomName(room)} — ${roomTypeLabel(room.type)} ${room.roomNumber}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-xl leading-snug text-ink">
                {roomName(room)}
              </h3>
              <p className="mt-1 text-xs text-ink-muted">
                Room {room.roomNumber} · {roomTypeLabel(room.type)} · Sleeps{' '}
                {room.capacity}
              </p>
            </div>
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs font-medium text-forest opacity-0 transition-opacity duration-150 group-hover:opacity-100">
              View <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {(room.amenities || []).slice(0, 3).map((amenity) => (
              <span
                key={amenity}
                className="rounded-full bg-canvas px-2 py-0.5 text-[11px] text-ink-soft"
              >
                {amenity}
              </span>
            ))}
          </div>

          <div className="mt-4 flex items-end justify-between border-t border-line/70 pt-4">
            <p className="text-sm text-ink-muted">
              <span className="font-display text-2xl text-ink">
                {formatCurrency(room.pricePerNight)}
              </span>{' '}
              / night
            </p>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function RoomCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <Skeleton className="aspect-[4/3]" rounded="rounded-none" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-5 w-2/3" rounded="rounded-md" />
        <Skeleton className="h-3 w-1/3" rounded="rounded-md" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-5 w-16" rounded="rounded-full" />
          <Skeleton className="h-5 w-14" rounded="rounded-full" />
          <Skeleton className="h-5 w-12" rounded="rounded-full" />
        </div>
        <div className="flex justify-between border-t border-line/70 pt-4">
          <Skeleton className="h-6 w-24" rounded="rounded-md" />
          <Skeleton className="h-4 w-12" rounded="rounded-md" />
        </div>
      </div>
    </div>
  );
}
