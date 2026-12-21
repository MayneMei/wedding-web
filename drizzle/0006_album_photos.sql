CREATE TABLE `album_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`invitation_id` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`content_type` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`data` blob NOT NULL,
	`thumb` blob NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `album_photos_created` ON `album_photos` (`created_at`);