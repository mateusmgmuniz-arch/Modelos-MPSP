import { Router } from "express";
import bcrypt from "bcryptjs";
import db, { dbId, dbNow } from "../db.js";
import { requireAuth, requireRole } from "../middleware.js";
import type { AuthenticatedRequest } from "../middleware.js";

const router = Router();

router.get("/", requireAuth, requireRole(["admin"]), (_req, res) => {
  const users = db.prepare("SELECT id, email, name, role, created_at FROM users ORDER BY created_at DESC").all();
  return res.json(users);
});

router.post("/", requireAuth, requireRole(["admin"]), (req: AuthenticatedRequest, res) => {
  const { email, name, role, password } = req.body as Record<string, string>;
  if (!email || !name || !role || !password) {
    return res.status(400).json({ message: "Campos obrigatórios ausentes." });
  }
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ message: "E-mail já cadastrado." });
  }
  const id = dbId();
  db.prepare(
    "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, email, name, bcrypt.hashSync(password, 10), role, dbNow());

  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "user-create", null, `Criou usuário ${email}`, dbNow());

  return res.status(201).json({ id, email, name, role });
});

router.put("/:id", requireAuth, requireRole(["admin"]), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { name, role } = req.body as Record<string, string>;
  const result = db.prepare("UPDATE users SET name = ?, role = ? WHERE id = ?").run(name, role, id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Usuário não encontrado." });
  }
  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "user-update", null, `Atualizou usuário ${id}`, dbNow());
  return res.json({ ok: true });
});

router.delete("/:id", requireAuth, requireRole(["admin"]), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Usuário não encontrado." });
  }
  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "user-delete", null, `Removeu usuário ${id}`, dbNow());
  return res.json({ ok: true });
});

export default router;
