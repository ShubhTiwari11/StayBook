import { SlidersHorizontal, X } from 'lucide-react';
import Select from '../ui/Select';
import Button from '../ui/Button';
import { ROOM_TYPES } from '../../utils/roomContent';

export default function RoomFilters({ filters, onChange, onReset, hasFilters }) {
  const update = (key) => (event) =>
    onChange({ ...filters, [key]: event.target.value });

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <SlidersHorizontal className="h-4 w-4 text-forest" aria-hidden="true" />
          Refine
        </p>
        {hasFilters ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs text-ink-muted transition-colors hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Room type" value={filters.type} onChange={update('type')}>
          <option value="">All types</option>
          {ROOM_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </Select>

        <Select
          label="Guests"
          value={filters.guests}
          onChange={update('guests')}
        >
          <option value="">Any</option>
          {[1, 2, 3, 4].map((count) => (
            <option key={count} value={count}>
              {count} {count === 1 ? 'guest' : 'guests'}
            </option>
          ))}
        </Select>

        <Select
          label="Max price"
          value={filters.maxPrice}
          onChange={update('maxPrice')}
        >
          <option value="">Any price</option>
          <option value="100">Under $100</option>
          <option value="150">Under $150</option>
          <option value="200">Under $200</option>
          <option value="250">Under $250</option>
        </Select>
      </div>

      {hasFilters ? (
        <div className="mt-4 flex justify-end sm:hidden">
          <Button size="sm" variant="secondary" onClick={onReset}>
            Reset filters
          </Button>
        </div>
      ) : null}
    </div>
  );
}
