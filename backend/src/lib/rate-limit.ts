import type { RequestHandler } from "express";

const WINDOW_MS = 60_000;
const MAX_CLIENTS = 2_000;

// This bounds requests per running instance. A shared production limit can also
// be configured at the deployment edge.
export function limitRequests(maxAttempts: number): RequestHandler {
  const attempts = new Map<string, { count: number; expires: number }>();
  return (req, res, next) => {
    const now = Date.now();
    const ip = (process.env.VERCEL && req.get("x-vercel-forwarded-for")?.split(",")[0]?.trim())
      || req.ip || "unknown";
    const attempt = attempts.get(ip);
    if (attempt && attempt.expires > now) {
      if (attempt.count >= maxAttempts) {
        res.set("Retry-After", String(Math.ceil((attempt.expires - now) / 1000)));
        res.status(429).json({ error: "Too many attempts. Try again in a minute." });
        return;
      }
      attempt.count += 1;
    } else {
      if (attempts.size >= MAX_CLIENTS) {
        for (const [key, entry] of attempts) {
          if (entry.expires <= now) attempts.delete(key);
        }
      }
      if (attempts.size >= MAX_CLIENTS) {
        res.set("Retry-After", "60");
        res.status(429).json({ error: "Too many attempts. Try again in a minute." });
        return;
      }
      attempts.set(ip, { count: 1, expires: now + WINDOW_MS });
    }
    next();
  };
}
