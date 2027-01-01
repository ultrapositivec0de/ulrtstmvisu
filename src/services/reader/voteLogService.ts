export const STORAGE_KEY_VOTE_LOGS = 'steem_vote_logs';

export interface VoteLogEntry {
  author: string;
  permlink: string;
  weight: number;
  isComment: boolean;
  timestamp: string;
}

export function readVoteLogs(): VoteLogEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VOTE_LOGS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendVoteLog(entry: VoteLogEntry): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const logs = readVoteLogs();
    logs.push(entry);
    localStorage.setItem(STORAGE_KEY_VOTE_LOGS, JSON.stringify(logs));
  } catch (e) {
    console.error('Failed to log vote', e);
  }
}

export function clearVoteLogs(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_VOTE_LOGS);
  } catch {
    // ignore
  }
}
