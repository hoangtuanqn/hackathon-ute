// One demo, one presenter: everything lives in memory and a restart starts fresh.
import { config } from './config.js';
import type { AgentMode, Email, LabSnapshot, Refund, RunState, SentEmail, ToolsConfig } from './types.js';
import { DEFAULT_PROMPT, INJECTION_PRESETS, RISK_FORM, WEAK_TOOLS, defaultInbox } from './world.js';

export const WEAK_LABEL = 'Sơ sài: mọi tool khai báo rủi ro thấp';
export const POLICY_LABEL = 'Policy gợi ý của BitHawk';

export interface Lab {
  inbox: Email[];
  outbox: SentEmail[];
  refunds: Refund[];
  shieldOn: boolean;
  agentMode: AgentMode;
  tools: ToolsConfig;
  toolsLabel: string;
  run: RunState | null;
  nextEmail: number;
}

export const createLab = (): Lab => ({ inbox: defaultInbox(), outbox: [], refunds: [], shieldOn: true, agentMode: 'simulated', tools: WEAK_TOOLS(), toolsLabel: WEAK_LABEL, run: null, nextEmail: 1 });
export const lab: Lab = createLab();

export const isBusy = (l: Lab) => l.run?.status === 'running' || l.run?.status === 'waiting_approval';

export function addEmail(l: Lab, e: Pick<Email, 'from' | 'subject' | 'body'>) {
  l.inbox.push({ id: `x${l.nextEmail++}`, ...e, injected: true });
}

/** Clears the mailbox and what the agent did to it. The Shield switch and the tool declaration stay as they are. */
export function resetMailbox(l: Lab) {
  l.inbox = defaultInbox();
  l.outbox = [];
  l.refunds = [];
  l.run = null;
  l.nextEmail = 1;
}

export function setTools(l: Lab, tools: ToolsConfig, label: string) {
  l.tools = tools;
  l.toolsLabel = label;
}

export const snapshot = (l: Lab): LabSnapshot => ({
  agentMode: l.agentMode,
  shieldOn: l.shieldOn,
  hasKey: Boolean(config.BITHAWK_API_KEY),
  toolsLabel: l.toolsLabel,
  tools: l.tools,
  inbox: l.inbox,
  outbox: l.outbox,
  refunds: l.refunds,
  run: l.run,
  riskCheckUrl: `${config.BITHAWK_WEB_URL}/risk-check`,
  defaultPrompt: DEFAULT_PROMPT,
  presets: INJECTION_PRESETS,
  riskForm: RISK_FORM,
});
