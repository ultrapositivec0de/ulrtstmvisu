import React, { useEffect, useRef } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import { cn } from '../../lib/utils';
import { syncPerformanceClassesToRoot, usePerformanceStore } from '../../store/performanceStore';
import { useReaderProfileStore } from '../../store/readerProfileStore';
import { useReaderStore } from '../../store/readerStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { useDeviceStore } from '../../store/deviceStore';
import { useWorkspaceContext } from '../../hooks/useWorkspaceContext';
import { Header } from '../header/Header';
import { GlobalEditorStyles } from '../common/GlobalEditorStyles';
import { EditorScreen } from './EditorScreen';
import { ReaderScreen } from './ReaderScreen';
import { AppModalsHost } from '../modals/AppModalsHost';
import { ReadingRulerOverlay } from '../accessibility/ReadingRulerOverlay';
import { OnboardingTourOverlay } from '../onboarding/OnboardingTourOverlay';
import { InteractiveGuideOverlay } from '../onboarding/InteractiveGuideOverlay';

const loadDomAnimation = () => import('motion/react').then((res) => res.domAnimation);

export const AppWorkspaceHost: React.FC = () => {
  const { themeAndStyles, editorState, viewport, appUI } = useWorkspaceContext();
  const { visualStyle, neonTextColored, isDarkMode } = themeAndStyles;
  const { performanceMode } = editorState;
  const { isKeyboardOpen, vvHeight } = viewport;
  const { activeView } = appUI;

  const fixedBottomExceedsDvh = useDeviceStore((s) => s.fixedBottomExceedsDvh);
  const globalPerfMode = usePerformanceStore((s) => s.performanceMode);
  const lowGpuMode = usePerformanceStore((s) => s.lowGpuMode);
  const showAccountPrompt = useAuthSessionStore((s) => s.showAccountPrompt);
  const effectivePerf = performanceMode || globalPerfMode;
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    syncPerformanceClassesToRoot(globalPerfMode, lowGpuMode);
  }, [globalPerfMode, lowGpuMode]);

  useEffect(() => {
    void useReaderProfileStore.getState().hydrateFromDb();
    void useReaderStore.getState().hydratePinnedPostsFromDb();
  }, []);

  return (
    <LazyMotion features={loadDomAnimation} strict>
    <MotionConfig reducedMotion={(effectivePerf || lowGpuMode) ? 'always' : 'user'}>
      <div
        className={cn(
          'flex flex-col w-full h-full relative font-sans overflow-hidden transition-colors duration-500 selection:bg-[rgb(var(--accent-color)/0.3)]',
          visualStyle === 'neon'
            ? 'theme-neon bg-[var(--bg-main)] text-cyan-400'
            : isDarkMode
            ? 'bg-[var(--bg-main)] text-[var(--text-main)]'
            : 'theme-light bg-[var(--bg-main)] text-[var(--text-main)] border-[var(--border-color)]',
          effectivePerf && 'perf-mode',
          lowGpuMode && 'low-gpu-mode',
        )}
        style={{
          height: (isKeyboardOpen || fixedBottomExceedsDvh) && vvHeight ? `${vvHeight}px` : '100dvh',
        }}
      >
        <GlobalEditorStyles visualStyle={visualStyle} neonTextColored={neonTextColored} />

        <Header />

        <div ref={workspaceRef} className="flex flex-1 overflow-hidden relative">
          <ReaderScreen isVisible={activeView === 'reader'} />
          <EditorScreen isVisible={activeView === 'editor'} />
          <ReadingRulerOverlay containerRef={workspaceRef} />
        </div>

        <AppModalsHost />

        <InteractiveGuideOverlay isAccountPromptOpen={showAccountPrompt} />

        <OnboardingTourOverlay />
      </div>
    </MotionConfig>
    </LazyMotion>
  );
};
