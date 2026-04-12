import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

/**
 * Local dev: Lax is enough (same-site enough for localhost:5173 → :4000).
 * Render/Vercel: `NODE_ENV=production` → None + Secure so `fetch(..., credentials)` sends cookies cross-origin.
 */
function authCookieOptions() {
  if (process.env.NODE_ENV === "production") {
    return {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function userPublic(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
  };
}

router.post("/register", async (req, res) => {
  const { email, password, username } = req.body ?? {};
  const emailStr = typeof email === "string" ? email.trim().toLowerCase() : "";
  const usernameStr = typeof username === "string" ? username.trim() : "";
  const passwordStr = typeof password === "string" ? password : "";

  if (!emailStr || !passwordStr || !usernameStr) {
    return res.status(400).json({ error: "email, password, and username are required" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr)) {
    return res.status(400).json({ error: "Invalid email" });
  }
  if (passwordStr.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }
  if (usernameStr.length < 2 || usernameStr.length > 50) {
    return res.status(400).json({ error: "Username must be 2–50 characters" });
  }

  const existing = await prisma.user.findUnique({ where: { email: emailStr } });
  if (existing) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const hashed = await bcrypt.hash(passwordStr, 10);
  const user = await prisma.user.create({
    data: {
      email: emailStr,
      password: hashed,
      username: usernameStr,
      role: "user",
    },
  });

  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.cookie("token", token, authCookieOptions());

  return res.status(201).json({ user: userPublic(user) });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  const emailStr = typeof email === "string" ? email.trim().toLowerCase() : "";
  const passwordStr = typeof password === "string" ? password : "";

  if (!emailStr || !passwordStr) {
    return res.status(400).json({ error: "email and password are required" });
  }

  const user = await prisma.user.findUnique({ where: { email: emailStr } });
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const ok = await bcrypt.compare(passwordStr, user.password);
  if (!ok) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.cookie("token", token, authCookieOptions());

  return res.json({ user: userPublic(user) });
});

router.post("/logout", requireAuth, (req, res) => {
  const o = authCookieOptions();
  res.clearCookie("token", {
    httpOnly: o.httpOnly,
    sameSite: o.sameSite,
    secure: o.secure,
    path: "/",
  });
  return res.json({ ok: true });
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, email: true, username: true, role: true },
  });
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return res.json({ user });
});

export default router;
