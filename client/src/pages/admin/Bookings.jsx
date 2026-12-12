import { useEffect, useState } from 'react';
import { CalendarX2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { cancelBooking, getAllBookings } from '../../api/bookings';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Skeleton from '../../components/ui/Skeleton';
import Badge from '../../components/ui/Badge';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { parseApiError } from '../../utils/apiError';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateRange, nightsBetween } from '../../utils/formatDate';
import { roomTypeLabel } from '../../utils/roomContent';

const PAGE_SIZE = 10;

export default function AdminBookings() {
  useDocumentTitle('All bookings');
  const [filters, setFilters] = useState({ status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const invalidRange = Boolean(
    filters.from && filters.to && filters.from >= filters.to
  );

  useEffect(() => {
    if (invalidRange) {
      setLoading(false);
      setBookings([]);
      setPagination(null);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const params = { page, limit: PAGE_SIZE };
    if (filters.status) params.status = filters.status;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;

    getAllBookings(params)
      .then((response) => {
        if (cancelled) return;
        setBookings(response.data || []);
        setPagination(response.pagination || null);
      })
      .catch((requestError) => {
        if (cancelled) return;
        setError(
          requestError.response?.data?.message ||
            'We could not load bookings.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filters.status, filters.from, filters.to, page, invalidRange, reloadKey]);

  const updateFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters({ status: '', from: '', to: '' });
    setPage(1);
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelError('');
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget._id);
      toast.success('Booking cancelled.');
      setCancelTarget(null);
      if (bookings.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
    } catch (requestError) {
      const parsed = parseApiError(requestError, 'Could not cancel this booking.');
      setCancelError(parsed.message);
    } finally {
      setCancelling(false);
    }
  };

  const hasFilters = Boolean(filters.status || filters.from || filters.to);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Reservations</p>
          <h1 className="mt-1 text-3xl text-ink sm:text-4xl">All bookings</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {loading
              ? 'Loading bookings…'
              : `${pagination?.total ?? bookings.length} total`}
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
          <Select label="Status" value={filters.status} onChange={updateFilter('status')}>
            <option value="">All statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Input
            label="Check-in from"
            type="date"
            value={filters.from}
            onChange={updateFilter('from')}
          />
          <Input
            label="Check-in to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={updateFilter('to')}
          />
          <Button
            variant="secondary"
            onClick={resetFilters}
            disabled={!hasFilters}
            className="lg:mb-0"
          >
            Reset
          </Button>
        </div>
        {invalidRange ? (
          <p className="mt-3 text-xs text-danger">
            “To” must be after “from”.
          </p>
        ) : (
          <p className="mt-3 text-xs text-ink-muted">
            Date filters apply to check-in.
          </p>
        )}
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
        {loading ? (
          <div className="space-y-4 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : invalidRange ? (
          <EmptyState
            icon={CalendarX2}
            title="Choose a valid date range"
            description="The end date should come after the start date."
            className="border-0"
            action={
              <Button variant="secondary" onClick={resetFilters}>
                Clear filters
              </Button>
            }
          />
        ) : error ? (
          <EmptyState
            title="Bookings unavailable"
            description={error}
            className="border-0"
            action={
              <Button
                variant="secondary"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </Button>
            }
          />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No bookings match"
            description={
              hasFilters
                ? 'Try clearing a filter to see more bookings.'
                : 'Bookings will appear here as guests reserve rooms.'
            }
            className="border-0"
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/60 text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    <th className="px-5 py-3 font-semibold">Guest</th>
                    <th className="px-5 py-3 font-semibold">Room</th>
                    <th className="px-5 py-3 font-semibold">Dates</th>
                    <th className="px-5 py-3 font-semibold">Guests</th>
                    <th className="px-5 py-3 font-semibold">Total</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {bookings.map((booking) => {
                    const user = booking.user || {};
                    const room = booking.room || {};
                    const nights = nightsBetween(
                      booking.checkIn,
                      booking.checkOut
                    );

                    return (
                      <tr
                        key={booking._id}
                        className="align-top transition-colors hover:bg-canvas/40"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-ink">
                            {user.name || 'Guest'}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {user.email || '—'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-ink">
                            {roomTypeLabel(room.type)}
                          </p>
                          <p className="text-xs text-ink-muted">
                            No. {room.roomNumber || '—'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-ink-soft">
                            {formatDateRange(booking.checkIn, booking.checkOut)}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {nights} {nights === 1 ? 'night' : 'nights'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-ink-soft">
                          {booking.guests}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-ink">
                          {formatCurrency(booking.totalPrice)}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={booking.status}>{booking.status}</Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end">
                            {booking.status === 'confirmed' ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-danger hover:bg-danger/5 hover:text-danger"
                                onClick={() => {
                                  setCancelError('');
                                  setCancelTarget(booking);
                                }}
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Cancel
                              </Button>
                            ) : (
                              <span className="pr-2 text-xs text-ink-muted">
                                —
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
              <p className="text-xs text-ink-muted">
                Page {pagination?.page ?? 1} of {pagination?.pages ?? 1} ·{' '}
                {pagination?.total ?? bookings.length} bookings
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!pagination || pagination.page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!pagination || pagination.page >= pagination.pages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <p className="mt-3 text-xs text-ink-muted">
        Cancelling releases the room’s dates immediately.
      </p>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={cancelling}
        error={cancelError}
        title="Cancel this booking?"
        description="The guest’s dates will be released immediately."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
      />
    </div>
  );
}
