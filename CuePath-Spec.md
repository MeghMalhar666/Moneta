# CuePath — Project Specification

*A voice-first memory companion for people with traumatic brain injury (TBI) and short-term memory loss. Built for the Wispr Flow Hackathon.*

This document is the single source of truth for the project. It is written for two readers: the team, who need to understand what is being built and why, and a coding agent, which needs to know exactly how the app behaves. Items marked **Decision** are choices made in this spec that can be changed, but should be changed here first.

---

## Contents

1. [Problem and users](#1-problem-and-users)
2. [Product overview and vocabulary](#2-product-overview-and-vocabulary)
3. [Scope](#3-scope)
4. [Architecture](#4-architecture)
5. [Tech stack](#5-tech-stack)
6. [Core flows](#6-core-flows)
7. [Feature specifications](#7-feature-specifications)
8. [Data model](#8-data-model)
9. [Frontend structure](#9-frontend-structure)
10. [Accessibility, privacy and platform limits](#10-accessibility-privacy-and-platform-limits)
11. [Build plan](#11-build-plan)
12. [Demo script](#12-demo-script)
13. [Risks and open decisions](#13-risks-and-open-decisions)

---

## 1. Problem and users

People with TBI or short-term memory loss often forget what just happened, what they were told, or what they were about to do. Many keep a typed log and read it back when they lose track of something. This approach breaks down in three ways:

- **Typing is slow.** By the time a sentence is typed, the thought may be gone.
- **Distraction ends the log.** If the person is interrupted mid-sentence, the unfinished note is often never completed.
- **Notes become scattered.** Without structure, a log gets hard to search, and the effort of organizing it is itself too much.

**Primary user:** a person with a memory impairment who logs events, instructions and tasks throughout the day.
**Secondary user:** a caregiver or family member who may help set the app up. They are not a target for MVP features.

**Core insight:** speech is faster than typing and takes less effort to start. Wispr Flow gives us reliable dictation into any text field, so the app can focus on what happens to the text afterward: keeping it, finding it, and making it stick.

---

## 2. Product overview and vocabulary

CuePath has three connected parts built around one record of entries.

| Part | What it does |
|---|---|
| **Daily log** | Every spoken note becomes a timestamped entry. The user opens any date on a calendar and sees that day's entries in time order. |
| **Tags** | The user creates their own tags and attaches them to entries. A tag gathers related entries across a month or year. |
| **Memory palaces** | The user builds a canvas of nodes representing a familiar place (for example, the rooms of their home) and attaches things to remember to each node. Nodes can link to log entries. |

A fourth element, the **unsaved-entry reminder**, protects the capture flow: if the user dictates something and forgets to save it, the app alerts them.

### Vocabulary (used consistently below and in code)

| Term | Meaning |
|---|---|
| **Entry** | One saved log item: text, optional photos, optional tags, and a time. |
| **Draft** | Text (and photos) in the capture box that has not been saved yet. |
| **Capture box** | The single text area on the home screen where dictated text lands. |
| **Session** | The period between the first input into an empty capture box and the save. One session becomes one entry. |
| **Tag** | A user-defined label attached to entries. |
| **Palace** | A named canvas holding nodes. |
| **Node** | A point on a palace canvas. Has a label, a note, a position, and optional links to entries. |

### Design principles

1. **Capture must cost almost nothing.** The app opens straight into the capture box, ready for dictation.
2. **Never lose what the user said.** Drafts are saved continuously; saving, undoing and recovering are all forgiving.
3. **The user organizes things their way.** Tags and palaces are user-defined. AI, if used, only suggests.
4. **Every text field is a voice field.** Because Wispr Flow works wherever text can be typed, every input in the app (search, tag names, node notes) is a normal text input.
5. **Low cognitive load.** One primary action per screen, large controls, plain language, undo instead of confirmation dialogs.

---

## 3. Scope

### MVP (must work in the demo)
- Voice capture through Wispr Flow into a focused capture box
- Save on Enter (or a large Save button) as a timestamped entry
- Photo attachment to an entry
- Calendar and day view with editable entries
- Custom tags: create, attach, voice-tagging, tag view, tag management
- Unsaved-entry reminder (in-app, while the app is open)
- Memory palaces: multiple palaces, node canvas, notes, links to entries

### Should have
- Global search across entries
- Reminder as a push notification when the app is not in the foreground
- Offline capture with later sync
- Palace templates (for example, "Home")

### Later / stretch
- AI palace suggestion from a short prompt
- Natural-language question answering over entries (answers only from recorded entries, never invented)
- Palace "rehearsal" mode that walks through nodes in order
- Caregiver sharing

### Non-goals
- Medical claims. CuePath supports memory; it is not a treatment, and any effect on retention would need clinical testing.
- Custom speech recognition. Wispr Flow is the voice layer.
- A 3D palace.

---

## 4. Architecture

```mermaid
flowchart LR
  U[User speaks] --> W[Wispr Flow - system dictation]
  W -->|inserts text into the focused field| C[Capture box]
  subgraph APP[CuePath PWA in the browser]
    C --> D[Draft store - IndexedDB]
    D --> R[Reminder engine]
    R --> SW[Service worker - notifications]
    C --> Q[Data layer - TanStack Query]
    UI[Day view, Tags, Palaces] --> Q
  end
  Q --> S[(Supabase - Postgres, Storage, Auth)]
```

### Responsibilities

| Component | Responsibility |
|---|---|
| **Wispr Flow** | Converts speech to text and inserts it into whichever text field has focus. It is an external, system-level tool. The app does not call a Wispr API. |
| **Capture box** | Receives text from Wispr (or the keyboard), detects the start of a session, and fires events when text changes. |
| **Draft store** | Persists the capture box text and any pending photos to IndexedDB on every change (debounced) so nothing is lost if the tab closes or the phone dies. |
| **Reminder engine** | Watches the draft and raises alerts when a draft has been left unsaved too long. |
| **Service worker** | Shows notifications and, in the later phase, receives push messages. Also makes the app installable as a PWA. |
| **Data layer** | Reads and writes entries, tags, photos and palaces. Caches results and applies optimistic updates so saves feel instant. |
| **Supabase** | Postgres for data, Storage for photos, Auth for identifying the user, Row Level Security so users only see their own data. |

### What Wispr Flow does and does not give us

Wispr Flow dictates text into the focused field. From the app's point of view, text simply arrives through ordinary input events. That has three consequences:

- The app **cannot** assume a live stream of speech with exact speech timestamps. It timestamps when text first appears in an empty capture box.
- The app **cannot** start Wispr Flow itself or hook the power button. The user starts dictation with Wispr's own hotkey or mobile keyboard (confirm exact keys and supported platforms in Wispr's documentation).
- The app **must** keep the capture box focused at all times, so that when the user triggers Wispr, the text goes into the right place.

**Demo insurance:** if Wispr is unavailable on the demo device, the browser's built-in speech recognition (Web Speech API) can feed the same capture box. It is a fallback only and should not be presented as the primary voice layer.

---

## 5. Tech stack

**Decision:** a single TypeScript codebase delivered as a Progressive Web App, so one build runs on phone and laptop without app-store distribution.

| Need | Choice | Why |
|---|---|---|
| Framework | React 18 + Vite + TypeScript | Fast setup, strong ecosystem, easy for a coding agent to scaffold |
| App shell | `vite-plugin-pwa` | Installable app, service worker, home-screen shortcut straight to Capture |
| Styling | Tailwind CSS | Fast to build large, high-contrast, consistent controls |
| Routing | React Router | Simple route-per-screen model |
| Server state | TanStack Query | Caching, optimistic updates, retries |
| Local UI state | Zustand | Small store for draft and reminder state |
| Local persistence | `idb-keyval` (IndexedDB) | Draft and pending photos survive reloads |
| Backend | Supabase (Postgres, Storage, Auth, Edge Functions) | Gives database, file storage, auth and row-level security without writing a server |
| Calendar | `react-day-picker` | Accessible calendar with day modifiers (dots on days that have entries) |
| Palace canvas | `@xyflow/react` (React Flow) | Draggable nodes, edges, zoom and pan out of the box |
| Dates | `date-fns` | Local-date handling and formatting |
| Image handling | `browser-image-compression` | Shrinks phone photos before upload |
| Validation | `zod` | Validates entries and settings |
| Voice input | Wispr Flow (required) | Hackathon requirement and primary voice layer |
| Fallback voice | Web Speech API | Backup only |

**Alternative if the team prefers fully local:** replace Supabase with Dexie (IndexedDB). This removes login and network risk at the demo but loses sync between phone and laptop.

---

## 6. Core flows

### 6.1 Capture and save

1. The user opens the app (or taps the home-screen shortcut). The **Capture** screen loads with the capture box focused.
2. The user triggers Wispr Flow and speaks. Text arrives in the capture box.
3. On the **first input** into an empty box, the app records `started_at = now` and the draft state becomes `Drafting`.
4. Every change is written to the draft store (debounced about 300 ms). Each change also resets the reminder's inactivity timer.
5. Optionally, the user taps the camera button. The photo is added to the draft's photo strip (held locally until save).
6. The user presses **Enter** (or the large Save button). Shift+Enter inserts a newline.
7. On save, the app:
   1. Rejects the save only if both text and photos are empty.
   2. Parses a trailing voice-tag command from the text (see 7.4).
   3. Creates the entry with a client-generated id, `started_at`, `saved_at = now`, and `entry_date` (the local calendar date of `started_at`).
   4. Shows it in the day cache immediately (optimistic update).
   5. Uploads photos, then inserts the entry, photo rows and tag links. If offline, the write goes to a retry queue.
   6. Clears the draft, cancels the reminder, and returns focus to the empty capture box.
   7. Shows a toast, "Saved 10:42 AM", with **Undo**.

### 6.2 Unsaved-entry reminder state machine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Drafting: first input
  Drafting --> Drafting: more input (timer resets)
  Drafting --> Alerting: no input for the reminder delay
  Alerting --> Alerting: repeat after interval (up to max repeats)
  Alerting --> Drafting: more input
  Alerting --> Stale: max repeats reached
  Stale --> Drafting: more input
  Drafting --> Saved: Enter or Save
  Alerting --> Saved: Enter or Save
  Stale --> Saved: Enter or Save
  Drafting --> Idle: draft cleared
  Saved --> Idle
```

**Decision:** the timer measures time since the **last input**, not since the first input. Dictation can take a while; what signals "forgot to save" is silence after text exists.

| Setting | Default | Notes |
|---|---|---|
| Reminder enabled | On | Settings screen |
| Delay before first alert | 45 seconds | Adjustable |
| Repeat interval | 30 seconds | Adjustable |
| Max repeats | 3 | Then the draft goes `Stale` and alerts stop |
| Vibration, sound, visual | Vibration and visual on, sound off | Each toggleable |

**Alert actions** (all fire together on each alert, subject to settings and platform support):

- **Visual:** a banner at the top of the screen reading "You have an unsaved note", with a slow pulse. **Pulse no faster than once per second.** Photosensitivity is common after brain injury; never use rapid flashing.
- **Vibration:** `navigator.vibrate([300, 150, 300])` where supported.
- **Notification:** `registration.showNotification(...)` through the service worker, with `requireInteraction: true` and a vibrate pattern, when permission is granted.
- **Sound:** a short chime, off by default.

**Keeping timers alive:** while a draft exists and the app is in the foreground, request a screen wake lock (`navigator.wakeLock`, where supported) so timers are not throttled by the screen turning off.

**On the next app open:** if a draft exists in the store, show it in the capture box with a banner, "Restored your unsaved note."

**Stale state:** after the last repeat, alerts stop but the draft stays. The Capture screen and the app icon area show a persistent "1 unsaved note" indicator until the user saves or discards it.

**Later phase, background reliability:** when a draft starts, the client asks a Supabase Edge Function to schedule a web push at `now + delay`. Saving cancels it. This is what makes the reminder work with the phone locked in a pocket; see section 10.

### 6.3 Finding something later

1. The user opens **Day** and sees today's entries in time order.
2. They tap the calendar icon, pick a date (days with entries show a dot), and the timeline updates.
3. Alternatively, they type or dictate a word in the search box, or open a tag and see everything under it grouped by month.

### 6.4 Building a memory palace

1. The user opens **Palaces** and taps New palace, choosing a blank canvas or the "Home" template.
2. On the canvas they add nodes, drag them into place, rename them, and optionally connect them with edges.
3. Tapping a node opens a side panel with its label, its note (the thing to remember), and its linked entries.
4. Using Link entry, the user searches entries by text, tag or date and attaches them to the node.
5. Positions and changes save automatically.

---

## 7. Feature specifications

### 7.1 Capture screen (`/`)

- A large multi-line capture box, autofocused on load, and **re-focused** after saving, after closing any dialog, and after returning to the tab.
- A camera button below the box, a photo strip showing pending photos with remove buttons, tag chips, and a large **Save** button.
- Enter saves. Shift+Enter makes a newline. On mobile keyboards where Enter inserts a newline, the Save button is the primary route.
- Photos: use `<input type="file" accept="image/*" capture="environment">`. Compress to about 1600 px on the long edge before upload. Multiple photos per entry.
- Tag chips: shows the user's most-used tags. Tapping one adds it to the current draft. The chip row scrolls horizontally.
- A small status line shows the draft state ("Saved draft", "Unsaved note").

**Acceptance criteria**
- Opening the app and dictating without tapping anything puts text in the capture box.
- Refreshing mid-draft restores the text and photos.
- Saving an empty box does nothing; saving a photo with no text is allowed.

### 7.2 Day view (`/day/:date`, default today)

- Header with the date, previous and next day arrows, and a calendar popover. Days that have entries carry a dot (one query returns the dates with entries for the visible month).
- Entries listed **oldest to newest** as a timeline. Each card shows the time, the text, photo thumbnails, tag chips, and Edit / Delete.
- **Edit:** change text, tags and photos, and also the displayed time (`started_at`). `saved_at` is never changed, so the record of when it was actually saved is kept. Set `edited_at` on every change.
- **Delete:** removes the entry with an Undo toast for several seconds before permanent deletion.
- Tapping a photo opens it full screen.
- Empty days show "Nothing recorded on this day."
- Filter bar: by tag.

### 7.3 Search (`/search`, also a box on the Day view)

- Plain text search over entry text, with optional filters for tag and date range.
- **MVP implementation:** `ilike '%term%'`. Upgrade to Postgres full-text search if time allows.
- Results show date, time and a text snippet, and open the day with that entry highlighted.
- The box is an ordinary input, so it can be dictated with Wispr Flow.

### 7.4 Tags (`/tags`, `/tags/:id`)

**Creating and attaching.** Tags can be created from the Tags screen or on the fly when tagging an entry. Names are case-insensitive and unique per user.

**Voice tagging.** The user can end an entry by saying a tag command:

- Rule: only the **last sentence** of the text is considered. If it starts with "tag" or "tags" followed by one or more names separated by commas or "and", it is a command.
- Examples: "Met Rahul about the project. Tag study." → text "Met Rahul about the project.", tag `study`. "Doctor said take it twice daily. Tags medicine and doctor." → two tags.
- Names match existing tags case-insensitively, ignoring trailing punctuation. Unknown names create new tags (the toast says so and offers Undo).
- A sentence containing "tag" elsewhere ("put a tag on it") is **not** a command. Only a final sentence that begins with the word is.
- The parser is a pure function (`parseVoiceTags(text, existingTags)`) with unit tests.

**Tag list screen.** Shows each tag with its color and entry count. Supports create, rename, recolor, delete (entries are kept; only the link is removed), and **merge** (move all links from tag A to tag B, remove duplicates, delete A).

**Tag detail screen.** Lists all entries with that tag, grouped by month, with a toggle for Month / Year / All time. Each entry links back to its day.

### 7.5 Memory palaces (`/palaces`, `/palaces/:id`)

- **List screen:** palace cards with name, node count, and a New palace button. Choose Blank or a template (**Home**: Entrance, Living room, Kitchen, Bedroom, Bathroom, Garden).
- **Canvas (React Flow):**
  - Add a node by the + button or double-click on empty canvas.
  - Drag to move. Positions save on `onNodeDragStop`.
  - Click a node name to edit it inline. Choose from a small color set.
  - Connect nodes with edges to show a route through the place.
  - Nodes have an optional `sequence` number so the user can mark the order they walk through the palace.
  - Delete a node or edge with Undo.
- **Node panel (side sheet on desktop, bottom sheet on mobile):**
  - Label
  - Note, the thing to remember at this location (dictatable)
  - Linked entries, with unlink
  - Link entry: search entries by text, tag or date and attach
- A single entry can be linked to several nodes across several palaces; the entry itself is never duplicated.
- **Honest framing:** the canvas is a visual aid for the memory palace technique, where the person mentally walks through a place they already know. It does not itself improve memory. Keep the first version simple, since elaborate palaces can be demanding for the target user.

### 7.6 Settings (`/settings`)

Reminder on or off, delay, interval, max repeats, vibration, sound, text size, a notifications permission button, and a sign-out button.

### 7.7 Stretch features (do not start until MVP works)

- **AI palace suggestion:** user prompt in, a structured JSON palace out (`{name, theme, nodes:[{label}]}`), rendered into the normal editable canvas. The AI never generates UI; it only generates this JSON.
- **Question answering over entries:** retrieval over the user's own entries. It must quote or cite the entry it used and say "I couldn't find that in your recordings" when nothing matches. It must never invent an answer.
- **Palace rehearsal:** steps through nodes by `sequence`, showing each node's note.

---

## 8. Data model

PostgreSQL via Supabase. All tables carry `user_id` and use Row Level Security (`user_id = auth.uid()`).

```sql
create table entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  text        text not null default '',
  started_at  timestamptz not null,           -- first input in the session; shown to the user
  saved_at    timestamptz not null default now(), -- when it was actually saved; never edited
  edited_at   timestamptz,
  entry_date  date not null                   -- local calendar date of started_at, computed on the client
);
create index on entries (user_id, entry_date);
create index on entries (user_id, started_at);

create table entry_photos (
  id           uuid primary key default gen_random_uuid(),
  entry_id     uuid not null references entries(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,                 -- {user_id}/{entry_id}/{uuid}.jpg in a private bucket
  created_at   timestamptz not null default now()
);

create table tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  color      text not null default '#3b82f6',
  created_at timestamptz not null default now()
);
create unique index on tags (user_id, lower(name));

create table entry_tags (
  entry_id uuid not null references entries(id) on delete cascade,
  tag_id   uuid not null references tags(id) on delete cascade,
  primary key (entry_id, tag_id)
);

create table palaces (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz not null default now()
);

create table palace_nodes (
  id        uuid primary key default gen_random_uuid(),
  palace_id uuid not null references palaces(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  label     text not null,
  note      text not null default '',
  x         double precision not null default 0,
  y         double precision not null default 0,
  color     text,
  sequence  integer                           -- optional walk order
);

create table palace_edges (
  id             uuid primary key default gen_random_uuid(),
  palace_id      uuid not null references palaces(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  source_node_id uuid not null references palace_nodes(id) on delete cascade,
  target_node_id uuid not null references palace_nodes(id) on delete cascade
);

create table node_entry_links (
  node_id  uuid not null references palace_nodes(id) on delete cascade,
  entry_id uuid not null references entries(id) on delete cascade,
  primary key (node_id, entry_id)
);

create table user_settings (
  user_id                  uuid primary key references auth.users(id) on delete cascade,
  reminder_enabled         boolean not null default true,
  reminder_delay_seconds   integer not null default 45,
  reminder_interval_seconds integer not null default 30,
  reminder_max_repeats     integer not null default 3,
  vibration_enabled        boolean not null default true,
  sound_enabled            boolean not null default false
);
```

**Notes**
- **Drafts are not in the database.** They live only in IndexedDB on the device, keyed `draft:current`, containing `{text, started_at, photos[], pendingTagIds[]}`.
- **Auth Decision:** use Supabase anonymous sign-in for the hackathon demo so there is no login friction. Move to email magic links before real use.
- **Photos:** private storage bucket. Display with short-lived signed URLs.
- **Time handling:** `entry_date` is computed on the client from `started_at` in the device's timezone, so late-night entries stay on the day the user experienced them.

---

## 9. Frontend structure

```
src/
  main.tsx
  app/
    routes.tsx               # route table
    Layout.tsx               # bottom nav: Capture, Day, Tags, Palaces
  features/
    capture/
      CaptureScreen.tsx
      CaptureBox.tsx         # focus management, input events
      PhotoStrip.tsx
      TagChips.tsx
      useDraft.ts            # draft store: text, photos, started_at, persistence
      useReminder.ts         # state machine, timers, alerts, wake lock
      parseVoiceTags.ts      # pure function + tests
      saveEntry.ts           # the save pipeline in 6.1
    day/
      DayScreen.tsx
      CalendarPopover.tsx
      EntryCard.tsx
      EntryEditor.tsx
    search/
      SearchScreen.tsx
    tags/
      TagListScreen.tsx
      TagDetailScreen.tsx
      mergeTags.ts
    palace/
      PalaceListScreen.tsx
      PalaceCanvas.tsx       # React Flow wrapper
      NodePanel.tsx
      LinkEntryDialog.tsx
      templates.ts           # "Home" etc.
    settings/
      SettingsScreen.tsx
  lib/
    supabase.ts
    queries/                 # TanStack Query hooks per table
    dates.ts                 # local date helpers
    images.ts                # compression
    notify.ts                # vibrate, notification, sound helpers
  sw.ts                      # service worker
```

**Routes:** `/` capture · `/day/:date` day view · `/search` · `/tags` · `/tags/:id` · `/palaces` · `/palaces/:id` · `/settings`.

**State split:** server data (entries, tags, palaces) lives in TanStack Query. Capture state (draft, reminder state) lives in Zustand and is mirrored to IndexedDB.

**Key implementation rules for the coding agent**
- `useReminder` is the only module that owns timers. It reads draft changes from `useDraft` and exposes `state`, `repeatCount` and `dismiss()`.
- All alert side effects go through `lib/notify.ts`, so each can be disabled per platform.
- Feature-detect everything (`'vibrate' in navigator`, `'wakeLock' in navigator`, `Notification`) and degrade silently.
- Never block saving on a network call. Write locally first and sync after.

---

## 10. Accessibility, privacy and platform limits

### Accessibility
- Minimum touch target 48 px. Base text 18 px or larger, with a text-size setting.
- High-contrast color scheme that meets WCAG AA. Never rely on color alone for meaning (tags show names).
- **No flashing faster than once per second.** Respect `prefers-reduced-motion` for all non-critical animation; the unsaved-note banner may still pulse slowly because it carries a safety function.
- Consistent layout, one primary action per screen, and plain wording.
- Destructive actions use **Undo**, not confirmation dialogs.
- Nothing times out in a way that loses data.

### Privacy
- Row Level Security on every table, private storage bucket, signed URLs for photos.
- No third-party analytics.
- Deleting an entry deletes its photos from storage.
- Dictation is processed by Wispr Flow under its own privacy terms; CuePath only receives the resulting text. Tell users this, and check Wispr's current policy.
- If the user records other people's speech, consent obligations may apply. Mention this in the app's onboarding text.

### Platform limits that affect the reminder

| Capability | Android Chrome | iOS Safari |
|---|---|---|
| Vibration API | Works while the page is active | **Not supported** |
| In-app visual alert | Works | Works |
| Notifications from a service worker | Works | Only when installed to the home screen (iOS 16.4 and later) |
| Timers with screen locked | Throttled or paused | Throttled or paused |
| Wake lock | Supported | Supported on recent versions |

**Consequence:** the MVP reminder works while the app is open and the screen is on. A reminder for a phone locked in a pocket needs web push (Phase 3) or a native app. The demo should show the in-app reminder and clearly state the push path as the next step. iOS cannot vibrate from a web page, so the visual alert and notification sound carry the reminder there.

---

## 11. Build plan

Each phase ends in something demonstrable. Do not start a phase until the previous one passes its checks.

### Phase 0 — Setup
- Vite + React + TypeScript + Tailwind, PWA plugin, Supabase project, anonymous auth, schema from section 8 with RLS.
- **Check:** the app loads, installs to a home screen, and a test row can be written.

### Phase 1 — Capture and daily log (core)
- Capture box with focus management, draft store with persistence, save pipeline, photos, day view with calendar, edit and delete with Undo.
- **Check:** with Wispr Flow, say a sentence, press Enter, and see it in today's timeline. Reload mid-draft and the text returns. Pick a past date and see that day's entries.

### Phase 2 — Unsaved-entry reminder
- `useReminder` state machine, in-app banner, vibration, notification, wake lock, settings.
- **Check:** dictate a sentence, do not save, and an alert fires after the delay and repeats up to the maximum. Saving stops it. Reopening restores the draft.

### Phase 3 — Tags
- Tag CRUD, chips on capture, voice tagging, tag view by month and year, merge.
- **Check:** "…Tag study." saves the entry with the `study` tag and strips the command. The tag view shows entries across several days.

### Phase 4 — Memory palaces
- Palace list and templates, React Flow canvas, node panel, entry linking.
- **Check:** create the Home palace, move nodes, write a note on a node, link an entry, reload, and everything persists.

### Phase 5 — Polish and stretch
- Search, offline retry queue, web push for the reminder, palace rehearsal, AI palace suggestion and retrieval.
- Accessibility pass, demo data, and a recorded backup of the demo.

---

## 12. Demo script

1. **Set the scene (15 s).** "A person with a memory impairment forgets things within minutes. Typing a note is too slow and gets interrupted."
2. **Capture.** Open the app, trigger Wispr Flow, say "Doctor said to take the blue tablet after dinner. Tag medicine." Press Enter. Show the new timeline entry with the tag.
3. **Photo.** Add a photo of an object to the next entry.
4. **Reminder.** Dictate a sentence and deliberately do not press Enter. The banner and vibration fire. Save it.
5. **Recall.** Open the calendar, jump to an earlier day, then open the `medicine` tag to show entries across weeks.
6. **Palace.** Open the Home palace, tap "Kitchen", show its note and the linked entry.
7. **Close.** "The user speaks, CuePath keeps it, and nothing is lost."

---

## 13. Risks and open decisions

| Risk | Mitigation |
|---|---|
| Wispr Flow fails live | Test on the demo machine early; keep the Web Speech fallback and a recorded run |
| Reminder not firing with a locked screen | State the limit honestly; demo in-app; document the web push plan |
| Palace canvas eats time | Cap at the Phase 4 spec; template and rehearsal are optional |
| Voice-tag false positives | Final-sentence-only rule, Undo on the toast, unit tests |
| Over-claiming | Present CuePath as a memory-support tool; no medical claims |

### Open decisions (confirm with the team)
1. **Backend:** Supabase (sync across devices) or Dexie (fully local, simpler demo)?
2. **Primary demo device:** phone or laptop? This decides which reminder channels matter.
3. **Reminder defaults:** are 45 s delay, 30 s interval and 3 repeats reasonable for the target user?
4. **Auth:** anonymous for the demo, or real accounts?
5. **Stretch priority:** if time remains, AI palace suggestion or question answering first?
