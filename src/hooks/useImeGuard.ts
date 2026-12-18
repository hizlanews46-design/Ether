import { useRef, type KeyboardEvent } from "react";

/**
 * IME guard: pressing Enter while a Bangla (or any) IME composition is open
 * must confirm the word, never submit the form.
 */
export function useImeGuard() {
  const composing = useRef(false);
  return {
    handlers: {
      onCompositionStart: (): void => { composing.current = true; },
      onCompositionEnd: (): void => { composing.current = false; },
    },
    isSubmitKey: (e: KeyboardEvent): boolean =>
      e.key === "Enter" && !e.shiftKey && !composing.current && !e.nativeEvent.isComposing && e.keyCode !== 229,
    isComposing: (): boolean => composing.current,
  };
}
