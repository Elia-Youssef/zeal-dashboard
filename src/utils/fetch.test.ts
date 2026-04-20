import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Fetch, { getToken, kickOut } from "./fetch";

describe("getToken", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("returns null when neither storage has a token", () => {
    expect(getToken()).toBeNull();
  });

  it("reads from localStorage first", () => {
    localStorage.setItem("zeal_dashboard_token", "local-token");
    sessionStorage.setItem("zeal_dashboard_token", "session-token");
    expect(getToken()).toBe("local-token");
  });

  it("falls back to sessionStorage if localStorage is empty", () => {
    sessionStorage.setItem("zeal_dashboard_token", "session-token");
    expect(getToken()).toBe("session-token");
  });
});

describe("Fetch wrapper", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    // vi.stubEnv in beforeEach, not at top-level — ensures the stub is in
    // place before each test's Fetch() call reads it via getApiUrl().
    vi.stubEnv("VITE_API_URL", "http://test-api.example.com");
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });
  afterEach(() => {
    fetchSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("returns {ok:false} immediately if VITE_API_URL is empty", async () => {
    vi.stubEnv("VITE_API_URL", "");

    const result = await Fetch("GET", "/anything");
    expect(result.ok).toBe(false);
    expect(result.status).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("serializes JSON bodies with Content-Type application/json", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ Success: true, Data: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await Fetch("POST", "/category/", { Name: "Face" });

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("http://test-api.example.com/category/");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
    expect(init?.body).toBe(JSON.stringify({ Name: "Face" }));
  });

  it("sends FormData when type='formdata' (no Content-Type override)", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ Success: true }), { status: 200 }),
    );

    const file = new Blob(["hello"], { type: "image/png" });
    await Fetch(
      "POST",
      "/media/",
      { Name: "cover", Image: file },
      null,
      "formdata",
    );

    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.body).toBeInstanceOf(FormData);
    expect(
      (init?.headers as Record<string, string>)["Content-Type"],
    ).toBeUndefined();
  });

  it("attaches Authorization Bearer header when a token is set", async () => {
    localStorage.setItem("zeal_dashboard_token", "abc123");
    fetchSpy.mockResolvedValueOnce(new Response("{}", { status: 200 }));

    await Fetch("GET", "/auth/validate");

    const [, init] = fetchSpy.mock.calls[0];
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      "Bearer abc123",
    );
  });

  it("appends query strings from the query param", async () => {
    fetchSpy.mockResolvedValueOnce(new Response("{}", { status: 200 }));

    await Fetch("GET", "/analytics/views", null, {
      from: "2026-01-01",
      to: "2026-04-01",
    });

    const [url] = fetchSpy.mock.calls[0];
    expect(url).toContain("from=2026-01-01");
    expect(url).toContain("to=2026-04-01");
  });

  it("returns ok=false on thrown network error (never throws)", async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError("network down"));

    const result = await Fetch("GET", "/anything");
    expect(result.ok).toBe(false);
    expect(result.status).toBe(0);
    expect(result.res).toEqual({});
  });

  it("returns ok=false on non-2xx response without throwing", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ Success: false, Error: "Nope" }), {
        status: 500,
      }),
    );

    const result = await Fetch("GET", "/anything");
    expect(result.ok).toBe(false);
    expect(result.status).toBe(500);
  });
});

describe("kickOut", () => {
  it("clears both storages and redirects to login", () => {
    localStorage.setItem("zeal_dashboard_token", "live");
    sessionStorage.setItem("zeal_dashboard_token", "live");

    const originalHref = window.location.href;
    Object.defineProperty(window, "location", {
      writable: true,
      value: { ...window.location, href: originalHref },
    });

    kickOut();

    expect(localStorage.getItem("zeal_dashboard_token")).toBeNull();
    expect(sessionStorage.getItem("zeal_dashboard_token")).toBeNull();
    expect(window.location.href).toBe("/zeal-dashboard/login");
  });
});
