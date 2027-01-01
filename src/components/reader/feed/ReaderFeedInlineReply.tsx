import React from 'react';
import { Image as ImageIcon } from 'lucide-react';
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

  const { renderContent, handleLocalComment, onUploadImage, interactionHook } =
    useReaderActionsContext();

  const handleChange = (val: string) => {
    setCommentBody(val);
    if (interactionHook?.setFloatingCommentBody) {
      interactionHook.setFloatingCommentBody(val);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="p-3 sm:p-5 bg-[var(--bg-card)] border-t border-[var(--border-color)] space-y-2.5 inline-reply-container"
    >
      <ReplyBox
        id="inline-comment-editor"
        draftKey={`post-comment-${post.permlink}`}
        value={commentBody}
        onChange={handleChange}
        onUploadImage={onUploadImage}
        autoQuoteText={interactionHook?.autoQuoteText || undefined}
        onClearAutoQuote={interactionHook?.clearAutoQuote}
        showPreview={showPreview}
        onTogglePreview={() => setShowPreview(!showPreview)}
        renderPreview={(body) => renderContent(body, post.permlink)}
        placeholder={t('constructiveFeedbackPlaceholder')}
        onSend={async (body) => {
          await handleLocalComment(post.author, post.permlink, body);
          setCommentingPost(null);
          handleChange('');
          interactionHook?.clearAutoQuote?.();
          setShowPreview(false);
        }}
        onCancel={() => {
          setCommentingPost(null);
          handleChange('');
          interactionHook?.clearAutoQuote?.();
          setShowPreview(false);
        }}
      />

      {showPreview && !loadImagesConfig && !isImageRevealed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            revealImage(post.permlink);
          }}
          className="mt-1 flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-main)] hover:bg-[var(--bg-card-hover)] rounded-lg text-xs text-[var(--accent-hex)] font-bold transition-all border border-[var(--border-color)] cursor-pointer"
        >
          <ImageIcon size={16} /> {t('showCommentPhoto')}
        </button>
      )}
    </div>
  );
};
