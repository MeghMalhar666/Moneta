import { subDays } from 'date-fns';
import type { DemoSeedPayload } from './data';
import { localDate } from './dates';
import { uuid } from './ids';
import { buildHomeTemplate } from '../features/palace/templates';

interface SeedNoteTemplate {
  text: string;
  tag: 'medicine' | 'doctor' | 'family' | 'home' | 'study';
  hour: number;
  minute: number;
}

const SAMPLE_NOTES: SeedNoteTemplate[] = [
  { text: 'Took the blue tablet after breakfast.', tag: 'medicine', hour: 8, minute: 30 },
  { text: 'Dr. Mehta said to walk 20 minutes every morning.', tag: 'doctor', hour: 10, minute: 15 },
  { text: 'Keys are in the bowl by the front door.', tag: 'home', hour: 13, minute: 10 },
  { text: "Riya called, she's visiting on Sunday.", tag: 'family', hour: 17, minute: 45 },
  { text: 'Read chapter 3, the part about the water cycle.', tag: 'study', hour: 19, minute: 20 },
  { text: 'Refilled the weekly pill box for Monday through Sunday.', tag: 'medicine', hour: 9, minute: 5 },
  { text: 'Put spare house key in the kitchen mug.', tag: 'home', hour: 11, minute: 40 },
  { text: 'Physiotherapy appointment confirmed for Thursday at 3 PM.', tag: 'doctor', hour: 14, minute: 25 },
  { text: 'Mom asked to bring fresh fruit when we meet.', tag: 'family', hour: 16, minute: 50 },
  { text: 'Practiced recalling the five grocery items using the hallway path.', tag: 'study', hour: 20, minute: 10 },
  { text: 'Evening vitamin D tablet taken with dinner.', tag: 'medicine', hour: 20, minute: 35 },
  { text: 'Phone charger is in the left bedroom drawer.', tag: 'home', hour: 21, minute: 15 },
  { text: 'Blood pressure reading was 118 over 76 this morning.', tag: 'doctor', hour: 8, minute: 45 },
  { text: 'Aarav sent photos from the park picnic.', tag: 'family', hour: 18, minute: 5 },
  { text: 'Summarized the short story in three sentences.', tag: 'study', hour: 15, minute: 30 },
  { text: 'Drank a full glass of water with morning medicine.', tag: 'medicine', hour: 8, minute: 20 },
  { text: 'Front porch light switch is the second one on the right.', tag: 'home', hour: 19, minute: 50 },
  { text: 'Doctor wants a follow-up lab check next month.', tag: 'doctor', hour: 11, minute: 10 },
  { text: 'Called sister to confirm train arrival time.', tag: 'family', hour: 12, minute: 40 },
  { text: 'Reviewed flashcards for common plants.', tag: 'study', hour: 16, minute: 15 },
];

export function buildDemoSeed(): DemoSeedPayload {
  const tags = [
    { id: uuid(), name: 'medicine', color: '#2F4E6E' },
    { id: uuid(), name: 'doctor', color: '#3F5B3A' },
    { id: uuid(), name: 'family', color: '#6B3F5E' },
    { id: uuid(), name: 'home', color: '#7A5A1E' },
    { id: uuid(), name: 'study', color: '#2E6463' },
  ];
  const tagByName = new Map(tags.map((t) => [t.name, t.id]));

  const entries: DemoSeedPayload['entries'] = [];
  const today = new Date();

  let noteIdx = 0;
  let pillEntryId = '';
  let keysEntryId = '';

  // 40 entries spread across days 1..21 ago (leaving today empty for live capture)
  for (let daysAgo = 1; daysAgo <= 21; daysAgo += 1) {
    const dayDate = subDays(today, daysAgo);
    const countForDay = daysAgo % 3 === 0 ? 3 : daysAgo % 2 === 0 ? 2 : 1;

    for (let i = 0; i < countForDay; i += 1) {
      const tpl = SAMPLE_NOTES[noteIdx % SAMPLE_NOTES.length];
      noteIdx += 1;

      const d = new Date(dayDate);
      d.setHours(tpl.hour + (i % 2), (tpl.minute + i * 17) % 60, 0, 0);
      const iso = d.toISOString();
      const id = uuid();

      if (!pillEntryId && tpl.text.includes('blue tablet')) {
        pillEntryId = id;
      }
      if (!keysEntryId && tpl.text.includes('Keys are in the bowl')) {
        keysEntryId = id;
      }

      entries.push({
        id,
        text: tpl.text,
        started_at: iso,
        saved_at: iso,
        entry_date: localDate(d),
        tagIds: [tagByName.get(tpl.tag)!],
      });
    }
  }

  // Ensure ~40 entries
  while (entries.length < 40) {
    const daysAgo = (entries.length % 20) + 1;
    const dayDate = subDays(today, daysAgo);
    const tpl = SAMPLE_NOTES[noteIdx % SAMPLE_NOTES.length];
    noteIdx += 1;
    const d = new Date(dayDate);
    d.setHours(21, (entries.length * 7) % 55, 0, 0);
    const iso = d.toISOString();
    entries.push({
      id: uuid(),
      text: tpl.text,
      started_at: iso,
      saved_at: iso,
      entry_date: localDate(d),
      tagIds: [tagByName.get(tpl.tag)!],
    });
  }

  const palaceId = uuid();
  const template = buildHomeTemplate(palaceId);

  const nodes = template.nodes.map((n) => {
    if (n.label === 'Entrance') {
      return { ...n, note: 'Keys in the bowl by the door' };
    }
    if (n.label === 'Kitchen') {
      return { ...n, note: 'Pill box on the top shelf, blue tablet after dinner' };
    }
    if (n.label === 'Bedroom') {
      return { ...n, note: 'Charger in the left drawer' };
    }
    return n;
  });

  const entranceNode = nodes.find((n) => n.label === 'Entrance');
  const kitchenNode = nodes.find((n) => n.label === 'Kitchen');
  const links: Array<{ node_id: string; entry_id: string }> = [];
  if (entranceNode && keysEntryId) {
    links.push({ node_id: entranceNode.id, entry_id: keysEntryId });
  }
  if (kitchenNode && pillEntryId) {
    links.push({ node_id: kitchenNode.id, entry_id: pillEntryId });
  }

  return {
    tags,
    entries,
    palace: {
      id: palaceId,
      name: 'Home',
      description: 'Six everyday rooms in walking order',
      nodes,
      edges: template.edges,
      links,
    },
  };
}
