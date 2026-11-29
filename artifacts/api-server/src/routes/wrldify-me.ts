import { getAuth } from "@clerk/express";
import {
  GetWrldifyMeResponse,
  UpdateWrldifyMeBody,
} from "@workspace/api-zod";
import { db, wrldifyUserDataTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.get("/wrldify/me", async (req, res) => {
  const userId = getAuth(req).userId;
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const [saved] = await db
    .select()
    .from(wrldifyUserDataTable)
    .where(eq(wrldifyUserDataTable.userId, userId))
    .limit(1);

  const response = GetWrldifyMeResponse.parse({
    initialized: Boolean(saved),
    displayName: saved?.displayName ?? "",
    likedTracks: saved?.likedTracks ?? [],
    recents: saved?.recents ?? [],
    preferences: saved?.preferences ?? { volume: 0.8 },
  });

  return res.json(response);
});

router.put("/wrldify/me", async (req, res) => {
  const userId = getAuth(req).userId;
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const parsed = UpdateWrldifyMeBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn(
      { issueCount: parsed.error.issues.length },
      "Rejected invalid Wrldify profile update",
    );
    return res.status(400).json({ error: "Invalid profile or library data." });
  }

  const [saved] = await db
    .insert(wrldifyUserDataTable)
    .values({ userId, ...parsed.data })
    .onConflictDoUpdate({
      target: wrldifyUserDataTable.userId,
      set: { ...parsed.data, updatedAt: new Date() },
    })
    .returning();

  const response = GetWrldifyMeResponse.parse({
    initialized: true,
    displayName: saved.displayName,
    likedTracks: saved.likedTracks,
    recents: saved.recents,
    preferences: saved.preferences,
  });

  return res.json(response);
});

export default router;
