import { analyzeAgent, type ToolSpec } from '@bithawk/shield';

export const riskService = {
  /** Static review of a customer's agent tool set. Pure: nothing is stored or sent anywhere. */
  analyze: (tools: ToolSpec[]) => analyzeAgent(tools),
};
