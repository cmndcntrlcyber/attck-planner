import type { attackTechniques, attackTactics } from "../schema";

export type Technique = typeof attackTechniques.$inferSelect;

export interface TechniqueWithSubtechniques extends Technique {
  subtechniques?: Technique[];
}

export type Tactic = typeof attackTactics.$inferSelect;

export interface NavigatorTechnique {
  attackId: string;
  name: string;
  description?: string | null;
  killChainPhases?: string[] | null;
  platforms?: string[] | null;
}
