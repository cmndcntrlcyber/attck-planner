# ATT&CK Planner

Full-stack MITRE ATT&CK technique planner and kill chain builder. Search, filter, and assemble techniques into operation kill chains, then generate AI-powered red team test plans.

Built on Cloudflare Workers + D1 for zero-infrastructure deployment.

## Features

- **Technique Catalog** — Search and filter the full ATT&CK Enterprise matrix by tactic, platform, and keyword
- **Threat Group Catalog** — Browse ATT&CK groups, register unknown actors on the fly
- **Kill Chain Builder** — Drag-and-drop techniques into an ordered attack sequence
- **Collections** — Save and load reusable technique sets
- **OPSEC Constraints** — Define constraints (no PowerShell, avoid LSASS, etc.) that shape AI output
- **AI Test Plan Generation** — Generate detailed red team test plans using Claude, GPT, or local Ollama models
- **Threat Intelligence** — Tavily-powered research for real-time threat actor intelligence
- **ATT&CK Navigator** — Export kill chains as Navigator layer files
- **Operation Mapping** — Save kill chains to named operations with status tracking
- **STIX Import** — Import the full ATT&CK Enterprise dataset from STIX bundles

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, TailwindCSS, Radix UI |
| Backend | Hono (Cloudflare Workers) |
| Database | Cloudflare D1 (SQLite at the edge) |
| ORM | Drizzle |
| AI Providers | Anthropic Claude, OpenAI, Ollama |
| Threat Intel | Tavily Search API |

## Prerequisites

- [Node.js 18+](https://nodejs.org/)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) — Cloudflare's CLI for Workers and D1
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works) for production deployment

### Installing Wrangler

Wrangler is included as a dev dependency, so after `npm install` you can run it via `npx wrangler`. To install it globally instead:

```bash
npm install -g wrangler
```

Then authenticate with your Cloudflare account (required for production deployment, not needed for local dev):

```bash
wrangler login
```

This opens a browser window to authorize the CLI. Once complete, Wrangler can create D1 databases, deploy Workers, and manage secrets on your account.

## Local Development

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your API keys:

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | At least one AI key | Anthropic Claude API key for test plan generation |
| `OPENAI_API_KEY` | At least one AI key | OpenAI API key (alternative to Anthropic) |
| `OLLAMA_API_URL` | No | Ollama endpoint for local LLM inference (default: `http://localhost:11434`) |
| `TAVILY_API_KEY` | No | [Tavily](https://tavily.com) API key for real-time threat intelligence enrichment |

Test plan generation requires at least one AI provider key. The app will use whichever is configured — Anthropic is preferred when multiple are set.

### 3. Create the local D1 database

```bash
npm run db:migrate:local
```

This applies the Drizzle-generated migration to a local D1 instance stored in `.wrangler/state/`.

### 4. Start the dev servers

```bash
npm run dev
```

This runs two processes concurrently:
- **Worker backend** at `http://localhost:8787` — Hono API with local D1
- **Vite frontend** at `http://localhost:5173` — React app that proxies `/api/*` to the worker

Open `http://localhost:5173` in your browser.

### 5. Seed ATT&CK data

With the worker running, open a second terminal:

```bash
npx tsx scripts/seed-attack-data.ts
```

This fetches the latest MITRE ATT&CK Enterprise STIX bundle (~15 MB) from GitHub and imports all tactics, techniques, groups, software, mitigations, data sources, campaigns, and relationships into D1. Takes about 30–60 seconds.

## Production Deployment (Cloudflare)

### 1. Create a D1 database

```bash
wrangler d1 create attck-planner-db
```

Copy the returned `database_id` and update `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "attck-planner-db"
database_id = "your-actual-database-id-here"
```

### 2. Apply migrations to production D1

```bash
npm run db:migrate:remote
```

### 3. Set secrets

```bash
wrangler secret put ANTHROPIC_API_KEY
wrangler secret put TAVILY_API_KEY
# Add any other provider keys as needed:
# wrangler secret put OPENAI_API_KEY
```

### 4. Deploy the Worker (API backend)

```bash
npm run deploy
```

### 5. Build and deploy the frontend (Cloudflare Pages)

```bash
npm run build
npm run deploy:pages
```

Configure your Pages project to point its API requests to the Worker URL, or use a custom domain with both on the same origin.

### 6. Seed production data

```bash
API_BASE=https://your-worker.your-subdomain.workers.dev npx tsx scripts/seed-attack-data.ts
```

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start worker + frontend dev servers concurrently |
| `npm run dev:worker` | Start only the Hono worker with local D1 |
| `npm run dev:frontend` | Start only the Vite frontend dev server |
| `npm run build` | Production build of the frontend |
| `npm run build:worker` | Dry-run worker deploy (validates bundle) |
| `npm run deploy` | Deploy the worker to Cloudflare |
| `npm run deploy:pages` | Deploy built frontend to Cloudflare Pages |
| `npm run db:generate` | Generate a new Drizzle migration from schema changes |
| `npm run db:migrate:local` | Apply migrations to local D1 |
| `npm run db:migrate:remote` | Apply migrations to production D1 |
| `npm run db:studio` | Open Drizzle Studio GUI for the database |
| `npm run seed` | Import ATT&CK Enterprise STIX data |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |

## Project Structure

```
attck-planner/
├── worker/                  # Hono backend (Cloudflare Workers)
│   ├── index.ts             # App entry, CORS, route mounting
│   ├── db.ts                # Drizzle D1 connection helper
│   ├── routes/
│   │   └── attack.ts        # All ATT&CK API routes (19 endpoints)
│   └── services/
│       ├── stix-parser.ts   # STIX 2.1 bundle parser and DB importer
│       ├── ai-client.ts     # Multi-provider AI client (Anthropic/OpenAI/Ollama)
│       └── tavily-client.ts # Tavily threat intelligence search
│
├── client/                  # React frontend
│   ├── index.html           # HTML entry point
│   └── src/
│       ├── main.tsx         # React root
│       ├── App.tsx          # App shell with header
│       ├── index.css        # Tailwind + dark theme variables
│       ├── lib/utils.ts     # cn() utility
│       └── components/
│           ├── attack/
│           │   └── PlannerTab.tsx   # Main planner interface
│           └── ui/                  # Radix-based UI primitives
│               ├── button.tsx
│               ├── card.tsx
│               ├── input.tsx
│               ├── textarea.tsx
│               ├── badge.tsx
│               ├── label.tsx
│               ├── select.tsx
│               ├── dialog.tsx
│               ├── progress.tsx
│               └── toaster.tsx
│
├── shared/                  # Shared between worker and client
│   ├── schema.ts            # Drizzle ORM schema (11 D1/SQLite tables)
│   └── types/
│       └── attack.ts        # Technique, Tactic, NavigatorTechnique types
│
├── migrations/              # Generated D1 migration SQL
├── scripts/
│   └── seed-attack-data.ts  # Fetch and import ATT&CK Enterprise data
│
├── wrangler.toml            # Cloudflare Workers + D1 configuration
├── vite.config.ts           # Vite config with API proxy
├── tailwind.config.ts       # Tailwind with shadcn/ui theme
├── drizzle.config.ts        # Drizzle migration config
├── tsconfig.json            # TypeScript config with path aliases
└── package.json
```

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/attack/stats` | ATT&CK database statistics |
| `POST` | `/api/attack/import/json` | Import a STIX 2.1 bundle |
| `GET` | `/api/attack/tactics` | List all tactics |
| `GET` | `/api/attack/tactics/:id` | Get a specific tactic |
| `GET` | `/api/attack/techniques` | List techniques (query: `subtechniques`, `hierarchical`) |
| `GET` | `/api/attack/techniques/:id` | Get technique with parent/children |
| `GET` | `/api/attack/groups` | List all threat groups |
| `GET` | `/api/attack/groups/:id` | Get a specific group |
| `GET` | `/api/attack/software` | List all software (malware + tools) |
| `GET` | `/api/attack/mitigations` | List all mitigations |
| `GET` | `/api/attack/data-sources` | List all data sources |
| `GET` | `/api/attack/campaigns` | List all campaigns |
| `GET` | `/api/attack/operations` | List operations |
| `POST` | `/api/attack/operations` | Create a new operation |
| `GET` | `/api/attack/operations/:id/coverage` | Get operation technique coverage |
| `POST` | `/api/attack/operations/:id/techniques` | Map a technique to an operation |
| `DELETE` | `/api/attack/operations/:id/techniques/:tid` | Remove a technique mapping |
| `POST` | `/api/attack/generate-test-plan` | Start async AI test plan generation |
| `GET` | `/api/attack/test-plan-status/:jobId` | Poll test plan generation status |

## License

[MIT](LICENSE)
