import { Router } from "express";
import type { AuthenticatedRequest } from "../middleware.js";
import db, { dbId, dbNow } from "../db.js";
import { requireAuth, requireRole } from "../middleware.js";
import multer from "multer";
import { parse } from "csv-parse/sync";
import htmlToDocx from "html-to-docx";

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

router.get("/", requireAuth, (req: AuthenticatedRequest, res) => {
  const { search, category, tags, archived } = req.query as Record<string, string | undefined>;
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    conditions.push("(title LIKE ? OR content_html LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    conditions.push("category = ?");
    params.push(category);
  }
  if (tags) {
    const tagList = tags.split(",").map((tag) => tag.trim());
    tagList.forEach((tag) => {
      conditions.push("tags LIKE ?");
      params.push(`%${tag}%`);
    });
  }
  if (archived === "true") {
    conditions.push("is_archived = 1");
  } else {
    conditions.push("is_archived = 0");
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT templates.*, users.name as author_name FROM templates JOIN users ON users.id = templates.author_id ${whereClause} ORDER BY updated_at DESC`
    )
    .all(...params);

  return res.json(rows);
});

router.get("/:id", requireAuth, (req, res) => {
  const { id } = req.params;
  const template = db
    .prepare(
      "SELECT templates.*, users.name as author_name FROM templates JOIN users ON users.id = templates.author_id WHERE templates.id = ?"
    )
    .get(id);
  if (!template) {
    return res.status(404).json({ message: "Modelo não encontrado." });
  }
  return res.json(template);
});

router.post("/", requireAuth, requireRole(["admin", "editor"]), (req: AuthenticatedRequest, res) => {
  const { title, category, tags, content_html } = req.body as Record<string, string>;
  if (!title || !category || !content_html) {
    return res.status(400).json({ message: "Campos obrigatórios ausentes." });
  }
  const id = dbId();
  const now = dbNow();
  db.prepare(
    "INSERT INTO templates (id, title, category, tags, content_html, author_id, created_at, updated_at, is_archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)"
  ).run(id, title, category, tags || "", content_html, req.user?.userId, now, now);

  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "create", id, "Criou modelo", now);

  const created = db.prepare("SELECT * FROM templates WHERE id = ?").get(id);
  return res.status(201).json(created);
});

router.put("/:id", requireAuth, requireRole(["admin", "editor"]), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { title, category, tags, content_html } = req.body as Record<string, string>;
  const now = dbNow();
  const result = db
    .prepare(
      "UPDATE templates SET title = ?, category = ?, tags = ?, content_html = ?, updated_at = ? WHERE id = ?"
    )
    .run(title, category, tags || "", content_html, now, id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Modelo não encontrado." });
  }

  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "update", id, "Atualizou modelo", now);

  const updated = db.prepare("SELECT * FROM templates WHERE id = ?").get(id);
  return res.json(updated);
});

router.post("/:id/duplicate", requireAuth, requireRole(["admin", "editor"]), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const template = db.prepare("SELECT * FROM templates WHERE id = ?").get(id) as
    | { title: string; category: string; tags: string; content_html: string }
    | undefined;
  if (!template) {
    return res.status(404).json({ message: "Modelo não encontrado." });
  }
  const now = dbNow();
  const newId = dbId();
  db.prepare(
    "INSERT INTO templates (id, title, category, tags, content_html, author_id, created_at, updated_at, is_archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)"
  ).run(newId, `${template.title} (cópia)`, template.category, template.tags, template.content_html, req.user?.userId, now, now);

  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "duplicate", newId, "Duplicou modelo", now);

  const duplicated = db.prepare("SELECT * FROM templates WHERE id = ?").get(newId);
  return res.status(201).json(duplicated);
});

router.post("/:id/archive", requireAuth, requireRole(["admin", "editor"]), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const now = dbNow();
  const result = db.prepare("UPDATE templates SET is_archived = 1, updated_at = ? WHERE id = ?").run(now, id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Modelo não encontrado." });
  }
  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "archive", id, "Arquivou modelo", now);
  return res.json({ ok: true });
});

router.delete("/:id", requireAuth, requireRole(["admin"]), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const now = dbNow();
  const result = db.prepare("DELETE FROM templates WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Modelo não encontrado." });
  }
  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "delete", id, "Excluiu modelo", now);
  return res.json({ ok: true });
});

router.post("/import", requireAuth, requireRole(["admin", "editor"]), upload.single("file"), (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "Arquivo CSV ausente." });
  }
  const csvText = req.file.buffer.toString("utf-8");
  const records = parse(csvText, {
    columns: true,
    skip_empty_lines: true
  }) as Array<{ titulo?: string; categoria?: string; tags?: string; html?: string }>;

  const now = dbNow();
  const insert = db.prepare(
    "INSERT INTO templates (id, title, category, tags, content_html, author_id, created_at, updated_at, is_archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)"
  );

  const importedIds: string[] = [];
  records.forEach((record) => {
    if (!record.titulo || !record.categoria || !record.html) return;
    const id = dbId();
    insert.run(id, record.titulo, record.categoria, record.tags || "", record.html, req.user?.userId, now, now);
    importedIds.push(id);
  });

  db.prepare(
    "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(dbId(), req.user?.userId, "import", null, `Importou ${importedIds.length} modelos`, now);

  return res.json({ imported: importedIds.length });
});

router.get("/:id/export", requireAuth, async (req, res) => {
  const { id } = req.params;
  const { format } = req.query as { format?: string };
  const template = db.prepare("SELECT * FROM templates WHERE id = ?").get(id) as
    | { title: string; content_html: string }
    | undefined;
  if (!template) {
    return res.status(404).json({ message: "Modelo não encontrado." });
  }
  if (format === "docx") {
    const docxBuffer = await htmlToDocx(template.content_html, template.title);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename=\"${template.title}.docx\"`);
    return res.send(docxBuffer);
  }
  res.setHeader("Content-Type", "text/html");
  res.setHeader("Content-Disposition", `attachment; filename=\"${template.title}.html\"`);
  return res.send(template.content_html);
});

export default router;
