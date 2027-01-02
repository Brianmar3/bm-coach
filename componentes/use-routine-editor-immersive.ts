"use client";
import { useEffect } from 'react';

/** The portal shell returns to its prior state when either editor entry path closes. */
export function useRoutineEditorImmersive() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.routineEditor;
    const previousKeyboard = root.dataset.routineKeyboard;
    root.dataset.routineEditor = 'open';
    let frame = 0, fullHeight = window.innerHeight, width = window.innerWidth;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement;
        const editing = focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement;
        if (width !== window.innerWidth) { width = window.innerWidth; fullHeight = window.innerHeight; }
        if (!editing) fullHeight = Math.max(fullHeight, window.innerHeight);
        const visibleHeight = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
        const keyboard = editing && visibleHeight < fullHeight * .78;
        root.dataset.routineKeyboard = keyboard ? 'open' : 'closed';
        if (keyboard) focused?.scrollIntoView({ block:'nearest', inline:'nearest' });
      });
    };
    window.visualViewport?.addEventListener('resize',measure); window.addEventListener('resize',measure);
    document.addEventListener('focusin',measure); document.addEventListener('focusout',measure);
    return () => {
      cancelAnimationFrame(frame);
      window.visualViewport?.removeEventListener('resize',measure); window.removeEventListener('resize',measure);
      document.removeEventListener('focusin',measure); document.removeEventListener('focusout',measure);
      if (previous === undefined) delete root.dataset.routineEditor; else root.dataset.routineEditor = previous;
      if (previousKeyboard === undefined) delete root.dataset.routineKeyboard; else root.dataset.routineKeyboard = previousKeyboard;
    };
  }, []);
}
