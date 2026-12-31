import { sqliteTable, text, integer, uniqueIndex } from "drizzle-orm/sqlite-core";

// Helper: all ID primary keys use crypto.randomUUID()
const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => integer(name, { mode: "timestamp" });
const tsNow = (name: string) => integer(name, { mode: "timestamp" }).$defaultFn(() => new Date());
const bool = (name: string) => integer(name, { mode: "boolean" });
const jsonCol = (name: string) => text(name, { mode: "json" });

// ============================================================================
// ATT&CK FRAMEWORK TABLES
// ============================================================================

export const attackTactics = sqliteTable("attack_tactics", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  shortName: text("short_name"),
  xMitreShortname: text("x_mitre_shortname"),
  stixId: text("stix_id").unique(),
  created: ts("created"),
  modified: ts("modified"),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
});

export const attackTechniques = sqliteTable("attack_techniques", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  isSubtechnique: bool("is_subtechnique").default(false),
  parentTechniqueId: text("parent_technique_id"),
  stixId: text("stix_id").unique(),
  killChainPhases: jsonCol("kill_chain_phases").$type<string[]>().default([]),
  platforms: jsonCol("platforms").$type<string[]>().default([]),
  permissionsRequired: jsonCol("permissions_required").$type<string[]>(),
  effectivePermissions: jsonCol("effective_permissions").$type<string[]>(),
  defenseBypassed: jsonCol("defense_bypassed").$type<string[]>(),
  dataSources: jsonCol("data_sources").$type<string[]>(),
  detection: text("detection"),
  version: text("version"),
  created: ts("created"),
  modified: ts("modified"),
  deprecated: bool("deprecated").default(false),
  revoked: bool("revoked").default(false),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
  externalReferences: jsonCol("external_references").$type<unknown[]>().default([]),
  xMitreVersion: text("x_mitre_version"),
  xMitreDetection: text("x_mitre_detection"),
  xMitreDataSources: jsonCol("x_mitre_data_sources").$type<string[]>(),
  xMitreContributors: jsonCol("x_mitre_contributors").$type<string[]>(),
  xMitrePlatforms: jsonCol("x_mitre_platforms").$type<string[]>(),
  xMitreIsSubtechnique: bool("x_mitre_is_subtechnique").default(false),
  xMitreImpactType: jsonCol("x_mitre_impact_type").$type<string[]>(),
});

export const attackGroups = sqliteTable("attack_groups", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  aliases: jsonCol("aliases").$type<string[]>(),
  stixId: text("stix_id").unique(),
  version: text("version"),
  created: ts("created"),
  modified: ts("modified"),
  deprecated: bool("deprecated").default(false),
  revoked: bool("revoked").default(false),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
  externalReferences: jsonCol("external_references").$type<unknown[]>().default([]),
  xMitreVersion: text("x_mitre_version"),
  xMitreContributors: jsonCol("x_mitre_contributors").$type<string[]>(),
});

export const attackSoftware = sqliteTable("attack_software", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  softwareType: text("software_type"),
  aliases: jsonCol("aliases").$type<string[]>(),
  platforms: jsonCol("platforms").$type<string[]>(),
  stixId: text("stix_id").unique(),
  version: text("version"),
  created: ts("created"),
  modified: ts("modified"),
  deprecated: bool("deprecated").default(false),
  revoked: bool("revoked").default(false),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
  externalReferences: jsonCol("external_references").$type<unknown[]>().default([]),
  xMitreVersion: text("x_mitre_version"),
  xMitreContributors: jsonCol("x_mitre_contributors").$type<string[]>(),
  xMitrePlatforms: jsonCol("x_mitre_platforms").$type<string[]>(),
});

export const attackMitigations = sqliteTable("attack_mitigations", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  stixId: text("stix_id").unique(),
  version: text("version"),
  created: ts("created"),
  modified: ts("modified"),
  deprecated: bool("deprecated").default(false),
  revoked: bool("revoked").default(false),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
  externalReferences: jsonCol("external_references").$type<unknown[]>().default([]),
  xMitreVersion: text("x_mitre_version"),
});

export const attackDataSources = sqliteTable("attack_data_sources", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  stixId: text("stix_id").unique(),
  platforms: jsonCol("platforms").$type<string[]>(),
  collectionLayers: jsonCol("collection_layers").$type<string[]>(),
  dataComponents: jsonCol("data_components").$type<unknown[]>().default([]),
  version: text("version"),
  created: ts("created"),
  modified: ts("modified"),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
  externalReferences: jsonCol("external_references").$type<unknown[]>().default([]),
  xMitreVersion: text("x_mitre_version"),
});

export const attackCampaigns = sqliteTable("attack_campaigns", {
  id: id(),
  attackId: text("attack_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  aliases: jsonCol("aliases").$type<string[]>(),
  firstSeen: ts("first_seen"),
  lastSeen: ts("last_seen"),
  stixId: text("stix_id").unique(),
  version: text("version"),
  created: ts("created"),
  modified: ts("modified"),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
  externalReferences: jsonCol("external_references").$type<unknown[]>().default([]),
  xMitreVersion: text("x_mitre_version"),
  xMitreFirstSeenCitation: text("x_mitre_first_seen_citation"),
  xMitreLastSeenCitation: text("x_mitre_last_seen_citation"),
});

export const attackRelationships = sqliteTable("attack_relationships", {
  id: id(),
  stixId: text("stix_id").unique(),
  relationshipType: text("relationship_type").notNull(),
  sourceType: text("source_type").notNull(),
  sourceRef: text("source_ref").notNull(),
  targetType: text("target_type").notNull(),
  targetRef: text("target_ref").notNull(),
  description: text("description"),
  created: ts("created"),
  modified: ts("modified"),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
});

export const attackTechniqueTactics = sqliteTable("attack_technique_tactics", {
  id: id(),
  techniqueId: text("technique_id").notNull(),
  tacticId: text("tactic_id").notNull(),
  createdAt: tsNow("created_at"),
}, (table) => [
  uniqueIndex("technique_tactic_unique_idx").on(table.techniqueId, table.tacticId),
]);

// ============================================================================
// OPERATIONS
// ============================================================================

export const operations = sqliteTable("operations", {
  id: id(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").default("planning"),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
});

export const operationAttackMapping = sqliteTable("operation_attack_mapping", {
  id: id(),
  operationId: text("operation_id").notNull(),
  techniqueId: text("technique_id").notNull(),
  tacticId: text("tactic_id"),
  status: text("status").default("planned"),
  coveragePercentage: integer("coverage_percentage").default(0),
  evidenceText: text("evidence_text"),
  notes: text("notes"),
  executedAt: ts("executed_at"),
  createdBy: text("created_by"),
  createdAt: tsNow("created_at"),
  updatedAt: tsNow("updated_at"),
  metadata: jsonCol("metadata").$type<Record<string, unknown>>().default({}),
});

// ============================================================================
// INFERRED TYPES
// ============================================================================

export type AttackTactic = typeof attackTactics.$inferSelect;
export type AttackTechnique = typeof attackTechniques.$inferSelect;
export type AttackGroup = typeof attackGroups.$inferSelect;
export type AttackSoftware = typeof attackSoftware.$inferSelect;
export type AttackMitigation = typeof attackMitigations.$inferSelect;
export type AttackDataSource = typeof attackDataSources.$inferSelect;
export type AttackCampaign = typeof attackCampaigns.$inferSelect;
export type AttackRelationship = typeof attackRelationships.$inferSelect;
export type Operation = typeof operations.$inferSelect;
export type OperationAttackMapping = typeof operationAttackMapping.$inferSelect;
