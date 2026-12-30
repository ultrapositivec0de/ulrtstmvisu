import React from 'react';
import {
  Bold,
  Italic,
  Quote as QuoteIcon,
  Link as LinkIcon,
  Image as ImageIcon,
  Eye,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { ReplyBox } from '../ReplyBox';

interface ReaderFeedInlineReplyProps {
  post: SteemPost;
  showPreview: boolean;
  setShowPreview: (val: boolean) => void;
}

export const ReaderFeedInlineReply: React.FC<ReaderFeedInlineReplyProps> = ({
  post,
  showPreview,
  setShowPreview,
}) => {
  const { t } = useTranslation();
  const commentBody = useReaderStore((s) => s.commentBody);
  const setCommentBody = useReaderStore((s) => s.setCommentBody);
  const setCommentingPost = useReaderStore((s) => s.setCommentingPost);
  const loadImagesConfig = useReaderStore((s) => s.config.loadImages !== false);
  const isImageRevealed = useReaderStore((s) => s.revealedImages.has(post.permlink));
  const revealImage = useReaderStore((s) => s.revealImage);

  const { renderContent, handleLocalComment, onUploadImage } = useReaderActionsContext();

  const insertText = (before: string, after: string = '') => {
    const textarea = document.getElementById('inline-comment-editor') as HTMLTextAreaElement;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const replacement = before + selected + after;

    setCommentBody(text.substring(0, start) + replacement + text.substring(end));

    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(start + before.length, end + before.length);
      }
    }, 50);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="p-3 sm:p-5 bg-[var(--bg-card)] border-t border-[var(--border-color)] space-y-3 inline-reply-container"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-1 p-1 bg-[var(--bg-main)] rounded-lg border border-[var(--border-color)]">
          <button
            type="button"
            onClick={() => insertText('**', '**')}
            className="p-1.5 hover:surface-card-hover rounded text-muted-token hover:text-primary"
            title={t('bold')}
          >
            <Bold size={20} />
          </button>
          <button
            type="button"
            onClick={() => insertText('_', '_')}
            className="p-1.5 hover:surface-card-hover rounded text-muted-token hover:text-primary"
            title={t('italic')}
          >
            <Italic size={20} />
          </button>
          <button
            type="button"
            onClick={() => insertText('>', '')}
            className="p-1.5 hover:surface-card-hover rounded text-muted-token hover:text-primary"
            title={t('quote')}
          >
            <QuoteIcon size={20} />
          </button>
          <button
            type="button"
            onClick={() => insertText('[', '](url)')}
            className="p-1.5 hover:surface-card-hover rounded text-muted-token hover:text-primary"
            title={t('link')}
          >
            <LinkIcon size={20} />
          </button>
          <button
            type="button"
            onClick={() => insertText('![', '](url)')}
            className="p-1.5 hover:surface-card-hover rounded text-muted-token hover:text-primary"
            title={t('image')}
          >
            <ImageIcon size={20} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setShowPreview(!showPreview)}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold transition-all',
            showPreview ? 'bg-cyan-600 text-on-accent' : 'text-muted-token hover:text-primary',
          )}
        >
          <Eye size={18} /> Preview
        </button>
      </div>

      {showPreview ? (
        <>
          <div
            className="p-4 surface-main rounded-xl border border-token min-h-[150px] markdown-body min-w-0 max-w-full overflow-x-hidden"
            dangerouslySetInnerHTML={{
              __html: renderContent(commentBody, post.permlink),
            }}
          />
          {!loadImagesConfig && !isImageRevealed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                revealImage(post.permlink);
              }}
              className="mt-2 flex items-center gap-2 px-3 py-1.5 surface-card hover:surface-card-hover rounded-lg text-xs text-cyan-400 font-bold transition-all border border-cyan-500/10"
            >
              <ImageIcon size={18} /> {t('showCommentPhoto')}
            </button>
          )}
        </>
      ) : (
        <ReplyBox
          id="inline-comment-editor"
          draftKey={`post-comment-${post.permlink}`}
          value={commentBody}
          onChange={setCommentBody}
          onUploadImage={onUploadImage}
          placeholder={t('constructiveFeedbackPlaceholder')}
          onSend={async (body) => {
            await handleLocalComment(post.author, post.permlink, body);
            setCommentingPost(null);
            setCommentBody('');
            setShowPreview(false);
          }}
          onCancel={() => {
            setCommentingPost(null);
            setCommentBody('');
            setShowPreview(false);
          }}
        />
      )}
    </div>
  );
};
