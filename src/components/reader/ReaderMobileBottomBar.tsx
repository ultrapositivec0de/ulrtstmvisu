import React from 'react';
import { Layout, Briefcase, Inbox, Sliders, Settings, User } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDeviceStore } from '../../store/deviceStore';
import { useReaderStore } from '../../store/readerStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';

export const ReaderMobileBottomBar: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, inboxHook: inbox, scrollToTop } = useReaderActionsContext();

  const viewMode = useReaderStore((s) => s.viewMode);
  const setViewMode = useReaderStore((s) => s.setViewMode);
  const showInbox = useReaderStore((s) => s.showInbox);
  const setShowInbox = useReaderStore((s) => s.setShowInbox);
  const showQuickPanel = useReaderStore((s) => s.showQuickPanel);
  const setShowQuickPanel = useReaderStore((s) => s.setShowQuickPanel);

  const showMobileBottomBar = useDeviceStore((s) => s.showMobileBottomBar);
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const isKeyboardOpen = useDeviceStore((s) => s.isKeyboardOpen);

  if (!showMobileBottomBar || !isMobileLayout) {
    return null;
  }

  const unreadCount = inbox.unreadRepliesCount;

  const handleFeedClick = () => {
    if (viewMode === 'feed') {
      scrollToTop();
    } else {
      setViewMode('feed');
    }
  };

  return (
    <nav
      className={cn(
        "fixed left-0 right-0 bg-[var(--bg-sidebar)]/95 backdrop-blur-md border-t border-token grid grid-cols-6 items-center px-0.5 z-[70] shadow-[0_-4px_20px_rgba(0,0,0,0.35)] transition-all duration-200",
        isKeyboardOpen
          ? "translate-y-full opacity-0 pointer-events-none"
          : "translate-y-0 opacity-100"
      )}
      style={{
        bottom: 0,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        height: 'calc(4rem + env(safe-area-inset-bottom, 0px))',
      }}
      aria-label={t('reader')}
    >
      {/* 1. Feed Tab */}
      <button
        type="button"
        onClick={handleFeedClick}
        className={cn(
          "flex flex-col items-center justify-center py-1 rounded-xl transition-all relative group",
          viewMode === 'feed'
            ? "text-cyan-400 font-bold"
            : "text-muted-token hover:text-primary"
        )}
        title={t('readerNavFeed')}
      >
        <Layout size={20} className={cn("transition-transform", viewMode === 'feed' && "scale-110 text-cyan-400")} />
        <span className="text-[10px] mt-0.5 tracking-tight font-medium">
          {t('readerNavFeed')}
        </span>
        {viewMode === 'feed' && (
          <span className="absolute bottom-0 w-6 h-0.5 bg-cyan-400 rounded-full" />
        )}
      </button>

      {/* 2. Curation Tab */}
      <button
        type="button"
        onClick={() => setViewMode('curation')}
        className={cn(
          "flex flex-col items-center justify-center py-1 rounded-xl transition-all relative group",
          viewMode === 'curation'
            ? "text-purple-400 font-bold"
            : "text-muted-token hover:text-primary"
        )}
        title={t('readerNavCuration')}
      >
        <Briefcase size={20} className={cn("transition-transform", viewMode === 'curation' && "scale-110 text-purple-400")} />
        <span className="text-[10px] mt-0.5 tracking-tight font-medium">
          {t('readerNavCuration')}
        </span>
        {viewMode === 'curation' && (
          <span className="absolute bottom-0 w-6 h-0.5 bg-purple-400 rounded-full" />
        )}
      </button>

      {/* 2.5 Profile Tab */}
      <button
        type="button"
        onClick={() => useReaderStore.getState().openProfile(currentUser || null)}
        className={cn(
          "flex flex-col items-center justify-center py-1 rounded-xl transition-all relative group",
          viewMode === 'profile'
            ? "text-emerald-400 font-bold"
            : "text-muted-token hover:text-primary"
        )}
        title={t('readerNavProfile')}
      >
        <User size={20} className={cn("transition-transform", viewMode === 'profile' && "scale-110 text-emerald-400")} />
        <span className="text-[10px] mt-0.5 tracking-tight font-medium truncate max-w-full px-0.5">
          {t('readerNavProfileShort')}
        </span>
        {viewMode === 'profile' && (
          <span className="absolute bottom-0 w-6 h-0.5 bg-emerald-400 rounded-full" />
        )}
      </button>

      {/* 3. Quick Controls Panel Toggle */}
      <button
        type="button"
        onClick={() => setShowQuickPanel((prev) => !prev)}
        className={cn(
          "flex flex-col items-center justify-center py-1 rounded-xl transition-all relative group",
          showQuickPanel
            ? "text-cyan-400 font-bold"
            : "text-muted-token hover:text-primary"
        )}
        title={t('mobileQuickControls')}
      >
        <Sliders size={20} className={cn("transition-transform", showQuickPanel && "scale-110 text-cyan-400")} />
        <span className="text-[10px] mt-0.5 tracking-tight font-medium">
          {t('mobileQuickControls')}
        </span>
        {showQuickPanel && (
          <span className="absolute bottom-0 w-6 h-0.5 bg-cyan-400 rounded-full" />
        )}
      </button>

      {/* 4. Inbox Toggle Button */}
      <button
        type="button"
        onClick={() => setShowInbox((prev) => !prev)}
        className={cn(
          "flex flex-col items-center justify-center py-1 rounded-xl transition-all relative group",
          showInbox
            ? "text-cyan-400 font-bold"
            : "text-muted-token hover:text-primary"
        )}
        title={t('readerNavInbox')}
      >
        <div className="relative">
          <Inbox size={20} className={cn("transition-transform", showInbox && "scale-110 text-cyan-400")} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.8)] rounded-full animate-pulse" />
          )}
        </div>
        <span className="text-[10px] mt-0.5 tracking-tight font-medium">
          {t('readerNavInbox')}
        </span>
        {showInbox && (
          <span className="absolute bottom-0 w-6 h-0.5 bg-cyan-400 rounded-full" />
        )}
      </button>

      {/* 5. Settings Tab */}
      <button
        type="button"
        onClick={() => setViewMode(viewMode === 'settings' ? 'feed' : 'settings')}
        className={cn(
          "flex flex-col items-center justify-center py-1 rounded-xl transition-all relative group",
          viewMode === 'settings'
            ? "text-cyan-400 font-bold"
            : "text-muted-token hover:text-primary"
        )}
        title={t('readerNavSettings')}
      >
        <Settings size={20} className={cn("transition-transform", viewMode === 'settings' && "scale-110 text-cyan-400")} />
        <span className="text-[10px] mt-0.5 tracking-tight font-medium">
          {t('readerNavSettings')}
        </span>
        {viewMode === 'settings' && (
          <span className="absolute bottom-0 w-6 h-0.5 bg-cyan-400 rounded-full" />
        )}
      </button>
    </nav>
  );
};
