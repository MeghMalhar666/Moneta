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

export function WhisperMic({ onTranscript }: WhisperMicProps) {
  const [available, setAvailable] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void getAiStatus().then((status) => {
      if (active && status.configured && typeof navigator !== 'undefined' && navigator.mediaDevices) {
        setAvailable(true);
      }
    });
    return () => {
      active = false;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        cancelledRef.current = true;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!available) return null;

  const stopTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const startRecording = async () => {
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
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      cancelledRef.current = false;
      recorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      cancelledRef.current = true;
      recorderRef.current.stop();
    }
  };

  if (recording) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={stopAndTranscribe}
          className="min-h-[48px] inline-flex items-center gap-2 rounded-[8px] border-2 border-[var(--accent)] bg-[var(--paper)] px-4 text-[1rem] font-semibold text-[var(--ink)] cursor-pointer hover:bg-[var(--surface)]"
        >
          <Square size={18} strokeWidth={2} className="text-[var(--accent)]" aria-hidden="true" />
          <span className="tabular-nums">Stop &amp; transcribe ({formatSeconds(elapsed)})</span>
        </button>
        <button
          type="button"
          onClick={cancelRecording}
          className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-3.5 text-[0.95rem] font-medium text-[var(--ink-muted)] cursor-pointer hover:border-[var(--ink)] hover:text-[var(--ink)]"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={transcribing}
      onClick={() => void startRecording()}
      className="min-h-[48px] inline-flex items-center gap-2 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] px-4 text-[1rem] font-medium text-[var(--ink)] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed hover:bg-[var(--paper)]"
    >
      <Mic size={20} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
      <span>{transcribing ? 'Transcribing…' : 'Speak note'}</span>
    </button>
  );
}
