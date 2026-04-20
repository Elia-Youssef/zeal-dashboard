/**
 * fetch.ts — centralized API wrapper. Every dashboard request goes through
 * the default-exported `Fetch()`; nothing talks to fetch() directly.
 *
 * Responsibilities:
 *   - Pull the JWT from localStorage (fallback: sessionStorage) and attach as
 *     `Authorization: Bearer <token>` on every request.
 *   - Switch request body encoding between JSON (default) and multipart
 *     FormData (type="formdata") — getFormData() below handles Blob/File
 *     values, arrays of files, and stringifies everything else.
 *   - On 401, call kickOut() which clears the token and hard-redirects to
 *     the login page — the Dashboard has no refresh-token flow.
 *   - Never throws. Network/parse errors resolve to { ok: false, status: 0 }.
 *     Callers branch on `ok && res.Success`.
 *
 * Usage:
 *   const { ok, res } = await Fetch("GET", "/project/all");
 *   const { ok, res } = await Fetch("POST", "/media/", body, null, "formdata");
 *   const { ok, res } = await Fetch("GET", "/analytics/views", null, { from, to });
 */

export function getToken(): string | null {
  let token = localStorage.getItem("zeal_dashboard_token");
  if (!token) {
    token = sessionStorage.getItem("zeal_dashboard_token");
  }
  if (!token) {
    return null;
  }

  return token;
}

export const kickOut = () => {
  sessionStorage.removeItem("zeal_dashboard_token");
  localStorage.removeItem("zeal_dashboard_token");
  window.location.href = "/zeal-dashboard/login";
};
// Read VITE_API_URL lazily (inside the function) instead of at module scope,
// so that tests using vi.stubEnv work and so that a late env-var change
// (unusual but possible) is picked up.
function getApiUrl(): string | undefined {
  return import.meta.env.VITE_API_URL;
}

export default async function Fetch(
  method: "GET" | "POST" | "PUT" | "DELETE",
  endpoint: string,
  body: any = {},
  query: any | null = null,
  type: "json" | "formdata" = "json",
) {
  const url = getApiUrl();
  if (!url) return { ok: false, status: 0, res: {} };

  const requestUrl = query
    ? `${url}${endpoint}?${new URLSearchParams(query)}`
    : `${url}${endpoint}`;

  try {
    const headers: Record<string, string> = {
      Authorization: "Bearer " + getToken() || "",
    };
    if (type === "json") {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(requestUrl, {
      method,
      headers,
      body:
        method === "GET"
          ? undefined
          : type === "json"
            ? JSON.stringify(body)
            : getFormData(body),
    });
    if (response.status == 401) kickOut();

    const ok = response.ok;
    let res: any = {};
    try {
      res = await response.json();
    } catch {
      res = {};
    }

    return { ok, status: response.status, res };
  } catch (error) {
    return { ok: false, status: 0, res: {} };
  }
}

function getFormData(body: Record<string, unknown>): FormData {
  const data = new FormData();

  for (const [key, value] of Object.entries(body)) {
    if (value instanceof Blob) {
      data.append(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item instanceof Blob) {
          data.append(key, item);
        } else {
          data.append(key, String(item));
        }
      });
    } else if (value != null) {
      data.append(key, String(value));
    }
  }

  return data;
}
