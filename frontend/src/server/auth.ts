import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextApiRequest } from "next";
import users from "./users.json";

type User = (typeof users)[number];

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("JWT_SECRET manquant");
  return s;
};

const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function generateToken(userId: User["id"]) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64(JSON.stringify({ userId, iat: now, exp: now + 86400 }))}`;
  return `${body}.${sign(body)}`;
}

function verifyToken(token: string): User["id"] | null {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const expected = Buffer.from(sign(`${h}.${p}`));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const { userId, exp } = JSON.parse(Buffer.from(p, "base64url").toString());
  return exp > Date.now() / 1000 ? userId : null;
}

export function findUser(username: string, password: string): User | undefined {
  return users.find((u) => u.username === username && u.password === password);
}

export function getSessionUser(req: NextApiRequest): User | null {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : req.cookies.token;
  if (!token) return null;
  const id = verifyToken(token);
  return users.find((u) => u.id === id) ?? null;
}
