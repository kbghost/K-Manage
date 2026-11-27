import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";

describe("GET /health", () => {
  it("retourne 200 { status: 'ok' } sans authentification ni base de données", async () => {
    const env = loadEnv({ NODE_ENV: "test" });
    const app = createApp(env);
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});
