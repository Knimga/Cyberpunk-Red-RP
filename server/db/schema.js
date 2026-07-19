import { pgTable, uuid, text, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  isMain: boolean("is_main").notNull().default(false),
  isMainStory: boolean("is_main_story").notNull().default(false),
  characterNames: jsonb("character_names"), // { "<username>": "<character name>" }
  characterDetails: jsonb("character_details"), // { "<username>": { "role": "<Role>", "level": <1-20> } }
  avatarImages: jsonb("avatar_images"), // { "<username>": "<data URL>" }, mutable, unlike the fields above
  characterDescriptions: jsonb("character_descriptions"), // { "<username>": "<description, <=500 chars>" }, mutable
  characterGear: jsonb("character_gear"), // { "<username>": "<weapons & gear, <=500 chars>" }, mutable
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id),
  sender: text("sender").notNull(),
  role: text("role").notNull(), // 'user' | 'assistant'
  content: text("content").notNull(),
  authorUsername: text("author_username"), // real username, nullable (null for assistant/DM rows)
  edited: boolean("edited").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
