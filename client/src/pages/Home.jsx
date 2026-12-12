import {
  ArrowRight,
  CalendarCheck,
  Coffee,
  DoorOpen,
  MapPin,
  Wifi,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getRooms } from '../api/rooms';
import RoomCard, { RoomCardSkeleton } from '../components/room/RoomCard';
import Button, { buttonClass } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { addDaysISO, stayDateError, todayISO } from '../utils/formatDate';
import { AMENITY_IMAGE, HERO_IMAGE } from '../utils/roomImages';

const AMENITIES = [
  { icon: DoorOpen, title: 'Just ten rooms', text: 'Small by design.' },
  { icon: Coffee, title: 'Breakfast included', text: 'Served until 10.' },
  { icon: MapPin, title: 'Steps from the square', text: 'Old town, quietly.' },
  { icon: Wifi, title: 'Fast, quiet Wi-Fi', text: 'In every room.' },
];

export default function Home() {
  useDocumentTitle('Considered stays');
  const navigate = useNavigate();
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' });
  const [guests, setGuests] = useState('2');
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    getRooms({ limit: 100 })
      .then((response) => {
        if (cancelled) return;
        const all = response.data || [];
        const picks = ['single', 'double', 'suite']
          .map((type) => all.find((room) => room.type === type))
          .filter(Boolean);
        setFeatured(picks.length === 3 ? picks : all.slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setError('We could not load rooms right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const search = (event) => {
    event.preventDefault();

    if (!dates.checkIn || !dates.checkOut) {
      toast.error('Add both dates to check availability.');
      return;
    }
    const dateError = stayDateError(dates.checkIn, dates.checkOut);
    if (dateError) {
      toast.error(dateError);
      return;
    }

    const params = new URLSearchParams({
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      guests,
    });
    navigate(`/rooms?${params.toString()}`);
  };

  return (
    <div>
      <section className="relative flex min-h-[88vh] items-end overflow-hidden">
        <img
          src={HERO_IMAGE}
          alt="The hotel pool at dusk"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/35 to-ink/20"
          aria-hidden="true"
        />

        <div className="container-page relative pb-32 pt-32">
          <div className="max-w-2xl animate-fade-up">
            <p className="eyebrow text-white/70">Old town · est. 1998</p>
            <h1 className="mt-4 font-display text-4xl leading-[1.05] text-white sm:text-6xl lg:text-7xl">
              A quiet corner
              <br />
              of the old town.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/75">
              Ten rooms, warm light and a slower pace. Stay a night, or stay a while.
            </p>
          </div>
        </div>
      </section>

      <div className="container-page relative z-10 -mt-20">
        <form
          onSubmit={search}
          className="grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-float sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_0.8fr_auto] lg:items-end lg:p-5"
        >
          <div>
            <label htmlFor="home-checkin" className="label">
              Check in
            </label>
            <input
              id="home-checkin"
              type="date"
              className="field"
              value={dates.checkIn}
              min={todayISO()}
              required
              onChange={(event) =>
                setDates((current) => ({
                  ...current,
                  checkIn: event.target.value,
                }))
              }
            />
          </div>
          <div>
            <label htmlFor="home-checkout" className="label">
              Check out
            </label>
            <input
              id="home-checkout"
              type="date"
              className="field"
              value={dates.checkOut}
              min={addDaysISO(dates.checkIn || todayISO(), 1)}
              required
              onChange={(event) =>
                setDates((current) => ({
                  ...current,
                  checkOut: event.target.value,
                }))
              }
            />
          </div>
          <div>
            <label htmlFor="home-guests" className="label">
              Guests
            </label>
            <select
              id="home-guests"
              className="field"
              value={guests}
              onChange={(event) => setGuests(event.target.value)}
            >
              {[1, 2, 3, 4].map((count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? 'guest' : 'guests'}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="lg" className="w-full lg:w-auto">
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            Check availability
          </Button>
        </form>

        <p className="mt-3 text-center text-xs text-ink-muted lg:text-left">
          Not sure of your dates?{' '}
          <Link
            to="/rooms"
            className="text-forest underline decoration-forest/40 underline-offset-2 hover:decoration-forest"
          >
            Browse all rooms
          </Link>
        </p>
      </div>

      <section className="container-page py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Rooms</p>
            <h2 className="mt-2 text-3xl text-ink sm:text-4xl">
              Three ways to stay
            </h2>
          </div>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-forest transition-colors hover:text-forest-deep"
          >
            View all rooms
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 3 }).map((_, index) => (
                <RoomCardSkeleton key={index} />
              ))
            : featured.map((room) => <RoomCard key={room._id} room={room} />)}
        </div>

        {error ? (
          <div className="mt-6">
            <EmptyState
              title="Rooms are taking a moment"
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
        ) : null}
      </section>

      <section className="bg-forest-deep text-white">
        <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
          {AMENITIES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="rounded-full bg-white/10 p-2.5 text-gold">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-white">{title}</p>
                <p className="mt-0.5 text-xs text-white/60">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="overflow-hidden rounded-2xl">
            <img
              src={AMENITY_IMAGE}
              alt="The hotel lounge in the afternoon"
              loading="lazy"
              className="aspect-[5/4] w-full object-cover"
            />
          </div>
          <div>
            <p className="eyebrow">The stay</p>
            <h2 className="mt-2 max-w-md text-3xl leading-tight text-ink sm:text-4xl">
              Every room has its own character.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">
              Find the one that fits your stay — a desk for working mornings, a
              balcony for long evenings, or a suite with space to do nothing at all.
            </p>
            <Link
              to="/rooms"
              className={buttonClass({ className: 'mt-6', variant: 'primary' })}
            >
              Find your room
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
