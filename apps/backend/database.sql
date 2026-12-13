CREATE TABLE `migrations` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`version` VARCHAR NOT NULL,
	`class` VARCHAR NOT NULL,
	`group` VARCHAR NOT NULL,
	`namespace` VARCHAR NOT NULL,
	`time` INT NOT NULL,
	`batch` INT NOT NULL
);
CREATE TABLE sqlite_sequence(name,seq);
CREATE TABLE `users` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`pseudo` VARCHAR NOT NULL,
	`email` VARCHAR NOT NULL,
	`password_hash` VARCHAR NULL,
	`auth_provider` VARCHAR NOT NULL DEFAULT 'PASSWORD',
	`oauth_sub` VARCHAR NULL,
	`avatar_mode` VARCHAR NOT NULL DEFAULT '2D',
	`avatar_visibility` VARCHAR NOT NULL DEFAULT 'public',
	`avatar_style` VARCHAR NOT NULL DEFAULT 'pixel_glass_cyberpunk',
	`role` VARCHAR NOT NULL DEFAULT 'PLAYER',
	`m4t3r_balance` INT NOT NULL DEFAULT 0,
	`m4t3r_earned_today` SMALLINT NOT NULL DEFAULT 0,
	`earned_day` DATE NULL,
	`wallet` VARCHAR NULL,
	`leaderboard_public` TINYINT NOT NULL DEFAULT 1,
	`leaderboard_private_url` VARCHAR NULL,
	`is_demo` TINYINT NOT NULL DEFAULT 0,
	`is_active` TINYINT NOT NULL DEFAULT 1,
	`created_at` DATETIME NULL,
	`updated_at` DATETIME NULL
);
CREATE UNIQUE INDEX `users_email` ON `users` (`email`);
CREATE INDEX `users_pseudo` ON `users` (`pseudo`);
CREATE TABLE `tasks` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`title` VARCHAR NOT NULL,
	`description` TEXT NULL,
	`status` VARCHAR NOT NULL DEFAULT 'A_FAIRE',
	`priority` VARCHAR NOT NULL DEFAULT 'MOYENNE',
	`due_date` DATE NULL,
	`archived` TINYINT NOT NULL DEFAULT 0,
	`archived_at` DATETIME NULL,
	`created_at` DATETIME NULL,
	`updated_at` DATETIME NULL,
	CONSTRAINT `tasks_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX `tasks_user_id_status` ON `tasks` (`user_id`, `status`);
CREATE INDEX `tasks_user_id_priority` ON `tasks` (`user_id`, `priority`);
CREATE TABLE `tags` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`name` VARCHAR NOT NULL,
	`created_at` DATETIME NULL,
	CONSTRAINT `tags_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX `tags_user_id_name` ON `tags` (`user_id`, `name`);
CREATE TABLE `task_tags` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`task_id` INT NOT NULL,
	`tag_id` INT NOT NULL,
	CONSTRAINT `task_tags_task_id_foreign` FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
	CONSTRAINT `task_tags_tag_id_foreign` FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX `task_tags_task_id_tag_id` ON `task_tags` (`task_id`, `tag_id`);
CREATE TABLE `login_attempts` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`email_tried` VARCHAR NOT NULL,
	`ip` VARCHAR NULL,
	`success` TINYINT NOT NULL DEFAULT 0,
	`attempted_at` DATETIME NULL
);
CREATE INDEX `login_attempts_email_tried_attempted_at` ON `login_attempts` (`email_tried`, `attempted_at`);
CREATE INDEX `login_attempts_ip_attempted_at` ON `login_attempts` (`ip`, `attempted_at`);
CREATE TABLE `bands` (
	`code` VARCHAR NOT NULL,
	`label` VARCHAR NOT NULL,
	`hours` VARCHAR NULL,
	`slots_typical` SMALLINT NOT NULL DEFAULT 0,
	`sort` TINYINT NOT NULL DEFAULT 0,
	CONSTRAINT `pk_bands` PRIMARY KEY(`code`)
);
CREATE TABLE `themes` (
	`code` VARCHAR NOT NULL,
	`label` VARCHAR NOT NULL,
	`band_default` VARCHAR NULL,
	`weekday` VARCHAR NULL,
	`is_system` TINYINT NOT NULL DEFAULT 1,
	CONSTRAINT `pk_themes` PRIMARY KEY(`code`)
);
CREATE TABLE `treeyears` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`product` VARCHAR NOT NULL DEFAULT 'TreeYear Resurgence',
	`year` SMALLINT NOT NULL DEFAULT 2027,
	`tz` VARCHAR NOT NULL DEFAULT 'Europe/Paris',
	`slot_total` INT NOT NULL DEFAULT 105120,
	`slots_day` SMALLINT NOT NULL DEFAULT 288,
	`blocks_per_hour` TINYINT NOT NULL DEFAULT 12,
	`work_min` TINYINT NOT NULL DEFAULT 5,
	`pause_min` TINYINT NOT NULL DEFAULT 0,
	`sleep_start` CHAR NOT NULL DEFAULT '23:00',
	`sleep_end` CHAR NOT NULL DEFAULT '07:00',
	`ping_sleep` TINYINT NOT NULL DEFAULT 1,
	`reward_night` TINYINT NOT NULL DEFAULT 1,
	`all_nighter_ok` TINYINT NOT NULL DEFAULT 1,
	`themes_modifiable` TINYINT NOT NULL DEFAULT 1,
	`perso_editable` TINYINT NOT NULL DEFAULT 1,
	`visibility_fields` TEXT NULL,
	`active` TINYINT NOT NULL DEFAULT 1,
	`created_at` DATETIME NULL,
	CONSTRAINT `treeyears_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX `treeyears_user_id` ON `treeyears` (`user_id`);
CREATE TABLE `slot_blocks` (
	`id` VARCHAR NOT NULL,
	`user_id` INT NOT NULL,
	`treeyear_id` INT NULL,
	`task_id` INT NULL,
	`slot_date` DATE NOT NULL,
	`hour` TINYINT NOT NULL,
	`block_index` TINYINT NOT NULL,
	`band` VARCHAR NOT NULL,
	`theme_code` VARCHAR NULL,
	`objective` TEXT NULL,
	`status` VARCHAR NOT NULL DEFAULT 'todo',
	`work_starts_at` DATETIME NULL,
	`work_ends_at` DATETIME NULL,
	`pause_ends_at` DATETIME NULL,
	`work_minutes` TINYINT NOT NULL DEFAULT 5,
	`pause_minutes` TINYINT NOT NULL DEFAULT 1,
	`reward_m4t3r` SMALLINT NOT NULL DEFAULT 1,
	`token` VARCHAR NOT NULL DEFAULT 'M4T3R',
	`faucet` VARCHAR NOT NULL DEFAULT 'R4V3chain',
	`m4t3r_claimed` TINYINT NOT NULL DEFAULT 0,
	`predefined` TINYINT NOT NULL DEFAULT 1,
	`weekend` TINYINT NOT NULL DEFAULT 0,
	`priority` VARCHAR NULL,
	`apply_state` VARCHAR NULL,
	`updated_at` DATETIME NULL,
	CONSTRAINT `pk_slot_blocks` PRIMARY KEY(`id`),
	CONSTRAINT `slot_blocks_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX `slot_blocks_user_id_slot_date_band` ON `slot_blocks` (`user_id`, `slot_date`, `band`);
CREATE INDEX `slot_blocks_user_id_status` ON `slot_blocks` (`user_id`, `status`);
CREATE TABLE `faucet_claims` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`slot_id` VARCHAR NOT NULL,
	`user_id` INT NOT NULL,
	`amount` SMALLINT NOT NULL DEFAULT 1,
	`token` VARCHAR NOT NULL DEFAULT 'M4T3R',
	`txid_or_mock` VARCHAR NULL,
	`proof_url` VARCHAR NULL,
	`wallet_or_user` VARCHAR NULL,
	`skuad_tax_bp` SMALLINT NOT NULL DEFAULT 500,
	`claimed_at` DATETIME NULL,
	CONSTRAINT `faucet_claims_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX `faucet_claims_slot_id` ON `faucet_claims` (`slot_id`);
CREATE TABLE `challenges` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`challenger_id` INT NOT NULL,
	`opponent_id` INT NOT NULL,
	`wager_m4t3r` SMALLINT NOT NULL,
	`metric` VARCHAR NOT NULL DEFAULT 'slots_done',
	`duration_h` SMALLINT NOT NULL DEFAULT 24,
	`status` VARCHAR NOT NULL DEFAULT 'OPEN',
	`winner_id` INT NULL,
	`skuad_a_id` INT NULL,
	`skuad_b_id` INT NULL,
	`created_at` DATETIME NULL,
	`ends_at` DATETIME NULL
);
CREATE INDEX `challenges_status` ON `challenges` (`status`);
CREATE TABLE `skuads` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`name` VARCHAR NOT NULL,
	`motto` VARCHAR NULL,
	`owner_id` INT NOT NULL,
	`max_members` INT NULL,
	`league_id` INT NULL,
	`created_at` DATETIME NULL
);
CREATE TABLE `skuad_members` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`skuad_id` INT NOT NULL,
	`user_id` INT NOT NULL,
	`role` VARCHAR NOT NULL DEFAULT 'MEMBER',
	`joined_at` DATETIME NULL
);
CREATE UNIQUE INDEX `skuad_members_skuad_id_user_id` ON `skuad_members` (`skuad_id`, `user_id`);
CREATE TABLE `skuad_treasury_ledger` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`skuad_id` INT NOT NULL,
	`claim_id` BIGINT NULL,
	`user_id` INT NULL,
	`delta_m4t3r` INT NOT NULL DEFAULT 0,
	`reason` VARCHAR NOT NULL DEFAULT 'TAX_5PCT',
	`created_at` DATETIME NULL
);
CREATE TABLE `leagues` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`name` VARCHAR NOT NULL,
	`created_at` DATETIME NULL
);
CREATE TABLE `league_members` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`league_id` INT NOT NULL,
	`user_id` INT NOT NULL,
	`joined_at` DATETIME NULL
);
CREATE UNIQUE INDEX `league_members_league_id_user_id` ON `league_members` (`league_id`, `user_id`);
CREATE TABLE `guild_members` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`guild_name` VARCHAR NOT NULL DEFAULT 'HolloR4V3nation',
	`joined_at` DATETIME NULL
);
CREATE UNIQUE INDEX `guild_members_user_id` ON `guild_members` (`user_id`);
CREATE TABLE `leaderboard_cache` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`scope` VARCHAR NOT NULL,
	`user_id` INT NOT NULL,
	`score` INT NOT NULL DEFAULT 0,
	`updated_at` DATETIME NULL
);
CREATE UNIQUE INDEX `leaderboard_cache_scope_user_id` ON `leaderboard_cache` (`scope`, `user_id`);
CREATE TABLE `player_seeds` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`pseudo` VARCHAR NOT NULL,
	`is_admin_default` TINYINT NOT NULL DEFAULT 0,
	`provisioned` TINYINT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX `player_seeds_pseudo` ON `player_seeds` (`pseudo`);
CREATE TABLE `minotor_prefs` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`tone` VARCHAR NOT NULL DEFAULT 'safe_kind',
	`weekly_sun_20h` TINYINT NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX `minotor_prefs_user_id` ON `minotor_prefs` (`user_id`);
CREATE TABLE `weekly_exports` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`week_start` DATE NOT NULL,
	`format` VARCHAR NOT NULL,
	`path` VARCHAR NULL,
	`created_at` DATETIME NULL
);
CREATE UNIQUE INDEX `weekly_exports_user_id_week_start_format` ON `weekly_exports` (`user_id`, `week_start`, `format`);
CREATE TABLE `assets_3d` (
	`code` VARCHAR NOT NULL,
	`label` VARCHAR NOT NULL,
	`gltf_path` VARCHAR NULL,
	`usable` TINYINT NOT NULL DEFAULT 1,
	CONSTRAINT `pk_assets_3d` PRIMARY KEY(`code`)
);
CREATE TABLE `discord_punches` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NOT NULL,
	`kind` VARCHAR NOT NULL,
	`slot_id` VARCHAR NULL,
	`punched_at` DATETIME NULL
);
CREATE TABLE `name_mirrors` (
	`id` INTEGER PRIMARY KEY AUTOINCREMENT,
	`user_id` INT NULL,
	`alias` VARCHAR NOT NULL,
	`target_url` VARCHAR NOT NULL,
	`kind` VARCHAR NOT NULL DEFAULT 'tunnel',
	`active` TINYINT NOT NULL DEFAULT 1
);
