import React from 'react';
import {
  X,
  UserCheck,
  MessageSquare,
  RefreshCw,
  Image as ImageIcon,
  ThumbsUp,
  Quote as QuoteIcon,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { ReaderConfig, SteemPost } from '../../../types';
import { ReplyBox } from '../ReplyBox';

interface ReaderInboxReplyCardProps {
  reply: SteemPost;
  currentUser?: string | null;
  respondedReplies: Record<string, string>;
  expandedReplies: Set<string>;
  setExpandedReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  setHiddenReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  renderContent: (body: string, permlink?: string) => string;
  onImageClick: (e: React.MouseEvent) => void;
  threads: Record<string, SteemPost[]>;
  loadingThreads: Set<string>;
  fetchThread: (author: string, permlink: string) => void;
  editingReply: { permlink: string; body: string } | null;
  setEditingReply: React.Dispatch<React.SetStateAction<{ permlink: string; body: string } | null>>;
  onUploadImage?: (file: File) => Promise<string>;
  handleLocalComment: (parentAuthor: string, parentPermlink: string, body: string, editPermlink?: string) => Promise<void>;
  config: ReaderConfig;
  revealedImages: Set<string>;
  setRevealedImages: React.Dispatch<React.SetStateAction<Set<string>>>;
  showMyReplies: Set<string>;
  setShowMyReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  handleLocalVote: (author: string, permlink: string, weight: number) => Promise<void>;
  voteWeight: number;
  replyingTo: SteemPost | null;
  setReplyingTo: React.Dispatch<React.SetStateAction<SteemPost | null>>;
  floatingCommentBody: string;
  setFloatingCommentBody: (b: string) => void;
  t: (key: any) => string;
}

export const ReaderInboxReplyCard: React.FC<ReaderInboxReplyCardProps> = ({
  reply,
  currentUser,
  respondedReplies,
  expandedReplies,
  setExpandedReplies,
  setHiddenReplies,
  renderContent,
  onImageClick,
  threads,
  loadingThreads,
  fetchThread,
  editingReply,
  setEditingReply,
  onUploadImage,
  handleLocalComment,
  config,
  revealedImages,
  setRevealedImages,
  showMyReplies,
  setShowMyReplies,
  handleLocalVote,
  voteWeight,
  replyingTo,
  setReplyingTo,
  floatingCommentBody,
  setFloatingCommentBody,
  t,
}) => {
  const myReply = respondedReplies[reply.permlink];
  const isReplyExpanded = expandedReplies.has(reply.permlink);
  const isLong = reply.body.length > 300;
  const displayBody =
    isLong && !isReplyExpanded
      ? reply.body.substring(0, 300) + '...'
      : reply.body;

  const [mountTimestamp] = React.useState(() => Date.now());
  const isVoted = reply.active_votes.some((v) => v.voter === currentUser);
  const isReplyingHere = replyingTo?.permlink === reply.permlink;

  return (
    <div
      id={`inbox-item-${reply.permlink}`}
      className="p-3 bg-[var(--bg-main)]/40 border border-subtle-token rounded-xl space-y-2 relative group/item"
    >
      <button
        onClick={() =>
          setHiddenReplies((prev) => new Set(prev).add(reply.permlink))
        }
        className="absolute top-2 right-2 p-1 text-muted-token hover:text-red-400 opacity-0 group-hover/item:opacity-100 transition-opacity"
        title={t('hideThisComment')}
      >
        <X size={14} />
      </button>

      <div className="flex items-center justify-between pr-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-cyan-400">
            @{reply.author}
          </span>
          {new Date(reply.created + 'Z').getTime() >
            mountTimestamp - 24 * 60 * 60 * 1000 && (
            <span className="text-[8px] bg-red-500/20 text-red-500 px-1.5 py-0.5 rounded-full font-bold uppercase animate-pulse">
              New
            </span>
          )}
          {myReply && (
            <span className="flex items-center gap-0.5 text-[8px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
              <UserCheck size={8} /> Replied
            </span>
          )}
        </div>
        <span className="text-[10px] text-muted-token">
          {new Date(reply.created + 'Z').toLocaleString()}
        </span>
      </div>

      <div className="space-y-2 min-w-0">
        <div
          onClick={onImageClick}
          className="text-xs markdown-body min-w-0 max-w-full overflow-x-hidden opacity-90 [&_img]:cursor-zoom-in [&_img]:max-w-full [&_img]:h-auto"
          dangerouslySetInnerHTML={{
            __html: renderContent(displayBody, reply.permlink),
          }}
        />

        {isLong && (
          <button
            onClick={() => {
              setExpandedReplies((prev) => {
                const next = new Set(prev);
                if (next.has(reply.permlink)) {
                  next.delete(reply.permlink);
                } else {
                  next.add(reply.permlink);
                }
                return next;
              });
            }}
            className="text-[10px] text-cyan-400 hover:underline block pt-1 font-semibold"
          >
            {isReplyExpanded ? t('showLess') : t('readFullComment')}
          </button>
        )}
      </div>

      <div className="pt-1 flex items-center gap-2">
        <button
          onClick={() => fetchThread(reply.author, reply.permlink)}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold"
        >
          <MessageSquare size={12} />
          {threads[reply.permlink]
            ? t('hideReplies')
            : t('showRepliesCount').replace('{count}', String(reply.children || 0))}
        </button>
        {loadingThreads.has(reply.permlink) && (
          <RefreshCw size={12} className="animate-spin text-cyan-400" />
        )}
      </div>

      {threads[reply.permlink] && (
        <div className="mt-2 pl-3 border-l-2 border-subtle-token space-y-2 bg-[var(--bg-sidebar)]/30 p-2 rounded-r-lg">
          {threads[reply.permlink].map((item) => (
            <div
              key={item.permlink}
              className="space-y-1 bg-[var(--bg-main)]/30 p-2 rounded border border-subtle-token"
            >
              <div className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-cyan-400">
                    @{item.author}
                  </span>
                  {item.author === currentUser && (
                    <div className="flex items-center gap-1 ml-2">
                      <button
                        onClick={() =>
                          setEditingReply({
                            permlink: item.permlink,
                            body: item.body,
                          })
                        }
                        className="text-[8px] text-yellow-500/70 hover:text-yellow-400 font-bold uppercase"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
                <span>
                  {new Date(item.created + 'Z').toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              {editingReply?.permlink === item.permlink ? (
                <div className="space-y-2 mt-1">
                  <ReplyBox
                    value={editingReply.body}
                    onChange={(txt) =>
                      setEditingReply((prev) =>
                        prev ? { ...prev, body: txt } : null
                      )
                    }
                    placeholder={t('editCommentPlaceholder')}
                    onUploadImage={onUploadImage}
                    onCancel={() => setEditingReply(null)}
                    onSend={async (body) => {
                      await handleLocalComment(
                        item.parent_author,
                        item.parent_permlink,
                        body,
                        editingReply.permlink
                      );
                      setEditingReply(null);
                      fetchThread(reply.author, reply.permlink);
                    }}
                  />
                </div>
              ) : (
                <>
                  <div
                    onClick={onImageClick}
                    className="markdown-body text-[10px] min-w-0 max-w-full overflow-x-hidden [&_img]:cursor-zoom-in [&_img]:max-w-full [&_img]:h-auto"
                    dangerouslySetInnerHTML={{
                      __html: renderContent(item.body, item.permlink),
                    }}
                  />
                  {config.loadImages === false &&
                    !revealedImages.has(item.permlink) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setRevealedImages((prev) =>
                            new Set(prev).add(item.permlink)
                          );
                        }}
                        className="flex items-center gap-1.5 mt-1 text-[9px] text-cyan-400 hover:text-cyan-300 font-bold"
                      >
                        <ImageIcon size={14} /> {t('showPhoto')}
                      </button>
                    )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {myReply && !threads[reply.permlink] && (
        <div className="surface-sidebar border-l-2 border-green-500/50 p-2 rounded-r-lg space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold text-green-400/60 uppercase">
              {t('yourReply')}
            </span>
            <button
              onClick={() =>
                setShowMyReplies((prev) => {
                  const next = new Set(prev);
                  if (next.has(reply.permlink)) next.delete(reply.permlink);
                  else next.add(reply.permlink);
                  return next;
                })
              }
              className="text-[9px] text-muted-token hover:text-primary underline"
            >
              {showMyReplies.has(reply.permlink) ? t('hide') : t('show')}
            </button>
          </div>
          {showMyReplies.has(reply.permlink) && (
            <div className="text-[11px] text-muted-token italic font-sans">
              {myReply}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() =>
            handleLocalVote(reply.author, reply.permlink, voteWeight)
          }
          className={cn(
            'flex items-center gap-1 text-[10px] transition-colors px-2 py-1 rounded hover:surface-card',
            isVoted
              ? 'text-cyan-400 font-bold'
              : 'text-muted-token hover:text-cyan-400'
          )}
        >
          <ThumbsUp
            size={14}
            className={cn(isVoted && 'fill-cyan-400/20')}
          />
          {isVoted ? 'Voted' : 'Upvote'}
        </button>
        <button
          onClick={() => {
            setReplyingTo(isReplyingHere ? null : reply);
            if (!isReplyingHere) {
              setFloatingCommentBody(
                `> ${reply.body.substring(0, 150)}${reply.body.length > 150 ? '...' : ''}\n\n`
              );
            }
          }}
          className={cn(
            'flex items-center gap-1 text-[10px] transition-colors px-2 py-1 rounded hover:surface-card',
            isReplyingHere
              ? 'text-green-400 font-bold bg-green-500/10'
              : 'text-muted-token hover:text-green-400'
          )}
        >
          <QuoteIcon size={14} />
          Quote & Reply
        </button>
        <button
          onClick={() => {
            setReplyingTo(isReplyingHere ? null : reply);
            if (!isReplyingHere) {
              setFloatingCommentBody('');
            }
          }}
          className={cn(
            'flex items-center gap-1 text-[10px] transition-colors px-2 py-1 rounded hover:surface-card',
            isReplyingHere
              ? 'text-green-400 font-bold bg-green-500/10'
              : 'text-muted-token hover:text-green-400'
          )}
        >
          <MessageSquare size={14} />
          Reply
        </button>
      </div>

      {isReplyingHere && (
        <ReplyBox
          id={`inbox-reply-textarea-${reply.permlink}`}
          draftKey={`inbox-reply-${reply.permlink}`}
          value={floatingCommentBody}
          onChange={setFloatingCommentBody}
          onUploadImage={onUploadImage}
          placeholder={`Reply to @${reply.author}`}
          onSend={async (body) => {
            await handleLocalComment(reply.author, reply.permlink, body);
            setReplyingTo(null);
            setFloatingCommentBody('');
          }}
          onCancel={() => {
            setReplyingTo(null);
            setFloatingCommentBody('');
          }}
        />
      )}
    </div>
  );
};
