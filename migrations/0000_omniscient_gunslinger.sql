CREATE TABLE IF NOT EXISTS `attack_campaigns` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`aliases` text,
	`first_seen` integer,
	`last_seen` integer,
	`stix_id` text,
	`version` text,
	`created` integer,
	`modified` integer,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}',
	`external_references` text DEFAULT '[]',
	`x_mitre_version` text,
	`x_mitre_first_seen_citation` text,
	`x_mitre_last_seen_citation` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_campaigns_attack_id_unique` ON `attack_campaigns` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_campaigns_stix_id_unique` ON `attack_campaigns` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_data_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`stix_id` text,
	`platforms` text,
	`collection_layers` text,
	`data_components` text DEFAULT '[]',
	`version` text,
	`created` integer,
	`modified` integer,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}',
	`external_references` text DEFAULT '[]',
	`x_mitre_version` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_data_sources_attack_id_unique` ON `attack_data_sources` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_data_sources_stix_id_unique` ON `attack_data_sources` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`aliases` text,
	`stix_id` text,
	`version` text,
	`created` integer,
	`modified` integer,
	`deprecated` integer DEFAULT false,
	`revoked` integer DEFAULT false,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}',
	`external_references` text DEFAULT '[]',
	`x_mitre_version` text,
	`x_mitre_contributors` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_groups_attack_id_unique` ON `attack_groups` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_groups_stix_id_unique` ON `attack_groups` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_mitigations` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`stix_id` text,
	`version` text,
	`created` integer,
	`modified` integer,
	`deprecated` integer DEFAULT false,
	`revoked` integer DEFAULT false,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}',
	`external_references` text DEFAULT '[]',
	`x_mitre_version` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_mitigations_attack_id_unique` ON `attack_mitigations` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_mitigations_stix_id_unique` ON `attack_mitigations` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_relationships` (
	`id` text PRIMARY KEY NOT NULL,
	`stix_id` text,
	`relationship_type` text NOT NULL,
	`source_type` text NOT NULL,
	`source_ref` text NOT NULL,
	`target_type` text NOT NULL,
	`target_ref` text NOT NULL,
	`description` text,
	`created` integer,
	`modified` integer,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}'
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_relationships_stix_id_unique` ON `attack_relationships` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_software` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`software_type` text,
	`aliases` text,
	`platforms` text,
	`stix_id` text,
	`version` text,
	`created` integer,
	`modified` integer,
	`deprecated` integer DEFAULT false,
	`revoked` integer DEFAULT false,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}',
	`external_references` text DEFAULT '[]',
	`x_mitre_version` text,
	`x_mitre_contributors` text,
	`x_mitre_platforms` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_software_attack_id_unique` ON `attack_software` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_software_stix_id_unique` ON `attack_software` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_tactics` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`short_name` text,
	`x_mitre_shortname` text,
	`stix_id` text,
	`created` integer,
	`modified` integer,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}'
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_tactics_attack_id_unique` ON `attack_tactics` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_tactics_stix_id_unique` ON `attack_tactics` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_technique_tactics` (
	`id` text PRIMARY KEY NOT NULL,
	`technique_id` text NOT NULL,
	`tactic_id` text NOT NULL,
	`created_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `technique_tactic_unique_idx` ON `attack_technique_tactics` (`technique_id`,`tactic_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attack_techniques` (
	`id` text PRIMARY KEY NOT NULL,
	`attack_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`is_subtechnique` integer DEFAULT false,
	`parent_technique_id` text,
	`stix_id` text,
	`kill_chain_phases` text DEFAULT '[]',
	`platforms` text DEFAULT '[]',
	`permissions_required` text,
	`effective_permissions` text,
	`defense_bypassed` text,
	`data_sources` text,
	`detection` text,
	`version` text,
	`created` integer,
	`modified` integer,
	`deprecated` integer DEFAULT false,
	`revoked` integer DEFAULT false,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}',
	`external_references` text DEFAULT '[]',
	`x_mitre_version` text,
	`x_mitre_detection` text,
	`x_mitre_data_sources` text,
	`x_mitre_contributors` text,
	`x_mitre_platforms` text,
	`x_mitre_is_subtechnique` integer DEFAULT false,
	`x_mitre_impact_type` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_techniques_attack_id_unique` ON `attack_techniques` (`attack_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `attack_techniques_stix_id_unique` ON `attack_techniques` (`stix_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `operation_attack_mapping` (
	`id` text PRIMARY KEY NOT NULL,
	`operation_id` text NOT NULL,
	`technique_id` text NOT NULL,
	`tactic_id` text,
	`status` text DEFAULT 'planned',
	`coverage_percentage` integer DEFAULT 0,
	`evidence_text` text,
	`notes` text,
	`executed_at` integer,
	`created_by` text,
	`created_at` integer,
	`updated_at` integer,
	`metadata` text DEFAULT '{}'
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `operations` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`status` text DEFAULT 'planning',
	`created_at` integer,
	`updated_at` integer
);
