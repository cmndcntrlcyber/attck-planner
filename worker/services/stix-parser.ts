import {
  attackTactics,
  attackTechniques,
  attackGroups,
  attackSoftware,
  attackMitigations,
  attackDataSources,
  attackCampaigns,
  attackRelationships,
  attackTechniqueTactics,
} from "../../shared/schema";
import { eq, sql } from "drizzle-orm";
import type { AppDb } from "../db";

export interface STIXBundle {
  type: "bundle";
  id: string;
  objects: STIXObject[];
}

export interface STIXObject {
  type: string;
  id: string;
  created: string;
  modified: string;
  name?: string;
  description?: string;
  x_mitre_version?: string;
  x_mitre_attack_spec_version?: string;
  x_mitre_domains?: string[];
  x_mitre_modified_by_ref?: string;
  external_references?: ExternalReference[];
  [key: string]: unknown;
}

export interface ExternalReference {
  source_name: string;
  external_id?: string;
  url?: string;
  description?: string;
}

export interface ImportStats {
  tactics: number;
  techniques: number;
  subtechniques: number;
  groups: number;
  software: number;
  mitigations: number;
  dataSources: number;
  campaigns: number;
  relationships: number;
  errors: string[];
}

export interface ImportOptions {
  skipLinkPhase?: boolean;
  d1?: D1Database;
}

function j(val: unknown): string {
  if (val == null) return "null";
  return JSON.stringify(val);
}

function getAttackId(obj: STIXObject): string | null {
  if (!obj.external_references) return null;
  for (const ref of obj.external_references) {
    if (ref.source_name === "mitre-attack" && ref.external_id) return ref.external_id;
  }
  return null;
}

function getObjectType(stixId: string): string {
  if (stixId.startsWith("attack-pattern--")) return "technique";
  if (stixId.startsWith("x-mitre-tactic--")) return "tactic";
  if (stixId.startsWith("intrusion-set--")) return "group";
  if (stixId.startsWith("malware--")) return "software";
  if (stixId.startsWith("tool--")) return "software";
  if (stixId.startsWith("course-of-action--")) return "mitigation";
  if (stixId.startsWith("x-mitre-data-source--")) return "data-source";
  if (stixId.startsWith("campaign--")) return "campaign";
  return "technique";
}

function buildUpsertStatement(d1: D1Database, obj: STIXObject): D1PreparedStatement | null {
  const attackId = getAttackId(obj);

  switch (obj.type) {
    case "x-mitre-tactic": {
      if (!attackId) return null;
      return d1.prepare(
        `INSERT INTO attack_tactics (id, attack_id, name, description, short_name, x_mitre_shortname, stix_id, created, modified, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           short_name=excluded.short_name, x_mitre_shortname=excluded.x_mitre_shortname,
           modified=excluded.modified, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        (obj.x_mitre_shortname as string) || null, (obj.x_mitre_shortname as string) || null,
        obj.id, new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
      );
    }

    case "attack-pattern": {
      if (!attackId) return null;
      const isSubtechnique = obj.x_mitre_is_subtechnique === true;
      const killChainPhases = ((obj.kill_chain_phases as Array<{ phase_name: string }>) || []).map(kc => kc.phase_name);
      return d1.prepare(
        `INSERT INTO attack_techniques (id, attack_id, name, description, is_subtechnique, stix_id,
           kill_chain_phases, platforms, permissions_required, effective_permissions,
           defense_bypassed, data_sources, detection, version, created, modified,
           deprecated, revoked, external_references, x_mitre_version, x_mitre_detection,
           x_mitre_data_sources, x_mitre_contributors, x_mitre_platforms,
           x_mitre_is_subtechnique, x_mitre_impact_type, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           is_subtechnique=excluded.is_subtechnique, kill_chain_phases=excluded.kill_chain_phases,
           platforms=excluded.platforms, modified=excluded.modified,
           deprecated=excluded.deprecated, revoked=excluded.revoked,
           external_references=excluded.external_references, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        isSubtechnique ? 1 : 0, obj.id,
        JSON.stringify(killChainPhases), JSON.stringify((obj.x_mitre_platforms as string[]) || []),
        JSON.stringify((obj.x_mitre_permissions_required as string[]) || null),
        JSON.stringify((obj.x_mitre_effective_permissions as string[]) || null),
        JSON.stringify((obj.x_mitre_defense_bypassed as string[]) || null),
        JSON.stringify((obj.x_mitre_data_sources as string[]) || null),
        (obj.x_mitre_detection as string) || null, (obj.x_mitre_version as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        obj.x_mitre_deprecated === true ? 1 : 0, obj.revoked === true ? 1 : 0,
        JSON.stringify(obj.external_references || []), (obj.x_mitre_version as string) || null,
        (obj.x_mitre_detection as string) || null,
        JSON.stringify((obj.x_mitre_data_sources as string[]) || null),
        JSON.stringify((obj.x_mitre_contributors as string[]) || null),
        JSON.stringify((obj.x_mitre_platforms as string[]) || null),
        isSubtechnique ? 1 : 0,
        JSON.stringify((obj.x_mitre_impact_type as string[]) || null),
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
      );
    }

    case "intrusion-set": {
      if (!attackId) return null;
      return d1.prepare(
        `INSERT INTO attack_groups (id, attack_id, name, description, aliases, stix_id, version,
           created, modified, deprecated, revoked, metadata, external_references, x_mitre_version, x_mitre_contributors)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           aliases=excluded.aliases, modified=excluded.modified, deprecated=excluded.deprecated,
           revoked=excluded.revoked, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        JSON.stringify((obj.aliases as string[]) || null), obj.id, (obj.x_mitre_version as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        obj.x_mitre_deprecated === true ? 1 : 0, obj.revoked === true ? 1 : 0,
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
        JSON.stringify(obj.external_references || []), (obj.x_mitre_version as string) || null,
        JSON.stringify((obj.x_mitre_contributors as string[]) || null),
      );
    }

    case "malware":
    case "tool": {
      if (!attackId) return null;
      return d1.prepare(
        `INSERT INTO attack_software (id, attack_id, name, description, software_type, aliases,
           platforms, stix_id, version, created, modified, deprecated, revoked, metadata,
           external_references, x_mitre_version, x_mitre_contributors, x_mitre_platforms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           software_type=excluded.software_type, modified=excluded.modified, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        obj.type, JSON.stringify((obj.x_mitre_aliases as string[]) || null),
        JSON.stringify((obj.x_mitre_platforms as string[]) || null), obj.id,
        (obj.x_mitre_version as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        obj.x_mitre_deprecated === true ? 1 : 0, obj.revoked === true ? 1 : 0,
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
        JSON.stringify(obj.external_references || []), (obj.x_mitre_version as string) || null,
        JSON.stringify((obj.x_mitre_contributors as string[]) || null),
        JSON.stringify((obj.x_mitre_platforms as string[]) || null),
      );
    }

    case "course-of-action": {
      if (!attackId) return null;
      return d1.prepare(
        `INSERT INTO attack_mitigations (id, attack_id, name, description, stix_id, version,
           created, modified, deprecated, revoked, metadata, external_references, x_mitre_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           modified=excluded.modified, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        obj.id, (obj.x_mitre_version as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        obj.x_mitre_deprecated === true ? 1 : 0, obj.revoked === true ? 1 : 0,
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
        JSON.stringify(obj.external_references || []), (obj.x_mitre_version as string) || null,
      );
    }

    case "x-mitre-data-source": {
      if (!attackId) return null;
      return d1.prepare(
        `INSERT INTO attack_data_sources (id, attack_id, name, description, stix_id, platforms,
           collection_layers, data_components, version, created, modified, metadata,
           external_references, x_mitre_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           modified=excluded.modified, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        obj.id, JSON.stringify((obj.x_mitre_platforms as string[]) || null),
        JSON.stringify((obj.x_mitre_collection_layers as string[]) || null),
        JSON.stringify((obj.x_mitre_data_source_ref as unknown[]) || []),
        (obj.x_mitre_version as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
        JSON.stringify(obj.external_references || []), (obj.x_mitre_version as string) || null,
      );
    }

    case "campaign": {
      if (!attackId) return null;
      return d1.prepare(
        `INSERT INTO attack_campaigns (id, attack_id, name, description, aliases, first_seen,
           last_seen, stix_id, version, created, modified, metadata, external_references,
           x_mitre_version, x_mitre_first_seen_citation, x_mitre_last_seen_citation)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           attack_id=excluded.attack_id, name=excluded.name, description=excluded.description,
           modified=excluded.modified, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), attackId, obj.name || "", (obj.description as string) || null,
        JSON.stringify((obj.aliases as string[]) || null),
        obj.first_seen ? new Date(obj.first_seen as string).getTime() : null,
        obj.last_seen ? new Date(obj.last_seen as string).getTime() : null,
        obj.id, (obj.x_mitre_version as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
        JSON.stringify(obj.external_references || []), (obj.x_mitre_version as string) || null,
        (obj.x_mitre_first_seen_citation as string) || null,
        (obj.x_mitre_last_seen_citation as string) || null,
      );
    }

    case "relationship": {
      return d1.prepare(
        `INSERT INTO attack_relationships (id, stix_id, relationship_type, source_type, source_ref,
           target_type, target_ref, description, created, modified, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(stix_id) DO UPDATE SET
           relationship_type=excluded.relationship_type, source_type=excluded.source_type,
           source_ref=excluded.source_ref, target_type=excluded.target_type,
           target_ref=excluded.target_ref, description=excluded.description,
           modified=excluded.modified, metadata=excluded.metadata`
      ).bind(
        crypto.randomUUID(), obj.id,
        (obj.relationship_type as string) || "",
        getObjectType(obj.source_ref as string), obj.source_ref as string,
        getObjectType(obj.target_ref as string), obj.target_ref as string,
        (obj.description as string) || null,
        new Date(obj.created).getTime(), new Date(obj.modified).getTime(),
        JSON.stringify({ domains: obj.x_mitre_domains || [] }),
      );
    }

    default:
      return null;
  }
}

export async function importSTIXBundle(
  db: AppDb,
  bundle: STIXBundle,
  options: ImportOptions = {},
): Promise<ImportStats> {
  const stats: ImportStats = {
    tactics: 0, techniques: 0, subtechniques: 0, groups: 0,
    software: 0, mitigations: 0, dataSources: 0, campaigns: 0,
    relationships: 0, errors: [],
  };

  const d1 = options.d1;
  if (!d1) {
    stats.errors.push("D1 database binding required for batch import");
    return stats;
  }

  const statements: D1PreparedStatement[] = [];

  for (const obj of bundle.objects) {
    try {
      const stmt = buildUpsertStatement(d1, obj);
      if (!stmt) continue;
      statements.push(stmt);

      switch (obj.type) {
        case "x-mitre-tactic": stats.tactics++; break;
        case "attack-pattern":
          if (obj.x_mitre_is_subtechnique === true) stats.subtechniques++;
          else stats.techniques++;
          break;
        case "intrusion-set": stats.groups++; break;
        case "malware": case "tool": stats.software++; break;
        case "course-of-action": stats.mitigations++; break;
        case "x-mitre-data-source": stats.dataSources++; break;
        case "campaign": stats.campaigns++; break;
        case "relationship": stats.relationships++; break;
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      stats.errors.push(`${obj.type} ${obj.id}: ${msg}`);
    }
  }

  if (statements.length > 0) {
    try {
      await d1.batch(statements);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      stats.errors.push(`Batch execution failed: ${msg}`);
    }
  }

  if (!options.skipLinkPhase) {
    await linkTechniquesToTactics(db, d1);
  }

  return stats;
}

async function linkTechniquesToTactics(db: AppDb, d1: D1Database): Promise<void> {
  const techniques = await db
    .select({ id: attackTechniques.id, killChainPhases: attackTechniques.killChainPhases })
    .from(attackTechniques);
  const tactics = await db
    .select({ id: attackTactics.id, xMitreShortname: attackTactics.xMitreShortname, shortName: attackTactics.shortName })
    .from(attackTactics);

  const statements: D1PreparedStatement[] = [];
  for (const technique of techniques) {
    const phases = technique.killChainPhases as string[] | null;
    if (!phases || phases.length === 0) continue;

    for (const phaseName of phases) {
      const tactic = tactics.find(
        (t) => t.xMitreShortname === phaseName || t.shortName === phaseName,
      );
      if (!tactic) continue;

      statements.push(
        d1.prepare(
          `INSERT INTO attack_technique_tactics (id, technique_id, tactic_id)
           VALUES (?, ?, ?)
           ON CONFLICT(technique_id, tactic_id) DO NOTHING`
        ).bind(crypto.randomUUID(), technique.id, tactic.id)
      );
    }
  }

  if (statements.length > 0) {
    const CHUNK = 100;
    for (let i = 0; i < statements.length; i += CHUNK) {
      await d1.batch(statements.slice(i, i + CHUNK));
    }
  }
}

export async function getImportStatistics(db: AppDb) {
  const [tacticsCount] = await db.select({ count: sql<number>`count(*)` }).from(attackTactics);
  const [techniquesCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(attackTechniques)
    .where(eq(attackTechniques.isSubtechnique, false));
  const [subtechniquesCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(attackTechniques)
    .where(eq(attackTechniques.isSubtechnique, true));
  const [groupsCount] = await db.select({ count: sql<number>`count(*)` }).from(attackGroups);
  const [softwareCount] = await db.select({ count: sql<number>`count(*)` }).from(attackSoftware);
  const [mitigationsCount] = await db.select({ count: sql<number>`count(*)` }).from(attackMitigations);
  const [dataSourcesCount] = await db.select({ count: sql<number>`count(*)` }).from(attackDataSources);
  const [campaignsCount] = await db.select({ count: sql<number>`count(*)` }).from(attackCampaigns);
  const [relationshipsCount] = await db.select({ count: sql<number>`count(*)` }).from(attackRelationships);

  return {
    tactics: Number(tacticsCount?.count || 0),
    techniques: Number(techniquesCount?.count || 0),
    subtechniques: Number(subtechniquesCount?.count || 0),
    groups: Number(groupsCount?.count || 0),
    software: Number(softwareCount?.count || 0),
    mitigations: Number(mitigationsCount?.count || 0),
    dataSources: Number(dataSourcesCount?.count || 0),
    campaigns: Number(campaignsCount?.count || 0),
    relationships: Number(relationshipsCount?.count || 0),
  };
}
