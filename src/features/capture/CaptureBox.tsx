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
    <div className={`relative ${shake ? 'animate-gentle-shake' : ''}`}>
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
        placeholder={isTouchDevice ? '' : 'Speak with Wispr Flow or type a note. Press Enter to save.'}
        className="min-h-[40vh] w-full resize-none border-b border-[var(--rule)] bg-transparent px-5 py-4 text-[1.111rem] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-b-2 focus:border-[var(--accent)]"
      />
      {showTouchHint ? (
        <button
          type="button"
          onClick={() => textareaRef.current?.focus()}
          className="absolute inset-0 flex items-center justify-center rounded-[4px] bg-transparent p-6 text-center cursor-pointer"
        >
          <span className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-5 py-3 text-[1.111rem] font-medium text-[var(--ink-muted)]">
            Tap here, then speak
          </span>
        </button>
      ) : null}
    </div>
  );
}
