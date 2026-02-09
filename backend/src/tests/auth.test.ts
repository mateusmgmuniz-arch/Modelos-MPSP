import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import path from "node:path";
import fs from "node:fs";

const dbFile = path.join(process.cwd(), "test.sqlite");

beforeAll(async () => {
  process.env.DB_PATH = dbFile;
  const { initDb } = await import("../db.js");
  const { seedIfEmpty } = await import("../seeds.js");
  initDb();
  seedIfEmpty();
});

describe("auth", () => {
  it("faz login com admin seed", async () => {
    const { createApp } = await import("../app.js");
    const app = createApp();
    const response = await request(app).post("/auth/login").send({
      email: "admin@local",
      password: "admin123"
    });
    expect(response.status).toBe(200);
    expect(response.body.accessToken).toBeTruthy();
  });
});

afterAll(() => {
  if (fs.existsSync(dbFile)) {
    fs.unlinkSync(dbFile);
  }
});
