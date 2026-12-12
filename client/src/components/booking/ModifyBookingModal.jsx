import { useEffect, useState } from 'react';
import { AlertCircle, CalendarCheck } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { updateBooking } from '../../api/bookings';
import { parseApiError } from '../../utils/apiError';
import {
  addDaysISO,
  formatDate,
  nightsBetween,
  stayDateError,
  toDateInput,
  todayISO,
} from '../../utils/formatDate';

export default function ModifyBookingModal({ open, booking, onClose, onSaved }) {
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [nextAvailable, setNextAvailable] = useState(null);

  useEffect(() => {
    if (open && booking) {
      setCheckIn(toDateInput(booking.checkIn));
      setCheckOut(toDateInput(booking.checkOut));
      setGuests(booking.guests || 1);
      setError('');
      setNextAvailable(null);
    }
  }, [open, booking]);

  const capacity = booking?.room?.capacity || 4;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setNextAvailable(null);

    if (saving || !checkIn || !checkOut) return;
    const dateError = stayDateError(checkIn, checkOut);
    if (dateError) {
      setError(dateError);
      return;
    }

    setSaving(true);
    try {
      const updated = await updateBooking(booking._id, {
        checkIn,
        checkOut,
        guests: Number(guests),
      });
      onSaved?.(updated);
    } catch (requestError) {
      const parsed = parseApiError(requestError, 'Could not update this booking.');
      setError(parsed.message);
      setNextAvailable(parsed.nextAvailable);
    } finally {
      setSaving(false);
    }
  };

  const nights = nightsBetween(checkIn, checkOut);

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="Change your stay"
      description="New dates are subject to availability."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Keep current dates
          </Button>
          <Button
            onClick={submit}
            loading={saving}
            disabled={!checkIn || !checkOut}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Check in"
            type="date"
            min={todayISO()}
            value={checkIn}
            onChange={(event) => setCheckIn(event.target.value)}
          />
          <Input
            label="Check out"
            type="date"
            min={addDaysISO(checkIn || todayISO(), 1)}
            value={checkOut}
            onChange={(event) => setCheckOut(event.target.value)}
          />
        </div>

        <Select
          label="Guests"
          value={guests}
          onChange={(event) => setGuests(event.target.value)}
        >
          {Array.from({ length: capacity }).map((_, index) => (
            <option key={index + 1} value={index + 1}>
              {index + 1} {index + 1 === 1 ? 'guest' : 'guests'}
            </option>
          ))}
        </Select>

        {nights > 0 ? (
          <p className="flex items-center gap-2 text-xs text-ink-muted">
            <CalendarCheck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            {formatDate(checkIn)} → {formatDate(checkOut)} · {nights}{' '}
            {nights === 1 ? 'night' : 'nights'}
          </p>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger/5 px-3.5 py-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p>{error}</p>
              {nextAvailable ? (
                <button
                  type="button"
                  className="mt-1.5 font-medium underline underline-offset-2"
                  onClick={() => {
                    setCheckIn(nextAvailable.checkIn);
                    setCheckOut(nextAvailable.checkOut);
                    setError('');
                    setNextAvailable(null);
                  }}
                >
                  Use {formatDate(nextAvailable.checkIn)} –{' '}
                  {formatDate(nextAvailable.checkOut)}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
