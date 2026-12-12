import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX2, Plus, SearchX } from 'lucide-react';
import toast from 'react-hot-toast';
import { cancelBooking, getMyBookings } from '../api/bookings';
import BookingCard from '../components/booking/BookingCard';
import ModifyBookingModal from '../components/booking/ModifyBookingModal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Button, { buttonClass } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { parseApiError } from '../utils/apiError';
import { toDateInput, todayISO } from '../utils/formatDate';

const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

function BookingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-col sm:flex-row">
        <Skeleton className="aspect-[16/9] sm:h-40 sm:w-52 sm:aspect-auto" rounded="rounded-none" />
        <div className="flex-1 space-y-3 p-5">
          <Skeleton className="h-5 w-1/3" rounded="rounded-md" />
          <Skeleton className="h-3 w-1/2" rounded="rounded-md" />
          <Skeleton className="h-3 w-2/5" rounded="rounded-md" />
          <div className="flex justify-between pt-4">
            <Skeleton className="h-6 w-20" rounded="rounded-md" />
            <Skeleton className="h-9 w-28" rounded="rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MyBookings() {
  useDocumentTitle('My bookings');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState('upcoming');
  const [editing, setEditing] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const load = async () => {
      const bookings = [];
      let page = 1;
      let pageCount = 1;
      while (!cancelled && page <= pageCount) {
        const response = await getMyBookings({ page, limit: 100 });
        bookings.push(...response.data);
        pageCount = response.pagination.pages;
        page += 1;
      }
      if (!cancelled) setBookings(bookings);
    };

    load()
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.data?.message ||
              'We could not load your bookings.'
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

  const grouped = useMemo(() => {
    const today = todayISO();
    const upcoming = [];
    const completed = [];
    const cancelled = [];

    bookings.forEach((booking) => {
      if (booking.status === 'cancelled') {
        cancelled.push(booking);
        return;
      }
      if (
        booking.status === 'completed' ||
        toDateInput(booking.checkOut) <= today
      ) {
        completed.push(booking);
        return;
      }
      upcoming.push(booking);
    });

    upcoming.sort((a, b) => String(a.checkIn).localeCompare(String(b.checkIn)));
    completed.sort((a, b) => String(b.checkIn).localeCompare(String(a.checkIn)));
    cancelled.sort((a, b) => String(b.checkIn).localeCompare(String(a.checkIn)));

    return { upcoming, completed, cancelled };
  }, [bookings]);

  const current = grouped[tab] || [];
  const today = todayISO();

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelError('');
    setCancelling(true);
    try {
      const updated = await cancelBooking(cancelTarget._id);
      setBookings((currentBookings) =>
        currentBookings.map((item) =>
          item._id === updated._id ? updated : item
        )
      );
      setCancelTarget(null);
      setTab('cancelled');
      toast.success('Booking cancelled.');
    } catch (requestError) {
      const parsed = parseApiError(requestError, 'Could not cancel this booking.');
      setCancelError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setCancelling(false);
    }
  };

  const handleSaved = (updated) => {
    setBookings((currentBookings) =>
      currentBookings.map((item) => (item._id === updated._id ? updated : item))
    );
    setEditing(null);
    toast.success('Your stay was updated.');
  };

  return (
    <div className="container-page pb-16 pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your stays</p>
          <h1 className="mt-1 text-4xl text-ink">My bookings</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Everything you’ve booked, in one place.
          </p>
        </div>
        <Link to="/rooms" className={buttonClass({ size: 'sm' })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Book a stay
        </Link>
      </div>

      <div className="mt-8 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((item) => {
          const count = grouped[item.id]?.length || 0;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative shrink-0 px-4 py-3 text-sm font-medium transition-colors ${
                active ? 'text-ink' : 'text-ink-muted hover:text-ink-soft'
              }`}
            >
              {item.label}
              <span
                className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                  active
                    ? 'bg-forest-soft text-forest-deep'
                    : 'bg-canvas text-ink-muted'
                }`}
              >
                {loading ? '–' : count}
              </span>
              {active ? (
                <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-forest" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <BookingCardSkeleton key={index} />
          ))
        ) : error ? (
          <EmptyState
            icon={SearchX}
            title="Bookings are taking a moment"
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
        ) : current.length === 0 ? (
          <EmptyState
            icon={tab === 'cancelled' ? CalendarX2 : SearchX}
            title={
              tab === 'upcoming'
                ? 'No upcoming stays'
                : tab === 'completed'
                  ? 'No completed stays yet'
                  : 'No cancelled bookings'
            }
            description={
              tab === 'upcoming'
                ? 'When you book a room, it will appear here.'
                : tab === 'completed'
                  ? 'Your completed stays will be kept here.'
                  : 'Any bookings you cancel will show here.'
            }
            action={
              tab === 'upcoming' ? (
                <Link to="/rooms" className={buttonClass({ size: 'md' })}>
                  Find a room
                </Link>
              ) : undefined
            }
          />
        ) : (
          current.map((booking) => {
            const canChange =
              booking.status === 'confirmed' &&
              toDateInput(booking.checkIn) >= today &&
              toDateInput(booking.checkOut) > today;

            return (
              <BookingCard
                key={booking._id}
                booking={booking}
                actions={
                  <>
                    <Link
                      to={`/bookings/${booking._id}`}
                      className={buttonClass({ variant: 'secondary', size: 'sm' })}
                    >
                      View
                    </Link>
                    {canChange ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setEditing(booking)}
                        >
                          Modify
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-danger hover:bg-danger/5 hover:text-danger"
                          onClick={() => {
                            setCancelError('');
                            setCancelTarget(booking);
                          }}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : null}
                  </>
                }
              />
            );
          })
        )}
      </div>

      <ModifyBookingModal
        open={Boolean(editing)}
        booking={editing}
        onClose={() => setEditing(null)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={cancelling}
        error={cancelError}
        title="Cancel this booking?"
        description={
          cancelTarget
            ? `Your stay from ${toDateInput(cancelTarget.checkIn)} to ${toDateInput(
                cancelTarget.checkOut
              )} will be released.`
            : ''
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
      />
    </div>
  );
}
