interface TavilySearchResult {
  title: string;
  url: string;
  content: string;
  score: number;
}

interface TavilySearchResponse {
  enabled: boolean;
  results: TavilySearchResult[];
  context: string;
  query?: string;
  error?: string;
  technique_id?: string;
}

const THREAT_INTEL_DOMAINS = [
  "attack.mitre.org",
  "unit42.paloaltonetworks.com",
  "symantec-enterprise-blogs.security.com",
  "securelist.com",
  "mandiant.com",
  "crowdstrike.com",
];

async function tavilySearch(
  query: string,
  apiKey: string,
  options: {
    searchDepth?: "basic" | "advanced";
    maxResults?: number;
    includeDomains?: string[];
    includeAnswer?: boolean;
  } = {}
): Promise<{ results: Array<{ title: string; url: string; content: string; score: number }>; answer?: string }> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: options.searchDepth || "advanced",
      max_results: options.maxResults || 5,
      include_domains: options.includeDomains,
      include_answer: options.includeAnswer ?? true,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily API error: ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as { results: Array<{ title: string; url: string; content: string; score: number }>; answer?: string };
}

export async function searchThreatIntelligence(
  actorName: string,
  desiredImpact: string,
  maxResults: number = 5,
  apiKey: string
): Promise<TavilySearchResponse> {
  if (!apiKey) {
    return { enabled: false, results: [], context: "" };
  }

  try {
    const query = `${actorName} threat actor tactics techniques ${desiredImpact} cybersecurity`;
    const response = await tavilySearch(query, apiKey, {
      searchDepth: "advanced",
      maxResults,
      includeDomains: THREAT_INTEL_DOMAINS,
      includeAnswer: true,
    });

    const results: TavilySearchResult[] = (response.results || []).map((r) => ({
      title: r.title || "",
      url: r.url || "",
      content: r.content || "",
      score: r.score || 0,
    }));

    return {
      enabled: true,
      results,
      context: response.answer || "",
      query,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`Error searching threat intelligence: ${msg}`);
    return { enabled: false, results: [], context: "", error: msg };
  }
}

export async function searchTechniqueDetails(
  techniqueId: string,
  maxResults: number = 3,
  apiKey: string
): Promise<TavilySearchResponse> {
  if (!apiKey) {
    return { enabled: false, results: [], context: "" };
  }

  try {
    const query = `MITRE ATT&CK ${techniqueId} technique examples detection mitigation`;
    const response = await tavilySearch(query, apiKey, {
      searchDepth: "basic",
      maxResults,
      includeAnswer: true,
    });

    const results: TavilySearchResult[] = (response.results || []).map((r) => ({
      title: r.title || "",
      url: r.url || "",
      content: r.content || "",
      score: r.score || 0,
    }));

    return {
      enabled: true,
      results,
      context: response.answer || "",
      technique_id: techniqueId,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`Error searching technique details: ${msg}`);
    return { enabled: false, results: [], context: "", error: msg };
  }
}

export async function enrichContext(
  actorName: string,
  desiredImpact: string,
  _techniques: string[],
  apiKey: string
): Promise<string> {
  if (!apiKey) return "";

  try {
    const threatIntel = await searchThreatIntelligence(actorName, desiredImpact, 5, apiKey);
    if (!threatIntel.enabled) return "";

    const contextParts: string[] = [];

    if (threatIntel.context) {
      contextParts.push(`\n## Recent Threat Intelligence:\n${threatIntel.context}\n`);
    }

    if (threatIntel.results.length > 0) {
      contextParts.push("\n## Recent Security Research:");
      for (let i = 0; i < Math.min(threatIntel.results.length, 3); i++) {
        const result = threatIntel.results[i];
        contextParts.push(
          `\n${i + 1}. ${result.title}\n` +
          `   Source: ${result.url}\n` +
          `   Summary: ${result.content.substring(0, 200)}...\n`
        );
      }
    }

    return contextParts.join("\n");
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`Error enriching context: ${msg}`);
    return "";
  }
}
