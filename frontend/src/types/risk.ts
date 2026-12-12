export type Risk = 'low' | 'medium' | 'high';

export interface ToolForm {
  name: string;
  readsUntrusted: boolean;
  readsSensitive: boolean;
  egress: boolean;
  destructive: boolean;
  financial: boolean;
  runsCode: boolean;
  /** comma-separated, as typed */
  params: string;
  allowed: string;
}

export interface RiskFinding { id: string; severity: Risk; owasp: string[]; title: string; why: string; fix: string }
export interface RiskResult {
  score: number;
  level: Risk;
  legs: { untrusted: string[]; sensitive: string[]; external: string[] };
  findings: RiskFinding[];
  policyYaml: string;
}
