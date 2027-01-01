import { describe, it, expect } from 'vitest';
import { SteemPost } from '../types';
import {
  buildAncestorChain,
  buildDiscussionChildrenMap,
  extractPlainExcerpt,
  getReplyRootKey,
  normalizeDiscussionResponse,
  stripDuplicateRootFromReplies,
} from '../utils/reader/inboxTree';

function makePost(overrides: Partial<SteemPost> & { author: string; permlink: string }): SteemPost {
  return {
    category: 'test',
    title: '',
    body: 'Hello',
    json_metadata: '{}',
    created: '2026-01-01T10:00:00',
    active_votes: [],
    children: 0,
    parent_author: '',
    parent_permlink: '',
    ...overrides,
  };
}

describe('Stage 5: Inbox Thread Tree & Context Utilities', () => {
  it('strips parent self-duplicate and duplicate replies in fetchThread output', () => {
    const parent = makePost({ author: 'alice', permlink: 're-root-1', body: 'Parent' });
    const child1 = makePost({ author: 'bob', permlink: 're-alice-1', parent_author: 'alice', parent_permlink: 're-root-1' });
    const childDup = makePost({ author: 'bob', permlink: 're-alice-1', parent_author: 'alice', parent_permlink: 're-root-1' });
    const child2 = makePost({ author: 'carol', permlink: 're-alice-2', parent_author: 'alice', parent_permlink: 're-root-1' });

    const cleaned = stripDuplicateRootFromReplies('alice', 're-root-1', [parent, child1, childDup, child2]);
    expect(cleaned.map((c) => `${c.author}/${c.permlink}`)).toEqual([
      'bob/re-alice-1',
      'carol/re-alice-2',
    ]);
  });

  it('groups replies by root_author/root_permlink across deep nesting', () => {
    const rootPost = makePost({ author: 'rootuser', permlink: 'main-post', title: 'Main Post' });
    const c1 = makePost({ author: 'u1', permlink: 'c1', parent_author: 'rootuser', parent_permlink: 'main-post' });
    const c2 = makePost({ author: 'u2', permlink: 'c2', parent_author: 'u1', parent_permlink: 'c1' });
    const c3 = makePost({ author: 'u3', permlink: 'c3', parent_author: 'u2', parent_permlink: 'c2' });
    const contextMap: Record<string, SteemPost> = {
      'rootuser/main-post': rootPost,
      'u1/c1': c1,
      'u2/c2': c2,
    };

    expect(getReplyRootKey(c3, contextMap).rootKey).toBe('rootuser/main-post');
    expect(getReplyRootKey(c1, contextMap).rootKey).toBe('rootuser/main-post');
  });

  it('builds full ancestor chains beyond depth 4 without artificial truncation and guards cycles', () => {
    const nodes: Record<string, SteemPost> = {};
    nodes['a/p0'] = makePost({ author: 'a', permlink: 'p0', title: 'Root Post', body: 'Root body' });
    for (let i = 1; i <= 6; i++) {
      nodes[`a/p${i}`] = makePost({
        author: 'a',
        permlink: `p${i}`,
        parent_author: 'a',
        parent_permlink: `p${i - 1}`,
        body: `Reply level ${i}`,
      });
    }

    const chain = buildAncestorChain('a', 'p6', {}, nodes);
    expect(chain.length).toBe(7);
    expect(chain[0].permlink).toBe('p0');
    expect(chain[6].permlink).toBe('p6');

    // Cycle safety check
    const cyclic: Record<string, SteemPost> = {
      'x/1': makePost({ author: 'x', permlink: '1', parent_author: 'x', parent_permlink: '2' }),
      'x/2': makePost({ author: 'x', permlink: '2', parent_author: 'x', parent_permlink: '1' }),
    };
    expect(buildAncestorChain('x', '1', cyclic).length).toBe(2);
  });

  it('normalizes bridge.get_discussion and indexes children chronologically per parent', () => {
    const raw = {
      'alice/post': makePost({ author: 'alice', permlink: 'post', title: 'Root' }),
      'bob/r2': makePost({ author: 'bob', permlink: 'r2', parent_author: 'alice', parent_permlink: 'post', created: '2026-01-01T12:00:00' }),
      'carol/r1': makePost({ author: 'carol', permlink: 'r1', parent_author: 'alice', parent_permlink: 'post', created: '2026-01-01T11:00:00' }),
      'dave/sub': makePost({ author: 'dave', permlink: 'sub', parent_author: 'carol', parent_permlink: 'r1', created: '2026-01-01T11:30:00' }),
    };

    const normalized = normalizeDiscussionResponse(raw);
    const byParent = buildDiscussionChildrenMap(normalized);

    expect(byParent['alice/post'].map((n) => n.permlink)).toEqual(['r1', 'r2']);
    expect(byParent['carol/r1'].map((n) => n.permlink)).toEqual(['sub']);
  });

  it('extracts clean plain-text excerpts for direct parent quotes', () => {
    const md = '## Heading\n**Bold** [link text](https://example.com) ![img](https://x/y.png)\n> quote line';
    const excerpt = extractPlainExcerpt(md, 100);
    expect(excerpt).toBe('Heading Bold link text quote line');
  });
});
