import { create } from 'zustand';

const ONBOARDING_STORAGE_KEY = 'steem_onboarding_state_v1';

export type GuideInteractionMode = 'inspect' | 'hybrid';

interface PersistedOnboardingState {
  hasCompletedTour: boolean;
  hasSkippedTour: boolean;
  showSteemSyntaxHints: boolean;
  isInteractiveGuideEnabled: boolean;
  guideInteractionMode: GuideInteractionMode;
}

function loadPersistedOnboarding(): PersistedOnboardingState {
  const defaults: PersistedOnboardingState = {
    hasCompletedTour: false,
    hasSkippedTour: false,
    showSteemSyntaxHints: false,
    isInteractiveGuideEnabled: false,
    guideInteractionMode: 'inspect',
  };
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      hasCompletedTour: Boolean(parsed?.hasCompletedTour),
      hasSkippedTour: Boolean(parsed?.hasSkippedTour),
      showSteemSyntaxHints:
        typeof parsed?.showSteemSyntaxHints === 'boolean' ? parsed.showSteemSyntaxHints : false,
      isInteractiveGuideEnabled:
        typeof parsed?.isInteractiveGuideEnabled === 'boolean'
          ? parsed.isInteractiveGuideEnabled
          : false,
      guideInteractionMode:
        parsed?.guideInteractionMode === 'hybrid' ? 'hybrid' : 'inspect',
    };
  } catch {
    return defaults;
  }
}

function savePersistedOnboarding(state: PersistedOnboardingState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function pickPersisted(state: PersistedOnboardingState): PersistedOnboardingState {
  return {
    hasCompletedTour: state.hasCompletedTour,
    hasSkippedTour: state.hasSkippedTour,
    showSteemSyntaxHints: state.showSteemSyntaxHints,
    isInteractiveGuideEnabled: state.isInteractiveGuideEnabled,
    guideInteractionMode: state.guideInteractionMode,
  };
}

export interface OnboardingStoreState extends PersistedOnboardingState {
  isTourActive: boolean;
  currentStepIndex: number;
  startTour: () => void;
  maybeAutoStartTour: () => boolean;
  nextStep: (totalSteps: number) => void;
  prevStep: () => void;
  setStepIndex: (idx: number) => void;
  skipTour: () => void;
  completeTour: () => void;
  setShowSteemSyntaxHints: (show: boolean) => void;
  setInteractiveGuideEnabled: (enabled: boolean) => void;
  toggleInteractiveGuide: () => void;
  setGuideInteractionMode: (mode: GuideInteractionMode) => void;
}

const initialPersisted = loadPersistedOnboarding();

export const useOnboardingStore = create<OnboardingStoreState>((set, get) => ({
  ...initialPersisted,
  isTourActive: false,
  currentStepIndex: 0,

  startTour: () => {
    set({
      isTourActive: true,
      currentStepIndex: 0,
    });
  },

  // Onboarding is strictly opt-in and never auto-starts over startup workspace
  maybeAutoStartTour: () => {
    return false;
  },

  nextStep: (totalSteps: number) => {
    const { currentStepIndex } = get();
    if (currentStepIndex + 1 >= totalSteps) {
      const persisted = {
        ...pickPersisted(get()),
        hasCompletedTour: true,
      };
      savePersistedOnboarding(persisted);
      set({
        ...persisted,
        isTourActive: false,
        currentStepIndex: 0,
      });
      return;
    }
    set({ currentStepIndex: currentStepIndex + 1 });
  },

  prevStep: () => {
    set((s) => ({
      currentStepIndex: Math.max(0, s.currentStepIndex - 1),
    }));
  },

  setStepIndex: (idx: number) => {
    set({ currentStepIndex: Math.max(0, idx) });
  },

  skipTour: () => {
    const persisted = {
      ...pickPersisted(get()),
      hasSkippedTour: true,
    };
    savePersistedOnboarding(persisted);
    set({
      ...persisted,
      isTourActive: false,
      currentStepIndex: 0,
    });
  },

  completeTour: () => {
    const persisted = {
      ...pickPersisted(get()),
      hasCompletedTour: true,
    };
    savePersistedOnboarding(persisted);
    set({
      ...persisted,
      isTourActive: false,
      currentStepIndex: 0,
    });
  },

  setShowSteemSyntaxHints: (show: boolean) => {
    const persisted = {
      ...pickPersisted(get()),
      showSteemSyntaxHints: show,
    };
    savePersistedOnboarding(persisted);
    set({ showSteemSyntaxHints: show });
  },

  setInteractiveGuideEnabled: (enabled: boolean) => {
    const persisted = {
      ...pickPersisted(get()),
      isInteractiveGuideEnabled: enabled,
    };
    savePersistedOnboarding(persisted);
    set({ isInteractiveGuideEnabled: enabled });
  },

  toggleInteractiveGuide: () => {
    const next = !get().isInteractiveGuideEnabled;
    const persisted = {
      ...pickPersisted(get()),
      isInteractiveGuideEnabled: next,
    };
    savePersistedOnboarding(persisted);
    set({ isInteractiveGuideEnabled: next });
  },

  setGuideInteractionMode: (mode: GuideInteractionMode) => {
    const persisted = {
      ...pickPersisted(get()),
      guideInteractionMode: mode,
    };
    savePersistedOnboarding(persisted);
    set({ guideInteractionMode: mode });
  },
}));
