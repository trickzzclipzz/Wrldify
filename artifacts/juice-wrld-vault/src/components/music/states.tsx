import { RotateCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function TrackListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-3 py-2">
          <Skeleton className="h-4 w-4 bg-surface-highlight" />
          <Skeleton className="size-10 rounded-[4px] bg-surface-highlight" />
          <div className="flex-1 space-y-2">
            <Skeleton
              className="h-3.5 bg-surface-highlight"
              style={{ width: `${40 + ((i * 17) % 40)}%` }}
            />
            <Skeleton className="h-3 w-24 bg-surface-highlight" />
          </div>
          <Skeleton className="h-3 w-10 bg-surface-highlight" />
        </div>
      ))}
    </div>
  );
}

export function CardRowSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="flex gap-2 overflow-hidden" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="w-[180px] shrink-0 space-y-3 p-3">
          <Skeleton className="aspect-square w-full rounded-md bg-surface-highlight" />
          <Skeleton className="h-3.5 w-3/4 bg-surface-highlight" />
          <Skeleton className="h-3 w-1/2 bg-surface-highlight" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: Error;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center"
    >
      <div className="font-display text-2xl font-bold">
        Couldn’t reach the vault
      </div>
      <p className="text-sm text-subdued">{error.message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-black transition-transform hover:scale-105"
        >
          <RotateCw className="size-4" aria-hidden /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-16 text-center">
      <div className="font-display text-2xl font-bold">{title}</div>
      {body && <p className="text-sm text-subdued">{body}</p>}
      {children}
    </div>
  );
}
