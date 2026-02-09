import { Router } from "express";
import bcrypt from "bcryptjs";
import db from "../db.js";
import { signAccessToken, signRefreshToken, isRefreshTokenValid, verifyRefreshToken, revokeRefreshToken } from "../auth.js";

const router = Router();

router.post("/login", (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    return res.status(400).json({ message: "Informe e-mail e senha." });
  }
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as
    | { id: string; password_hash: string; role: string; name: string; email: string }
    | undefined;
  if (!user) {
    return res.status(401).json({ message: "Credenciais inválidas." });
  }
  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) {
    return res.status(401).json({ message: "Credenciais inválidas." });
  }
  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const refreshToken = signRefreshToken({ userId: user.id, role: user.role });
  return res.json({
    accessToken,
    refreshToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

router.post("/refresh", (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string };
  if (!refreshToken) {
    return res.status(400).json({ message: "Refresh token ausente." });
  }
  if (!isRefreshTokenValid(refreshToken)) {
    return res.status(401).json({ message: "Refresh token expirado." });
  }
  try {
    const payload = verifyRefreshToken(refreshToken);
    const accessToken = signAccessToken({ userId: payload.userId, role: payload.role });
    return res.json({ accessToken });
  } catch (error) {
    return res.status(401).json({ message: "Refresh token inválido." });
  }
});

router.post("/logout", (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string };
  if (refreshToken) {
    revokeRefreshToken(refreshToken);
  }
  return res.json({ ok: true });
});

export default router;
