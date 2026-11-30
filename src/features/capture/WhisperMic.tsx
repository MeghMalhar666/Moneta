import { useEffect, useRef, useState } from 'react';
import { Mic, Square, X } from 'lucide-react';
import { showToast } from '../../components/Toast';
import { getAiStatus, parseVoicePressEnter, transcribeAudioBlob } from '../../lib/ai';

interface WhisperMicProps {
  onTranscript: (text: string, shouldAutoSave: boolean) => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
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

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .webkitSpeechRecognition
  );
}

export function WhisperMic({ onTranscript }: WhisperMicProps) {
  const [isAiConfigured, setIsAiConfigured] = useState<boolean>(true);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void getAiStatus().then((status) => {
      if (active) {
        setIsAiConfigured(status.configured);
      }
    });
    return () => {
      active = false;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        cancelledRef.current = true;
        recorderRef.current.stop();
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const startFallbackRecognition = () => {
    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      showToast({ message: 'Speech recognition is not supported in this browser.' });
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      recognitionRef.current = rec;

      setRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed((s) => s + 1);
      }, 1000);

      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const alt = event.results[i][0];
          if (alt?.transcript) parts.push(alt.transcript);
        }
        if (parts.length > 0) {
          const rawText = parts.join(' ');
          const parsed = parseVoicePressEnter(rawText);
          onTranscript(parsed.text, parsed.shouldSave);
        }
      };

      rec.onerror = () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecording(false);
        recognitionRef.current = null;
      };

      rec.onend = () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecording(false);
        recognitionRef.current = null;
      };

      rec.start();
    } catch {
      setRecording(false);
      showToast({ message: 'Could not start speech recognition.' });
    }
  };

  const startRecording = async () => {
    if (!isAiConfigured) {
      // Use native browser speech recognition fallback
      if (getSpeechRecognitionCtor()) {
        startFallbackRecognition();
        return;
      }
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      if (getSpeechRecognitionCtor()) {
        startFallbackRecognition();
        return;
      }
      showToast({ message: 'Microphone is not supported in this browser or context.' });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopTracks();
        setRecording(false);
        setElapsed(0);
        if (cancelledRef.current) {
          chunksRef.current = [];
          return;
        }
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        chunksRef.current = [];
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const rawText = await transcribeAudioBlob(blob);
          const parsed = parseVoicePressEnter(rawText);
          if (!parsed.text && !parsed.shouldSave) {
            showToast({ message: 'No speech detected. Try again.' });
            return;
          }
          onTranscript(parsed.text, parsed.shouldSave);
        } catch (err) {
          showToast({
            message: err instanceof Error ? err.message : 'Transcription failed.',
          });
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start(250);
      setRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed((s) => s + 1);
      }, 1000);
    } catch (err) {
      stopTracks();
      setRecording(false);
      showToast({
        message:
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Microphone permission is blocked in your browser.'
            : 'Could not open microphone.',
      });
    }
  };

  const stopAndTranscribe = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      cancelledRef.current = false;
      recorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      cancelledRef.current = true;
      recorderRef.current.stop();
    }
  };

  if (recording) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={stopAndTranscribe}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--accent-bg)] px-3.5 text-[0.88rem] font-semibold text-[var(--accent)] cursor-pointer hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors shadow-xs"
        >
          <Square size={14} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
          <span className="tabular-nums">Stop &amp; transcribe ({formatSeconds(elapsed)})</span>
        </button>
        <button
          type="button"
          onClick={cancelRecording}
          aria-label="Cancel recording"
          className="h-10 w-10 inline-flex items-center justify-center rounded-md border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer transition-colors"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={transcribing}
      onClick={() => void startRecording()}
      className="min-h-[40px] inline-flex items-center gap-2 rounded-md border border-[var(--rule)] bg-[var(--surface)] px-3.5 text-[0.88rem] font-medium text-[var(--ink)] cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed hover:border-[var(--rule-dark)] hover:bg-[var(--paper)] transition-colors"
    >
      <Mic size={16} strokeWidth={2} className="text-[var(--accent)]" aria-hidden="true" />
      <span>{transcribing ? 'Transcribing…' : 'Speak note'}</span>
    </button>
  );
}
