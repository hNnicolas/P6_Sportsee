import type { NextApiRequest, NextApiResponse } from "next";
import { findUser, generateToken } from "@/src/server/auth";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ message: "Méthode non autorisée" });
  const { username, password } = req.body ?? {};
  if (!username || !password) return res.status(400).json({ message: "username and password are required" });
  const user = findUser(username, password);
  if (!user) return res.status(401).json({ message: "Invalid credentials" });
  return res.json({ token: generateToken(user.id), userId: user.id });
}
