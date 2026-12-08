export type UserRole = 'student' | 'staff' | 'admin';

export type ItemType = 'LOST' | 'FOUND';

export type ItemStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'CLAIM_PENDING'
  | 'CLAIMED'
  | 'RECOVERED'
  | 'REJECTED'
  | 'CLOSED';

export type ClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RECOVERED';

export type NotificationType = 'MATCH_ALERT' | 'CLAIM_UPDATE' | 'MESSAGE' | 'SYSTEM';

export interface University {
  id: string;
  name: string;
  code: string;
  city?: string;
  country?: string;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface CampusLocation {
  id: string;
  universityId: string;
  name: string;
  zone?: string;
  isHandoverPoint: boolean;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  registrationNumber?: string;
  department?: string;
  phone?: string;
  role: UserRole;
  universityId: string;
  notificationsEnabled: boolean;
  isSuspended: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ItemReport {
  id: string;
  userId: string;
  reporterName: string;
  universityId: string;
  categoryId: string;
  locationId: string;
  itemName: string;
  description: string;
  itemType: ItemType;
  itemStatus: ItemStatus;
  isPublic: boolean;
  imageUrl?: string;
  handoverLocation?: string;
  dateReported: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ItemPrivateDetails {
  userId: string;
  identifyingMarks: string;
  createdAt?: unknown;
}

export interface OwnershipClaim {
  id: string;
  itemId: string;
  itemName: string;
  itemOwnerId: string;
  claimantId: string;
  claimantName: string;
  ownershipDescription: string;
  evidenceUrl?: string;
  claimStatus: ClaimStatus;
  reviewedBy?: string;
  reviewNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectMessage {
  id: string;
  itemId: string;
  itemName?: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  body: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  senderId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedItemId?: string;
  matchedItemId?: string;
  confidenceScore?: number;
  isRead: boolean;
  createdAt?: unknown;
}

export interface RecoveryRecord {
  id: string;
  itemId: string;
  itemName: string;
  claimId: string;
  ownerId: string;
  ownerName: string;
  verifiedBy: string;
  verifierName: string;
  handoverLocation: string;
  handoverNotes?: string;
  createdAt?: unknown;
}

export interface AiMatchCandidate {
  matchedItemId: string;
  confidenceScore: number;
  matchReason: string;
  matchingSignals: string[];
}

export type AppRoute =
  | 'home'
  | 'explore'
  | 'lost'
  | 'found'
  | 'report-lost'
  | 'report-found'
  | 'item-details'
  | 'my-reports'
  | 'my-claims'
  | 'notifications'
  | 'messages'
  | 'profile'
  | 'settings'
  | 'admin-dashboard'
  | 'admin-users'
  | 'admin-items'
  | 'admin-claims'
  | 'admin-analytics';

export const FIELD_LIMITS = {
  NAME_MAX: 120,
  ITEM_NAME_MAX: 140,
  DESCRIPTION_MAX: 2000,
  IDENTIFYING_MARKS_MAX: 1000,
  MESSAGE_MAX: 1000,
  HANDOVER_MAX: 160,
  IMAGE_URL_MAX: 1500,
  NOTES_MAX: 600,
} as const;
