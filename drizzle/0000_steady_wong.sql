CREATE TABLE `articles` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`summary` text NOT NULL,
	`body` text NOT NULL,
	`status` text NOT NULL,
	`cover` text NOT NULL,
	`updated` text NOT NULL,
	`position` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `audit` (
	`id` text PRIMARY KEY NOT NULL,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`city` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `devices` (
	`id` text PRIMARY KEY NOT NULL,
	`customer` text NOT NULL,
	`model` text NOT NULL,
	`serial` text NOT NULL,
	`location` text NOT NULL,
	`status` text NOT NULL,
	`version` text NOT NULL,
	`warranty` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`customer` text NOT NULL,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`notes` text NOT NULL,
	`file_name` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `metadata` (
	`id` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`customer` text NOT NULL,
	`email` text NOT NULL,
	`city` text NOT NULL,
	`product` text NOT NULL,
	`plan` text NOT NULL,
	`quantity` integer NOT NULL,
	`services` text NOT NULL,
	`amount` integer NOT NULL,
	`stage` text NOT NULL,
	`payment` text NOT NULL,
	`delivery` text NOT NULL,
	`manager` text NOT NULL,
	`created` text NOT NULL,
	`history` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `partners` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`city` text NOT NULL,
	`address` text NOT NULL,
	`schedule` text NOT NULL,
	`services` text NOT NULL,
	`price` text NOT NULL,
	`field_service` integer NOT NULL,
	`status` text NOT NULL,
	`email` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`price` integer NOT NULL,
	`description` text NOT NULL,
	`features` text NOT NULL,
	`version` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tickets` (
	`id` text PRIMARY KEY NOT NULL,
	`customer` text NOT NULL,
	`order_id` text NOT NULL,
	`subject` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`priority` text NOT NULL,
	`partner` text NOT NULL,
	`owner` text NOT NULL,
	`message` text NOT NULL,
	`created` text NOT NULL,
	`history` text NOT NULL
);
