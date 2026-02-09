import { Router } from "express";
import db from "../db.js";
import { requireAuth, requireRole } from "../middleware.js";

const router = Router();

router.get("/", requireAuth, requireRole(["admin"]), (_req, res) => {
  const logs = db
    .prepare(
      "SELECT audit_logs.*, users.name as user_name FROM audit_logs JOIN users ON users.id = audit_logs.user_id ORDER BY created_at DESC LIMIT 200"
    )
    .all();
  return res.json(logs);
});

export default router;
