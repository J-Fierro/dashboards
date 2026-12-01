import "server-only";
import { JWT } from "google-auth-library";

// One service account for everything Google: lead sheets and Analytics.
// GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY come from its JSON key.
let jwt: JWT | null = null;

export function googleAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !key) return null;
  jwt ??= new JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly", "https://www.googleapis.com/auth/analytics.readonly"],
  });
  return jwt;
}
