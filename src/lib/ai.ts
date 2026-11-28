import { z } from 'zod';
import type { Entry, PalaceEdge, PalaceNode } from '../types/moneta';
import { uuid } from './ids';
import { PALACE_NODE_COLORS } from './palette';
import { isSupabaseConfigured, supabase } from './supabase';

export const AiStatusSchema = z.object({
  configured: z.boolean(),
  whisperModel: z.string(),
  chatModel: z.string(),
});

export type AiStatus = z.infer<typeof AiStatusSchema>;

export const AskResultSchema = z.object({
  answer: z.string(),
  citedEntryIds: z.array(z.string()),
});

export type AskResult = z.infer<typeof AskResultSchema>;

export const SuggestPalaceSchema = z.object({
  name: z.string().min(1),
  nodes: z
    .array(
      z.object({
        label: z.string().min(1),
        note: z.string().optional(),
      })
    )
    .min(1),
});

export type SuggestedPalace = z.infer<typeof SuggestPalaceSchema>;

const AI_OPT_IN_KEY = 'moneta:ai-opt-in';

export function isAiOptedIn(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(AI_OPT_IN_KEY) === '1';
}

export function setAiOptedIn(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  if (enabled) {
    window.localStorage.setItem(AI_OPT_IN_KEY, '1');
  } else {
    window.localStorage.removeItem(AI_OPT_IN_KEY);
  }
}

/**
 * Checks if a Whisper transcript ends with a spoken "press enter" command,
 * strips that trailing phrase, and signals whether to auto-save.
 */
export function parseVoicePressEnter(transcript: string): {
  text: string;
  shouldSave: boolean;
} {
  const trimmed = transcript.trim();
  const match = trimmed.match(/^(.*?)[\s,.!?;:-]*\bpress\s+enter[.!?]*$/i);
  if (!match) {
    return { text: trimmed, shouldSave: false };
  }
  return {
    text: match[1].trim(),
    shouldSave: true,
  };
}

export async function getAiStatus(): Promise<AiStatus> {
  if (isSupabaseConfigured) {
    return {
      configured: true,
      whisperModel: 'whisper-large-v3-turbo',
      chatModel: 'openai/gpt-oss-20b',
    };
  }
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { configured: false, whisperModel: '', chatModel: '' };
    return AiStatusSchema.parse(await res.json());
  } catch {
    return { configured: false, whisperModel: '', chatModel: '' };
  }
}

export async function transcribeAudioBlob(blob: Blob): Promise<string> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke('transcribe', {
      body: blob,
    });
    if (error) throw new Error(error.message);
    return z.object({ text: z.string() }).parse(data).text;
  }

  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    body: blob,
  });
  const data = (await res.json()) as { text?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not transcribe audio.');
  }
  return z.object({ text: z.string() }).parse(data).text;
}

export async function askNotes(question: string, candidateEntries: Entry[]): Promise<AskResult> {
  const payload = {
    question,
    entries: candidateEntries.slice(0, 30).map((e) => ({
      id: e.id,
      entry_date: e.entry_date,
      started_at: e.started_at,
      text: e.text,
    })),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke('ask', { body: payload });
    if (error) throw new Error(error.message);
    return AskResultSchema.parse(data);
  }

  const res = await fetch('/api/ai/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not ask your notes.');
  }
  return AskResultSchema.parse(data);
}

export async function suggestPalace(prompt: string): Promise<SuggestedPalace> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke('suggest-palace', {
      body: { prompt },
    });
    if (error) throw new Error(error.message);
    return SuggestPalaceSchema.parse(data);
  }

  const res = await fetch('/api/ai/suggest-palace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
  const data = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not suggest palace rooms.');
  }
  return SuggestPalaceSchema.parse(data);
}

export function buildPalaceFromSuggestion(
  palaceId: string,
  suggestion: SuggestedPalace
): {
  nodes: Array<Omit<PalaceNode, 'user_id' | 'linked_entry_count'>>;
  edges: Array<Omit<PalaceEdge, 'user_id'>>;
} {
  const cols = 3;
  const nodes = suggestion.nodes.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      id: uuid(),
      palace_id: palaceId,
      label: item.label.slice(0, 40),
      note: item.note ?? '',
      x: 40 + col * 260,
      y: 40 + row * 190,
      color: PALACE_NODE_COLORS[idx % PALACE_NODE_COLORS.length].light,
      sequence: idx + 1,
    };
  });

  const edges: Array<Omit<PalaceEdge, 'user_id'>> = [];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    edges.push({
      id: uuid(),
      palace_id: palaceId,
      source_node_id: nodes[i].id,
      target_node_id: nodes[i + 1].id,
    });
  }
  return { nodes, edges };
}
