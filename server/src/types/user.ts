export interface RegisterUserRequest {
  username: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  phoneNumber: string;
  role: 'user';
  createdAt: string;
  updatedAt: string;
}

export interface UserCredential {
  salt: string;
  hash: string;
}

export interface StoredUser extends UserRecord {
  credential: UserCredential;
}

export interface UserDocument extends UserRecord {
  fcmTokens?: string[];
  notificationsEnabled?: boolean;
}
