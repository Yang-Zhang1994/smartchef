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

/** Identity for optional-login routes: a valid cookie gives user/admin, anything else is a guest. */
export async function resolveCaller(req) {
  const token = req.cookies?.token;
  if (!token) return { role: "guest", userId: null };
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, role: true },
    });
    return user ? { role: user.role, userId: user.id } : { role: "guest", userId: null };
  } catch {
    return { role: "guest", userId: null };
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
