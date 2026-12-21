import React, { forwardRef } from 'react';
import { useCodeEditorSync } from '../hooks/editor/useCodeEditorSync';
import { handleCodeEditorDivBreakout } from '../utils/editor/codeEditorDivBreakout';

interface CodeEditorProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  selectionStart?: number | null;
  selectionEnd?: number | null;
  onScroll?: (e: React.UIEvent<HTMLTextAreaElement>) => void;
  onDemandSyncEnabled?: boolean;
  widgetPos?: string;
  isKeyboardOpen?: boolean;
  keyboardOffset?: number | null;
  toolbarIconSize?: number;
}

export const CodeEditor = forwardRef<HTMLTextAreaElement, CodeEditorProps>((props, ref) => {
  const {
    onChange,
    onSelect,
    onKeyUp,
    onClick,
    onBlur,
    onKeyDown,
    onDemandSyncEnabled,
    widgetPos,
    isKeyboardOpen,
    keyboardOffset,
    toolbarIconSize,
    ...rest
  } = props;

  const {
    initialContentRef,
    handleRef,
    flushChanges,
    scheduleCaretVisibilityCheck,
    syncTextChange,
    updateCursorAndSelection,
    markPaste,
  } = useCodeEditorSync({
    ref,
    onDemandSyncEnabled,
    widgetPos,
    isKeyboardOpen,
    keyboardOffset,
    toolbarIconSize,
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      e.key === 'Enter' ||
      e.key === 'Backspace' ||
      e.key === 'Delete' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'PageUp' ||
      e.key === 'PageDown' ||
      e.key === 'Home' ||
      e.key === 'End'
    ) {
      scheduleCaretVisibilityCheck(e.currentTarget, true);
    }

    if (onKeyDown) {
      onKeyDown(e);
      if (e.defaultPrevented) return;
    }

    if (e.key === 'Enter') {
      handleCodeEditorDivBreakout(e, flushChanges);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    syncTextChange(e.target);
    if (onChange) {
      onChange(e);
    }
  };

  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    updateCursorAndSelection(e.currentTarget);
    if (onSelect) {
      onSelect(e);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    updateCursorAndSelection(e.currentTarget);
    if (onKeyUp) {
      onKeyUp(e);
    }
    if (
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'PageUp' ||
      e.key === 'PageDown' ||
      e.key === 'Home' ||
      e.key === 'End'
    ) {
      scheduleCaretVisibilityCheck(e.currentTarget, true);
    } else {
      scheduleCaretVisibilityCheck(e.currentTarget, false);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    updateCursorAndSelection(e.currentTarget);
    if (onClick) {
      onClick(e);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    flushChanges(e.currentTarget);
    if (onBlur) {
      onBlur(e);
    }
  };

  return (
    <textarea
      ref={handleRef}
      defaultValue={initialContentRef.current}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      data-gramm="false"
      data-form-type="other"
      onPaste={markPaste}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onSelect={handleSelect}
      onKeyUp={handleKeyUp}
      onClick={handleClick}
      onBlur={handleBlur}
      {...rest}
    />
  );
});
CodeEditor.displayName = 'CodeEditor';
