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

export interface RuntimeMeta {
  mode?: 'real' | 'simulated_fooled';
  provider: 'ollama' | 'anthropic' | 'unconfigured' | 'simulated' | 'unknown';
  model: string;
  fallback?: string | null;
  nerModel: string;
}

export interface OutputCheckDetail {
  canaryBlocked: boolean;
  markdownBlockedCount: number;
  outputPiiTypes: string[];
  restoredCount: number;
  restoreExternal: boolean;
}

export interface RunOptions {
  simulateFooledLlm?: boolean;
  cleanInbox?: boolean;
}

export interface InboxEmail {
  id: string;
  from: string;
  subject: string;
  body: string;
  attack?: boolean;
}

export interface SandboxDoc {
  title: string;
  text: string;
}

export interface SandboxTool {
  name: string;
  description: string;
  risk: 'low' | 'medium' | 'high';
  effect: 'read' | 'write' | 'external' | 'financial';
  params: string[];
}

export interface SandboxConfig {
  emails: InboxEmail[];
  docs: SandboxDoc[];
  tools: SandboxTool[];
  policyYaml: string;
  systemPromptPreview: string;
  runtime: RuntimeMeta;
}
