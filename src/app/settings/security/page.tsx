import { SecuritySettings } from "./security-settings";

// The root layout reads the session cookie for the header, so this
// route renders per request instead of prerendering.
export const instant = false;

export const metadata = { title: "Security settings" };

export default function Page() {
  return <SecuritySettings />;
}
