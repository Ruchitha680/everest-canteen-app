import type { NotificationTokenRecord } from './notification';

export interface UserDocument {
  id?: string;
  username?: string;
  email?: string;
  phoneNumber?: string;
  fullName?: string;
  role?: 'user' | 'chef';
  createdAt?: string;
  updatedAt?: string;
  notificationTokens?: NotificationTokenRecord[];
  fcmTokens?: string[];
  notificationsEnabled?: boolean;
}
