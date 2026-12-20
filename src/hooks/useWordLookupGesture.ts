import { useEffect, useRef } from 'react';
import { normalizeLookupTerm } from '../services/referenceLookup';

function getSelectedTermFromTarget(target: EventTarget | null): string {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
    const start = target.selectionStart ?? 0;
    const end = target.selectionEnd ?? 0;
    if (end > start) {
      return normalizeLookupTerm(target.value.slice(start, end));
    }
    return '';
  }

  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0) {
    return normalizeLookupTerm(sel.toString());
  }
  return '';
}

interface UseWordLookupGestureOptions {
  /** Called when a word or phrase is selected to show the "Información" button */
  onSelectTerm: (term: string) => void;
  /** Called when selection is cleared */
  onClearSelection?: () => void;
  /** Disable when a modal/dialog is blocking */
  enabled?: boolean;
}

export function useWordLookupGesture({
  onSelectTerm,
  onClearSelection,
  enabled = true,
}: UseWordLookupGestureOptions) {
  const callbacksRef = useRef({ onSelectTerm, onClearSelection });
  callbacksRef.current = { onSelectTerm, onClearSelection };

  useEffect(() => {
    if (!enabled) return;

    let selectionTimer: number | null = null;

    const isIgnoredElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(
        target.closest('[data-reference-drawer="true"], [data-lookup-ignore="true"], button, select')
      );
    };

    const scheduleSelectionCheck = (target: EventTarget | null) => {
      if (isIgnoredElement(target)) return;
      if (selectionTimer !== null) window.clearTimeout(selectionTimer);
      selectionTimer = window.setTimeout(() => {
        let term = '';
        if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
          term = getSelectedTermFromTarget(target);
        } else {
          term = getSelectedTermFromTarget(null);
          if (!term && (document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement)) {
            term = getSelectedTermFromTarget(document.activeElement);
          }
        }
        if (term && term.length >= 2) {
          callbacksRef.current.onSelectTerm(term);
        } else {
          callbacksRef.current.onClearSelection?.();
        }
      }, 120);
    };

    const handleSelectionChange = () => {
      scheduleSelectionCheck(document.activeElement);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isIgnoredElement(e.target)) {
        scheduleSelectionCheck(e.target);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isIgnoredElement(e.target)) {
        scheduleSelectionCheck(e.target);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.shiftKey || e.key.startsWith('Arrow') || (e.ctrlKey || e.metaKey)) {
        scheduleSelectionCheck(document.activeElement);
      }
    };

    document.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    document.addEventListener('keyup', handleKeyUp, { passive: true });
    document.addEventListener('selectionchange', handleSelectionChange);

    return () => {
      if (selectionTimer !== null) window.clearTimeout(selectionTimer);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [enabled]);
}
