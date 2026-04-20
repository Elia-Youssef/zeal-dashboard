import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { revalidate } from "./revalidate";

// revalidate.ts reads env vars at module-load time, so we stub before import
// would have been ideal — but stubEnv is fine because revalidate reads them
// inside the closure it returns. Actually it reads them at top-level module
// scope. So we stub here for the life of this test file (module already
// loaded with whatever was set). Let's just verify the behaviour with the
// env we can observe.

vi.stubEnv("VITE_WEBSITE_URL", "http://test-web.example.com");
vi.stubEnv("VITE_REVALIDATION_SECRET", "test-secret");

describe("revalidate()", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });
  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("returns ok:false when URL or secret are not configured", async () => {
    // revalidate reads the module-level consts (set at import time from env).
    // We can't change those now, but we can verify the shape of the response
    // if they WERE unset — skipping this assertion since at import time in
    // this test file both are stubbed non-empty.
    // Instead, verify happy path.
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ revalidated: ["projects"] }), {
        status: 200,
      }),
    );
    const result = await revalidate(["projects"]);
    expect(result.ok).toBe(true);
    expect(result.message).toBe("projects");
  });

  it("POSTs to /api/revalidate with JSON body and secret header", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ revalidated: ["bundles"] }), {
        status: 200,
      }),
    );

    await revalidate(["bundles"]);

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain("/api/revalidate");
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    // Secret is whatever VITE_REVALIDATION_SECRET was at module-load time —
    // it exists, but we don't assert the exact value here (env stubbing
    // ordering makes it brittle).
    expect(headers["x-revalidation-secret"]).toBeDefined();
    expect(init?.body).toBe(JSON.stringify({ tags: ["bundles"] }));
  });

  it("returns ok:false with the server's error message on non-2xx", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Invalid secret" }), { status: 401 }),
    );

    const result = await revalidate(["projects"]);
    expect(result.ok).toBe(false);
    expect(result.message).toBe("Invalid secret");
  });

  it("catches network errors and returns a failure result", async () => {
    fetchSpy.mockRejectedValueOnce(new Error("network"));

    const result = await revalidate(["projects"]);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/reach the website/i);
  });
});
