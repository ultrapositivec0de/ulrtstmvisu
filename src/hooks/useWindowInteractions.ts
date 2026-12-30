import { useCallback, useEffect } from 'react';
import { usePerformanceStore } from '../store/performanceStore';
import { useUiOverlayStore } from '../store/uiOverlayStore';

export interface UseWindowInteractionsProps {
  performanceMode: boolean;
  hasLoadedRef?: React.MutableRefObject<boolean>;
  setShowNotificationList?: (show: boolean) => void;
}

export function useWindowInteractions({
  performanceMode,
  hasLoadedRef,
  setShowNotificationList,
}: UseWindowInteractionsProps) {
  const lowGpuMode = usePerformanceStore((s) => s.lowGpuMode);
  const reduceMotion = performanceMode || lowGpuMode;

  const showMobileToolsOpen = useUiOverlayStore((s) => s.showMobileToolsOpen);
  const setShowMobileToolsOpen = useUiOverlayStore((s) => s.setShowMobileToolsOpen);
  const showLangMenu = useUiOverlayStore((s) => s.showLangMenu);
  const setShowLangMenu = useUiOverlayStore((s) => s.setShowLangMenu);
  const showMobileTools1 = useUiOverlayStore((s) => s.showMobileTools1);
  const setShowMobileTools1 = useUiOverlayStore((s) => s.setShowMobileTools1);
  const showMobileTools2 = useUiOverlayStore((s) => s.showMobileTools2);
  const setShowMobileTools2 = useUiOverlayStore((s) => s.setShowMobileTools2);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest('.mobile-tools-container') &&
        !target.closest('.font-size-popover-container') &&
        !target.closest('.notification-container') &&
        !target.closest('.lang-menu-container') &&
        !target.closest('.widget-settings-container') &&
        !target.closest('.steem-widget-container')
      ) {
        useUiOverlayStore.getState().closeAllHeaderPopovers();
        if (setShowNotificationList) {
          setShowNotificationList(false);
        }
      }
    };

    if (showMobileTools1 || showMobileTools2 || showMobileToolsOpen || showLangMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMobileTools1, showMobileTools2, showMobileToolsOpen, showLangMenu, setShowNotificationList]);

  const saveLargeStorage = useCallback((key: string, val: string) => {
    if (!val && hasLoadedRef && !hasLoadedRef.current) {
      console.warn(`Prevented clearing ${key} during initial load window.`);
      return;
    }
    try {
      localStorage.setItem(key, val);
    } catch (e) {
      console.warn(`LocalStorage quota exceeded for ${key} (large document):`, e);
      try {
        sessionStorage.setItem(key, val);
      } catch (err) {
        console.warn('SessionStorage quota exceeded as well:', err);
      }
    }
  }, [hasLoadedRef]);

  const getMotionConfig = useCallback((custom?: { initial?: any; animate?: any; exit?: any }) => {
    if (reduceMotion) {
      return {
        initial: false,
        animate: custom?.animate || { opacity: 1, scale: 1, y: 0, x: 0 },
        exit: false as any,
        transition: { duration: 0 },
      };
    }
    return {
      initial: custom?.initial || { opacity: 0, y: 10, scale: 0.95 },
      animate: custom?.animate || { opacity: 1, y: 0, scale: 1 },
      exit: custom?.exit || { opacity: 0, y: 10, scale: 0.95 },
      transition: { duration: 0.15 },
    };
  }, [reduceMotion]);

  const getSidebarMotionConfig = useCallback(() => {
    if (reduceMotion) {
      return {
        initial: false,
        animate: { x: 0, opacity: 1 },
        exit: false as any,
        transition: { duration: 0 },
      };
    }
    return {
      initial: { x: -300, opacity: 0 },
      animate: { x: 0, opacity: 1 },
      exit: { x: -300, opacity: 0 },
      transition: { duration: 0.3 },
    };
  }, [reduceMotion]);

  return {
    showMobileToolsOpen,
    setShowMobileToolsOpen,
    showLangMenu,
    setShowLangMenu,
    showMobileTools1,
    setShowMobileTools1,
    showMobileTools2,
    setShowMobileTools2,
    saveLargeStorage,
    getMotionConfig,
    getSidebarMotionConfig,
  };
}
