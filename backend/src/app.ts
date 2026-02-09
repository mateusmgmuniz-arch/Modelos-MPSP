import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import templateRoutes from "./routes/templates.js";
import userRoutes from "./routes/users.js";
import auditRoutes from "./routes/audit.js";

export const createApp = () => {
  const app = express();

  app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
  app.use(express.json({ limit: "5mb" }));

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200
    })
  );

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/auth", authRoutes);
  app.use("/templates", templateRoutes);
  app.use("/users", userRoutes);
  app.use("/audit", auditRoutes);

  return app;
};
