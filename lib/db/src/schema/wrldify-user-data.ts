import type {
  PlaybackPreferences,
  RecentContext,
  SavedTrack,
} from "@workspace/api-zod";
import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const wrldifyUserDataTable = pgTable("wrldify_user_data", {
  userId: text("user_id").primaryKey(),
  displayName: text("display_name").notNull().default(""),
  likedTracks: jsonb("liked_tracks")
    .$type<SavedTrack[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  recents: jsonb("recents")
    .$type<RecentContext[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  preferences: jsonb("preferences")
    .$type<PlaybackPreferences>()
    .notNull()
    .default(sql`'{"volume": 0.8}'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type WrldifyUserDataRow = typeof wrldifyUserDataTable.$inferSelect;
