import Skeleton from '../ui/Skeleton';

export default function PageLoader({ label = 'Loading' }) {
  return (
    <div
      className="container-page py-28"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-3 w-24" rounded="rounded-md" />
        <Skeleton className="h-10 w-2/3" rounded="rounded-lg" />
        <Skeleton className="h-4 w-1/2" rounded="rounded-md" />
        <div className="grid gap-4 pt-8 sm:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
