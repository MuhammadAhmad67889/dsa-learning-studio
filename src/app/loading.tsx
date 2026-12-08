import { PageContainer, Skeleton } from "@/components/ui";

/** Shown while a route loads, so navigation never looks frozen. */
export default function Loading() {
  return (
    <PageContainer>
      <p className="sr-only" role="status">
        Loading…
      </p>
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="mt-4 h-5 w-full max-w-xl" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </PageContainer>
  );
}
