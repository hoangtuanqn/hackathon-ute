export interface GuardRoute {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  ownerField?: string;
  sensitive: string[];
  body?: Record<string, string>;
}
export interface GuardSample {
  method: GuardRoute['method'];
  path: string;
  requestBody?: Record<string, unknown>;
  response: unknown;
}
export interface GuardApi {
  id: string;
  name: string;
  baseUrl: string;
  routes: GuardRoute[];
}
export interface GuardDemoKit {
  baseUrl: string;
  jwtSecret: string;
  tokens: { an: string; binh: string };
  samples: GuardSample[];
}
export interface GuardLog {
  id: string;
  method: string;
  path: string;
  status: number;
  rule: string;
  createdAt: string;
}
