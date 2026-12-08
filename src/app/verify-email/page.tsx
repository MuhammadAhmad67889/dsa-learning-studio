import { VerifyEmailForm } from "./verify-email-form";

// The root layout reads the session cookie for the header, so this
// route renders per request instead of prerendering.
export const instant = false;

export const metadata = { title: "Verify email" };

export default function Page() {
  return <VerifyEmailForm />;
}
