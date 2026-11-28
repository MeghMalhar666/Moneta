import { useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

interface FallbackMicProps {
  onTranscript: (text: string) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function FallbackMic({ onTranscript }: FallbackMicProps) {
  const [listening, setListening] = useState(false);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .webkitSpeechRecognition)
      : undefined;

  if (!SpeechRecognitionCtor) return null;

  const toggle = () => {
    if (listening) {
      setListening(false);
      return;
    }
    const rec = new SpeechRecognitionCtor();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = false;
    rec.continuous = false;
    setListening(true);
    rec.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const alt = event.results[i][0];
        if (alt?.transcript) parts.push(alt.transcript);
      }
      if (parts.length > 0) {
        onTranscript(parts.join(' '));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="min-h-[48px] inline-flex items-center gap-2 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-4 text-[0.95rem] font-medium text-[var(--ink)] cursor-pointer hover:bg-[var(--paper)]"
    >
      {listening ? <MicOff size={20} strokeWidth={1.75} /> : <Mic size={20} strokeWidth={1.75} />}
      <span>{listening ? 'Stop browser mic' : 'Browser mic fallback'}</span>
    </button>
  );
}
