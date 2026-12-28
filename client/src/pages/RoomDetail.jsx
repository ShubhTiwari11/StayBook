import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getAvailableRooms, getRoom } from '../api/rooms';
import { createBooking } from '../api/bookings';
import RoomGallery from '../components/room/RoomGallery';
import AmenityIcon from '../components/room/AmenityIcon';
import DateRangePicker from '../components/ui/DateRangePicker';
import Button, { buttonClass } from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { parseApiError } from '../utils/apiError';
import { formatCurrency } from '../utils/formatCurrency';
import {
  formatDate,
  nightsBetween,
  stayDateError,
} from '../utils/formatDate';
import {
  amenityCopy,
  roomDescription,
  roomName,
  roomTypeLabel,
} from '../utils/roomContent';

export default function RoomDetail() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [availabilityResult, setAvailability] = useState(null);
  const [availabilityRetry, setAvailabilityRetry] = useState(0);
  const submission = useRef(null);
  const reserving = useRef(false);
  const dates = {
    checkIn: searchParams.get('checkIn') || '',
    checkOut: searchParams.get('checkOut') || '',
  };
  const requestedGuests = Number(searchParams.get('guests'));
  const maxGuests = room?.capacity || 1;
  const guests = Number.isSafeInteger(requestedGuests) && requestedGuests > 0
    ? Math.min(requestedGuests, maxGuests)
    : 1;
  const dateError = stayDateError(dates.checkIn, dates.checkOut);
  const stayValid = Boolean(dates.checkIn && dates.checkOut && !dateError);
  const availabilityKey = JSON.stringify([id, dates.checkIn, dates.checkOut, guests, availabilityRetry]);
  const availability = !stayValid
    ? { status: 'idle' }
    : availabilityResult?.key === availabilityKey
      ? availabilityResult
      : { status: 'checking' };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    getRoom(id)
      .then((data) => {
        if (!cancelled) {
          setRoom(data);
          document.title = `${roomName(data)} — StayBook`;
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.status === 404
              ? 'That room is no longer available.'
              : requestError.response?.data?.message ||
                  'We could not load this room.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (room?._id !== id || !stayValid) return undefined;

    let cancelled = false;

    getAvailableRooms({
      room: id,
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      guests,
    })
      .then((response) => {
        if (cancelled) return;
        const available = (response.data || []).some(
          (item) => String(item._id) === String(id)
        );
        setAvailability({ key: availabilityKey, status: available ? 'available' : 'unavailable' });
      })
      .catch(() => {
        if (!cancelled) {
          setAvailability({
            key: availabilityKey,
            status: 'error',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, room, dates.checkIn, dates.checkOut, guests, stayValid, availabilityKey]);

  const syncParams = (nextDates, nextGuests = guests) => {
    const next = new URLSearchParams(searchParams);
    ['checkIn', 'checkOut'].forEach((key) => {
      const value = key === 'checkIn' ? nextDates.checkIn : nextDates.checkOut;
      if (value) next.set(key, value);
      else next.delete(key);
    });
    if (nextGuests) next.set('guests', nextGuests);
    setSearchParams(next, { replace: true });
  };

  const handleDates = (next) => {
    setConflict(null);
    setAvailabilityRetry((count) => count + 1);
    syncParams(next);
  };

  const handleGuests = (event) => {
    setConflict(null);
    syncParams(dates, event.target.value);
  };

  const nights = stayValid ? nightsBetween(dates.checkIn, dates.checkOut) : 0;
  const total = Math.round(nights * (room?.pricePerNight || 0) * 100) / 100;

  const reserve = async () => {
    if (reserving.current || !stayValid || availability.status !== 'available') return;
    setConflict(null);

    if (!isAuthenticated) {
      toast('Sign in to complete your reservation.');
      navigate('/login', { state: { from: location } });
      return;
    }

    reserving.current = true;
    setSubmitting(true);
    try {
      const payload = {
        room: id,
        checkIn: dates.checkIn,
        checkOut: dates.checkOut,
        guests,
      };
      const intent = JSON.stringify(payload);
      if (submission.current?.intent !== intent) {
        submission.current = { intent, key: crypto.randomUUID?.() };
      }
      const booking = await createBooking(payload, submission.current.key);
      submission.current = null;
      toast.success('Your stay is booked.');
      navigate(`/bookings/${booking._id}`, { state: { justBooked: true } });
    } catch (requestError) {
      const parsed = parseApiError(requestError);
      if (parsed.status === 409) {
        setConflict({ ...parsed, key: availabilityKey });
        setAvailability({
          key: availabilityKey,
          status: 'unavailable',
        });
      } else if (parsed.status === 401) {
        toast.error('Please sign in again.');
        navigate('/login', { state: { from: location } });
      } else {
        toast.error(parsed.message);
      }
    } finally {
      reserving.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page pb-16 pt-28">
        <Skeleton className="h-3 w-48" rounded="rounded-md" />
        <div className="mt-6 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <Skeleton className="aspect-[16/10] w-full" rounded="rounded-2xl" />
            <div className="mt-6 space-y-3">
              <Skeleton className="h-8 w-2/3" rounded="rounded-md" />
              <Skeleton className="h-4 w-1/2" rounded="rounded-md" />
              <Skeleton className="h-24 w-full" rounded="rounded-xl" />
            </div>
          </div>
          <Skeleton className="h-80 w-full" rounded="rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="container-page pb-16 pt-28">
        <EmptyState
          title="Room not found"
          description={error || 'This room is not available right now.'}
          action={
            <Link to="/rooms" className={buttonClass({ variant: 'primary' })}>
              Browse all rooms
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="pb-10 pt-24">
      <div className="container-page">
        <nav
          className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted"
          aria-label="Breadcrumb"
        >
          <Link to="/" className="hover:text-ink">
            Home
          </Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <Link to="/rooms" className="hover:text-ink">
            Rooms
          </Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <span className="text-ink-soft">No. {room.roomNumber}</span>
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
          <div>
            <RoomGallery key={room._id} room={room} />

            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone="gold">{roomTypeLabel(room.type)}</Badge>
                <span className="text-xs text-ink-muted">
                  Room No. {room.roomNumber}
                </span>
              </div>
              <h1 className="mt-3 text-4xl leading-tight text-ink sm:text-5xl">
                {roomName(room)}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
                {roomDescription(room)}
              </p>

              <div className="mt-6 flex flex-wrap gap-6 border-y border-line py-4 text-sm text-ink-soft">
                <span className="inline-flex items-center gap-2">
                  <Users className="h-4 w-4 text-forest" aria-hidden="true" />
                  Sleeps {room.capacity}
                </span>
              </div>

              <div className="mt-8">
                <h2 className="text-2xl text-ink">In the room</h2>
                <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {(room.amenities || []).map((amenity) => (
                    <li
                      key={amenity}
                      className="flex items-start gap-3 py-2 text-sm text-ink-soft"
                    >
                      <span className="mt-0.5 rounded-full bg-forest-soft p-1.5 text-forest">
                        <AmenityIcon amenity={amenity} className="h-3.5 w-3.5" />
                      </span>
                      <span>
                        <span className="block text-ink">{amenity}</span>
                        {amenityCopy(amenity) ? (
                          <span className="mt-0.5 block text-xs text-ink-muted">
                            {amenityCopy(amenity)}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/rooms"
                className="mt-6 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                All rooms
              </Link>
            </div>
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <p>
                  <span className="font-display text-3xl text-ink">
                    {formatCurrency(room.pricePerNight)}
                  </span>
                  <span className="ml-1 text-sm text-ink-muted">/ night</span>
                </p>
              </div>

              <div className="mt-5 space-y-3">
                <DateRangePicker
                  checkIn={dates.checkIn}
                  checkOut={dates.checkOut}
                  onChange={handleDates}
                  disabled={submitting}
                />

                <div>
                  <label htmlFor="room-guests" className="label">
                    Guests
                  </label>
                  <select
                    id="room-guests"
                    className="field"
                    value={guests}
                    onChange={handleGuests}
                    disabled={submitting}
                  >
                    {Array.from({ length: maxGuests }).map((_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1} {index + 1 === 1 ? 'guest' : 'guests'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 min-h-[1.25rem]" aria-live="polite">
                {availability.status === 'checking' ? (
                  <p className="text-xs text-ink-muted">Checking availability…</p>
                ) : availability.status === 'available' ? (
                  <p className="flex items-center gap-1.5 text-xs text-forest-deep">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Available for {nights} {nights === 1 ? 'night' : 'nights'}.
                  </p>
                ) : availability.status === 'unavailable' ? (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-xs text-danger"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    This room is unavailable for those dates.
                  </p>
                ) : availability.status === 'error' ? (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-xs text-ink-muted"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Couldn’t check availability.{' '}
                    <button
                      type="button"
                      className="shrink-0 text-forest underline"
                      onClick={() => setAvailabilityRetry((count) => count + 1)}
                    >
                      Try again
                    </button>
                  </p>
                ) : (
                  <p className="text-xs text-ink-muted">
                    {dateError || 'Add dates to see live availability and the total.'}
                  </p>
                )}
              </div>

              {stayValid && nights > 0 ? (
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <div className="flex justify-between text-ink-soft">
                    <dt>
                      {formatCurrency(room.pricePerNight)} × {nights}{' '}
                      {nights === 1 ? 'night' : 'nights'}
                    </dt>
                    <dd>{formatCurrency(total)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-line/70 pt-2 font-medium text-ink">
                    <dt>Total</dt>
                    <dd className="font-display text-2xl">{formatCurrency(total)}</dd>
                  </div>
                </dl>
              ) : null}

              {conflict?.key === availabilityKey ? (
                <div
                  role="alert"
                  className="mt-4 rounded-xl bg-danger/5 p-3.5 text-xs text-danger"
                >
                  <p className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {conflict.message ||
                        'Those dates overlap another booking.'}
                    </span>
                  </p>
                  {conflict.nextAvailable ? (
                    <button
                      type="button"
                      onClick={() => handleDates(conflict.nextAvailable)}
                      className="mt-2 rounded-lg bg-white px-2.5 py-1.5 font-medium text-forest shadow-sm transition-colors hover:bg-forest-soft"
                    >
                      Use {formatDate(conflict.nextAvailable.checkIn)} –{' '}
                      {formatDate(conflict.nextAvailable.checkOut)}
                    </button>
                  ) : null}
                </div>
              ) : null}

              <Button
                className="mt-5 w-full"
                size="lg"
                onClick={reserve}
                loading={submitting}
                disabled={availability.status !== 'available' || submitting}
              >
                {!stayValid
                  ? 'Choose your dates'
                  : availability.status === 'checking'
                    ? 'Checking availability…'
                    : availability.status === 'unavailable'
                      ? 'Not available'
                      : isAuthenticated
                        ? 'Reserve your stay'
                        : 'Sign in to reserve'}
              </Button>

              <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-muted">
                Instant confirmation. No payment is taken now.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
