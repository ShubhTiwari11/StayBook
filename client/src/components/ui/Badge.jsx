import { cn } from '../../utils/cn';

const TONES = {
  confirmed: 'bg-forest-soft text-forest-deep border-forest/10',
  cancelled: 'bg-danger/10 text-danger border-danger/10',
  completed: 'bg-ink/5 text-ink-soft border-ink/10',
  neutral: 'bg-canvas text-ink-soft border-line',
  gold: 'bg-gold/10 text-gold-deep border-gold/20',
  success: 'bg-forest-soft text-forest-deep border-forest/10',
};

export default function Badge({ children, tone = 'neutral', className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize tracking-wide',
        TONES[tone] || TONES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}
