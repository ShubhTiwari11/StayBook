import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, SearchX } from 'lucide-react';
import toast from 'react-hot-toast';
import { getAvailableRooms, getRooms } from '../api/rooms';
import RoomCard, { RoomCardSkeleton } from '../components/room/RoomCard';
import RoomFilters from '../components/room/RoomFilters';
import DateRangePicker from '../components/ui/DateRangePicker';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDateRange, stayDateError } from '../utils/formatDate';
import { roomSearchParams, validRoomFilters } from '../utils/roomSearch';

const PAGE_SIZE = 9;

export default function Rooms() {
  useDocumentTitle('Rooms');
  const [searchParams, setSearchParams] = useSearchParams();

  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const guests = searchParams.get('guests') || '';
  const type = searchParams.get('type') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const hasDates = Boolean(checkIn || checkOut);
  const dateError = stayDateError(checkIn, checkOut);
  const dateMode = hasDates && !dateError;
  const filters = { type, guests, maxPrice };
  const invalidFilters = !validRoomFilters(filters);
  const searchError = dateError || (invalidFilters ? 'These filters aren’t valid. Clear them to search again.' : '');

  const [rooms, setRooms] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const pageRequest = useRef(null);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next, { replace: true });
  };

  const hasFilters = Boolean(type || guests || maxPrice || hasDates);

  useEffect(() => {
    pageRequest.current = null;
    setLoadingMore(false);
    if (searchError) {
      setLoading(false);
      setError('');
      setRooms([]);
      setPagination(null);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setRooms([]);
    setPagination(null);

    const criteria = { type, guests, maxPrice };
    const request = dateMode
      ? getAvailableRooms({ ...roomSearchParams(criteria, { checkIn, checkOut }), limit: PAGE_SIZE })
      : getRooms({ ...roomSearchParams(criteria), limit: PAGE_SIZE });

    request
      .then((response) => {
        if (cancelled) return;
        setRooms(response.data || []);
        setPagination(response.pagination || null);
      })
      .catch((requestError) => {
        if (cancelled) return;
        const status = requestError.response?.status;
        const serverMessage = requestError.response?.data?.message;

        if (status === 422) {
          setError('Those dates or filters aren’t valid. Please check them and try again.');
        } else if (!requestError.response) {
          setError('We can’t reach the server right now. Check your connection and try again.');
        } else if (status >= 500) {
          setError('The server ran into a problem. Please try again in a moment.');
        } else {
          setError(serverMessage || 'We could not load rooms. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      pageRequest.current = null;
    };
  }, [dateMode, searchError, checkIn, checkOut, guests, type, maxPrice, reloadKey]);

  const loadMore = async () => {
    if (!pagination || pageRequest.current) return;
    const request = {};
    pageRequest.current = request;
    setLoadingMore(true);

    try {
      const params = {
        ...roomSearchParams(filters, dateMode ? { checkIn, checkOut } : undefined),
        page: pagination.page + 1,
        limit: PAGE_SIZE,
      };

      const response = await (dateMode ? getAvailableRooms(params) : getRooms(params));
      if (pageRequest.current !== request) return;
      setRooms((current) => [...current, ...(response.data || [])]);
      setPagination(response.pagination || null);
    } catch (requestError) {
      if (pageRequest.current === request) toast.error(
        requestError.response?.data?.message || 'Could not load more rooms.'
      );
    } finally {
      if (pageRequest.current === request) {
        pageRequest.current = null;
        setLoadingMore(false);
      }
    }
  };

  const resetAll = () => {
    setSearchParams({}, { replace: true });
  };
  const clearFilters = () => updateParams({ type: '', guests: '', maxPrice: '' });
  const hasRoomFilters = Boolean(type || guests || maxPrice);

  const resultCount = pagination?.total ?? rooms.length;

  const stayQuery = dateMode
    ? new URLSearchParams({ checkIn, checkOut, guests: guests || '1' }).toString()
    : guests && !invalidFilters ? new URLSearchParams({ guests }).toString() : '';

  return (
    <div className="pb-8">
      <div className="border-b border-line bg-surface/60">
        <div className="container-page pb-10 pt-28 sm:pt-32">
          <p className="eyebrow">The rooms</p>
          <h1 className="mt-2 max-w-2xl text-4xl leading-tight text-ink sm:text-5xl">
            Ten rooms, no two alike.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
            Each room is a little different — in size, light and outlook. Pick the
            one that suits your stay.
          </p>
        </div>
      </div>

      <div className="container-page pt-8">
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <DateRangePicker
                checkIn={checkIn}
                checkOut={checkOut}
                onChange={({ checkIn: nextIn, checkOut: nextOut }) =>
                  updateParams({ checkIn: nextIn, checkOut: nextOut })
                }
              />
            </div>
            <div className="flex items-center gap-3 text-sm text-ink-soft">
               {hasDates ? (
                 <>
                   {dateMode ? (
                     <span className="rounded-full bg-forest-soft px-3 py-1 text-xs font-medium text-forest-deep">
                       {formatDateRange(checkIn, checkOut)}
                     </span>
                   ) : null}
                  <button
                    type="button"
                    onClick={() => updateParams({ checkIn: '', checkOut: '' })}
                    className="text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                  >
                    Clear dates
                  </button>
                </>
              ) : (
                <span className="text-xs text-ink-muted">
                  Add dates to check live availability.
                </span>
              )}
            </div>
          </div>

        </div>

        <div className="mt-4">
          <RoomFilters
            filters={filters}
            onChange={(next) =>
              updateParams({
                type: next.type,
                guests: next.guests,
                maxPrice: next.maxPrice,
              })
            }
            onReset={clearFilters}
            hasFilters={hasRoomFilters}
          />
        </div>

        <div className="mt-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl text-ink">
              {dateMode ? 'Available for your stay' : 'All rooms'}
            </h2>
             {searchError || error ? null : !loading ? (
              <p className="mt-1 text-xs text-ink-muted">
                {resultCount} {resultCount === 1 ? 'room' : 'rooms'}
                 {guests ? ` · sleeps ${guests}+` : ''}
              </p>
            ) : (
              <Skeleton className="mt-2 h-3 w-24" rounded="rounded-md" />
            )}
          </div>

          {hasFilters ? (
            <button
              type="button"
              onClick={resetAll}
              className="text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Reset all
            </button>
          ) : null}
        </div>

         {searchError ? (
           <p role="alert" className="mt-4 text-sm text-danger">{searchError}</p>
        ) : loading ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <RoomCardSkeleton key={index} />
            ))}
          </div>
        ) : error ? (
          <div className="mt-6">
            <EmptyState
              icon={SearchX}
              title="We couldn’t load the rooms"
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
        ) : rooms.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={SearchX}
              title="No rooms match"
              description={
                dateMode
                  ? 'Nothing is free for these dates. Try a different range or fewer filters.'
                  : 'Try widening your filters to see more rooms.'
              }
              action={hasRoomFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
            />
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room) => (
                 <RoomCard key={room._id} room={room} stayQuery={stayQuery} />
              ))}
            </div>

            {pagination && pagination.page < pagination.pages ? (
              <div className="mt-10 flex flex-col items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={loadMore}
                  loading={loadingMore}
                >
                  Load more rooms
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <p className="text-xs text-ink-muted">
                  {rooms.length} of {pagination.total} rooms
                </p>
              </div>
            ) : null}

            {dateMode ? (
              <p className="mt-8 text-center text-xs text-ink-muted">
                Availability is checked live against confirmed bookings.
              </p>
            ) : null}
          </>
        )}
      </div>

      <div className="container-page mt-16">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-forest-soft/60 px-6 py-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-xl text-ink">Looking for something else?</p>
            <p className="mt-1 text-sm text-ink-muted">
              Tell us what you need — we’ll find the right room.
            </p>
          </div>
          <Link
            to="/"
            className="text-sm font-medium text-forest underline-offset-4 hover:underline"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
