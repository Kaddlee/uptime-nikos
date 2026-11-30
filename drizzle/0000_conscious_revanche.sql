CREATE TABLE `monitors` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chat_id` integer NOT NULL,
	`url` text NOT NULL,
	`status` text DEFAULT 'unknown' NOT NULL,
	`last_checked` integer
);
