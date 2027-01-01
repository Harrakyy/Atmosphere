import { describe, it, expect, vi } from "vitest";
import { env } from "@/server/env";

describe("Environment Variables Validation (env.ts)", () => {
  it("exports parsed environment variables", () => {
    expect(env.DATABASE_URL).toBeDefined();
    expect(env.APP_URL).toBeDefined();
    expect(env.BETTER_AUTH_SECRET).toBeDefined();
  });

  it("menganggap variabel kosong sebagai tidak diisi", async () => {
    vi.stubEnv("ADMIN_SEED_PASSWORD", "");
    vi.stubEnv("APP_URL", "");
    vi.resetModules();
    const { env: fresh } = await import("@/server/env");
    expect(fresh.ADMIN_SEED_PASSWORD).toBeUndefined();
    expect(fresh.APP_URL).toBe("http://localhost:3000");
    vi.unstubAllEnvs();
  });
});
