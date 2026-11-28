# Moneta — Implementation Plan

Source of truth: [`Moneta_Spec.md`](./Moneta_Spec.md) (v1.1) and the visual design system in the build prompt ("a well-kept paper journal").

---

## Shared TypeScript Types (`src/types/moneta.ts`)

```ts
export type TextSize = 'normal' | 'large' | 'xlarge';

export interface EntryPhoto {
  id: string;
  entry_id: string;
  user_id: string;
  storage_path: string;
  local_blob?: Blob;        // present in localAdapter or while pending in outbox
  width: number | null;
  height: number | null;
  created_at: string;       // ISO UTC timestamp
}

export interface Tag {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface TagWithCount extends Tag {
  entry_count: number;
}

export interface Entry {
  id: string;
  user_id: string;
  text: string;
  started_at: string;       // ISO UTC timestamp (editable)
  saved_at: string;         // ISO UTC timestamp (immutable)
  edited_at: string | null;
  entry_date: string;       // yyyy-MM-dd in local timezone of started_at
  deleted_at: string | null;
  tags: Tag[];
  photos: EntryPhoto[];
  pendingSync?: boolean;    // true while waiting in outbox
}

export interface Palace {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  node_count?: number;
}

export interface PalaceNode {
  id: string;
  palace_id: string;
  user_id: string;
  label: string;
  note: string;
  x: number;
  y: number;
  color: string | null;
  sequence: number | null;
  linked_entry_count?: number;
}

export interface PalaceEdge {
  id: string;
  palace_id: string;
  user_id: string;
  source_node_id: string;
  target_node_id: string;
}

export interface NodeEntryLink {
  node_id: string;
  entry_id: string;
  user_id: string;
}

export interface DraftPhoto {
  id: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface Draft {
  text: string;
  startedAt: number | null;       // epoch ms
  lastInputAt: number | null;     // epoch ms
  photos: DraftPhoto[];
  pendingTagIds: string[];
}

export interface Settings {
  user_id: string;
  reminder_enabled: boolean;
  reminder_delay_seconds: number;      // 20..300, default 60
  reminder_interval_seconds: number;   // 15..300, default 30
  reminder_max_repeats: number;        // 1..10, default 3
  vibration_enabled: boolean;
  sound_enabled: boolean;
  text_size: TextSize;                 // 'normal' | 'large' | 'xlarge'
  onboarding_done: boolean;
  timezone: string | null;
}

export type OutboxKind =
  | 'create_entry'
  | 'update_entry'
  | 'soft_delete_entry'
  | 'restore_entry'
  | 'purge_entry'
  | 'create_tag'
  | 'update_tag'
  | 'delete_tag'
  | 'merge_tags'
  | 'create_palace'
  | 'update_palace'
  | 'delete_palace'
  | 'upsert_node'
  | 'delete_node'
  | 'restore_node'
  | 'create_edge'
  | 'delete_edge'
  | 'link_entry'
  | 'unlink_entry'
  | 'update_settings';

export interface OutboxPhotoPayload {
  id: string;
  storage_path: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface OutboxItem {
  id: string;
  kind: OutboxKind;
  payload: Record<string, unknown>;
  photoBlobs?: OutboxPhotoPayload[];
  attempts: number;
  nextAttemptAt: number;
  lastError: string | null;
  createdAt: number;
}
```

---

## Phases & File Map

### Phase 0 — Setup (Foundation, Migrations, Design Tokens, Data Layer)
- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `public/manifest.webmanifest` / PWA icons
- `src/index.css` (CSS variables for light/dark paper journal palette, Atkinson Hyperlegible Next & Newsreader typography, text-size root scaling, focus rings, ruled-paper texture, slow reminder pulse)
- `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_storage.sql`
- `src/types/moneta.ts`
- `src/lib/ids.ts`, `src/lib/dates.ts`, `src/lib/escapeLike.ts`, `src/lib/contrast.test.ts` (WCAG AA verification)
- `src/lib/supabase.ts`
- `src/lib/data/DataAdapter.ts`, `src/lib/data/localAdapter.ts`, `src/lib/data/supabaseAdapter.ts`, `src/lib/data/index.ts`
- `src/lib/queries/entries.ts`, `tags.ts`, `palaces.ts`, `settings.ts`, `photos.ts`
- `src/lib/outbox.ts`
- `src/components/Button.tsx`, `Toast.tsx`, `Sheet.tsx`, `Stepper.tsx`, `ReminderBanner.tsx`
- `src/app/AuthGate.tsx`, `src/app/Layout.tsx`, `src/app/routes.tsx`, `src/main.tsx`, `src/sw.ts`
- **Check:** `tsc --noEmit`, `npm run build`, WCAG AA contrast unit test passes, app loads on desktop & phone viewports with zero console errors.

### Phase 1 — Capture and Log
- `src/lib/images.ts` (compression to 1600px long edge, JPEG 0.8)
- `src/features/capture/useDraft.ts` (IndexedDB `draft:current`, debounce 300 ms, BroadcastChannel `'moneta-draft'`)
- `src/features/capture/CaptureBox.tsx` (autoFocus, ref-read save, Enter/Shift+Enter/isComposing, paste image, touch overlay "Tap here, then speak", `?fallback=1` `FallbackMic.tsx`)
- `src/features/capture/PhotoStrip.tsx` (up to 6 photos, 48 px remove button)
- `src/features/capture/saveEntry.ts` (save pipeline + Undo toast restoring text, photos, startedAt and deleting newly created tags)
- `src/features/capture/CaptureScreen.tsx`
- `src/features/day/CalendarPopover.tsx` (`react-day-picker` with `entry_days` dots)
- `src/features/day/EntryCard.tsx`
- `src/features/day/EntryEditor.tsx` (edit text, tags, photos, time with `entry_date` recompute)
- `src/features/day/PhotoViewer.tsx`
- `src/features/day/DayScreen.tsx` (oldest-to-newest timeline, auto-scroll newest on today, soft delete + Undo + purge on expiry & app start)
- `src/lib/dates.test.ts`, `src/lib/outbox.test.ts`
- **Check:** Wispr simulated paste (`insertFromPaste`) + Enter saves note, reload mid-draft restores, past dates show entries, edit time across midnight moves entry, delete + Undo works, desktop & phone Playwright check + screenshots.

### Phase 2 — Unsaved-Note Reminder
- `src/features/capture/reminderReducer.ts` (pure state machine: `Idle | Drafting | Alerting | Stale | Saved`)
- `src/features/capture/reminderReducer.test.ts` (fake timers, exact delay, INPUT resets, interval repeats, Stale, SAVE from every state, reload resume, long gap single alert)
- `src/lib/notify.ts` (banner state, `navigator.vibrate`, preloaded Web Audio / `<audio>` soft chime + `unlockAudio`, SW `showNotification` when hidden, `navigator.setAppBadge` / `clearAppBadge`)
- `src/features/capture/useReminder.ts` (1 s interval, `visibilitychange` & `focus`, `navigator.wakeLock`, `navigator.locks` `'moneta-reminder'`, `reminder:state` persistence, restored-note banner)
- `src/components/ReminderBanner.tsx` (amber band, slow ≥1 s pulse, **Save it** + **Keep editing**, tap from other screens navigates to `/`)
- `src/features/settings/SettingsScreen.tsx` (reminder toggles & steppers, vibration, sound + Test button, text size Normal/Large/Extra large, notification permission, test reminder, Wispr help, privacy note, account & demo seed)
- Discard note button with 8 s Undo toast on CaptureScreen
- **Check:** Reminder unit tests pass; Playwright E2E verifies alert at configured delay, repeat, Save it, Keep editing, Discard + Undo, reload restore, banner across Day/Palaces.

### Phase 3 — Tags and Voice Tagging
- `src/features/capture/parseVoiceTags.ts` (spec §7.4 rules + table)
- `src/features/capture/parseVoiceTags.test.ts` (all spec §7.4 rows + edge cases)
- `src/features/capture/TagChips.tsx` (top 8 most-used tags + `+ Tag` dictatable input, check mark when selected)
- `src/features/tags/TagPicker.tsx` (reusable in EntryEditor & Capture)
- `src/features/tags/TagListScreen.tsx` (tag counts, create, rename, recolor from 8-ink palette, delete + Undo, Merge confirmation dialog -> `merge_tags`)
- `src/features/tags/TagDetailScreen.tsx` (Month / Year / All time segmented control, prev/next period, month headings with entry counts, links to `/day/:date?highlight=:id`)
- **Check:** `parseVoiceTags` unit tests pass; voice tagging ("...Tag study.") saves and creates/attaches tag; tag detail groups across days/months; merge moves entries cleanly.

### Phase 4 — Memory Palaces
- `src/features/palace/templates.ts` ("Home" 6-room template laid out in 2 rows with edges 1→6)
- `src/features/palace/PlaceNode.tsx` (custom React Flow node: ≥18 px label, sequence badge, linked entry count, 6 ink-tinted options)
- `src/features/palace/LinkEntryDialog.tsx` (search box, tag filter, recent entries, link/unlink without duplicating entry)
- `src/features/palace/NodePanel.tsx` (side sheet ≥768 px, bottom sheet <768 px; label, dictatable note with blur + 1 s idle autosave, walk order, color, linked entries)
- `src/features/palace/PalaceCanvas.tsx` (React Flow dot-grid paper canvas, `+ Add place`, double-click add, `onNodeDragStop` persist, edge connect without self-loops/duplicates, delete node/edge with Undo toast, 48 px zoom/fit controls)
- `src/features/palace/PalaceListScreen.tsx` (palace cards, New palace sheet with name + Blank/Home, delete palace with Undo)
- **Check:** Home template created, node dragged, note autosaved, entry linked, reload persists, deleting linked entry removes link cleanly.

### Phase 5 — Polish, Search, Onboarding, Seed Data & Audit
- `src/features/search/SearchScreen.tsx` (dictatable search input, tag filter, date range, `escapeLike`, 300 ms debounce, bold match highlight, click -> `/day/:date?highlight=:id` with static outline)
- `src/lib/escapeLike.test.ts`
- `src/app/Onboarding.tsx` (3 short skippable screens, practice Wispr box, "press enter" guide, notifications button, privacy note, reopenable from Settings)
- `src/lib/demoData.ts` (Appendix A: 5 tags, ~40 entries over 21 days leaving today empty, Home palace with notes & linked entries; "Load demo data" confirmation)
- `README.md` (overview, setup, env vars, Supabase migration steps, Wispr "press enter" setup, tests, demo data, platform limits, screenshots)
- Full Playwright visual & functional audit at 1440×900 and iPhone 14 (390×844), light & dark, Normal & Extra large text, and with reminder banner active. Save final screenshots to `/screenshots/`.
- **Check:** `tsc --noEmit`, `npm run test`, `npm run build` all pass with 0 errors; zero console errors; visual audit passes.
