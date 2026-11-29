import { useEffect, useState, type ClipboardEvent, type KeyboardEvent, type RefObject } from 'react';
import { compressPhoto } from '../../lib/images';
import { uuid } from '../../lib/ids';
import type { DraftPhoto } from '../../types/moneta';

interface CaptureBoxProps {
  textareaRef: RefObject<HTMLTextAreaElement>;
  value: string;
  onChangeText: (text: string) => void;
  onSaveRequest: () => void;
  onAddPhotos: (photos: DraftPhoto[]) => void;
  shake: boolean;
}

function isOtherTextInputFocused(): boolean {
  const active = document.activeElement;
  if (!active || !(active instanceof HTMLElement)) return false;
  if (active.dataset.captureBox === 'true') return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
}

export function CaptureBox({
  textareaRef,
  value,
  onChangeText,
  onSaveRequest,
  onAddPhotos,
  shake,
}: CaptureBoxProps) {
  const [focused, setFocused] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      setIsTouchDevice(window.matchMedia('(pointer: coarse)').matches);
    }
  }, []);

  useEffect(() => {
    const focusCapture = () => {
      if (isOtherTextInputFocused()) return;
      textareaRef.current?.focus({ preventScroll: true });
    };

    focusCapture();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') focusCapture();
    };
    window.addEventListener('focus', focusCapture);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', focusCapture);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [textareaRef]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSaveRequest();
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length === 0) return;
    e.preventDefault();
    const compressed = await Promise.all(
      files.map(async (file) => {
        const result = await compressPhoto(file);
        return {
          id: uuid(),
          blob: result.blob,
          width: result.width,
          height: result.height,
        };
      })
    );
    onAddPhotos(compressed);
  };

  const showTouchHint = isTouchDevice && !focused && value.length === 0;

  return (
    <div
      className={`relative rounded-xl border bg-[var(--surface)] shadow-xs transition-all duration-200 ${
        focused
          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
          : 'border-[var(--rule)] hover:border-[var(--rule-dark)]'
      } ${shake ? 'animate-gentle-shake' : ''}`}
    >
      {/* Notebook writing sheet */}
      <div className="relative min-h-[260px] sm:min-h-[300px] p-5 sm:p-7 notebook-ruled">
        <textarea
          ref={textareaRef}
          data-capture-box="true"
          autoFocus
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Speak or write a note"
          placeholder={isTouchDevice ? '' : "What's on your mind? Speak or write a note..."}
          className="w-full h-full min-h-[220px] sm:min-h-[260px] resize-none bg-transparent p-0 text-[1.12rem] sm:text-[1.18rem] leading-[1.8] text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70 placeholder:italic focus:outline-none"
        />

        {showTouchHint ? (
          <button
            type="button"
            onClick={() => textareaRef.current?.focus()}
            className="absolute inset-0 flex items-center justify-center bg-transparent p-6 text-center cursor-pointer"
          >
            <span className="rounded-lg border border-[var(--rule)] bg-[var(--paper)] px-5 py-3 text-[1.05rem] font-medium text-[var(--ink-secondary)] shadow-xs">
              Tap here, then speak
            </span>
          </button>
        ) : null}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--rule)]/60 px-5 sm:px-7 py-2.5 text-[0.8rem] text-[var(--ink-muted)]">
        <span>Press Enter to save</span>
        <span className="tabular-nums">{value.length > 0 ? `${value.length} chars` : 'Wispr Flow enabled'}</span>
      </div>
    </div>
  );
}
