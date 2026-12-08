import { ForgotPasswordForm } from "./forgot-password-form";

// The root layout reads the session cookie for the header, so this
// route renders per request instead of prerendering.
export const instant = false;

export const metadata = { title: "Forgot password" };

export default function Page() {
  return <ForgotPasswordForm />;
}
