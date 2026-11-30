import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const monitors = sqliteTable("monitors", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	chatId: integer("chat_id").notNull(),
	url: text("url").notNull(),
	status: text("status").notNull().default("unknown"),
	lastChecked: integer("last_checked", { mode: "timestamp" }),
});

export type Monitor = typeof monitors.$inferSelect;
