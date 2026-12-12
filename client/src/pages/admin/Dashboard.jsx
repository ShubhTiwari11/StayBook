import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CircleDollarSign,
  Gauge,
} from 'lucide-react';
import {
  getOccupancy,
  getPopularRooms,
  getRevenue,
  getSummary,
} from '../../api/reports';
import StatCard from '../../components/admin/StatCard';
import RevenueChart from '../../components/admin/RevenueChart';
import OccupancyChart from '../../components/admin/OccupancyChart';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import { buttonClass } from '../../components/ui/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatCurrency } from '../../utils/formatCurrency';
import { roomTypeLabel } from '../../utils/roomContent';
import { getRoomThumb } from '../../utils/roomImages';

function ChartSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-3 w-1/3" rounded="rounded-md" />
      <Skeleton className="h-52 w-full" />
    </div>
  );
}

export default function AdminDashboard() {
  useDocumentTitle('Admin dashboard');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    Promise.all([getSummary(), getRevenue(), getOccupancy(), getPopularRooms()])
      .then(([summary, revenue, occupancy, popular]) => {
        if (!cancelled) setData({ summary, revenue, occupancy, popular });
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.data?.message ||
              'We could not load the dashboard.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const avgOccupancy = useMemo(() => {
    if (!data?.occupancy?.length) return 0;
    const total = data.occupancy.reduce(
      (sum, item) => sum + Number(item.occupancyRate || 0),
      0
    );
    return Math.round((total / data.occupancy.length) * 10) / 10;
  }, [data]);

  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="mt-1 text-3xl text-ink sm:text-4xl">Overview</h1>
          <p className="mt-1.5 text-sm text-ink-muted">{today}</p>
        </div>
        <Link
          to="/admin/bookings"
          className={buttonClass({ variant: 'secondary', size: 'sm' })}
        >
          All bookings
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {error ? (
        <div className="mt-8">
          <EmptyState
            title="Dashboard unavailable"
            description={error}
            action={
              <Button
                variant="secondary"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {loading || !data ? (
              Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-[116px]" rounded="rounded-2xl" />
              ))
            ) : (
              <>
                <StatCard
                  icon={CalendarCheck}
                  label="Total bookings"
                  value={data.summary.totalBookings}
                  hint={`${data.summary.cancelled} cancelled`}
                />
                <StatCard
                  icon={CheckCircle2}
                  label="Confirmed"
                  value={data.summary.confirmed}
                  hint={`${data.summary.completed} completed`}
                />
                <StatCard
                  icon={CircleDollarSign}
                  label="Revenue"
                  value={formatCurrency(data.summary.totalRevenue)}
                  hint="Confirmed and completed"
                />
                <StatCard
                  icon={Gauge}
                  label="Occupancy"
                  value={`${avgOccupancy}%`}
                  hint="Average, last 30 days"
                />
              </>
            )}
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
            <section className="rounded-2xl border border-line bg-surface p-5">
              <div className="mb-4">
                <h2 className="font-display text-xl text-ink">Revenue</h2>
                <p className="text-xs text-ink-muted">
                  By month, last 12 months
                </p>
              </div>
              {loading || !data ? (
                <ChartSkeleton />
              ) : data.revenue.length === 0 ? (
                <EmptyState
                  title="No revenue yet"
                  description="Confirmed bookings will show here."
                  className="border-0 bg-canvas/60 py-12"
                />
              ) : (
                <RevenueChart data={data.revenue} />
              )}
            </section>

            <section className="rounded-2xl border border-line bg-surface p-5">
              <div className="mb-4">
                <h2 className="font-display text-xl text-ink">Occupancy</h2>
                <p className="text-xs text-ink-muted">By room type, last 30 days</p>
              </div>
              {loading || !data ? (
                <ChartSkeleton />
              ) : data.occupancy.length === 0 ? (
                <EmptyState
                  title="No occupancy data"
                  description="Add rooms to start tracking."
                  className="border-0 bg-canvas/60 py-12"
                />
              ) : (
                <OccupancyChart data={data.occupancy} />
              )}
            </section>
          </div>

          <section className="mt-5 rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-xl text-ink">Top rooms</h2>
                <p className="text-xs text-ink-muted">By number of bookings</p>
              </div>
              <Link
                to="/admin/rooms"
                className="text-xs font-medium text-forest hover:underline"
              >
                Manage rooms
              </Link>
            </div>

            {loading || !data ? (
              <div className="space-y-4 p-5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 w-full" />
                ))}
              </div>
            ) : data.popular.length === 0 ? (
              <EmptyState
                title="No rooms booked yet"
                description="The top five rooms will appear here."
                className="border-0 bg-transparent py-14"
              />
            ) : (
              <ul className="divide-y divide-line/70">
                {data.popular.map((room, index) => (
                  <li
                    key={room.roomId || `${room.roomNumber}-${index}`}
                    className="flex items-center gap-4 px-5 py-3.5"
                  >
                    <span className="w-4 text-xs tabular-nums text-ink-muted">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <img
                      src={getRoomThumb({
                        _id: room.roomId,
                        type: room.type,
                        roomNumber: room.roomNumber,
                      })}
                      alt=""
                      loading="lazy"
                      className="h-10 w-14 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {roomTypeLabel(room.type)} · No. {room.roomNumber}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {room.bookingCount}{' '}
                        {room.bookingCount === 1 ? 'booking' : 'bookings'}
                      </p>
                    </div>
                    <p className="text-sm font-medium tabular-nums text-ink">
                      {formatCurrency(room.revenue)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
