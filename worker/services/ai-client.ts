import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

export type AIProvider = "ollama" | "anthropic" | "openai";

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AICompletionOptions {
  temperature?: number;
  maxTokens?: number;
  provider?: AIProvider;
  model?: string;
}

export interface AICompletionResponse {
  content: string;
  provider: AIProvider;
  model: string;
  tokensUsed: number;
  durationMs: number;
  success: boolean;
  error?: string;
  truncated?: boolean;
}

export interface Env {
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  OLLAMA_API_URL?: string;
  AI_PROVIDER?: string;
  AI_MODEL?: string;
}

export async function complete(
  messages: AIMessage[],
  options: AICompletionOptions,
  env: Env
): Promise<AICompletionResponse> {
  const provider = options.provider || (env.AI_PROVIDER as AIProvider) || "anthropic";
  const start = Date.now();

  try {
    switch (provider) {
      case "anthropic":
        return await completeAnthropic(messages, options, env, start);
      case "openai":
        return await completeOpenAI(messages, options, env, start);
      case "ollama":
        return await completeOllama(messages, options, env, start);
      default:
        return { content: "", provider, model: "", tokensUsed: 0, durationMs: 0, success: false, error: `Unknown provider: ${provider}` };
    }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { content: "", provider, model: "", tokensUsed: 0, durationMs: Date.now() - start, success: false, error: msg };
  }
}

async function completeAnthropic(
  messages: AIMessage[],
  options: AICompletionOptions,
  env: Env,
  start: number
): Promise<AICompletionResponse> {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not configured");

  const client = new Anthropic({ apiKey });
  const model = options.model || env.AI_MODEL || "claude-sonnet-4-5";
  const systemMsg = messages.find((m) => m.role === "system");
  const nonSystem = messages.filter((m) => m.role !== "system");

  const response = await client.messages.create({
    model,
    max_tokens: options.maxTokens || 8192,
    temperature: options.temperature ?? 0.6,
    system: systemMsg?.content || "",
    messages: nonSystem.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  });

  const content = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");

  return {
    content,
    provider: "anthropic",
    model,
    tokensUsed: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0),
    durationMs: Date.now() - start,
    success: true,
    truncated: response.stop_reason === "max_tokens",
  };
}

async function completeOpenAI(
  messages: AIMessage[],
  options: AICompletionOptions,
  env: Env,
  start: number
): Promise<AICompletionResponse> {
  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const client = new OpenAI({ apiKey });
  const model = options.model || env.AI_MODEL || "gpt-4o";

  const response = await client.chat.completions.create({
    model,
    max_tokens: options.maxTokens || 8192,
    temperature: options.temperature ?? 0.6,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
  });

  const content = response.choices?.[0]?.message?.content || "";

  return {
    content,
    provider: "openai",
    model,
    tokensUsed: (response.usage?.total_tokens || 0),
    durationMs: Date.now() - start,
    success: true,
    truncated: response.choices?.[0]?.finish_reason === "length",
  };
}

async function completeOllama(
  messages: AIMessage[],
  options: AICompletionOptions,
  env: Env,
  start: number
): Promise<AICompletionResponse> {
  const baseUrl = env.OLLAMA_API_URL || "http://localhost:11434";
  const model = options.model || env.AI_MODEL || "llama3";

  const systemMsg = messages.find((m) => m.role === "system");
  const userMsg = messages.find((m) => m.role === "user");

  const prompt = [
    systemMsg ? `System: ${systemMsg.content}\n\n` : "",
    userMsg ? userMsg.content : "",
  ].join("");

  const response = await fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: options.temperature ?? 0.6,
        num_predict: options.maxTokens || 8192,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as {
    response?: string;
    eval_count?: number;
    prompt_eval_count?: number;
  };

  return {
    content: data.response || "",
    provider: "ollama",
    model,
    tokensUsed: (data.eval_count || 0) + (data.prompt_eval_count || 0),
    durationMs: Date.now() - start,
    success: true,
  };
}

// ============================================================================
// PROMPT TEMPLATES
// ============================================================================

interface PromptTemplate {
  name: string;
  system: string;
  user: (params: Record<string, unknown>) => string;
}

const TEMPLATES: Record<string, PromptTemplate> = {
  research_technique_threat_intel: {
    name: "Research Technique Threat Intelligence",
    system: `You are an elite red team threat intelligence analyst. Your task is to research MITRE ATT&CK techniques and produce actionable threat intelligence for a penetration test plan.

**OUTPUT FORMAT — You MUST follow this structure exactly:**

Your response MUST begin with a "Just the Commands" quick-reference cheat sheet. This section groups ALL executable commands by kill chain phase/tactic so an operator can copy-paste and execute immediately without reading the full report. Format it exactly like this:

## Just the Commands

### Phase 1: [Tactic Name] — [Technique ID] [Technique Name]
\`\`\`bash
<command 1>
\`\`\`
\`\`\`bash
<command 2>
\`\`\`

### Phase 2: [Tactic Name] — [Technique ID] [Technique Name]
\`\`\`bash
<command 1>
\`\`\`

(Continue for all phases/techniques in kill chain order)

---

**After the quick-reference**, provide the full detailed report. For each technique include:

1. **Technique Overview** - Brief description of the technique and why adversaries use it
2. **Notable Real-World Attacks** - List 3-5 prominent, documented attacks or campaigns that used this technique. For each attack include:
   - Campaign/APT group name
   - Year and target sector
   - Brief description of how the technique was employed
   - Source reference (e.g., MITRE ATT&CK page, vendor blog, threat report)
3. **Test Procedures** - Provide 2-4 concrete test procedures a red team operator can execute in an authorized engagement. For each procedure include:
   - A descriptive title
   - The platform(s) it applies to
   - Step-by-step commands or scripts (bash, PowerShell, or Python)
   - Expected output or success indicators
   - OPSEC considerations
4. **Detection Opportunities** - What defenders should look for when this technique is used
5. **References** - Key blog posts, whitepapers, and threat reports

Format your entire response as clean markdown. Use code blocks with language tags for all commands and scripts. Be thorough but concise.

**CRITICAL**: All test procedures must include a disclaimer that they are for authorized testing only.`,
    user: (params) => {
      const techniques = params.techniques as Array<{
        attackId: string;
        name: string;
        killChainPhases?: string[];
        description?: string;
      }>;
      const techniquesBlock = techniques
        .map(
          (t) =>
            `- **${t.attackId}** — ${t.name}${t.killChainPhases?.length ? ` (Tactics: ${t.killChainPhases.join(", ")})` : ""}${t.description ? `\n  Description: ${t.description.substring(0, 300)}` : ""}`
        )
        .join("\n");

      const opsecConstraints = params.opsecConstraints as string[] | undefined;

      return `Research the following MITRE ATT&CK technique(s) and generate a comprehensive red team test plan:

${techniquesBlock}

${params.operationContext ? `Operation Context: ${params.operationContext}` : ""}
${params.targetPlatform ? `Target Platform Focus: ${params.targetPlatform}` : ""}
${opsecConstraints?.length ? `\n**OPSEC CONSTRAINTS (MUST BE RESPECTED):**\nThe following operational security constraints are in effect for this engagement. You MUST NOT suggest any procedures, commands, or scripts that violate these constraints. When a constraint eliminates a common approach, you MUST provide an alternative technique that achieves the same objective while respecting the constraint. Clearly note which constraint drove each alternative.\n${opsecConstraints.map((c: string) => `- ${c}`).join("\n")}` : ""}

For each technique, provide real-world attack examples, actionable test procedures with commands/scripts, detection opportunities, and key references. Structure the output as a single cohesive markdown document with each technique as a top-level section.`;
    },
  },
};

export function applyTemplate(
  templateName: string,
  params: Record<string, unknown>
): AIMessage[] {
  const template = TEMPLATES[templateName];
  if (!template) throw new Error(`Unknown template: ${templateName}`);

  return [
    { role: "system", content: template.system },
    { role: "user", content: template.user(params) },
  ];
}

export async function generateTestPlanContent(
  env: Env,
  techniques: unknown[],
  opts: { operationContext?: string | null; targetPlatform?: string | null; opsecConstraints?: string[] | null },
): Promise<AICompletionResponse> {
  const messages = applyTemplate("research_technique_threat_intel", {
    techniques,
    operationContext: opts.operationContext,
    targetPlatform: opts.targetPlatform,
    opsecConstraints: opts.opsecConstraints,
  });

  return complete(messages, { maxTokens: 8192, temperature: 0.6 }, env);
}
