import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, Trash2, ArrowRight, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface HeaderNotificationsPopoverProps {
  notifEnabled: boolean;
  setNotifEnabled: (enabled: boolean) => void;
  visibleNotifications: any[];
  showNotificationList: boolean;
  setShowNotificationList: (show: boolean) => void;
  markAllAsRead: () => void;
  setActiveView: (view: any) => void;
  setTargetReaderPost: (post: any) => void;
  setShowMobileToolsOpen: (open: boolean) => void;
  setShowMobileTools1: (open: boolean) => void;
  setShowMobileTools2: (open: boolean) => void;
  setShowLangMenu: (show: boolean) => void;
  getMotionConfig: () => any;
  t: (key: any) => string;
}

export const HeaderNotificationsPopover: React.FC<HeaderNotificationsPopoverProps> = ({
  notifEnabled,
  setNotifEnabled,
  visibleNotifications,
  showNotificationList,
  setShowNotificationList,
  markAllAsRead,
  setActiveView,
  setTargetReaderPost,
  setShowMobileToolsOpen,
  setShowMobileTools1,
  setShowMobileTools2,
  setShowLangMenu,
  getMotionConfig,
  t
}) => {
  const unreadCount = visibleNotifications.filter(n => !n.isRead).length;

  return (
    <div className="relative notification-container shrink-0">
      <button
        id="notification-bell-btn"
        onClick={(e) => {
          e.stopPropagation();
          const nextState = !showNotificationList;
          setShowNotificationList(nextState);
          if (nextState) {
            setShowMobileToolsOpen(false);
            setShowMobileTools1(false);
            setShowMobileTools2(false);
            setShowLangMenu(false);
          }
        }}
        className={cn(
          "size-8 sm:size-9 flex items-center justify-center rounded-xl transition-all relative",
          notifEnabled ? "bg-[rgb(var(--accent-color)/0.1)] text-[rgb(var(--accent-color))]" : "text-muted-token hover:text-primary"
        )}
      >
        <Bell className={cn("shrink-0", unreadCount > 0 ? "animate-swing" : "")} style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full border border-[var(--bg-main)] flex items-center justify-center animate-pulse z-10 text-[7px] text-on-accent font-black bg-[rgb(var(--accent-color))]">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {showNotificationList && (
          <motion.div
            key="header-notification-panel"
            {...getMotionConfig()}
            className="fixed top-14 left-2 right-2 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:origin-top-right sm:mt-2 sm:w-80 max-w-[calc(100vw-1rem)] sm:max-w-sm mx-auto bg-[var(--modal-bg)] border border-[var(--border-color)] rounded-2xl shadow-2xl z-[100] overflow-hidden"
          >
            <div className="p-4 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-card)]">
              <div className="flex flex-col">
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-token">{t('headerNotifTitle')}</h3>
                <span className="text-[9px] text-muted-token font-bold">{unreadCount} {t('headerNotifNewSuffix')}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setNotifEnabled(!notifEnabled)} className={cn("w-7 h-4 rounded-full relative transition-colors", notifEnabled ? "bg-[rgb(var(--accent-color))]" : "surface-card-hover")}>
                  <div className={cn("absolute top-0.5 size-3 bg-[var(--switch-thumb)] rounded-full transition-all", notifEnabled ? "left-3.5" : "left-0.5")} />
                </button>
                <button onClick={() => markAllAsRead()} className="p-1 text-muted-token hover:text-primary" title={t('headerNotifClearTitle')}><Trash2 size={16} /></button>
                <button onClick={() => setShowNotificationList(false)} className="p-1 text-muted-token hover:text-primary"><X size={18} /></button>
              </div>
            </div>
            <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
              {visibleNotifications.length === 0 ? (
                <div className="p-8 text-center text-muted-token text-[10px] uppercase font-black">{t('headerNotifEmpty')}</div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {visibleNotifications.map((n, idx) => (
                    <div key={`notif-${n.id || idx}-${idx}`} className={cn("p-3 hover:bg-[var(--bg-card)]/30 transition-colors", !n.isRead && "bg-lime-400/5")}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-black text-primary">@{n.author}</span>
                        {!n.isRead && <div className="w-1.5 h-1.5 bg-lime-400 rounded-full ml-auto" />}
                      </div>
                      <p className="text-[10px] text-muted-token italic line-clamp-1 mb-1">{n.body}</p>
                      <button
                        onClick={() => {
                          setActiveView('reader');
                          setShowNotificationList(false);
                          setTargetReaderPost({
                            author: n.parent_author || n.author,
                            permlink: n.parent_permlink || n.permlink,
                            commentAuthor: n.author,
                            commentPermlink: n.permlink
                          });
                        }}
                        className="text-[9px] font-black text-cyan-400 hover:underline flex items-center gap-1"
                      >
                        {t('headerNotifViewBtn')} <ArrowRight size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
