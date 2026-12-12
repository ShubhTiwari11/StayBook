import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, Download, Printer, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { cancelBooking, getBooking } from '../api/bookings';
import BookingSummary from '../components/booking/BookingSummary';
import Button, { buttonClass } from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { parseApiError } from '../utils/apiError';
import { formatCurrency } from '../utils/formatCurrency';
import { formatDateRange, nightsBetween } from '../utils/formatDate';
import { roomName, roomTypeLabel } from '../utils/roomContent';

export default function BookingDetail() {
  useDocumentTitle('Your booking');
  const { id } = useParams();
  const location = useLocation();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    getBooking(id)
      .then((data) => {
        if (!cancelled) setBooking(data);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.status === 404
              ? 'We could not find that booking.'
              : requestError.response?.data?.message ||
                  'We could not load this booking.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const handleCancel = async () => {
    setCancelError('');
    setCancelling(true);
    try {
      const updated = await cancelBooking(booking._id);
      setBooking(updated);
      setCancelOpen(false);
      toast.success('Booking cancelled.');
    } catch (requestError) {
      const parsed = parseApiError(requestError, 'Could not cancel this booking.');
      setCancelError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page pb-16 pt-28">
        <Skeleton className="h-3 w-32" rounded="rounded-md" />
        <Skeleton className="mt-4 h-10 w-1/2" rounded="rounded-lg" />
        <Skeleton className="mt-8 h-56 w-full" rounded="rounded-2xl" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="container-page pb-16 pt-28">
        <EmptyState
          title="Booking not found"
          description={error || 'This booking may have been removed.'}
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
    );
  }

  const reference = `SB-${String(booking._id).slice(-6).toUpperCase()}`;
  const justBooked = location.state?.justBooked && booking.status === 'confirmed';
  const room = booking.room || {};
  const nights = nightsBetween(booking.checkIn, booking.checkOut);

  const summaryText = [
    'StayBook reservation',
    '-------------------',
    `Reference: ${reference}`,
    `Room: ${roomName(room)} (${roomTypeLabel(room.type)}, Room ${room.roomNumber || '—'})`,
    `Dates: ${formatDateRange(booking.checkIn, booking.checkOut)}`,
    `Nights: ${nights}`,
    `Guests: ${booking.guests}`,
    `Status: ${booking.status}`,
    `Total: ${formatCurrency(booking.totalPrice)}`,
    '',
    '14 Linden Lane, Old Town · stay@staybook.test',
  ].join('\n');

  const handleDownload = () => {
    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `staybook-${reference}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container-page pb-16 pt-28 print:pt-4">
      <Link
        to="/bookings"
        className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-ink print:hidden"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        My bookings
      </Link>

      {justBooked ? (
        <div className="mt-6 flex items-start gap-4 rounded-2xl border border-forest/15 bg-forest-soft/70 p-5 sm:p-6">
          <span className="rounded-full bg-white p-2 text-forest shadow-sm">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow">Confirmed</p>
            <h1 className="mt-1 text-3xl text-ink sm:text-4xl">You’re booked.</h1>
            <p className="mt-2 max-w-lg text-sm text-ink-soft">
              Your room is held. You’ll find the stay under My bookings whenever
              you need it.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <p className="eyebrow">Booking</p>
          <h1 className="mt-1 text-3xl text-ink sm:text-4xl">Your stay</h1>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <BookingSummary booking={booking} />

        <aside className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-xl text-ink">Reservation details</h2>
          <p className="mt-2 text-sm text-ink-soft">No payment has been taken.</p>

          <div className="mt-6 flex flex-col gap-2 print:hidden">
            {room.isActive ? (
              <Link to={`/rooms/${room._id}`} className={buttonClass({ variant: 'secondary' })}>
                View room
              </Link>
            ) : null}
            {booking.status === 'confirmed' ? (
              <Button
                variant="ghost"
                className="text-danger hover:bg-danger/5 hover:text-danger"
                onClick={() => {
                  setCancelError('');
                  setCancelOpen(true);
                }}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Cancel booking
              </Button>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4 print:hidden">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownload}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download
            </Button>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        loading={cancelling}
        error={cancelError}
        title="Cancel this booking?"
        description="Your dates will be released for other guests."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
      />
    </div>
  );
}
