import type { NextApiRequest, NextApiResponse } from "next";
import { getSessionUser } from "@/src/server/auth";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ message: "Authentication required" });
  const { startWeek, endWeek } = req.query;
  if (typeof startWeek !== "string" || typeof endWeek !== "string") {
    return res.status(400).json({ message: "startWeek and endWeek are required" });
  }
  const start = new Date(startWeek), end = new Date(endWeek), now = new Date();
  return res.json(
    user.runningData
      .filter((r) => { const d = new Date(r.date); return d >= start && d <= end && d <= now; })
      .sort((a, b) => +new Date(a.date) - +new Date(b.date))
  );
}
