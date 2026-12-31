/**
 * Seed script: fetches the MITRE ATT&CK Enterprise STIX bundle
 * and POSTs it to the attck-planner API in batches to stay within
 * Cloudflare Workers' CPU time limits.
 *
 * Usage: npx tsx scripts/seed-attack-data.ts
 */

const ATTACK_JSON_URL =
  "https://raw.githubusercontent.com/mitre/cti/refs/heads/master/enterprise-attack/enterprise-attack.json";

const API_BASE = process.env.API_BASE || "http://localhost:8787";
const BATCH_SIZE = 100;
const DELAY_MS = 500;
const MAX_RETRIES = 3;

interface STIXObject {
  type: string;
  id: string;
  [key: string]: unknown;
}

async function main() {
  console.log("Fetching MITRE ATT&CK Enterprise STIX bundle...");
  const res = await fetch(ATTACK_JSON_URL);
  if (!res.ok) {
    console.error(`Failed to fetch: ${res.status} ${res.statusText}`);
    process.exit(1);
  }

  const bundle = await res.json() as { type: string; id: string; objects: STIXObject[] };
  const allObjects = bundle.objects;
  console.log(`Downloaded bundle with ${allObjects.length} objects`);

  // Sort: core objects first (tactics, techniques, groups, etc.),
  // relationships last (they reference the core objects)
  const coreObjects: STIXObject[] = [];
  const relationships: STIXObject[] = [];

  for (const obj of allObjects) {
    if (obj.type === "relationship") {
      relationships.push(obj);
    } else {
      coreObjects.push(obj);
    }
  }

  // Further sort core objects: tactics first (techniques reference them)
  const tacticOrder: Record<string, number> = {
    "x-mitre-tactic": 0,
    "attack-pattern": 1,
    "intrusion-set": 2,
    "malware": 3,
    "tool": 3,
    "course-of-action": 4,
    "x-mitre-data-source": 5,
    "campaign": 6,
  };
  coreObjects.sort((a, b) => (tacticOrder[a.type] ?? 99) - (tacticOrder[b.type] ?? 99));

  const ordered = [...coreObjects, ...relationships];
  const totalBatches = Math.ceil(ordered.length / BATCH_SIZE);

  console.log(`Importing ${coreObjects.length} core objects + ${relationships.length} relationships`);
  console.log(`Sending ${totalBatches} batches of up to ${BATCH_SIZE} objects each\n`);

  const totals = {
    tactics: 0, techniques: 0, subtechniques: 0, groups: 0,
    software: 0, mitigations: 0, dataSources: 0, campaigns: 0,
    relationships: 0, errors: 0,
  };

  for (let i = 0; i < ordered.length; i += BATCH_SIZE) {
    const batch = ordered.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const isLastBatch = i + BATCH_SIZE >= ordered.length;

    const batchBundle = {
      type: "bundle" as const,
      id: `${bundle.id}--batch-${batchNum}`,
      objects: batch,
      skipLinkPhase: !isLastBatch,
    };

    process.stdout.write(`  Batch ${batchNum}/${totalBatches} (${batch.length} objects)... `);

    let importRes: Response | null = null;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      importRes = await fetch(`${API_BASE}/api/attack/import/json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(batchBundle),
      });
      if (importRes.ok) break;
      if (attempt < MAX_RETRIES && (importRes.status === 503 || importRes.status === 429)) {
        const wait = DELAY_MS * attempt * 2;
        process.stdout.write(`retry in ${wait}ms... `);
        await new Promise((r) => setTimeout(r, wait));
      }
    }

    if (!importRes || !importRes.ok) {
      console.error(`FAILED (${importRes?.status || "no response"})`);
      totals.errors++;
      await importRes?.text().catch(() => {});
      await new Promise((r) => setTimeout(r, DELAY_MS));
      continue;
    }

    const stats = await importRes.json() as Record<string, number>;
    const parts: string[] = [];
    for (const [k, v] of Object.entries(stats)) {
      if (k !== "errors" && typeof v === "number" && v > 0) parts.push(`${k}: ${v}`);
    }
    console.log(parts.join(", ") || "ok");

    await new Promise((r) => setTimeout(r, DELAY_MS));

    totals.tactics += stats.tactics || 0;
    totals.techniques += stats.techniques || 0;
    totals.subtechniques += stats.subtechniques || 0;
    totals.groups += stats.groups || 0;
    totals.software += stats.software || 0;
    totals.mitigations += stats.mitigations || 0;
    totals.dataSources += stats.dataSources || 0;
    totals.campaigns += stats.campaigns || 0;
    totals.relationships += stats.relationships || 0;
  }

  console.log("\nImport complete:");
  console.log(JSON.stringify(totals, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
