import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "./auth.js";

export interface AuthenticatedRequest extends Request {
  user?: { userId: string; role: string };
}

export const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ message: "Token ausente." });
  }
  const token = authHeader.replace("Bearer ", "");
  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Token inválido." });
  }
};

export const requireRole = (roles: string[]) => (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ message: "Token ausente." });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Permissão insuficiente." });
  }
  return next();
};
