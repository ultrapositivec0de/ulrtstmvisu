import { useRef, useCallback, useEffect } from 'react';
import {
  DEFAULT_FLOAT_TOOLS,
  STORAGE_KEY_FLOAT_CONFIG,
  useUiOverlayStore,
} from '../store/uiOverlayStore';

export { STORAGE_KEY_FLOAT_CONFIG, DEFAULT_FLOAT_TOOLS };

interface UseFloatingWidgetStateProps {
  isKeyboardOpen?: boolean;
  isWidgetMenuOpen?: boolean;
}

/**
 * Thin compatibility facade backed by `useUiOverlayStore`.
 */
export function useFloatingWidgetState({
  isKeyboardOpen = false,
  isWidgetMenuOpen = false,
}: UseFloatingWidgetStateProps = {}) {
  const widgetRef = useRef<HTMLDivElement>(null);
  const lastKeyboardToggleTimeRef = useRef<number>(0);

  const widgetPos = useUiOverlayStore((s) => s.widgetPos);
  const setWidgetPos = useUiOverlayStore((s) => s.setWidgetPos);
  const isWidgetVisible = useUiOverlayStore((s) => s.isWidgetVisible);
  const setIsWidgetVisible = useUiOverlayStore((s) => s.setIsWidgetVisible);
  const floatingPos = useUiOverlayStore((s) => s.floatingPos);
  const setFloatingPos = useUiOverlayStore((s) => s.setFloatingPos);
  const widgetOpacity = useUiOverlayStore((s) => s.widgetOpacity);
  const setWidgetOpacity = useUiOverlayStore((s) => s.setWidgetOpacity);
  const widgetNoBorder = useUiOverlayStore((s) => s.widgetNoBorder);
  const setWidgetNoBorder = useUiOverlayStore((s) => s.setWidgetNoBorder);
  const enabledTools = useUiOverlayStore((s) => s.enabledTools);
  const setEnabledTools = useUiOverlayStore((s) => s.setEnabledTools);
  const menuDirection = useUiOverlayStore((s) => s.menuDirection);
  const setMenuDirection = useUiOverlayStore((s) => s.setMenuDirection);
  const lockedToolsWidth = useUiOverlayStore((s) => s.lockedToolsWidth);
  const setLockedToolsWidth = useUiOverlayStore((s) => s.setLockedToolsWidth);
  const toggleTool = useUiOverlayStore((s) => s.toggleTool);
  const moveTool = useUiOverlayStore((s) => s.moveTool);

  useEffect(() => {
    lastKeyboardToggleTimeRef.current = Date.now();
  }, [isKeyboardOpen]);

  useEffect(() => {
    if (isWidgetMenuOpen && widgetRef.current) {
      const rect = widgetRef.current.getBoundingClientRect();
      useUiOverlayStore.getState().setMenuDirection(rect.top < 350 ? 'down' : 'up');
    }
  }, [isWidgetMenuOpen]);

  const showWidget = useCallback((x: number, y: number) => {
    const state = useUiOverlayStore.getState();
    if (state.widgetPos === 'hidden') return;
    if (state.widgetPos !== 'floating') {
      if (!state.isWidgetVisible) state.setIsWidgetVisible(true);
      return;
    }
    state.setFloatingPos({ x, y });
    if (!state.isWidgetVisible) state.setIsWidgetVisible(true);
  }, []);

  const handleWidgetAction = useCallback(
    (actionFn: (e?: React.MouseEvent) => void, e?: React.MouseEvent) => {
      if (Date.now() - lastKeyboardToggleTimeRef.current < 250) {
        return;
      }
      actionFn(e);
    },
    [],
  );

  return {
    widgetRef,
    widgetPos,
    setWidgetPos,
    isWidgetVisible,
    setIsWidgetVisible,
    floatingPos,
    setFloatingPos,
    widgetOpacity,
    setWidgetOpacity,
    widgetNoBorder,
    setWidgetNoBorder,
    enabledTools,
    setEnabledTools,
    menuDirection,
    setMenuDirection,
    lockedToolsWidth,
    setLockedToolsWidth,
    showWidget,
    handleWidgetAction,
    toggleTool,
    moveTool,
  };
}
