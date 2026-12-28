import { useEffect, useState } from 'react';
import { BedDouble, Pencil, Plus, PowerOff } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  createRoom,
  deactivateRoom,
  getRooms,
  updateRoom,
} from '../../api/rooms';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Skeleton from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { parseApiError } from '../../utils/apiError';
import { formatCurrency } from '../../utils/formatCurrency';
import { ROOM_TYPES, roomTypeLabel } from '../../utils/roomContent';
import { getRoomThumb } from '../../utils/roomImages';

const EMPTY_FORM = {
  roomNumber: '',
  type: 'double',
  pricePerNight: '',
  capacity: '2',
  amenities: '',
};

function RoomFormModal({ open, room, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (room) {
      setForm({
        roomNumber: room.roomNumber || '',
        type: room.type || 'double',
        pricePerNight: String(room.pricePerNight ?? ''),
        capacity: String(room.capacity ?? ''),
        amenities: (room.amenities || []).join(', '),
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
    setFormError('');
  }, [open, room]);

  const setField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.roomNumber.trim()) next.roomNumber = 'Room number is required.';
    else if (form.roomNumber.trim().length > 10)
      next.roomNumber = 'Keep it to 10 characters or fewer.';
    if (!(Number(form.pricePerNight) > 0))
      next.pricePerNight = 'Enter a nightly price above 0.';
    if (!Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 1)
      next.capacity = 'Capacity must be a whole number of at least 1.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    setFormError('');
    if (!validate()) return;

    const payload = {
      roomNumber: form.roomNumber.trim(),
      type: form.type,
      pricePerNight: Number(form.pricePerNight),
      capacity: Number(form.capacity),
      amenities: form.amenities
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    };

    setSaving(true);
    try {
      const saved = room
        ? await updateRoom(room._id, payload)
        : await createRoom(payload);
      onSaved?.(saved, Boolean(room));
    } catch (requestError) {
      const parsed = parseApiError(requestError, 'Could not save this room.');
      setFormError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={room ? `Edit room ${room.roomNumber}` : 'Add a room'}
      description={
        room
          ? 'Changes are visible to guests right away.'
          : 'New rooms are active and bookable immediately.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            {room ? 'Save changes' : 'Add room'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {formError ? (
          <div className="rounded-xl bg-danger/5 px-3.5 py-3 text-sm text-danger">
            {formError}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Room number"
            placeholder="e.g. 112"
            value={form.roomNumber}
            error={errors.roomNumber}
            onChange={setField('roomNumber')}
          />
          <Select label="Type" value={form.type} onChange={setField('type')}>
            {ROOM_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
          <Input
            label="Price per night (USD)"
            type="number"
            min="0"
            step="1"
            placeholder="150"
            value={form.pricePerNight}
            error={errors.pricePerNight}
            onChange={setField('pricePerNight')}
          />
          <Input
            label="Capacity"
            type="number"
            min="1"
            step="1"
            placeholder="2"
            value={form.capacity}
            error={errors.capacity}
            onChange={setField('capacity')}
          />
        </div>

        <Input
          label="Amenities"
          placeholder="Wi-Fi, AC, TV, Balcony"
          hint="Separate each amenity with a comma."
          value={form.amenities}
          onChange={setField('amenities')}
        />
      </div>
    </Modal>
  );
}

export default function AdminRooms() {
  useDocumentTitle('Manage rooms');
  const [rooms, setRooms] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    getRooms({ page, limit: 100 })
      .then((response) => {
        if (cancelled) return;
        if (page > 1 && page > response.pagination.pages) {
          setPage(Math.max(1, response.pagination.pages));
          return;
        }
        setRooms(response.data || []);
        setPagination(response.pagination);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.data?.message ||
              'We could not load the rooms.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const handleSaved = (saved, wasEditing) => {
    setFormOpen(false);
    setEditingRoom(null);
    setReloadKey((key) => key + 1);
    toast.success(wasEditing ? 'Room updated.' : 'Room added.');
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivateError('');
    setDeactivating(true);
    try {
      await deactivateRoom(deactivateTarget._id);
      setReloadKey((key) => key + 1);
      setDeactivateTarget(null);
      toast.success('Room deactivated.');
    } catch (requestError) {
      const parsed = parseApiError(requestError, 'Could not deactivate this room.');
      setDeactivateError(parsed.message);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Inventory</p>
          <h1 className="mt-1 text-3xl text-ink sm:text-4xl">Rooms</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {loading ? 'Loading rooms…' : `${pagination?.total ?? rooms.length} active rooms`}
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingRoom(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add room
        </Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
        {loading ? (
          <div className="space-y-4 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            title="Rooms unavailable"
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
        ) : rooms.length === 0 ? (
          <EmptyState
            icon={BedDouble}
            title="No rooms yet"
            description="Add your first room to start taking bookings."
            className="border-0"
            action={
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add room
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  <th className="px-5 py-3 font-semibold">Room</th>
                  <th className="px-5 py-3 font-semibold">Type</th>
                  <th className="px-5 py-3 font-semibold">Sleeps</th>
                  <th className="px-5 py-3 font-semibold">Price</th>
                  <th className="px-5 py-3 font-semibold">Amenities</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {rooms.map((room) => (
                  <tr key={room._id} className="transition-colors hover:bg-canvas/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={getRoomThumb(room)}
                          alt=""
                          loading="lazy"
                          className="h-10 w-14 rounded-lg object-cover"
                        />
                        <span className="font-medium text-ink">
                          No. {room.roomNumber}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-ink-soft">
                      {roomTypeLabel(room.type)}
                    </td>
                    <td className="px-5 py-3 text-ink-soft">{room.capacity}</td>
                    <td className="px-5 py-3 tabular-nums text-ink">
                      {formatCurrency(room.pricePerNight)}
                      <span className="text-xs text-ink-muted"> / night</span>
                    </td>
                    <td className="max-w-[220px] px-5 py-3">
                      <p className="truncate text-xs text-ink-muted">
                        {(room.amenities || []).join(', ') || '—'}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoom(room);
                            setFormOpen(true);
                          }}
                          className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
                          aria-label={`Edit room ${room.roomNumber}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeactivateError('');
                            setDeactivateTarget(room);
                          }}
                          className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-danger/5 hover:text-danger"
                          aria-label={`Deactivate room ${room.roomNumber}`}
                        >
                          <PowerOff className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination?.pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-3 text-xs text-ink-muted">
          Page {page} of {pagination.pages}
          <Button size="sm" variant="secondary" disabled={loading || page === 1}
            onClick={() => setPage(page - 1)}>Previous</Button>
          <Button size="sm" variant="secondary" disabled={loading || page >= pagination.pages}
            onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-muted">
        Deactivated rooms are hidden from guests and this list.
      </p>

      <RoomFormModal
        open={formOpen}
        room={editingRoom}
        onClose={() => {
          setFormOpen(false);
          setEditingRoom(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
        loading={deactivating}
        error={deactivateError}
        title={`Deactivate room ${deactivateTarget?.roomNumber || ''}?`}
        description="It will no longer be visible or bookable by guests."
        confirmLabel="Deactivate"
        cancelLabel="Keep active"
      />
    </div>
  );
}
