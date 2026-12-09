import type { NextApiRequest, NextApiResponse } from "next";
import { getSessionUser } from "@/src/server/auth";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ message: "Authentication required" });
  const runs = user.runningData;
  const { firstName, lastName, createdAt, age, weight, height, profilePicture } = user.userInfos;
  return res.json({
    profile: { firstName, lastName, createdAt, age, weight, height, profilePicture },
    statistics: {
      totalDistance: runs.reduce((sum, r) => sum + r.distance, 0).toFixed(1),
      totalSessions: runs.length,
      totalDuration: runs.reduce((sum, r) => sum + r.duration, 0),
    },
  });
}
