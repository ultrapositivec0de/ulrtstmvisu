import type { MutableRefObject } from 'react';
import { SteemPost, ReaderConfig } from '../../types';
import { callWithFallback } from '../../lib/steem';
import {
  ReaderTagCacheBucket,
  ReaderTagCacheCursor,
  normalizeCacheTagKey,
} from '../../services/readerCacheDb';
import { postMatchesTag } from './readerFeedUtils';

export interface FetchTagBatchesParams {
  tag: string;
  targetValidAdd: number;
  maxBatches: number;
  requestId: number;
  currentConfig: ReaderConfig;
  currentMuted: string[];
  resetCursor: boolean;
  tagBucketsMap: Record<string, ReaderTagCacheBucket>;
  fetchRequestIdRef: MutableRefObject<number>;
  persistBucket: (bucket: ReaderTagCacheBucket) => void;
}

export async function fetchTagBatchesFromRpc({
  tag,
  targetValidAdd,
  maxBatches,
  requestId,
  currentConfig,
  currentMuted,
  resetCursor,
  tagBucketsMap,
  fetchRequestIdRef,
  persistBucket,
}: FetchTagBatchesParams): Promise<ReaderTagCacheBucket | null> {
  const key = normalizeCacheTagKey(tag);
  const rpcTag = key === '__all__' ? '' : key;
  const batchLimit = Math.min(100, Math.max(10, currentConfig.rpcBatchSize || 25));
  const timeoutMs = (currentConfig.rpcTimeoutSec || 30) * 1000;

  const prevBucket = !resetCursor ? tagBucketsMap[key] : undefined;
  const cursor: ReaderTagCacheCursor = prevBucket
    ? { ...prevBucket.cursor }
    : { startAuthor: '', startPermlink: '', exhausted: false };

  const bucketPostMap = new Map<string, SteemPost>();
  if (prevBucket && !resetCursor) {
    for (const p of prevBucket.posts) {
      bucketPostMap.set(`${p.author}/${p.permlink}`, p);
    }
  }

  const limitTime = Date.now() - currentConfig.daysLimit * 24 * 60 * 60 * 1000;
  let validAdded = 0;

  for (let b = 0; b < maxBatches; b++) {
    if (fetchRequestIdRef.current !== requestId) return null;
    if (cursor.exhausted) break;

    const query: { tag: string; limit: number; start_author?: string; start_permlink?: string } = {
      tag: rpcTag,
      limit: batchLimit,
    };
    if (cursor.startAuthor && cursor.startPermlink) {
      query.start_author = cursor.startAuthor;
      query.start_permlink = cursor.startPermlink;
    }

    const batch: SteemPost[] = await callWithFallback(
      'condenser_api.get_discussions_by_created',
      [query],
      timeoutMs,
      { preferActiveNode: true },
    );

    if (fetchRequestIdRef.current !== requestId) return null;
    if (!batch || batch.length === 0) {
      cursor.exhausted = true;
      break;
    }

    const isContinuation = Boolean(cursor.startAuthor);
    if (isContinuation && batch.length <= 1) {
      cursor.exhausted = true;
      break;
    }

    const items = isContinuation ? batch.slice(1) : batch;
    const lastPost = batch[batch.length - 1];
    cursor.startAuthor = lastPost.author;
    cursor.startPermlink = lastPost.permlink;

    const lastCreatedMs = new Date(lastPost.created + 'Z').getTime();
    if (Number.isFinite(lastCreatedMs) && lastCreatedMs < limitTime) {
      cursor.exhausted = true;
    }

    for (const post of items) {
      if (rpcTag !== '' && !postMatchesTag(post, rpcTag)) continue;
      const postKey = `${post.author}/${post.permlink}`;
      if (!bucketPostMap.has(postKey)) bucketPostMap.set(postKey, post);

      const createdMs = new Date(post.created + 'Z').getTime();
      if (
        (!Number.isFinite(createdMs) || createdMs >= limitTime) &&
        !currentConfig.blackList.includes(post.author) &&
        !(currentConfig.excludeMuted && currentMuted.includes(post.author)) &&
        !(currentConfig.onlyWhitelist && !currentConfig.whiteList.includes(post.author))
      ) {
        validAdded++;
      }
    }

    if (validAdded >= targetValidAdd || batch.length < batchLimit) {
      if (batch.length < batchLimit) cursor.exhausted = true;
      break;
    }
  }

  const nextBucket: ReaderTagCacheBucket = {
    tag: key,
    posts: Array.from(bucketPostMap.values()),
    cursor,
    daysLimit: Math.max(prevBucket?.daysLimit || 0, currentConfig.daysLimit),
    fetchedAt: Date.now(),
  };
  persistBucket(nextBucket);
  return nextBucket;
}
