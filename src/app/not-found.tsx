
// The root layout reads the session cookie for the header, so this
// route renders per request instead of prerendering.
export const instant = false;
import { ButtonLink, EmptyState, PageContainer } from "@/components/ui";

export default function NotFound() {
  return (
    <PageContainer>
      <EmptyState
        title="Page not found"
        description="That page does not exist. The lesson or problem may have moved, or the link may have a typo."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/lessons">Browse lessons</ButtonLink>
            <ButtonLink href="/" variant="secondary">
              Go home
            </ButtonLink>
          </div>
        }
      />
    </PageContainer>
  );
}
