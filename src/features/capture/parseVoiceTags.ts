import type { Tag } from '../../types/moneta';

export interface ParsedVoiceTags {
  text: string;
  tagNames: string[];
  matchedTagIds: string[];
  newTagNames: string[];
  hasCommand: boolean;
}

const COMMAND_RE = /^(?:hashtag|tags?)\s*[:\-–]?\s+(.+)$/i;
const HASHTAG_ONLY_RE = /^(?:#[^\s,]+[\s,]*)+$/;

function cleanTagName(raw: string): string {
  let s = raw.trim();
  // Remove leading hash
  s = s.replace(/^#+/, '').trim();
  // Remove wrapping quotes and trailing punctuation/quotes
  s = s.replace(/^["'“”‘’]+/, '');
  s = s.replace(/["'“”‘’.,;:!?]+$/, '');
  // Collapse internal spaces
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length > 30) s = s.slice(0, 30).trim();
  return s;
}

function splitCapturedTags(captured: string): string[] {
  const parts = captured.split(/\s*(?:,|&|\band\b)\s*/i);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const cleaned = cleanTagName(part);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

/**
 * Splits text into sentences on ., !, ? or newline, inspects only the last
 * non-empty sentence for a voice-tag command or trailing hashtags, and returns
 * the cleaned text plus matched/new tag names.
 */
export function parseVoiceTags(text: string, existingTags: Tag[]): ParsedVoiceTags {
  const trimmed = text.trimEnd();
  if (!trimmed) {
    return { text: '', tagNames: [], matchedTagIds: [], newTagNames: [], hasCommand: false };
  }

  // Find index right after the last sentence delimiter (. ! ? \n) before the final non-empty sentence
  let scanEnd = trimmed.length;
  while (scanEnd > 0 && /[.!?]/.test(trimmed[scanEnd - 1])) {
    scanEnd -= 1;
  }

  let splitIdx = 0;
  for (let i = scanEnd - 1; i >= 0; i -= 1) {
    const ch = trimmed[i];
    if (ch === '.' || ch === '!' || ch === '?' || ch === '\n') {
      if (trimmed.slice(i + 1).trim().length > 0) {
        splitIdx = i + 1;
        break;
      }
    }
  }

  const prefix = trimmed.slice(0, splitIdx).trimEnd();
  const lastSentenceWithPunct = trimmed.slice(splitIdx).trim();
  const lastSentence = lastSentenceWithPunct.replace(/[.!?]+$/, '').trim();

  let tagNames: string[] = [];
  let hasCommand = false;

  const cmdMatch = lastSentence.match(COMMAND_RE);
  if (cmdMatch) {
    tagNames = splitCapturedTags(cmdMatch[1]);
    hasCommand = tagNames.length > 0;
  } else if (HASHTAG_ONLY_RE.test(lastSentence)) {
    const tokens = lastSentence.split(/[\s,]+/);
    const seen = new Set<string>();
    for (const tok of tokens) {
      const cleaned = cleanTagName(tok);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tagNames.push(cleaned);
    }
    hasCommand = tagNames.length > 0;
  }

  if (!hasCommand) {
    return {
      text: trimmed,
      tagNames: [],
      matchedTagIds: [],
      newTagNames: [],
      hasCommand: false,
    };
  }

  const existingMap = new Map(existingTags.map((t) => [t.name.toLowerCase(), t]));
  const matchedTagIds: string[] = [];
  const newTagNames: string[] = [];

  for (const name of tagNames) {
    const match = existingMap.get(name.toLowerCase());
    if (match) {
      matchedTagIds.push(match.id);
    } else {
      newTagNames.push(name);
    }
  }

  return {
    text: prefix,
    tagNames,
    matchedTagIds,
    newTagNames,
    hasCommand: true,
  };
}
