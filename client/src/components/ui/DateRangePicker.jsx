import { useEffect, useRef, useState } from 'react';
import { CalendarRange, Check, ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';
import { addDaysISO, isValidISODate, nightsBetween, stayDateError, todayISO } from '../../utils/formatDate';

export default function DateRangePicker({
  checkIn,
  checkOut,
  onChange,
  minDate = todayISO(),
  className,
  compact = false,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ checkIn, checkOut });
  const rootRef = useRef(null);

  useEffect(() => {
    if (open) setDraft({ checkIn, checkOut });
  }, [open, checkIn, checkOut]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const nights = nightsBetween(draft.checkIn, draft.checkOut);
  const dateError = stayDateError(draft.checkIn, draft.checkOut, minDate);
  const valid = Boolean(draft.checkIn && draft.checkOut && !dateError);
  const earliestCheckout = addDaysISO(
    isValidISODate(draft.checkIn) && draft.checkIn >= minDate ? draft.checkIn : minDate,
    1
  );

  const apply = () => {
    if (!valid) return;
    onChange({ checkIn: draft.checkIn, checkOut: draft.checkOut });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          'flex w-full items-center gap-3 rounded-xl border border-line bg-surface text-left transition-colors duration-150 hover:border-ink-muted/40 disabled:cursor-not-allowed disabled:bg-canvas',
          compact ? 'px-3 py-2' : 'px-4 py-3'
        )}
      >
        <CalendarRange className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Dates
          </span>
          <span className="mt-0.5 block truncate text-sm text-ink">
            {checkIn && checkOut
              ? `${checkIn} → ${checkOut}`
              : 'Add dates'}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Choose stay dates"
          className="absolute left-0 top-[calc(100%+8px)] z-30 w-[min(340px,calc(100vw-40px))] animate-fade-up rounded-2xl border border-line bg-surface p-4 shadow-float"
        >
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="range-checkin">
                Check in
              </label>
              <input
                id="range-checkin"
                type="date"
                className="field"
                min={minDate}
                value={draft.checkIn || ''}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    checkIn: event.target.value,
                  }))
                }
              />
            </div>
            <div>
              <label className="label" htmlFor="range-checkout">
                Check out
              </label>
              <input
                id="range-checkout"
                type="date"
                className="field"
                min={earliestCheckout}
                value={draft.checkOut || ''}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    checkOut: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
            <span>
              {nights > 0
                ? `${nights} ${nights === 1 ? 'night' : 'nights'}`
                : 'Select your stay'}
            </span>
            <button
              type="button"
              className="font-medium text-forest hover:underline"
              onClick={() => {
                setDraft({ checkIn: '', checkOut: '' });
                onChange({ checkIn: '', checkOut: '' });
                setOpen(false);
              }}
            >
              Clear
            </button>
          </div>

          {draft.checkIn && draft.checkOut && !valid ? (
            <p className="mt-2 text-xs text-danger">
              {dateError}
            </p>
          ) : null}

          <button
            type="button"
            disabled={!valid}
            onClick={apply}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-forest text-sm font-medium text-white transition-colors hover:bg-forest-deep disabled:pointer-events-none disabled:opacity-40"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Apply dates
          </button>
        </div>
      ) : null}
    </div>
  );
}
