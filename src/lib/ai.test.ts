import { describe, it, expect } from 'vitest';
import {
  AskResultSchema,
  buildPalaceFromSuggestion,
  parseVoicePressEnter,
  SuggestPalaceSchema,
} from './ai';

describe('Groq AI helpers', () => {
  it('detects and strips spoken "press enter" from Whisper transcripts', () => {
    expect(parseVoicePressEnter('Took my blue tablet. Tag medicine. Press enter.')).toEqual({
      text: 'Took my blue tablet. Tag medicine',
      shouldSave: true,
    });

    expect(parseVoicePressEnter('Keys are on the hook, press enter')).toEqual({
      text: 'Keys are on the hook',
      shouldSave: true,
    });

    expect(parseVoicePressEnter('Remember to press enter on the form tomorrow.')).toEqual({
      text: 'Remember to press enter on the form tomorrow.',
      shouldSave: false,
    });
  });

  it('validates ask and suggest-palace schemas and builds two-row palace nodes', () => {
    const ask = AskResultSchema.parse({
      answer: 'Your keys are in the bowl by the front door.',
      citedEntryIds: ['e1'],
    });
    expect(ask.citedEntryIds).toEqual(['e1']);

    const suggestion = SuggestPalaceSchema.parse({
      name: 'Morning Walk',
      nodes: [
        { label: 'Front Porch', note: 'Check mailbox' },
        { label: 'Oak Tree' },
        { label: 'Corner Bakery' },
        { label: 'Park Bench' },
      ],
    });
    const built = buildPalaceFromSuggestion('palace-1', suggestion);
    expect(built.nodes).toHaveLength(4);
    expect(built.edges).toHaveLength(3);
    expect(built.nodes[0]).toMatchObject({ x: 40, y: 40, sequence: 1 });
    expect(built.nodes[3]).toMatchObject({ x: 40, y: 230, sequence: 4 });
  });
});
