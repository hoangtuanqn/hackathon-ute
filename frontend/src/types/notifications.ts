export interface NotificationStatus {
  botConfigured: boolean;
  planAllowsTelegram: boolean;
  telegram: { linked: boolean; name: string | null };
  notifyApprovals: boolean;
  notifyBlocks: boolean;
}
