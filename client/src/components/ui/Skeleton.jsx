import { cn } from '../../utils/cn';

export default function Skeleton({ className, rounded = 'rounded-xl' }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse bg-line/70', rounded, className)}
    />
  );
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn('h-3', index === lines - 1 ? 'w-2/3' : 'w-full')}
          rounded="rounded-md"
        />
      ))}
    </div>
  );
}
