import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32)) {
  throw new Error("JWT_SECRET must be at least 32 bytes in production");
}

const JWT_SECRET = process.env.JWT_SECRET || "insecure-dev-secret";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "12h";

export interface TokenPayload {
  userId: string;
  role: "ADMIN" | "MEMBER";
}

export async function hashValue(value: string): Promise<string> {
  return bcrypt.hash(value, 10);
}

export async function compareValue(value: string, hash: string): Promise<boolean> {
  return bcrypt.compare(value, hash);
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions);
}

export function verifyToken(token: string): TokenPayload {
  const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  if (
    typeof payload === "string" ||
    typeof payload.userId !== "string" ||
    (payload.role !== "ADMIN" && payload.role !== "MEMBER")
  ) {
    throw new Error("Invalid session token");
  }
  return { userId: payload.userId, role: payload.role };
}

/** Generates a 6-digit numeric PIN, e.g. "482917". */
export function generatePin(): string {
  return randomInt(100000, 1000000).toString();
}

export function signPhotoAccess(key: string): string {
  return jwt.sign({ key }, JWT_SECRET, { audience: "local-photo", expiresIn: "15m" });
}

export function canReadLocalPhoto(token: string, key: string): boolean {
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"], audience: "local-photo" });
    return typeof payload !== "string" && payload.key === key;
  } catch {
    return false;
  }
}
