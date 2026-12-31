import { Hono } from "hono";
import type { Bindings } from "../index";
import { getDb } from "../db";
import {
  attackTactics,
  attackTechniques,
  attackGroups,
  attackSoftware,
  attackMitigations,
  attackDataSources,
  attackCampaigns,
  attackRelationships,
  operations,
  operationAttackMapping,
} from "../../shared/schema";
import { eq, desc, and, sql } from "drizzle-orm";
import { importSTIXBundle, getImportStatistics, type STIXBundle } from "../services/stix-parser";
import { generateTestPlanContent } from "../services/ai-client";

const app = new Hono<{ Bindings: Bindings }>();

// ---------------------------------------------------------------------------
// Test Plan Job Store (in-memory, ephemeral per Worker instance)
// ---------------------------------------------------------------------------

interface TestPlanJob {
  id: string;
  status: "generating" | "completed" | "failed";
  markdown?: string;
  metadata?: {
    techniquesCount: number;
    provider: string;
    model: string;
    tokensUsed: number;
    durationMs: number;
    truncated: boolean;
  };
  error?: string;
  createdAt: number;
}

const testPlanJobs = new Map<string, TestPlanJob>();
const JOB_TTL_MS = 30 * 60 * 1000;

function sweepJobs() {
  const now = Date.now();
  for (const [id, job] of testPlanJobs) {
    if (now - job.createdAt > JOB_TTL_MS) {
      testPlanJobs.delete(id);
    }
  }
}

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

app.get("/stats", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const stats = await getImportStatistics(db);
    return c.json(stats);
  } catch (error: any) {
    return c.json({ error: "Failed to get statistics", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// STIX Import (JSON body only — no file upload in Workers)
// ---------------------------------------------------------------------------

app.post("/import/json", async (c) => {
  try {
    const body = await c.req.json();
    const bundle: STIXBundle = body;

    if (!bundle || bundle.type !== "bundle") {
      return c.json({ error: "Invalid STIX bundle" }, 400);
    }

    const db = getDb(c.env.DB);
    const skipLinkPhase = body.skipLinkPhase === true;
    const stats = await importSTIXBundle(db, bundle, { skipLinkPhase, d1: c.env.DB });

    return c.json(stats);
  } catch (error: any) {
    return c.json({ error: "Failed to import STIX bundle", message: error.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Tactics
// ---------------------------------------------------------------------------

app.get("/tactics", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const tactics = await db.select().from(attackTactics).orderBy(desc(attackTactics.createdAt));
    return c.json(tactics);
  } catch (error: any) {
    return c.json({ error: "Failed to list tactics", details: error?.message }, 500);
  }
});

app.get("/tactics/:id", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const [tactic] = await db.select().from(attackTactics).where(eq(attackTactics.id, c.req.param("id"))).limit(1);
    if (!tactic) return c.json({ error: "Tactic not found" }, 404);
    return c.json(tactic);
  } catch (error: any) {
    return c.json({ error: "Failed to get tactic", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Techniques
// ---------------------------------------------------------------------------

app.get("/techniques", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const subtechniques = c.req.query("subtechniques");
    const hierarchical = c.req.query("hierarchical");

    let techniques;
    if (subtechniques === "only") {
      techniques = await db.select().from(attackTechniques).where(eq(attackTechniques.isSubtechnique, true)).orderBy(desc(attackTechniques.createdAt));
    } else if (subtechniques === "exclude") {
      techniques = await db.select().from(attackTechniques).where(eq(attackTechniques.isSubtechnique, false)).orderBy(desc(attackTechniques.createdAt));
    } else {
      techniques = await db.select().from(attackTechniques).orderBy(desc(attackTechniques.createdAt));
    }

    if (hierarchical === "true" && subtechniques !== "only") {
      const parentTechniques = techniques.filter((t) => !t.isSubtechnique);
      const hierarchicalTechniques = await Promise.all(
        parentTechniques.map(async (parent) => {
          const subs = await db.select().from(attackTechniques).where(eq(attackTechniques.parentTechniqueId, parent.id)).orderBy(desc(attackTechniques.attackId));
          return { ...parent, subtechniques: subs };
        })
      );
      return c.json(hierarchicalTechniques);
    }

    return c.json(techniques);
  } catch (error: any) {
    return c.json({ error: "Failed to list techniques", details: error?.message }, 500);
  }
});

app.get("/techniques/:id", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const [technique] = await db.select().from(attackTechniques).where(eq(attackTechniques.id, c.req.param("id"))).limit(1);
    if (!technique) return c.json({ error: "Technique not found" }, 404);

    let parent = null;
    if (technique.parentTechniqueId) {
      [parent] = await db.select().from(attackTechniques).where(eq(attackTechniques.id, technique.parentTechniqueId)).limit(1);
    }

    const subtechniques = await db.select().from(attackTechniques).where(eq(attackTechniques.parentTechniqueId, technique.id));

    return c.json({ ...technique, parent, subtechniques });
  } catch (error: any) {
    return c.json({ error: "Failed to get technique", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

app.get("/groups", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const groups = await db.select().from(attackGroups).orderBy(desc(attackGroups.createdAt));
    return c.json(groups);
  } catch (error: any) {
    return c.json({ error: "Failed to list groups", details: error?.message }, 500);
  }
});

app.get("/groups/:id", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const [group] = await db.select().from(attackGroups).where(eq(attackGroups.id, c.req.param("id"))).limit(1);
    if (!group) return c.json({ error: "Group not found" }, 404);
    return c.json(group);
  } catch (error: any) {
    return c.json({ error: "Failed to get group", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Software
// ---------------------------------------------------------------------------

app.get("/software", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const software = await db.select().from(attackSoftware).orderBy(desc(attackSoftware.createdAt));
    return c.json(software);
  } catch (error: any) {
    return c.json({ error: "Failed to list software", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Mitigations
// ---------------------------------------------------------------------------

app.get("/mitigations", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const mitigations = await db.select().from(attackMitigations).orderBy(desc(attackMitigations.createdAt));
    return c.json(mitigations);
  } catch (error: any) {
    return c.json({ error: "Failed to list mitigations", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Data Sources
// ---------------------------------------------------------------------------

app.get("/data-sources", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const dataSources = await db.select().from(attackDataSources).orderBy(desc(attackDataSources.createdAt));
    return c.json(dataSources);
  } catch (error: any) {
    return c.json({ error: "Failed to list data sources", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Campaigns
// ---------------------------------------------------------------------------

app.get("/campaigns", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const campaigns = await db.select().from(attackCampaigns).orderBy(desc(attackCampaigns.createdAt));
    return c.json(campaigns);
  } catch (error: any) {
    return c.json({ error: "Failed to list campaigns", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

app.get("/operations", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const ops = await db.select().from(operations).orderBy(desc(operations.createdAt));
    return c.json({ operations: ops });
  } catch (error: any) {
    return c.json({ error: "Failed to list operations", details: error?.message }, 500);
  }
});

app.post("/operations", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const { name, description } = await c.req.json();
    if (!name) return c.json({ error: "Name is required" }, 400);

    const result = await db.insert(operations).values({
      name,
      description: description || null,
      status: "planning",
    }).returning();

    return c.json(result[0], 201);
  } catch (error: any) {
    return c.json({ error: "Failed to create operation", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Operation ↔ Technique Mapping
// ---------------------------------------------------------------------------

app.get("/operations/:operationId/coverage", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const operationId = c.req.param("operationId");

    const mappings = await db
      .select()
      .from(operationAttackMapping)
      .where(eq(operationAttackMapping.operationId, operationId));

    const enriched = await Promise.all(
      mappings.map(async (m) => {
        const [technique] = await db.select().from(attackTechniques).where(eq(attackTechniques.id, m.techniqueId)).limit(1);
        let tactic = null;
        if (m.tacticId) {
          [tactic] = await db.select().from(attackTactics).where(eq(attackTactics.id, m.tacticId)).limit(1);
        }
        return { ...m, technique: technique || null, tactic };
      })
    );

    return c.json(enriched);
  } catch (error: any) {
    return c.json({ error: "Failed to get operation coverage", details: error?.message }, 500);
  }
});

app.post("/operations/:operationId/techniques", async (c) => {
  try {
    const db = getDb(c.env.DB);
    const operationId = c.req.param("operationId");
    const { techniqueId, tacticId, status, notes } = await c.req.json();

    if (!techniqueId) return c.json({ error: "techniqueId is required" }, 400);

    const [existing] = await db.select().from(operationAttackMapping).where(
      and(
        eq(operationAttackMapping.operationId, operationId),
        eq(operationAttackMapping.techniqueId, techniqueId)
      )
    ).limit(1);

    if (existing) {
      const updated = await db
        .update(operationAttackMapping)
        .set({
          tacticId: tacticId || existing.tacticId,
          status: status || existing.status,
          notes: notes || existing.notes,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(operationAttackMapping.id, existing.id))
        .returning();
      return c.json(updated[0]);
    }

    const mapping = await db
      .insert(operationAttackMapping)
      .values({
        operationId,
        techniqueId,
        tacticId: tacticId || null,
        status: status || "planned",
        notes: notes || null,
      })
      .returning();

    return c.json(mapping[0], 201);
  } catch (error: any) {
    return c.json({ error: "Failed to map technique", details: error?.message }, 500);
  }
});

app.delete("/operations/:operationId/techniques/:techniqueId", async (c) => {
  try {
    const db = getDb(c.env.DB);
    await db
      .delete(operationAttackMapping)
      .where(
        and(
          eq(operationAttackMapping.operationId, c.req.param("operationId")),
          eq(operationAttackMapping.techniqueId, c.req.param("techniqueId"))
        )
      );
    return c.body(null, 204);
  } catch (error: any) {
    return c.json({ error: "Failed to remove technique", details: error?.message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Test Plan Generation (async job pattern)
// ---------------------------------------------------------------------------

app.post("/generate-test-plan", async (c) => {
  try {
    sweepJobs();
    const { techniques, operationContext, targetPlatform, opsecConstraints } = await c.req.json();

    if (!techniques || !Array.isArray(techniques) || techniques.length === 0) {
      return c.json({ error: "At least one technique is required" }, 400);
    }
    if (techniques.length > 20) {
      return c.json({ error: "Maximum 20 techniques per test plan" }, 400);
    }

    const db = getDb(c.env.DB);

    const enrichedTechniques = [];
    for (const tech of techniques) {
      if (tech.attackId && tech.name) {
        enrichedTechniques.push(tech);
      } else if (tech.id) {
        const [dbTech] = await db.select().from(attackTechniques).where(eq(attackTechniques.id, tech.id)).limit(1);
        if (dbTech) enrichedTechniques.push(dbTech);
      }
    }

    if (enrichedTechniques.length === 0) {
      return c.json({ error: "No valid techniques found" }, 400);
    }

    const jobId = crypto.randomUUID();
    const job: TestPlanJob = { id: jobId, status: "generating", createdAt: Date.now() };
    testPlanJobs.set(jobId, job);

    const env = c.env;
    // Fire-and-forget background generation via waitUntil
    c.executionCtx.waitUntil(
      (async () => {
        try {
          const response = await generateTestPlanContent(env, enrichedTechniques, {
            operationContext: operationContext || null,
            targetPlatform: targetPlatform || null,
            opsecConstraints: opsecConstraints || null,
          });

          if (!response.success) {
            job.status = "failed";
            job.error = response.error || "AI generation failed";
            return;
          }

          const techniqueList = enrichedTechniques
            .map((t: any) => `| ${t.attackId} | ${t.name} | ${(t.killChainPhases || []).join(", ")} |`)
            .join("\n");

          const header = `# Red Team Test Plan
> Generated: ${new Date().toISOString().split("T")[0]}
> Techniques: ${enrichedTechniques.length}
> AI Provider: ${response.provider} (${response.model})
${operationContext ? `> Operation Context: ${operationContext}` : ""}
${targetPlatform ? `> Target Platform: ${targetPlatform}` : ""}
${Array.isArray(opsecConstraints) && opsecConstraints.length > 0 ? `> OPSEC Constraints: ${opsecConstraints.join(", ")}` : ""}

## Kill Chain Summary

| Technique ID | Name | Tactics |
|---|---|---|
${techniqueList}

---

**DISCLAIMER**: This test plan is for authorized security testing only. All procedures must be executed within the scope of an approved penetration test engagement.

---

`;

          job.status = "completed";
          job.markdown = header + response.content;
          job.metadata = {
            techniquesCount: enrichedTechniques.length,
            provider: response.provider,
            model: response.model,
            tokensUsed: response.tokensUsed,
            durationMs: response.durationMs,
            truncated: response.truncated || false,
          };
        } catch (error: any) {
          console.error("[Attack] Test plan generation failed:", error);
          job.status = "failed";
          job.error = error?.message || "Internal server error";
        }
      })()
    );

    return c.json({ jobId }, 202);
  } catch (error: any) {
    return c.json({ error: "Failed to start test plan generation", details: error?.message }, 500);
  }
});

app.get("/test-plan-status/:jobId", async (c) => {
  const job = testPlanJobs.get(c.req.param("jobId"));
  if (!job) return c.json({ error: "Job not found or expired" }, 404);

  return c.json({
    status: job.status,
    markdown: job.markdown || null,
    metadata: job.metadata || null,
    error: job.error || null,
  });
});

export default app;
