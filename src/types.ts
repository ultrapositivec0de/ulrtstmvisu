export interface Draft {
  id: string;
  title: string;
  body: string;
  date: string;
  status?: 'working' | 'ready';
  tags?: string;
  editingPermlink?: string | null;
  editingOriginalTitle?: string;
}

export interface Template {
  id: string;
  name: string;
  content: string;
  title?: string;
  tags?: string;
  type?: 'post' | 'snippet';
}

export interface ImageItem {
  url: string;
  name: string;
  selected?: boolean;
  exif?: string;
  addedAt?: number;
}

export interface TagGroup {
  id: string;
  name: string;
  tags: string[];
}

export interface ReaderConfig {
  whiteList: string[];
  blackList: string[];
  fontSize: number;
  fontWeight: number;
  limitPerUser: number;
  daysLimit: number;
  tags: string[];
  contentWidth: number;
  excludeMuted?: boolean;
  autoLoadComments?: boolean;
  strictTagMode?: boolean;
  favoriteTags?: string[];
  onlyWhitelist?: boolean;
  autoShowInbox?: boolean;
  loadImages?: boolean;
  enableVoteLogging?: boolean;
  loadFeedWithoutTag?: boolean;
  rpcTimeoutSec?: number;
  rpcBatchSize?: number;
  curationLanguages?: string[];
  curationCommunityTag?: string;
  priorityAuthors?: string[];
  onlyPriorityAuthors?: boolean;
  autoLoadProfileOnTab?: boolean;
}

export interface SteemNotification {
  id: string;
  type: 'reply' | 'mention';
  author: string;
  permlink: string;
  parent_author?: string;
  parent_permlink?: string;
  body: string;
  timestamp: string;
  isRead: boolean;
}

export interface SteemPost {
  author: string;
  permlink: string;
  category: string;
  title: string;
  body: string;
  json_metadata: string;
  created: string;
  active_votes: any[];
  children: number;
  pending_payout_value?: string;
  reblogged_by?: string[];
  parent_author: string;
  parent_permlink: string;
  url?: string;
}

export type Language = 'uk' | 'en' | 'es' | 'ko' | string;

export type AuthType = 'KEYCHAIN' | 'VAULT';

export interface Beneficiary {
  account: string;
  weight: number;
}

export interface VaultAccount {
  username: string;
  ciphertext?: string;
  iv?: string;
}

export interface QueueItem {
  id: string;
  account?: string;
  title: string;
  body: string;
  tags: string;
  permlink?: string;
  beneficiaries?: Beneficiary[];
  rewardType?: 'SP' | '50' | '0';
  authType: AuthType;
  username: string;
  selectedVaultUser: string;
  scheduledAt?: number | null;
  scheduledTime?: string;
  scheduleReason?: 'manual' | 'rc_recovery';
  status: 'pending' | 'publishing' | 'published' | 'failed' | 'error';
  retryCount?: number;
  lastError?: string;
  error?: string;
  editingPermlink?: string | null;
  createdAt?: number;
  updatedAt?: number;
}
