export interface ApiKey {
  id: string;
  name: string;
  hint: string;
  status: 'active' | 'disabled';
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}
export interface ApiKeyOverview {
  keys: ApiKey[];
  usage: { used: number; limit: number };
}
