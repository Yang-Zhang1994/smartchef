import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

export function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
}

export function requireRole(role) {
  return async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, role: true },
      });
      if (!user || user.role !== role) {
        return res.status(403).json({ error: "Forbidden" });
      }
      next();
    } catch {
      return res.status(403).json({ error: "Forbidden" });
    }
  };
}
