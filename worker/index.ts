import { Hono } from "hono";
import { cors } from "hono/cors";
import attackRoutes from "./routes/attack";

export type Bindings = {
  DB: D1Database;
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  OLLAMA_API_URL?: string;
  TAVILY_API_KEY?: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use("/api/*", cors());

app.get("/api/health", (c) => {
  return c.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.route("/api/attack", attackRoutes);

export default app;
