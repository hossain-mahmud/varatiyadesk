export type NotificationType =
  | "announcement"
  | "billing"
  | "payment"
  | "request";

export interface NotificationRecord {
  id: string;
  user_id: string;
  sender_id: string | null;
  property_id: string | null;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SentNoticeItem {
  key: string;
  title: string;
  message: string;
  property_id: string | null;
  property_title: string;
  recipient_count: number;
  created_at: string;
}
