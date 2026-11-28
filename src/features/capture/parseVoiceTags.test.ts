import { describe, it, expect } from 'vitest';
import { parseVoiceTags } from './parseVoiceTags';
import type { Tag } from '../../types/moneta';

const existingTags: Tag[] = [
  { id: 'tag-med', user_id: 'u1', name: 'medicine', color: '#9A3B26', created_at: '' },
  { id: 'tag-doc', user_id: 'u1', name: 'doctor', color: '#3F5B3A', created_at: '' },
];

describe('parseVoiceTags', () => {
  it('handles every row of spec §7.4 table', () => {
    expect(parseVoiceTags('Met Rahul about the project. Tag study.', existingTags)).toMatchObject({
      text: 'Met Rahul about the project.',
      tagNames: ['study'],
      newTagNames: ['study'],
      matchedTagIds: [],
      hasCommand: true,
    });

    expect(
      parseVoiceTags('Doctor said take it twice daily. Tags medicine and doctor.', existingTags)
    ).toMatchObject({
      text: 'Doctor said take it twice daily.',
      tagNames: ['medicine', 'doctor'],
      matchedTagIds: ['tag-med', 'tag-doc'],
      newTagNames: [],
      hasCommand: true,
    });

    expect(parseVoiceTags('Keys are in the blue bowl. Tag: home.', existingTags)).toMatchObject({
      text: 'Keys are in the blue bowl.',
      tagNames: ['home'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Call mom tonight. Tags - family, calls', existingTags)).toMatchObject({
      text: 'Call mom tonight.',
      tagNames: ['family', 'calls'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Bought milk. #shopping #home', existingTags)).toMatchObject({
      text: 'Bought milk.',
      tagNames: ['shopping', 'home'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Put a tag on the suitcase.', existingTags)).toMatchObject({
      text: 'Put a tag on the suitcase.',
      tagNames: [],
      hasCommand: false,
    });

    expect(parseVoiceTags('Tag study.', existingTags)).toMatchObject({
      text: '',
      tagNames: ['study'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Medicine at 8. Tag Medicine.', existingTags)).toMatchObject({
      text: 'Medicine at 8.',
      tagNames: ['Medicine'],
      matchedTagIds: ['tag-med'],
      newTagNames: [],
      hasCommand: true,
    });
  });

  it('handles empty text, question endings, newlines, trailing whitespace, duplicates, and quotes', () => {
    expect(parseVoiceTags('', existingTags)).toMatchObject({
      text: '',
      tagNames: [],
      hasCommand: false,
    });

    expect(parseVoiceTags('Did you take the tablet? Tag medicine?', existingTags)).toMatchObject({
      text: 'Did you take the tablet?',
      tagNames: ['medicine'],
      matchedTagIds: ['tag-med'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Take pill at 8\nTag medicine', existingTags)).toMatchObject({
      text: 'Take pill at 8',
      tagNames: ['medicine'],
      matchedTagIds: ['tag-med'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Keys on table.   Tag home.   ', existingTags)).toMatchObject({
      text: 'Keys on table.',
      tagNames: ['home'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Note. Tags home, Home and home.', existingTags)).toMatchObject({
      text: 'Note.',
      tagNames: ['home'],
      hasCommand: true,
    });

    expect(parseVoiceTags('Note. Tag "medicine".', existingTags)).toMatchObject({
      text: 'Note.',
      tagNames: ['medicine'],
      matchedTagIds: ['tag-med'],
      hasCommand: true,
    });
  });
});
