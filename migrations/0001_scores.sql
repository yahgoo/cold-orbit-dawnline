CREATE TABLE `scores` (
	`replay` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`initials` text NOT NULL,
	`score` integer NOT NULL,
	`peak` integer NOT NULL,
	`created` integer NOT NULL
);
CREATE INDEX `daily_scores` ON `scores` (`day`,`score`,`created`);
