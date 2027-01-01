import React from 'react';
import {
  Quote as QuoteIcon,
  MessageSquare,
  X,
  ChevronLeft,
  ChevronRight,
  AlignJustify,
} from 'lucide-react';
import { m, AnimatePresence } from 'motion/react';
import { ReplyBox } from './ReplyBox';
import { useReaderStore } from '../../store/readerStore';
import { useDeviceStore } from '../../store/deviceStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';

export const ReaderQuoteTooltip: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const {
    interactionHook: interaction,
    renderContent,
    handleLocalComment,
    onUploadImage,
  } = useReaderActionsContext();

  const commentingPost = useReaderStore((s) => s.commentingPost);
  const setCommentingPost = useReaderStore((s) => s.setCommentingPost);
  const setCommentBody = useReaderStore((s) => s.setCommentBody);

  const viewportHeight = useDeviceStore((s) => s.viewportHeight);
  const keyboardOffset = useDeviceStore((s) => s.keyboardOffset);
  const browserBottomInset = useDeviceStore((s) => s.browserBottomInset);
  const showMobileBottomBar = useDeviceStore((s) => s.showMobileBottomBar);
  const isKeyboardOpen = useDeviceStore((s) => s.isKeyboardOpen);

  const {
    selectedText,
    quotePosition,
    tooltipRef,
    tooltipOffset,
    handleQuote,
    showPreview,
    setShowPreview,
    floatingCommentBody,
    setFloatingCommentBody,
    autoQuoteText,
    clearAutoQuote,
    isMobilePortrait,
    isMobileComposerOpen,
    openMobileComposerWithQuote,
    openedByUserTap,
    expandDomSelection,
    closeSelectionComposer,
  } = interaction;

  const isVisible = Boolean(quotePosition || isMobileComposerOpen);
  const bottomBarOffset = showMobileBottomBar && !isKeyboardOpen ? 64 : 0;
  const mobileBottomPx = Math.max(0, keyboardOffset + browserBottomInset + bottomBarOffset);
  const maxSheetHeight = Math.max(220, Math.min(Math.round(viewportHeight * 0.72), 540));

  const handleCloseAll = () => {
    closeSelectionComposer();
    setCommentingPost(null);
  };

  const handleBodyChange = (next: string) => {
    setFloatingCommentBody(next);
    if (commentingPost) {
      setCommentBody(next);
    }
  };

  return (
    <AnimatePresence>
      {isVisible && isMobilePortrait && (
        !isMobileComposerOpen ? (
          <m.div
            key="reader-mobile-selection-bar"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18 }}
            style={{ bottom: `${mobileBottomPx}px` }}
            className="mobile-selection-bar fixed left-2 right-2 z-[9999] mb-2 bg-[var(--modal-bg)] border border-[var(--border-color)] rounded-2xl p-2 shadow-2xl pointer-events-auto"
          >
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => expandDomSelection('backward', 'word')}
                className="inline-flex items-center gap-0.5 px-2.5 min-h-[40px] rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-[11px] font-medium text-[var(--text-main)] shrink-0 cursor-pointer active:scale-95"
                title={t('extendWordBack')}
                aria-label={t('extendWordBack')}
              >
                <ChevronLeft size={15} />
                <span>{t('selWord')}</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => expandDomSelection('forward', 'word')}
                className="inline-flex items-center gap-0.5 px-2.5 min-h-[40px] rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-[11px] font-medium text-[var(--text-main)] shrink-0 cursor-pointer active:scale-95"
                title={t('extendWordForward')}
                aria-label={t('extendWordForward')}
              >
                <span>{t('selWord')}</span>
                <ChevronRight size={15} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => expandDomSelection('forward', 'paragraph')}
                className="inline-flex items-center gap-1 px-2.5 min-h-[40px] rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-[11px] font-medium text-[var(--text-main)] shrink-0 cursor-pointer active:scale-95"
                title={t('selParagraph')}
                aria-label={t('selParagraph')}
              >
                <AlignJustify size={14} />
                <span>{t('selParagraph')}</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={openMobileComposerWithQuote}
                className="ml-auto inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl btn-primary text-xs font-bold shrink-0 shadow-sm cursor-pointer active:scale-95"
              >
                <QuoteIcon size={15} />
                <span>{t('quoteInReply')}</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleCloseAll}
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-main)] shrink-0 cursor-pointer"
                aria-label={t('cancel')}
              >
                <X size={18} />
              </button>
            </div>
          </m.div>
        ) : (
          <m.div
            key="reader-mobile-docked-composer"
            ref={tooltipRef}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: 'spring', damping: 24, stiffness: 320 }}
            style={{
              bottom: `${mobileBottomPx}px`,
              maxHeight: `${maxSheetHeight}px`,
            }}
            className="floating-reply-tooltip fixed left-0 right-0 z-[9999] bg-[var(--modal-bg)] border-t border-[var(--border-color)] rounded-t-2xl p-3 shadow-2xl pointer-events-auto flex flex-col gap-2 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare size={15} className="text-[var(--accent-hex)] shrink-0" />
                <span className="text-xs font-bold text-[var(--text-main)] truncate">
                  {t('toUser')} @{commentingPost?.author}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {selectedText && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleQuote}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--accent-hex)] cursor-pointer"
                    title={t('appendSelectionQuote')}
                  >
                    <QuoteIcon size={13} />
                    <span>{t('appendSelectionQuote')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleCloseAll}
                  className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-main)] cursor-pointer"
                  aria-label={t('cancel')}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar min-h-0">
              <ReplyBox
                id="floating-reply-textarea"
                draftKey={`floating-${commentingPost?.author}-${commentingPost?.permlink}`}
                value={floatingCommentBody}
                onChange={handleBodyChange}
                autoFocus={openedByUserTap}
                autoQuoteText={autoQuoteText}
                onClearAutoQuote={clearAutoQuote}
                showPreview={showPreview}
                onTogglePreview={() => setShowPreview(!showPreview)}
                renderPreview={(body) => renderContent(body, commentingPost?.permlink)}
                onSend={async (body) => {
                  if (commentingPost) {
                    await handleLocalComment(
                      commentingPost.author,
                      commentingPost.permlink,
                      body,
                    );
                    handleBodyChange('');
                    handleCloseAll();
                  }
                }}
                onCancel={() => {
                  handleBodyChange('');
                  handleCloseAll();
                }}
                onUploadImage={onUploadImage}
                placeholder={`${t('quickReplyTo')} @${commentingPost?.author}`}
              />
            </div>
          </m.div>
        )
      )}

      {isVisible && !isMobilePortrait && quotePosition && (
        <m.div
          key="reader-quote-tooltip"
          ref={tooltipRef}
          initial={{ opacity: 0, scale: 0.94, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 8 }}
          transition={{ type: 'spring', damping: 22, stiffness: 320 }}
          className="fixed z-[9999] flex flex-col gap-2 floating-reply-tooltip pointer-events-auto max-h-[82vh] w-[calc(100vw-24px)] sm:w-[520px]"
          style={{
            left: quotePosition.x + tooltipOffset.x,
            top: quotePosition.y + tooltipOffset.y,
            transform: 'translateX(-50%) translateY(-100%)',
            marginTop: '-10px',
          }}
        >
          <div className="bg-[var(--modal-bg)] border border-[var(--border-color)] rounded-2xl p-3 sm:p-4 shadow-2xl space-y-2.5 flex flex-col overflow-hidden max-h-[68vh]">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-hex)] shrink-0">
                  <MessageSquare size={15} />
                  <span>{t('toUser')} @{commentingPost?.author}</span>
                </span>
                {selectedText && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleQuote}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent-hex)]/50 transition-colors cursor-pointer"
                    title={t('appendSelectionQuote')}
                  >
                    <QuoteIcon size={13} className="text-[var(--accent-hex)]" />
                    <span>{t('appendSelectionQuote')}</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleCloseAll}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-main)] transition-colors cursor-pointer"
                aria-label={t('cancel')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-0.5 max-h-[56vh]">
              <ReplyBox
                id="floating-reply-textarea"
                draftKey={`floating-${commentingPost?.author}-${commentingPost?.permlink}`}
                value={floatingCommentBody}
                onChange={handleBodyChange}
                autoFocus={true}
                autoQuoteText={autoQuoteText}
                onClearAutoQuote={clearAutoQuote}
                showPreview={showPreview}
                onTogglePreview={() => setShowPreview(!showPreview)}
                renderPreview={(body) => renderContent(body, commentingPost?.permlink)}
                onSend={async (body) => {
                  if (commentingPost) {
                    await handleLocalComment(
                      commentingPost.author,
                      commentingPost.permlink,
                      body,
                    );
                    handleBodyChange('');
                    handleCloseAll();
                  }
                }}
                onCancel={() => {
                  handleBodyChange('');
                  handleCloseAll();
                }}
                onUploadImage={onUploadImage}
                placeholder={`${t('quickReplyTo')} @${commentingPost?.author}`}
              />
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
});
