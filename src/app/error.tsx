"use client";

import { ButtonLink, EmptyState, PageContainer, buttonClasses } from "@/components/ui";

/** Route-level error state. It shows a plain message and a way back;
 * internal error details stay on the server. */
export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer>
      <EmptyState
        title="Something went wrong"
        description="This page could not be loaded. Your progress and bookmarks are stored on the server and are not affected. Try again, or head back to the curriculum."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className={buttonClasses("primary")}
            >
              Try again
            </button>
            <ButtonLink href="/lessons" variant="secondary">
              Browse lessons
            </ButtonLink>
          </div>
        }
      />
    </PageContainer>
  );
}
