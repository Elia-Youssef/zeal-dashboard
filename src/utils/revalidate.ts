/**
 * revalidate.ts — triggers ISR tag invalidation on the Web site after the
 * admin edits content in the dashboard.
 *
 * Flow:
 *   1. Dashboard button calls revalidate(["projects", "sitemap"]).
 *   2. We POST to <VITE_WEBSITE_URL>/api/revalidate with
 *      `x-revalidation-secret: <VITE_REVALIDATION_SECRET>` and body { tags }.
 *   3. The Web's route handler (app/api/revalidate/route.ts) checks the
 *      secret, then calls Next's revalidateTag() for each matching tag.
 *   4. Any fetchers in lib/api.ts that passed those tags get their ISR cache
 *      busted on the next request.
 *
 * The RevalidateTag union MUST stay in sync with the VALID_TAGS array in the
 * Web's revalidate route handler. Adding a new tag: add it to both unions,
 * then wire it into the relevant apiFetch() call's tags param in lib/api.ts.
 */
// Read env vars inside the function at call-time rather than at module scope.
// This keeps tests that use vi.stubEnv working, and defers the check until
// it's actually needed.
function getConfig() {
  return {
    websiteUrl: import.meta.env.VITE_WEBSITE_URL as string | undefined,
    secret: import.meta.env.VITE_REVALIDATION_SECRET as string | undefined,
  };
}

export type RevalidateTag =
  | "categories"
  | "subcategories"
  | "projects"
  | "bundles"
  | "doctors"
  | "articles"
  | "sitemap"
  | "testimonies"
  | "title-heroes"
  | "about"
  | "scrolling-banner"
  | "home-metadata"
  | "privacy-policy"
  | "terms-of-service";

export async function revalidate(tags: RevalidateTag[]): Promise<{ ok: boolean; message: string }> {
  const { websiteUrl, secret } = getConfig();
  if (!websiteUrl || !secret) {
    return { ok: false, message: "Website URL or revalidation secret not configured." };
  }

  try {
    const response = await fetch(`${websiteUrl}/api/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidation-secret": secret,
      },
      body: JSON.stringify({ tags }),
    });

    const data = await response.json();

    if (response.ok) {
      return { ok: true, message: (data.revalidated as string[]).join(", ") };
    }

    return { ok: false, message: data.error ?? "Revalidation failed." };
  } catch {
    return { ok: false, message: "Failed to reach the website." };
  }
}
