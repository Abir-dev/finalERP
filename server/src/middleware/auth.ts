import { Request, Response, NextFunction } from "express";
import * as jwt from "jsonwebtoken";
import prisma from "../config/prisma";
import { JWT_SECRET } from "../config/jwt";
import { sessionService } from "../services/sessionService";

const PASSIVE_PATHS = new Set([
  "/api/auth/profile",
  "/api/auth/session-status",
  "/api/auth/session-settings",
  "/api/auth/logout",
]);

export const authenticateUser = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      res.status(401).json({ error: "No authorization header" });
      return;
    }

    if (!authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Invalid authorization header format" });
      return;
    }

    const token = authHeader.split(" ")[1];

    let payload: any;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ error: "Invalid token" });
    }

    const userId = typeof payload === "object" && payload.id ? payload.id : null;
    if (!userId) {
      return res.status(401).json({ error: "Invalid token payload" });
    }

    const sid = typeof payload === "object" && payload.sid ? String(payload.sid) : undefined;
    if (sid) {
      const session = await sessionService.getSession(sid);
      if (!session) {
        return res.status(401).json({
          error: "Session expired due to inactivity",
          code: "SESSION_EXPIRED",
        });
      }
      req.sessionId = sid;

      const requestPath = (req.originalUrl || "").split("?")[0];
      if (!PASSIVE_PATHS.has(requestPath) && !requestPath.startsWith("/api/notifications")) {
        void sessionService.touchSession(sid);
      }
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("Authentication error:", error);
    res.status(500).json({ error: "Authentication failed" });
  }
};
