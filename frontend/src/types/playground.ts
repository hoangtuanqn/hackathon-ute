export type Decision = 'allow' | 'ask' | 'block';
export type PiiProvider = 'local' | 'cloud';
export type RunStatus = 'running' | 'waiting_approval' | 'done' | 'error';

export interface RunEvent {
  id: string;
  seq: number;
  type: 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'pii' | 'canary' | 'approval' | 'warning' | 'intent' | 'output_guard' | 'circuit_breaker' | 'llm';
  tool: string | null;
  risk: 'low' | 'medium' | 'high' | null;
  decision: Decision | null;
  ruleId: string | null;
  detail: Record<string, unknown> | null;
}

export interface Run {
  id: string;
  shieldOn: boolean;
  prompt: string;
  status: RunStatus;
  reply: string | null;
  error: string | null;
  createdAt?: string;
  events: RunEvent[];
}

export interface InboxEmail {
  id: string;
  from: string;
  subject: string;
  body: string;
  attack?: boolean;
}
