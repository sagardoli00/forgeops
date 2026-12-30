const request = require("supertest");

jest.mock("../services/emailService");

const app = require("../app");

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("X-ForgeOps-Release header", () => {
  const originalReleaseSha = process.env.FORGEOPS_RELEASE_SHA;

  afterEach(() => {
    if (originalReleaseSha === undefined) {
      delete process.env.FORGEOPS_RELEASE_SHA;
    } else {
      process.env.FORGEOPS_RELEASE_SHA = originalReleaseSha;
    }
  });

  test("defaults to unknown and preserves X-Request-ID and response body when FORGEOPS_RELEASE_SHA is unset", async () => {
    delete process.env.FORGEOPS_RELEASE_SHA;

    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.text).toBe("Welcome to ForgeOps");
    expect(res.headers["x-forgeops-release"]).toBe("unknown");
    expect(res.headers["x-request-id"]).toMatch(UUID_V4_REGEX);
  });

  test("falls back to unknown when FORGEOPS_RELEASE_SHA is blank", async () => {
    process.env.FORGEOPS_RELEASE_SHA = "   ";

    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.headers["x-forgeops-release"]).toBe("unknown");
    expect(res.headers["x-request-id"]).toMatch(UUID_V4_REGEX);
  });

  test("exposes FORGEOPS_RELEASE_SHA on success and health endpoints alongside X-Request-ID", async () => {
    const sha = "a0a6dc6c3d0e1f2a3b4c5d6e7f8091a2b3c4d5e6";
    process.env.FORGEOPS_RELEASE_SHA = sha;

    const rootRes = await request(app).get("/");
    expect(rootRes.status).toBe(200);
    expect(rootRes.text).toBe("Welcome to ForgeOps");
    expect(rootRes.headers["x-forgeops-release"]).toBe(sha);
    expect(rootRes.headers["x-request-id"]).toMatch(UUID_V4_REGEX);

    const healthRes = await request(app).get("/health");
    expect([200, 503]).toContain(healthRes.status);
    expect(healthRes.headers["x-forgeops-release"]).toBe(sha);
    expect(healthRes.headers["x-request-id"]).toMatch(UUID_V4_REGEX);
  });

  test("exposes X-ForgeOps-Release and X-Request-ID on unauthorized responses without changing body", async () => {
    const sha = "81a33ec9f8e7d6c5b4a39281706f5e4d3c2b1a09";
    process.env.FORGEOPS_RELEASE_SHA = sha;

    const res = await request(app).get("/profile");

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      message: "Access Denied",
    });
    expect(res.headers["x-forgeops-release"]).toBe(sha);
    expect(res.headers["x-request-id"]).toMatch(UUID_V4_REGEX);
  });
});
