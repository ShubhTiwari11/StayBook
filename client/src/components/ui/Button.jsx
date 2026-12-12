import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const VARIANTS = {
  primary:
    'bg-forest text-white hover:bg-forest-deep shadow-sm hover:shadow-soft',
  secondary:
    'border border-line bg-surface text-ink hover:border-ink-muted/40 hover:bg-canvas',
  ghost: 'text-ink-soft hover:bg-forest-soft hover:text-forest-deep',
  danger:
    'bg-danger/10 text-danger border border-danger/20 hover:bg-danger hover:text-white',
  outlineLight:
    'border border-white/50 text-white hover:bg-white hover:text-ink',
};

const SIZES = {
  sm: 'h-9 px-3.5 text-xs gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-sm gap-2',
};

export function buttonClass({ variant = 'primary', size = 'md', className } = {}) {
  return cn(
    'inline-flex select-none items-center justify-center rounded-xl font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    className
  );
}

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  loading = false,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, className })}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
