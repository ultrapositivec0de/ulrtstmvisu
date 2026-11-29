import { useEffect, useRef } from 'react';
import { KeySoundTriggerOptions } from './types';
import { audioContextManager } from './AudioContextManager';
import { useDeviceStore } from '../../store/deviceStore';
import {
  ActiveKeyboardMode,
  isTextTypingTarget,
  buildStrokeSignature,
  extractCompositionDelta,
} from './typingInputHelpers';

interface UseTypingListenersParams {
  enabled: boolean;
  triggerSound: (options?: KeySoundTriggerOptions) => void;
}

export function useTypingListeners({ enabled, triggerSound }: UseTypingListenersParams): void {
  const lastKeyRepeatTimeRef = useRef<number>(0);
  const activeKeyboardRef = useRef<ActiveKeyboardMode>(
    (() => {
      const d = useDeviceStore.getState();
      return d.isKeyboardOpen || d.isAndroid || d.isIOS || d.isNativeMobile ? 'virtual' : 'physical';
    })()
  );
  const lastVirtualSignalTimeRef = useRef<number>(0);
  const lastPhysicalSignalTimeRef = useRef<number>(0);
  const pendingImeKeyDownRef = useRef<{ time: number; target: EventTarget | null }>({
    time: 0,
    target: null,
  });
  const compositionTextRef = useRef<string>('');
  const lastHandledCompositionDataRef = useRef<string | null>(null);
  const lastEndedCompositionRef = useRef<{ time: number; text: string }>({ time: 0, text: '' });
  const lastDispatchedRef = useRef<{
    time: number;
    source: 'keydown' | 'beforeinput' | 'compositionupdate' | 'pointerdown';
    signature: string;
  }>({
    time: 0,
    source: 'keydown',
    signature: '',
  });

  useEffect(() => {
    if (!enabled) return;

    const handleGestureWake = () => {
      audioContextManager.ensureRunning().catch(() => {});
    };

    const resolveKeyDownIsVirtual = (
      e: KeyboardEvent,
      now: number,
      device: ReturnType<typeof useDeviceStore.getState>
    ): boolean => {
      if (device.isKeyboardOpen) return true;
      if (!e.code) return true;

      const isMobilePlatform = device.isAndroid || device.isIOS || device.isNativeMobile;
      if (isMobilePlatform) {
        const isActionKey = ['Enter', ' ', 'Backspace', 'Delete', 'Tab'].includes(e.key);
        if (
          isActionKey &&
          lastVirtualSignalTimeRef.current > lastPhysicalSignalTimeRef.current &&
          now - lastVirtualSignalTimeRef.current < 15000
        ) {
          return true;
        }
        if (
          activeKeyboardRef.current === 'virtual' &&
          isActionKey &&
          now - lastPhysicalSignalTimeRef.current > 15000
        ) {
          return true;
        }
      }
      return false;
    };

    const resolveBeforeInputIsVirtual = (
      now: number,
      device: ReturnType<typeof useDeviceStore.getState>
    ): boolean => {
      if (device.isKeyboardOpen) return true;
      if (now - pendingImeKeyDownRef.current.time < 150) {
        return activeKeyboardRef.current === 'virtual';
      }
      if (device.isAndroid || device.isIOS || device.isNativeMobile) {
        return lastVirtualSignalTimeRef.current >= lastPhysicalSignalTimeRef.current;
      }
      return activeKeyboardRef.current === 'virtual';
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.isTrusted) return;
      handleGestureWake();
      const now = performance.now();

      if (!isTextTypingTarget(e.target)) return;

      const device = useDeviceStore.getState();
      const isImeUnidentified =
        e.keyCode === 229 ||
        e.which === 229 ||
        e.key === 'Unidentified' ||
        e.key === 'Process';

      if (isImeUnidentified) {
        if (
          device.isKeyboardOpen ||
          device.isAndroid ||
          device.isIOS ||
          device.isNativeMobile ||
          !e.code
        ) {
          activeKeyboardRef.current = 'virtual';
          lastVirtualSignalTimeRef.current = now;
        } else {
          activeKeyboardRef.current = 'physical';
          lastPhysicalSignalTimeRef.current = now;
        }
        pendingImeKeyDownRef.current = { time: now, target: e.target };
        return;
      }

      const isLoneModifier = [
        'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock',
        'Escape', 'ContextMenu', 'Insert', 'Pause',
      ].includes(e.key);
      if (isLoneModifier) return;

      if ((e.ctrlKey || e.metaKey || e.altKey) && !['Backspace', 'Delete', 'Enter', ' '].includes(e.key)) {
        return;
      }

      const isActionKey = ['Enter', ' ', 'Backspace', 'Delete', 'Tab'].includes(e.key);
      if (e.isComposing && !isActionKey) {
        return;
      }

      if (e.repeat) {
        if (now - lastKeyRepeatTimeRef.current < 75) {
          return;
        }
        lastKeyRepeatTimeRef.current = now;
      }

      const isVirtual = resolveKeyDownIsVirtual(e, now, device);
      if (isVirtual) {
        activeKeyboardRef.current = 'virtual';
        lastVirtualSignalTimeRef.current = now;
      } else {
        activeKeyboardRef.current = 'physical';
        lastPhysicalSignalTimeRef.current = now;
      }

      const signature = buildStrokeSignature(e.key, e.code);
      lastDispatchedRef.current = { time: now, source: 'keydown', signature };

      triggerSound({
        key: e.key,
        code: e.code,
        isVirtual,
        isRepeat: !!e.repeat,
      });
    };

    const handleBeforeInput = (e: InputEvent) => {
      if (!e.isTrusted) return;
      if (!isTextTypingTarget(e.target)) return;

      const inputType = e.inputType || '';

      if (
        inputType === 'insertFromPaste' ||
        inputType === 'insertFromDrop' ||
        inputType === 'insertFromYank' ||
        inputType === 'deleteByCut' ||
        inputType === 'deleteByDrag' ||
        inputType === 'historyUndo' ||
        inputType === 'historyRedo' ||
        inputType.startsWith('format')
      ) {
        return;
      }

      const now = performance.now();
      let resolvedKey: string | undefined;
      let resolvedCode: string;
      let resolvedInputType: string = inputType;
      let signature: string;

      if (inputType === 'insertLineBreak' || inputType === 'insertParagraph') {
        compositionTextRef.current = '';
        lastHandledCompositionDataRef.current = null;
        resolvedKey = 'Enter';
        resolvedCode = 'Enter';
        signature = 'enter';
      } else if (
        inputType === 'deleteContentBackward' ||
        inputType === 'deleteContent' ||
        inputType === 'deleteWordBackward' ||
        inputType === 'deleteSoftLineBackward' ||
        inputType === 'deleteHardLineBackward'
      ) {
        compositionTextRef.current = '';
        lastHandledCompositionDataRef.current = null;
        resolvedKey = 'Backspace';
        resolvedCode = 'Backspace';
        signature = 'backspace';
      } else if (
        inputType === 'deleteContentForward' ||
        inputType === 'deleteWordForward' ||
        inputType === 'deleteSoftLineForward' ||
        inputType === 'deleteHardLineForward'
      ) {
        compositionTextRef.current = '';
        lastHandledCompositionDataRef.current = null;
        resolvedKey = 'Delete';
        resolvedCode = 'Delete';
        signature = 'delete';
      } else if (inputType === 'insertCompositionText') {
        if (e.data === null || e.data === undefined) {
          return;
        }
        const delta = extractCompositionDelta(compositionTextRef.current, e.data);
        compositionTextRef.current = e.data;
        lastHandledCompositionDataRef.current = e.data;
        if (!delta) return;
        resolvedKey = delta.key;
        resolvedCode = delta.code;
        resolvedInputType = delta.inputType;
        signature = delta.signature;
      } else if (inputType === 'insertFromComposition') {
        const data = e.data || '';
        const prevComp = compositionTextRef.current;
        const recentlyEndedSame =
          now - lastEndedCompositionRef.current.time < 120 &&
          data === lastEndedCompositionRef.current.text;
        compositionTextRef.current = '';
        if (
          !data ||
          data === prevComp ||
          data === lastHandledCompositionDataRef.current ||
          recentlyEndedSame
        ) {
          lastHandledCompositionDataRef.current = null;
          return;
        }
        lastHandledCompositionDataRef.current = null;
        const ch = data.slice(-1);
        resolvedKey = ch === '\n' || ch === '\r' ? 'Enter' : ch;
        resolvedCode = resolvedKey === ' ' ? 'Space' : resolvedKey === 'Enter' ? 'Enter' : '';
        signature = buildStrokeSignature(resolvedKey, resolvedCode, inputType);
      } else if (inputType === 'insertText' || inputType === 'insertReplacementText') {
        compositionTextRef.current = '';
        lastHandledCompositionDataRef.current = null;
        const data = e.data || '';
        if (!data) return;
        const ch = data.slice(-1);
        if (ch === '\n' || ch === '\r') {
          resolvedKey = 'Enter';
          resolvedCode = 'Enter';
          resolvedInputType = 'insertLineBreak';
          signature = 'enter';
        } else {
          resolvedKey = ch;
          resolvedCode = ch === ' ' ? 'Space' : '';
          signature = buildStrokeSignature(ch, resolvedCode, inputType);
        }
      } else {
        return;
      }

      const prevDispatch = lastDispatchedRef.current;
      if (
        (prevDispatch.source === 'keydown' || prevDispatch.source === 'pointerdown') &&
        now - prevDispatch.time < 120 &&
        prevDispatch.signature === signature
      ) {
        return;
      }

      if (
        prevDispatch.source === 'beforeinput' &&
        (signature === 'backspace' || signature === 'delete') &&
        prevDispatch.signature === signature &&
        now - prevDispatch.time < 75
      ) {
        return;
      }

      const device = useDeviceStore.getState();
      const isVirtual = resolveBeforeInputIsVirtual(now, device);
      if (isVirtual) {
        activeKeyboardRef.current = 'virtual';
        lastVirtualSignalTimeRef.current = now;
      }

      pendingImeKeyDownRef.current.time = 0;
      lastDispatchedRef.current = { time: now, source: 'beforeinput', signature };

      triggerSound({
        key: resolvedKey,
        code: resolvedCode || undefined,
        inputType: resolvedInputType,
        isVirtual,
      });
    };

    const handleCompositionStart = (e: CompositionEvent) => {
      if (!isTextTypingTarget(e.target)) return;
      compositionTextRef.current = e.data || '';
      lastHandledCompositionDataRef.current = null;
    };

    const handleCompositionUpdate = (e: CompositionEvent) => {
      if (!e.isTrusted || !isTextTypingTarget(e.target)) return;
      const nextData = e.data ?? '';
      if (lastHandledCompositionDataRef.current === nextData) {
        compositionTextRef.current = nextData;
        return;
      }

      const delta = extractCompositionDelta(compositionTextRef.current, nextData);
      compositionTextRef.current = nextData;
      lastHandledCompositionDataRef.current = nextData;
      if (!delta) return;

      const now = performance.now();
      const prevDispatch = lastDispatchedRef.current;
      if (
        (prevDispatch.source === 'keydown' ||
          prevDispatch.source === 'beforeinput' ||
          prevDispatch.source === 'pointerdown') &&
        now - prevDispatch.time < 100 &&
        prevDispatch.signature === delta.signature
      ) {
        return;
      }

      const device = useDeviceStore.getState();
      const isVirtual = resolveBeforeInputIsVirtual(now, device);
      if (isVirtual) {
        activeKeyboardRef.current = 'virtual';
        lastVirtualSignalTimeRef.current = now;
      }

      lastDispatchedRef.current = { time: now, source: 'compositionupdate', signature: delta.signature };
      triggerSound({
        key: delta.key,
        code: delta.code || undefined,
        inputType: delta.inputType,
        isVirtual,
      });
    };

    const resetCompositionTracking = () => {
      if (compositionTextRef.current) {
        lastEndedCompositionRef.current = {
          time: performance.now(),
          text: compositionTextRef.current,
        };
      }
      compositionTextRef.current = '';
      lastHandledCompositionDataRef.current = null;
      pendingImeKeyDownRef.current.time = 0;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!e.isTrusted) return;
      handleGestureWake();
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const now = performance.now();
      const virtualBtn = target.closest('[data-sound-key], .virtual-key');
      if (virtualBtn) {
        const rawAttr =
          virtualBtn.getAttribute('data-sound-key') ||
          virtualBtn.getAttribute('data-key') ||
          'Space';
        const keyName = rawAttr === 'Space' ? ' ' : rawAttr;
        const codeName = rawAttr === 'Space' || keyName === ' ' ? 'Space' : '';
        const signature = buildStrokeSignature(keyName, codeName);

        activeKeyboardRef.current = 'virtual';
        lastVirtualSignalTimeRef.current = now;
        lastDispatchedRef.current = { time: now, source: 'pointerdown', signature };

        triggerSound({
          key: keyName,
          code: codeName || undefined,
          isVirtual: true,
        });
        return;
      }

      if (e.pointerType === 'touch' && isTextTypingTarget(target)) {
        activeKeyboardRef.current = 'virtual';
        if (useDeviceStore.getState().isKeyboardOpen) {
          lastVirtualSignalTimeRef.current = now;
        }
        resetCompositionTracking();
      }
    };

    window.addEventListener('touchstart', handleGestureWake, { passive: true });
    window.addEventListener('touchend', handleGestureWake, { passive: true });
    window.addEventListener('click', handleGestureWake, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true, capture: true });
    window.addEventListener('beforeinput', handleBeforeInput as EventListener, { passive: true, capture: true });
    window.addEventListener('compositionstart', handleCompositionStart as EventListener, { passive: true, capture: true });
    window.addEventListener('compositionupdate', handleCompositionUpdate as EventListener, { passive: true, capture: true });
    window.addEventListener('compositionend', resetCompositionTracking, { passive: true, capture: true });
    window.addEventListener('focusin', resetCompositionTracking, { passive: true, capture: true });
    window.addEventListener('focusout', resetCompositionTracking, { passive: true, capture: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });

    return () => {
      window.removeEventListener('touchstart', handleGestureWake);
      window.removeEventListener('touchend', handleGestureWake);
      window.removeEventListener('click', handleGestureWake);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('beforeinput', handleBeforeInput as EventListener, { capture: true });
      window.removeEventListener('compositionstart', handleCompositionStart as EventListener, { capture: true });
      window.removeEventListener('compositionupdate', handleCompositionUpdate as EventListener, { capture: true });
      window.removeEventListener('compositionend', resetCompositionTracking, { capture: true });
      window.removeEventListener('focusin', resetCompositionTracking, { capture: true });
      window.removeEventListener('focusout', resetCompositionTracking, { capture: true });
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
    };
  }, [enabled, triggerSound]);
}
