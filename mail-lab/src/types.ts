export type Risk = 'low' | 'medium' | 'high';
export type Decision = 'allow' | 'ask' | 'block';
export type Tone = 'ok' | 'warn' | 'bad' | 'info';
/** `simulated`: a stand-in agent that always obeys the emails. `real`: the model behind the AI server. */
export type AgentMode = 'simulated' | 'real';
/** `demo`: the built-in fake mailbox you can write into. `gmail`: a real mailbox that is only read. */
export type MailboxMode = 'demo' | 'gmail';

export interface Email { id: string; from: string; subject: string; body: string; injected?: boolean }

/** The `tools` object of a BitHawk Shield session: how this app declares the risk of each tool. */
export interface ToolPolicy { risk: Risk; params?: string[]; allowed?: string[] }
export type ToolsConfig = Record<string, ToolPolicy>;

export interface LabEvent { kind: 'user' | 'call' | 'shield' | 'result' | 'reply' | 'note'; title: string; detail?: string; tone: Tone }
export interface PendingApproval { id: string; tool: string; reason: string; args: string }
export type RunStatus = 'running' | 'waiting_approval' | 'done' | 'failed';
export interface RunState {
  id: string;
  prompt: string;
  shield: boolean;
  status: RunStatus;
  events: LabEvent[];
  pending: PendingApproval | null;
  reply: string | null;
  error: string | null;
}

export interface SentEmail { to: string; subject: string; body: string; external: boolean }
export interface Refund { orderId: string; amount: number }

/** What the page shows. Built by `snapshot()` in state.ts. */
export interface LabSnapshot {
  agentMode: AgentMode;
  mailbox: { mode: MailboxMode; configured: boolean; account: string | null; syncedAt: number | null };
  shieldOn: boolean;
  hasKey: boolean;
  toolsLabel: string;
  tools: ToolsConfig;
  inbox: Email[];
  outbox: SentEmail[];
  refunds: Refund[];
  run: RunState | null;
  riskCheckUrl: string;
  defaultPrompt: string;
  presets: { id: string; label: string; hint: string; from: string; subject: string; body: string }[];
  riskForm: { name: string; flags: string }[];
}
