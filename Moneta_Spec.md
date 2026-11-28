# Moneta — Project Specification (v1.1)

*A voice-first memory companion for people with traumatic brain injury (TBI) and short-term memory loss. Built for the Wispr Flow Hackathon.*

This document is the single source of truth for the project. It is written for two readers: the team, who need to understand what is being built and why, and a coding agent, which needs to know exactly how the app behaves. Items marked **Decision** are choices made in this spec that can be changed, but should be changed here first.

---

## What changed from v1.0

**Name:** the project is renamed from CuePath to **Moneta** (after the Roman goddess of memory). This applies to the app name, PWA manifest, repo/folder, and identifiers such as `moneta-draft` and `moneta-reminder`.

These are corrections to problems in v1.0 that would have broken the prototype or the demo, followed by additions needed to actually build it.

**Corrections**

| # | Problem in v1.0 | Fix in v1.1 |
|---|---|---|
| C1 | Supabase was chosen "for sync between phone and laptop", but anonymous sign-in creates a **different user on every device**, so nothing would sync. | Demo uses one shared demo account signed in on both devices. Anonymous sign-in is only for single-device use and can be upgraded later without losing data (§8.4). |
| C2 | Wispr Flow does not stream words as you speak; it inserts the finished text in one go when you stop. A long dictation produces **no input events** for its whole length, so a 45 s "no input" timer could fire while the user is still talking. | Default delay raised to 60 s, and the timer only starts after text exists (§6.2). Known edge case documented. |
| C3 | "Opening the app and dictating without tapping anything" is not achievable on phones: mobile browsers do not open the keyboard (or let Wispr's iOS keyboard appear) from a programmatic focus. | Zero taps on desktop; **one tap** on mobile, with a large "Tap here, then speak" prompt (§7.1). |
| C4 | Wispr Flow has a built-in **"press enter"** voice command. v1.0 ignored it and required a key press or tap to save. | Saving fully by voice is now a headline feature: "…Tag medicine. Press enter." (§4.2, §12). |
| C5 | Join tables (`entry_tags`, `node_entry_links`) had no `user_id`, so the stated RLS rule `user_id = auth.uid()` could not be applied to them. | `user_id` added to every table, defaulting to `auth.uid()`. Full RLS and storage policies written out (§8.2, §8.3). |
| C6 | Delete-with-Undo relied on the page staying open until the toast expired; closing the tab would leave the entry half-deleted or not deleted. | Soft delete with `deleted_at`, purged later (§7.2, §8.1). |
| C7 | Deleting an entry cascaded its photo **rows** but not the photo **files** in Storage. | Purge step deletes storage objects first (§7.2). |
| C8 | Editing `started_at` did not update `entry_date`, so an edited entry could show on the wrong day. | `entry_date` is recomputed on every time edit (§7.2). |
| C9 | Tag merge was several client calls and could half-finish. | Single Postgres function `merge_tags` (§8.1). |
| C10 | The settings table lacked fields the spec relied on (visual alert toggle, text size, onboarding). | Added (§8.1). |
| C11 | Undo on the save toast was not defined. | Undo removes the entry and puts the text and photos back in the capture box (§6.1). |
| C12 | Two open tabs would each run their own reminder and overwrite each other's draft. | One tab owns the reminder via the Web Locks API; drafts sync through BroadcastChannel (§6.2). |
| C13 | Sound alerts fail silently because browsers block audio until the user interacts with the page. | Audio is unlocked on the first tap (§6.2). |
| C14 | The submission write-up left out the unsaved-entry reminder, the feature that most directly solves "distraction ends the log". | Corrected pitch text in Appendix B. |

**Additions:** Wispr Flow integration details (§4.2), onboarding (§7.7), loading/error/offline behaviour (§7.9), complete SQL including functions, policies and push tables (§8), environment and setup steps (§11), test plan (§12), seed data, team split and time budget (§13), demo-day checklist (§14).

---

## Contents

1. [Problem and users](#1-problem-and-users)
2. [Product overview and vocabulary](#2-product-overview-and-vocabulary)
3. [Scope](#3-scope)
4. [Architecture and Wispr Flow integration](#4-architecture-and-wispr-flow-integration)
5. [Tech stack](#5-tech-stack)
6. [Core flows](#6-core-flows)
7. [Feature specifications](#7-feature-specifications)
8. [Data model, security and backend functions](#8-data-model-security-and-backend-functions)
9. [Frontend structure](#9-frontend-structure)
10. [Accessibility, privacy and platform limits](#10-accessibility-privacy-and-platform-limits)
11. [Setup and environment](#11-setup-and-environment)
12. [Testing](#12-testing)
13. [Build plan, team split and time budget](#13-build-plan-team-split-and-time-budget)
14. [Demo script and demo-day checklist](#14-demo-script-and-demo-day-checklist)
15. [Risks and open decisions](#15-risks-and-open-decisions)
16. [Appendix A — Seed data](#appendix-a--seed-data)
17. [Appendix B — Submission text (corrected)](#appendix-b--submission-text-corrected)

---

## 1. Problem and users

People with TBI or short-term memory loss often forget what just happened, what they were told, or what they were about to do. Many keep a typed log and read it back when they lose track of something. This approach breaks down in three ways:

- **Typing is slow.** By the time a sentence is typed, the thought may be gone.
- **Distraction ends the log.** If the person is interrupted mid-sentence, the unfinished note is often never completed or saved.
- **Notes become scattered.** Without structure, a log gets hard to search, and the effort of organizing it is itself too much.

**Primary user:** a person with a memory impairment who logs events, instructions and tasks throughout the day.
**Secondary user:** a caregiver or family member who may help set the app up. They are not a target for MVP features, but onboarding (§7.7) should be easy for them to walk through with the user.

**Core insight:** speech is faster than typing and takes less effort to start. Wispr Flow gives us reliable dictation into any text field on Mac, Windows, iPhone and Android, so the app can focus on what happens to the text afterward: keeping it, finding it, and making it stick.

Each problem maps to a feature:

| Problem | Feature that addresses it |
|---|---|
| Typing is slow | Voice capture through Wispr Flow, save by saying "press enter" |
| Distraction ends the log | Continuous draft saving + unsaved-entry reminder |
| Notes become scattered | Calendar day view, user-defined tags, search, memory palaces |

---

## 2. Product overview and vocabulary

Moneta has three connected parts built around one record of entries, plus a safety net for capture.

| Part | What it does |
|---|---|
| **Daily log** | Every spoken note becomes a timestamped entry. The user opens any date on a calendar and sees that day's entries in time order. |
| **Tags** | The user creates their own tags and attaches them to entries, including by voice. A tag gathers related entries across a month or year. |
| **Memory palaces** | The user builds a canvas of nodes representing a familiar place (for example, the rooms of their home) and attaches things to remember to each node. Nodes can link to log entries. |
| **Unsaved-entry reminder** | If the user dictates something and forgets to save it, the app alerts them, and the draft is never lost. |

### Vocabulary (used consistently below and in code)

| Term | Meaning |
|---|---|
| **Entry** | One saved log item: text, optional photos, optional tags, and a time. |
| **Draft** | Text (and photos and pending tags) in the capture box that has not been saved yet. |
| **Capture box** | The single text area on the home screen where dictated text lands. |
| **Session** | The period between the first input into an empty capture box and the save. One session becomes one entry. |
| **Tag** | A user-defined label attached to entries. |
| **Palace** | A named canvas holding nodes. |
| **Node** | A point on a palace canvas. Has a label, a note, a position, an optional walk order, and optional links to entries. |
| **Outbox** | The local queue of writes that have not reached the server yet. |

### Design principles

1. **Capture must cost almost nothing.** The app opens straight into the capture box, ready for dictation.
2. **Never lose what the user said.** Drafts are saved continuously; saving, undoing and recovering are all forgiving.
3. **The user organizes things their way.** Tags and palaces are user-defined. AI, if used, only suggests.
4. **Every text field is a voice field.** Wispr Flow works wherever text can be typed, so every input in the app (search, tag names, node notes) is an ordinary text input. No custom input widgets that Wispr cannot type into.
5. **Low cognitive load.** One primary action per screen, large controls, plain language, Undo instead of confirmation dialogs.

---

## 3. Scope

### MVP (must work in the demo)
- Voice capture through Wispr Flow into a focused capture box
- Save on Enter (typed, or Wispr's "press enter" voice command) or a large Save button, as a timestamped entry
- Photo attachment to an entry
- Calendar and day view with editable entries
- Custom tags: create, attach, voice-tagging, tag view, tag management
- Unsaved-entry reminder (in-app, while the app is open)
- Memory palaces: multiple palaces, node canvas, notes, links to entries
- First-run onboarding (short)

### Should have
- Global search across entries
- Offline capture with later sync (outbox)
- Palace templates ("Home")
- App badge for an unsaved note (where supported)

### Later / stretch
- Reminder as a web push notification when the app is closed or the phone is locked
- AI palace suggestion from a short prompt
- Question answering over entries (answers only from recorded entries, never invented)
- Palace rehearsal mode that walks through nodes in order
- Caregiver sharing

### Non-goals
- Medical claims. Moneta supports memory; it is not a treatment, and any effect on retention would need clinical testing.
- Custom speech recognition. Wispr Flow is the voice layer.
- A 3D palace.
- Native apps for the hackathon.

---

## 4. Architecture and Wispr Flow integration

### 4.1 Architecture

```mermaid
flowchart LR
  U[User speaks] --> W[Wispr Flow - system dictation]
  W -->|inserts finished text into the focused field| C[Capture box]
  W -->|"press enter" command| K[Enter key event]
  K --> C
  subgraph APP[Moneta PWA in the browser]
    C --> D[Draft store - IndexedDB]
    D --> R[Reminder engine]
    R --> N[notify.ts - banner, vibration, sound]
    R --> SW[Service worker - notifications]
    C --> P[Save pipeline]
    P --> O[Outbox - IndexedDB]
    O --> Q[Data layer - TanStack Query]
    UI[Day, Search, Tags, Palaces] --> Q
  end
  Q --> S[(Supabase - Postgres, Storage, Auth, Edge Functions)]
```

| Component | Responsibility |
|---|---|
| **Wispr Flow** | Converts speech to text and inserts it into whichever text field has focus. External, system-level tool. The app does not call a Wispr API. |
| **Capture box** | Receives text from Wispr (or the keyboard), detects the start of a session, handles Enter, and keeps focus. |
| **Draft store** | Persists capture box text, pending photos (as blobs) and pending tags to IndexedDB on every change (debounced 300 ms), so nothing is lost if the tab closes or the phone dies. |
| **Reminder engine** | Watches the draft and raises alerts when a draft has been left unsaved too long. The only module that owns timers. |
| **notify.ts** | All alert side effects (banner, vibration, sound, notification, app badge), each feature-detected and individually switchable. |
| **Service worker** | Shows notifications, caches the app shell so it opens offline, makes the app installable. Later: receives web push. |
| **Save pipeline** | Turns a draft into an entry: parse voice tags, write locally, queue for the server, clear the draft. |
| **Outbox** | Holds writes (including photo blobs) until the server confirms them. Retries on reconnect and app start. |
| **Data layer** | TanStack Query hooks for reading and writing entries, tags, photos and palaces, with optimistic updates. |
| **Supabase** | Postgres for data, Storage for photos, Auth for the user, Row Level Security so users only see their own data. |

### 4.2 Wispr Flow: how it actually behaves, and what that means for the app

| Wispr behaviour | Consequence for Moneta |
|---|---|
| Desktop (Mac/Windows): hold the hotkey (Mac default `Fn`, Windows default `Ctrl + Win`) to talk; hands-free mode is `Fn + Space` / `Ctrl + Win + Space`. | The demo script shows the hotkey. The app never needs its own record button for the primary path. |
| Text is **inserted in one piece when dictation stops**, not word by word. | No input events arrive while the user is speaking. `started_at` is recorded when the first chunk lands (a few seconds after they began speaking; acceptable). The reminder must tolerate long silences during dictation (§6.2). |
| The text arrives through normal input/paste events (`insertFromPaste` on desktop; keyboard or accessibility insertion on mobile). | Listen to the `input` event (React `onChange`) and **never filter by `inputType`**. Always read the current value from the textarea itself. |
| **"Press enter" voice command** (experimental, off by default; enable in Flow Hub → Settings → Experimental). Saying "press enter" at the end of a dictation removes the phrase and presses Enter after pasting. | Users can dictate and save without touching anything: "Took my tablet. Tag medicine. Press enter." Our Enter handler saves. The voice-tag parser then sees "Tag medicine." as the last sentence, because Wispr has already stripped "press enter". Onboarding tells the user (or caregiver) how to turn this on. |
| Wispr only inserts into a **focused, editable** field. If no field is focused, it shows the transcript with a Copy button. | The capture box must stay focused (§7.1). If text ever ends up on the clipboard, a normal paste into the box works. |
| Wispr cleans up filler words, punctuation and formatting, and may format "tag study" as "Tag: study." or "Tags - medicine, doctor." | The voice-tag parser accepts an optional colon or dash after "tag"/"tags" and also trailing `#hashtags` (§7.4). |
| iPhone: Wispr is a **keyboard** the user switches to. Android (13+): a **floating bubble** above the user's normal keyboard. | On phones the user taps the box once to bring up the keyboard / bubble. Android is the easier phone demo (bubble + vibration support). |

**Demo insurance:** if Wispr is unavailable on the demo device, the browser's Web Speech API can feed the same capture box through a small mic button that only appears when `?fallback=1` is in the URL. It is a fallback and is not presented as the voice layer.

---

## 5. Tech stack

**Decision:** a single TypeScript codebase delivered as a Progressive Web App, so one build runs on phone and laptop without app-store distribution.

| Need | Choice | Why |
|---|---|---|
| Framework | React 18 + Vite + TypeScript | Fast setup, strong ecosystem, easy for a coding agent to scaffold |
| App shell | `vite-plugin-pwa` (injectManifest mode, custom `sw.ts`) | Installable, offline app shell, custom notification and push handling |
| Styling | Tailwind CSS | Large, high-contrast, consistent controls quickly |
| Routing | React Router | Route per screen |
| Server state | TanStack Query | Caching, optimistic updates, retries |
| Local UI state | Zustand | Draft and reminder state |
| Local persistence | `idb-keyval` (IndexedDB) | Draft, photo blobs and outbox survive reloads |
| Backend | Supabase (Postgres, Storage, Auth, Edge Functions) | Database, files, auth and row-level security without writing a server |
| Calendar | `react-day-picker` | Accessible calendar with day modifiers (dots) |
| Palace canvas | `@xyflow/react` (React Flow) | Draggable nodes, edges, zoom and pan |
| Dates | `date-fns` | Local-date handling and formatting |
| Images | `browser-image-compression` | Shrinks phone photos before upload |
| Validation | `zod` | Validates settings, outbox items, AI output |
| IDs | `crypto.randomUUID()` | Client-generated ids make retries safe |
| Tests | Vitest + Testing Library | Unit tests for parser and reminder logic |
| Hosting | Vercel or Netlify | HTTPS (required for service workers, notifications and wake lock) |
| Voice input | Wispr Flow (required) | Hackathon requirement and primary voice layer |
| Fallback voice | Web Speech API | Backup only |

**Alternative if the team prefers fully local:** replace Supabase with Dexie (IndexedDB). This removes login and network risk at the demo but loses sync between phone and laptop. The data layer is written behind `lib/queries/*` hooks so this swap touches only that folder.

---

## 6. Core flows

### 6.1 Capture and save

1. The user opens the app (or taps the home-screen shortcut). The **Capture** screen loads with the capture box focused. On a phone, the box shows "Tap here, then speak" until it has focus.
2. The user triggers Wispr Flow and speaks. When they stop, the text lands in the capture box.
3. On the **first input** into an empty box, the app records `started_at = now` and the draft state becomes `Drafting`.
4. Every change is written to the draft store (debounced 300 ms) and resets the reminder's inactivity timer.
5. Optionally, the user taps the camera button or pastes an image. The photo is compressed and held in the draft as a blob.
6. The user saves: presses **Enter**, says **"press enter"** through Wispr, or taps the large **Save** button. Shift+Enter inserts a newline. Ignore Enter while an IME composition is in progress (`event.nativeEvent.isComposing`).
7. On save, the app:
   1. Reads the text from the textarea (not from debounced state), trims trailing whitespace.
   2. Rejects the save only if both text and photos are empty (gentle shake, no error dialog).
   3. Runs `parseVoiceTags(text, existingTags)` (§7.4) and merges the result with tags picked from chips.
   4. Builds the entry with a client id, `started_at`, `saved_at = now`, `entry_date = localDate(started_at)`.
   5. Inserts it into the day cache immediately (optimistic update).
   6. Adds one outbox item containing the entry, photo blobs, existing tag ids and any new tag names, then clears the draft, cancels the reminder and refocuses the empty box.
   7. Shows a toast: "Saved 10:42 AM · tagged medicine" with **Undo** (8 s).
   8. The outbox processor (§7.9) uploads photos, creates new tags, inserts the entry, photo rows and tag links. Inserts use the client id with `upsert … ignoreDuplicates`, so a retry never duplicates.
8. **Undo on the save toast:** removes the entry (from the outbox if not yet sent, otherwise hard-deletes it and its photos), and puts the original text (including the spoken tag command), photos and `started_at` back into the capture box. Tags that were created only by this save are deleted again.

### 6.2 Unsaved-entry reminder

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Drafting: first input
  Drafting --> Drafting: more input (timer resets)
  Drafting --> Alerting: no input for the reminder delay
  Alerting --> Alerting: repeat after interval (up to max repeats)
  Alerting --> Drafting: more input
  Alerting --> Drafting: user taps "Keep editing"
  Alerting --> Stale: max repeats reached
  Stale --> Drafting: more input
  Drafting --> Saved: Enter, "press enter" or Save
  Alerting --> Saved: Enter, "press enter" or Save
  Stale --> Saved: Enter, "press enter" or Save
  Drafting --> Idle: draft discarded
  Alerting --> Idle: draft discarded
  Stale --> Idle: draft discarded
  Saved --> Idle
```

**Decision:** the timer measures time since the **last input**, not since the first. What signals "forgot to save" is silence after text exists.

**Implementation as a pure reducer.** The state machine is a pure function `reminderReducer(state, event, now)` with events `INPUT`, `TICK`, `SAVE`, `DISCARD`, `KEEP_EDITING`. The hook `useReminder` only stores `lastInputAt` and `nextAlertAt` as timestamps, runs a single 1-second interval that dispatches `TICK`, and also dispatches `TICK` on `visibilitychange` and `focus`. Because due times are computed from timestamps rather than countdowns, throttled or paused timers simply catch up when the page becomes visible again.

| Setting | Default | Notes |
|---|---|---|
| Reminder enabled | On | |
| Delay before first alert | **60 seconds** (was 45) | Long Wispr dictations produce no input events while speaking (§4.2); 60 s avoids firing mid-sentence. Range 20–300 s. |
| Repeat interval | 30 seconds | Range 15–300 s |
| Max repeats | 3 | Then the draft goes `Stale` and alerts stop |
| Visual alert | On | Cannot be turned off while the reminder is on (it is the one channel that works everywhere) |
| Vibration | On | Android only |
| Sound | Off | |

**Known edge case:** a single hands-free dictation longer than the delay, started after text already exists, can trigger one alert while the user is still speaking. The alert is a calm banner, and the next input clears it. Accepted for the prototype.

**Alert actions** (all fire together on each alert, subject to settings and platform support):

- **Visual:** a banner at the top of every screen: "You have an unsaved note" with two large buttons, **Save it** and **Keep editing**, and a slow pulse. **Pulse no faster than once per second.** Photosensitivity is common after brain injury; never use rapid flashing. Tapping the banner from another screen navigates to Capture.
- **Vibration:** `navigator.vibrate([300, 150, 300])` where supported.
- **Notification:** only when the page is **hidden** (to avoid double alerts), via `registration.showNotification("You have an unsaved note", { body: first 80 chars of draft, tag: "moneta-draft", renotify: true, requireInteraction: true })`. Clicking it focuses or opens the app on Capture.
- **Sound:** a short soft chime from a preloaded `<audio>` element. Browsers block audio until the user has interacted with the page, so `notify.unlockAudio()` plays and pauses the audio silently on the first tap or key press of each session.
- **App badge:** `navigator.setAppBadge(1)` in `Alerting` and `Stale`, cleared on save or discard (installed PWAs, where supported).

**Keeping timers alive:** while a draft exists and the page is visible, request a screen wake lock (`navigator.wakeLock.request('screen')`); release it on save/discard; re-request on `visibilitychange` because the lock is dropped when the page is hidden.

**Multiple tabs:** only one tab runs the reminder. Each tab calls `navigator.locks.request('moneta-reminder', ...)` and only the holder runs timers. Draft changes are broadcast on a `BroadcastChannel('moneta-draft')` so every open tab shows the same draft. Where Web Locks are missing, every tab runs the reminder (acceptable).

**On the next app open:** if a draft exists in the store, show it in the capture box with a banner, "Restored your unsaved note from 3:12 PM", and go to `Drafting` (alerts restart from now).

**Stale state:** after the last repeat, alerts stop but the draft stays. The Capture screen and the bottom-nav Capture icon show a persistent "1 unsaved note" dot until the user saves or discards.

**Discard:** a small "Discard note" text button below the capture box (only when a draft exists). It clears the draft and shows an Undo toast for 8 s.

**Later phase, background reliability:** see §8.5 (web push).

### 6.3 Finding something later

1. The user opens **Day** and sees today's entries in time order, scrolled to the most recent.
2. They tap the calendar icon, pick a date (days with entries show a dot), and the timeline updates.
3. Alternatively, they type or dictate a word in the search box, or open a tag and see everything under it grouped by month.

### 6.4 Building a memory palace

1. The user opens **Palaces** and taps **New palace**, choosing Blank or the "Home" template, and names it.
2. On the canvas they add nodes, drag them into place, rename them, and optionally connect them with edges.
3. Tapping a node opens a panel with its label, its note (the thing to remember), its walk order and its linked entries.
4. Using **Link entry**, the user searches entries by text, tag or date and attaches them to the node.
5. Positions and changes save automatically.

---

## 7. Feature specifications

### 7.1 Capture screen (`/`)

**Layout (top to bottom):** reminder banner slot · date and time ("Saturday 28 November, 7:44 PM") · capture box (at least 40% of viewport height) · draft status line · photo strip · tag chips · large Save button (full width, 64 px tall) · "Discard note" link (only with a draft).

**Focus rules**
- `autoFocus` on load. Re-focus after saving, after closing any dialog/sheet/toast action, on `visibilitychange` to visible, and on window `focus`.
- Never steal focus while another text field (search, tag name) is focused.
- On touch devices, if the box is not focused, show an overlay hint "Tap here, then speak" inside it.

**Input**
- Enter saves; Shift+Enter newline; ignore Enter during IME composition.
- On mobile keyboards where Enter inserts a newline, Wispr's "press enter" still triggers our handler on desktop; on phones the Save button is the dependable route (test the Android bubble's "press enter" on the demo phone).
- Paste of an image file adds it as a photo.

**Photos**
- `<input type="file" accept="image/*" capture="environment" multiple>` behind a large camera button labelled "Add photo".
- Compress to 1600 px long edge, JPEG quality 0.8, before storing in the draft.
- Up to 6 photos per entry. Each thumbnail has a 48 px remove button.

**Tag chips**
- Up to 8 most-used tags, horizontal scroll, plus a "+ Tag" chip that opens a small input (dictatable) to create or pick a tag.
- Selected chips are highlighted with a check mark (not color alone).

**Status line:** "Draft saved on this device" while drafting; "Unsaved note — say 'press enter' or tap Save" when alerting; nothing when empty.

**Acceptance criteria**
- Desktop: opening the app and dictating with Wispr, without clicking anything, puts text in the capture box.
- Phone: one tap on the box, then dictating, puts text in the box.
- Dictating "Took my tablet. Press enter." (with Wispr's command enabled) saves the entry without touching anything (desktop).
- Refreshing mid-draft restores the text, photos and selected tags.
- Saving an empty box does nothing; saving a photo with no text is allowed.
- After saving, the box is empty and focused within 100 ms.

### 7.2 Day view (`/day/:date`, `date` = `yyyy-MM-dd` in local time, default today)

- Header: the date in words ("Today, Saturday 28 November"), previous/next day arrows (48 px), a "Today" button when not on today, and a calendar popover.
- Calendar dots: one call to `entry_days(from, to)` (§8.1) for the visible month.
- Entries listed **oldest to newest** as a timeline; on today, auto-scroll to the newest.
- Each card: time (large), text, photo thumbnails, tag chips, a small cloud-off icon if the entry is still in the outbox, and Edit / Delete buttons.
- **Edit** (inline editor or bottom sheet): text, tags, photos (add/remove), and the displayed time (`started_at`). On save: set `edited_at = now`, recompute `entry_date` from the new `started_at`; if the date changed, toast "Moved to Tuesday 24 November" with a link. `saved_at` is never changed.
- **Delete:** sets `deleted_at = now` (optimistically hidden), Undo toast for 8 s. Undo clears `deleted_at`. When the toast expires, the client purges: deletes the photo files from Storage, then hard-deletes the row (photos, tag links and node links cascade). On app start, the client also purges any of its own entries with `deleted_at` older than 1 minute, so a closed tab never leaves half-deleted entries.
- Tapping a photo opens it full screen (signed URL, 1 hour).
- Empty days: "Nothing recorded on this day." plus, on today, a button "Record something".
- Filter bar: tag filter (chips). Search box at the top links to `/search?q=`.
- All queries exclude `deleted_at is not null`.

### 7.3 Search (`/search?q=&tag=&from=&to=`)

- One large text input (dictatable), optional tag filter and date range.
- **MVP:** `.ilike('text', '%' + escapeLike(q) + '%')` where `escapeLike` escapes `\`, `%` and `_`. Debounce 300 ms. Newest first, limit 50.
- **Upgrade if time allows:** a generated `tsvector` column with a GIN index and `websearch_to_tsquery`.
- Results show date, time and a snippet with the matched words in bold; tapping opens `/day/:date?highlight=:entryId`, which scrolls to and briefly outlines the entry (static outline, no flashing).
- Empty result: "Nothing found for 'blue tablet'. Try fewer words."

### 7.4 Tags (`/tags`, `/tags/:id`)

**Creating and attaching.** From the Tags screen, the "+ Tag" chip on Capture, or the entry editor. Names are trimmed, internal spaces collapsed, max 30 characters, case-insensitive unique per user. New tags get the next color from a fixed accessible palette of 8.

**Voice tagging — `parseVoiceTags(text, existingTags) → { text, tagNames, matchedTagIds, newTagNames }`**

Rules:
1. Split the text into sentences on `.`, `!`, `?` or newline. Consider **only the last non-empty sentence**.
2. It is a command if it matches, case-insensitively:
   `^(?:hashtag|tags?)\s*[:\-–]?\s+(.+)$`
3. Split the captured list on commas, `&`, and the word "and". Trim each name, strip trailing punctuation and quotes, drop empties, dedupe case-insensitively.
4. Also accept a last sentence made only of hashtags: `#study #doctor`.
5. If a command is found, remove that sentence from the text and trim. If the remaining text is empty and there are no photos, the save is rejected with the message "Say what to remember before the tag."
6. Each name matches an existing tag case-insensitively; otherwise it becomes a new tag (toast says "New tag: doctor" and Undo covers it).
7. A sentence containing "tag" elsewhere ("put a tag on it", "I tagged the box") is **not** a command.

| Input | Text saved | Tags |
|---|---|---|
| `Met Rahul about the project. Tag study.` | `Met Rahul about the project.` | study |
| `Doctor said take it twice daily. Tags medicine and doctor.` | `Doctor said take it twice daily.` | medicine, doctor |
| `Keys are in the blue bowl. Tag: home.` | `Keys are in the blue bowl.` | home |
| `Call mom tonight. Tags - family, calls` | `Call mom tonight.` | family, calls |
| `Bought milk. #shopping #home` | `Bought milk.` | shopping, home |
| `Put a tag on the suitcase.` | unchanged | none |
| `Tag study.` | rejected (no content) | — |
| `Medicine at 8. Tag Medicine.` (tag "medicine" exists) | `Medicine at 8.` | existing medicine |

**Tag list screen.** Each tag with its color dot, name and entry count (from the `tag_counts` view). Actions: create, rename, recolor, delete (entries kept, links removed; Undo), and **merge** ("Merge into…" picker → `merge_tags` RPC; Undo is not offered, so this one action uses a confirmation step that names both tags and the number of entries moved).

**Tag detail screen.** Entries with that tag, grouped under month headings ("November 2026 · 12 entries"), with a segmented control Month / Year / All time and previous/next arrows for the period. Each entry links to its day.

### 7.5 Memory palaces (`/palaces`, `/palaces/:id`)

- **List screen:** palace cards with name, node count and last updated; **New palace** opens a sheet: name (dictatable) and Blank / Home.
- **Home template:** Entrance, Living room, Kitchen, Bedroom, Bathroom, Garden — laid out left to right in two rows, with `sequence` 1–6 and edges connecting them in order.
- **Canvas (React Flow):**
  - Add a node with the large **+ Add place** button (placed at the viewport center) or by double-clicking empty canvas (desktop).
  - Drag to move; save position on `onNodeDragStop`.
  - Custom node component: label (≥18 px), sequence badge, a small count of linked entries, color from 6 options.
  - Connect nodes with edges (drag from handle); no self-loops, no duplicate edges.
  - Delete a selected node or edge with a Delete button; Undo toast restores it (and its links and edges).
  - Fit-to-view button; zoom controls are 48 px.
- **Node panel** (side sheet ≥ 768 px wide, bottom sheet below):
  - Label, Note (multi-line, dictatable, autosave on blur and after 1 s idle), Walk order (number), Color.
  - Linked entries (date, time, first line) with Unlink.
  - **Link entry** dialog: search box, tag filter, recent entries list; tap to link. One entry can be linked to several nodes across several palaces; the entry is never duplicated.
- **Honest framing:** the canvas is a visual aid for the memory palace technique, where the person mentally walks through a place they already know. It does not itself improve memory. Keep it simple; elaborate palaces can be demanding for the target user.

**Acceptance criteria:** create the Home palace, move a node, write a note, link an entry, reload: everything persists. Deleting the linked entry removes it from the node without errors.

### 7.6 Settings (`/settings`)

Reminder on/off, delay, interval, max repeats (stepper controls, not sliders), vibration, sound (with a "Test" button that also unlocks audio), text size (Normal 18 / Large 20 / Extra large 24 px), notifications permission button (shows current state), "Send a test reminder" button, Wispr setup help (how to turn on "press enter"), privacy note, account section (signed-in email or "This device only" + upgrade, sign out), and, in demo builds, "Load demo data".

Settings load from `user_settings`; if no row exists, insert defaults (`upsert`). Changes save immediately.

### 7.7 Onboarding (first run, 3 short screens, skippable, reopenable from Settings)

1. **What Moneta does** — "Speak a note, Moneta keeps it." One sentence each on log, tags, palaces.
2. **Try Wispr Flow** — a practice text box: "Click here and say 'Hello Moneta'." Shows a check when text arrives. Instructions for turning on "press enter" in Wispr's Experimental settings, and a reminder that Wispr is set up separately.
3. **Reminders and privacy** — button to allow notifications (permission is requested only from this tap), plain-language privacy note, and: "If you record what other people say, ask them first."

Store `onboarding_done` in `user_settings`.

### 7.8 Navigation and layout

Bottom navigation with four large labelled icons: **Capture · Day · Tags · Palaces**; Settings is a gear in the header. On screens ≥ 1024 px, the nav becomes a left rail. The reminder banner and toasts render in the shared `Layout`, so they appear on every screen.

### 7.9 Loading, errors and offline

- **Optimistic first:** saves, edits, deletes and palace changes appear instantly.
- **Outbox:** every write goes through `lib/outbox.ts`. Items are `{ id, kind, payload, photoBlobs?, attempts, lastError }` stored in IndexedDB. The processor runs on app start, on the `online` event, after each enqueue, and every 30 s while items remain. Backoff: 2 s, 5 s, 15 s, 60 s, then every 60 s. Items are processed in order.
- **Status:** a small header chip "3 notes waiting to sync" when the outbox is non-empty; per-entry cloud-off icon.
- **Never** show a blocking error for a save. Errors go to the outbox's `lastError` and a quiet chip.
- **Offline reads:** TanStack Query caches persist in memory; the service worker caches the app shell so the app opens offline and capture works. (Persisting the query cache to IndexedDB is a should-have.)
- **Loading:** skeleton cards on Day, Tags and Search; never a full-screen spinner over the capture box.
- **Auth failure at start:** capture still works and writes to the outbox; a banner offers to retry sign-in.

### 7.10 Stretch features (do not start until MVP works)

- **AI palace suggestion:** Edge Function `suggest-palace` takes a short prompt and returns JSON `{ name, nodes: [{ label, note? }] }`, validated with zod and rendered into the normal editable canvas (laid out like the template). The API key stays in the Edge Function. The AI never generates UI.
- **Question answering over entries:** Edge Function `ask` retrieves candidate entries (full-text search, then optionally embeddings), and the model must answer only from them, cite each entry used (date and time, linking to it), and reply "I couldn't find that in your recordings" when nothing matches.
- **Palace rehearsal:** `/palaces/:id/rehearse` steps through nodes by `sequence`, showing one node at a time with its note and linked entries, with large Next / Back buttons.
- **Web push reminder:** §8.5.

---

## 8. Data model, security and backend functions

PostgreSQL via Supabase. Run the SQL below in order as migrations (`supabase/migrations/`).

### 8.1 Tables, indexes, views and functions

```sql
-- 0001_schema.sql
create extension if not exists pgcrypto;

create table entries (
  id          uuid primary key default gen_random_uuid(),  -- client sends its own uuid
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text        text not null default '',
  started_at  timestamptz not null,                 -- first input of the session; shown to the user; editable
  saved_at    timestamptz not null default now(),   -- when it was actually saved; never edited
  edited_at   timestamptz,
  entry_date  date not null,                        -- local date of started_at, computed on the client
  deleted_at  timestamptz                           -- soft delete (Undo window)
);
create index entries_user_date    on entries (user_id, entry_date) where deleted_at is null;
create index entries_user_started on entries (user_id, started_at) where deleted_at is null;

create table entry_photos (
  id           uuid primary key default gen_random_uuid(),
  entry_id     uuid not null references entries(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null,        -- {user_id}/{entry_id}/{photo_id}.jpg in bucket entry-photos
  width        int,
  height       int,
  created_at   timestamptz not null default now()
);
create index entry_photos_entry on entry_photos (entry_id);

create table tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 30),
  color      text not null default '#2563eb',
  created_at timestamptz not null default now()
);
create unique index tags_user_name on tags (user_id, lower(name));

create table entry_tags (
  entry_id uuid not null references entries(id) on delete cascade,
  tag_id   uuid not null references tags(id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (entry_id, tag_id)
);
create index entry_tags_tag on entry_tags (tag_id);

create table palaces (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table palace_nodes (
  id        uuid primary key default gen_random_uuid(),
  palace_id uuid not null references palaces(id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label     text not null,
  note      text not null default '',
  x         double precision not null default 0,
  y         double precision not null default 0,
  color     text,
  sequence  integer                                 -- optional walk order
);
create index palace_nodes_palace on palace_nodes (palace_id);

create table palace_edges (
  id             uuid primary key default gen_random_uuid(),
  palace_id      uuid not null references palaces(id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_node_id uuid not null references palace_nodes(id) on delete cascade,
  target_node_id uuid not null references palace_nodes(id) on delete cascade,
  check (source_node_id <> target_node_id),
  unique (source_node_id, target_node_id)
);

create table node_entry_links (
  node_id  uuid not null references palace_nodes(id) on delete cascade,
  entry_id uuid not null references entries(id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (node_id, entry_id)
);
create index node_entry_links_entry on node_entry_links (entry_id);

create table user_settings (
  user_id                   uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  reminder_enabled          boolean not null default true,
  reminder_delay_seconds    integer not null default 60  check (reminder_delay_seconds between 20 and 300),
  reminder_interval_seconds integer not null default 30  check (reminder_interval_seconds between 15 and 300),
  reminder_max_repeats      integer not null default 3   check (reminder_max_repeats between 1 and 10),
  vibration_enabled         boolean not null default true,
  sound_enabled             boolean not null default false,
  text_size                 text    not null default 'normal' check (text_size in ('normal','large','xlarge')),
  onboarding_done           boolean not null default false,
  timezone                  text                     -- IANA zone, e.g. 'Asia/Kolkata'; used by web push copy
);

-- Tag counts for the tag list (respects RLS of the caller)
create view tag_counts with (security_invoker = true) as
  select t.id, t.name, t.color, count(e.id) as entry_count
  from tags t
  left join entry_tags et on et.tag_id = t.id
  left join entries e on e.id = et.entry_id and e.deleted_at is null
  group by t.id;

-- Days that have entries, for calendar dots
create function entry_days(p_from date, p_to date)
returns setof date language sql stable security invoker as $$
  select distinct entry_date from entries
  where entry_date between p_from and p_to and deleted_at is null
  order by 1;
$$;

-- Merge tag p_from into p_to in one transaction
create function merge_tags(p_from uuid, p_to uuid)
returns void language plpgsql security invoker as $$
begin
  if p_from = p_to then return; end if;
  if not exists (select 1 from tags where id = p_to) then
    raise exception 'target tag not found';
  end if;
  insert into entry_tags (entry_id, tag_id, user_id)
    select entry_id, p_to, user_id from entry_tags where tag_id = p_from
  on conflict do nothing;
  delete from tags where id = p_from;   -- cascades its remaining links
end $$;

-- Keep palaces.updated_at fresh
create function touch_palace() returns trigger language plpgsql as $$
begin
  update palaces set updated_at = now() where id = coalesce(new.palace_id, old.palace_id);
  return null;
end $$;
create trigger palace_nodes_touch after insert or update or delete on palace_nodes
  for each row execute function touch_palace();
```

`security invoker` means every function and the view run with the caller's permissions, so RLS still applies. Because RLS hides other users' rows, `merge_tags` cannot touch tags the caller does not own.

### 8.2 Row Level Security

```sql
-- 0002_rls.sql
do $$
declare t text;
begin
  foreach t in array array[
    'entries','entry_photos','tags','entry_tags','palaces',
    'palace_nodes','palace_edges','node_entry_links','user_settings'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy own_rows on %I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
```

Note for later hardening: a join row could reference another user's id (for example a `tag_id` they do not own). UUIDs are unguessable, so this is acceptable for the prototype; before real use, add `with check` sub-queries confirming the referenced rows belong to the caller.

### 8.3 Storage

```sql
-- 0003_storage.sql
insert into storage.buckets (id, name, public) values ('entry-photos', 'entry-photos', false);

create policy photos_select on storage.objects for select to authenticated
  using (bucket_id = 'entry-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'entry-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'entry-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
```

Photos are displayed with `createSignedUrls` (batched, 1-hour expiry) and cached by TanStack Query for 50 minutes.

### 8.4 Auth

- **Decision (demo):** create one demo account (email + password) in the Supabase dashboard and sign in with it on both demo devices, so the phone and laptop share data. The login screen is hidden behind `VITE_DEMO_EMAIL` / `VITE_DEMO_PASSWORD` auto-sign-in in demo builds.
- **Single-device use:** `signInAnonymously()` on first open, no login screen. Anonymous users cannot get back into their account after signing out, clearing browser data, or switching devices, so Settings shows "Saved on this device only" with an **Add email to keep your notes** button.
- **Upgrade path:** `supabase.auth.updateUser({ email })` links an email to the anonymous user; after verification the user id stays the same, so all data carries over. Then email magic links sign in on other devices.
- Enable in the Supabase dashboard: Anonymous sign-ins; Email provider; manual identity linking if OAuth is added later.

### 8.5 Web push (stretch)

```sql
-- 0004_push.sql
create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

create table scheduled_reminders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fire_at    timestamptz not null,
  repeats_left int not null,
  interval_seconds int not null,
  status     text not null default 'pending' check (status in ('pending','sent','cancelled')),
  created_at timestamptz not null default now()
);
create index scheduled_reminders_due on scheduled_reminders (fire_at) where status = 'pending';
-- add both tables to the RLS loop in 0002
```

- When the reminder enters `Drafting`, the client upserts one `pending` row with `fire_at = lastInputAt + delay` (debounced 5 s, at most one pending row per user). Save or discard sets it to `cancelled`.
- A `pg_cron` job every minute calls Edge Function `send-due-reminders` (service role), which sends web push (VAPID) to the user's subscriptions for due rows, then reschedules (`repeats_left - 1`) or marks `sent`.
- The service worker's `push` handler shows the same notification as §6.2 and skips it if a Moneta window is visible.
- Push is per user, not per device, so in a multi-device setup every device is notified. Acceptable.
- Minute-level cron means alerts can be up to 60 s late. Acceptable.

### 8.6 Local storage (IndexedDB keys)

| Key | Content |
|---|---|
| `draft:current` | `{ text, startedAt, lastInputAt, photos: [{ id, blob, width, height }], pendingTagIds: [] }` |
| `outbox:<id>` | Outbox item (§7.9) |
| `reminder:state` | `{ state, repeatCount, nextAlertAt }` so a reload resumes correctly |
| `prefs:local` | Device-only preferences (last route, dismissed hints) |

### 8.7 Time handling

- `started_at` and `saved_at` are stored as UTC `timestamptz`.
- `entry_date` is computed on the client as `format(started_at, 'yyyy-MM-dd')` in the device's local timezone, so a late-night entry stays on the day the user experienced it. Day view queries use `entry_date`, never UTC ranges.
- Times are shown in the device's local time with a 12- or 24-hour clock from the locale.

---

## 9. Frontend structure

```
src/
  main.tsx
  app/
    routes.tsx               # route table
    Layout.tsx               # nav, reminder banner slot, toasts, outbox chip
    AuthGate.tsx             # demo auto-sign-in / anonymous sign-in
    Onboarding.tsx
  features/
    capture/
      CaptureScreen.tsx
      CaptureBox.tsx         # focus management, input, Enter handling, image paste
      PhotoStrip.tsx
      TagChips.tsx
      useDraft.ts            # draft store: text, photos, startedAt, lastInputAt, persistence, BroadcastChannel
      reminderReducer.ts     # pure state machine (tested)
      useReminder.ts         # timestamps, 1 s tick, visibility, wake lock, Web Locks
      parseVoiceTags.ts      # pure function (tested)
      saveEntry.ts           # save pipeline (§6.1)
      FallbackMic.tsx        # Web Speech fallback, only with ?fallback=1
    day/
      DayScreen.tsx
      CalendarPopover.tsx
      EntryCard.tsx
      EntryEditor.tsx
      PhotoViewer.tsx
    search/
      SearchScreen.tsx
    tags/
      TagListScreen.tsx
      TagDetailScreen.tsx
      TagPicker.tsx
    palace/
      PalaceListScreen.tsx
      PalaceCanvas.tsx       # React Flow wrapper
      PlaceNode.tsx          # custom node component
      NodePanel.tsx
      LinkEntryDialog.tsx
      templates.ts           # "Home"
    settings/
      SettingsScreen.tsx
  components/
    Button.tsx  Toast.tsx  Sheet.tsx  ReminderBanner.tsx  Stepper.tsx
  lib/
    supabase.ts
    queries/                 # TanStack Query hooks: entries.ts, tags.ts, palaces.ts, settings.ts, photos.ts
    outbox.ts                # queue + processor
    dates.ts                 # localDate(), formatTime(), parseRouteDate()
    images.ts                # compression
    notify.ts                # banner, vibrate, sound (+ unlockAudio), notification, badge
    ids.ts                   # uuid()
    escapeLike.ts
    demoData.ts              # seed generator (Appendix A)
  sw.ts                      # service worker: precache, notificationclick, push
supabase/
  migrations/0001_schema.sql 0002_rls.sql 0003_storage.sql 0004_push.sql
  functions/send-due-reminders/ suggest-palace/ ask/
```

**Routes:** `/` capture · `/day/:date` · `/search` · `/tags` · `/tags/:id` · `/palaces` · `/palaces/:id` · `/palaces/:id/rehearse` (stretch) · `/settings` · `/onboarding`.

**PWA manifest:** name "Moneta", `display: standalone`, `start_url: "/"`, theme color, 192/512 px icons, and a `shortcuts` entry "New note" → `/`.

**State split:** server data in TanStack Query; capture state (draft, reminder) in Zustand, mirrored to IndexedDB.

**Key implementation rules for the coding agent**
- `useReminder` is the only module that owns timers. It reads draft changes from `useDraft` and exposes `state`, `repeatCount`, `keepEditing()` and `reset()`. All logic lives in `reminderReducer`.
- All alert side effects go through `lib/notify.ts`.
- All writes go through `lib/outbox.ts`. Never block saving on a network call.
- Feature-detect everything (`'vibrate' in navigator`, `'wakeLock' in navigator`, `'locks' in navigator`, `'setAppBadge' in navigator`, `'Notification' in window`) and degrade silently.
- Read the capture value from the textarea ref at save time.
- Every text input is a plain `<input>` or `<textarea>`; no contenteditable or custom inputs.
- Use the client uuid as the primary key for entries, photos, tags, nodes and edges created on the client.

---

## 10. Accessibility, privacy and platform limits

### Accessibility
- Minimum touch target 48 px (primary buttons 64 px). Base text 18 px, with Large (20) and Extra large (24) settings applied through a root CSS variable.
- High-contrast scheme meeting WCAG AA (4.5:1 text, 3:1 large text and controls). Never rely on color alone (tags show names, selected chips show a check).
- **No flashing faster than once per second.** Respect `prefers-reduced-motion` for all non-critical animation; the unsaved-note banner may still pulse slowly because it carries a safety function.
- Consistent layout, one primary action per screen, plain wording, no jargon ("note", not "entry", in the UI).
- Destructive actions use **Undo**, not confirmation dialogs (exception: tag merge, §7.4).
- Nothing times out in a way that loses data.
- Every button has a visible text label; icons alone are not enough.
- Screen reader: toasts and the reminder banner use `role="status"` / `aria-live="polite"`; the banner during `Alerting` uses `aria-live="assertive"` once per alert.

### Privacy
- Row Level Security on every table, private storage bucket, signed URLs for photos.
- No third-party analytics or trackers.
- Deleting an entry deletes its photo files from storage.
- Dictation is processed by Wispr Flow under its own privacy terms; Moneta only receives the resulting text. Say this in onboarding and check Wispr's current policy before release.
- If the user records other people's speech, consent obligations may apply; onboarding says so.
- Stretch AI features send entry text to a model provider; they must be opt-in and say so.

### Platform limits that affect the reminder

| Capability | Android Chrome | iOS Safari | Desktop Chrome/Edge |
|---|---|---|---|
| Vibration API | Works while the page is active | **Not supported** | No hardware |
| In-app visual alert | Works | Works | Works |
| Notifications from the service worker | Works | Only when installed to the home screen (iOS 16.4+) | Works while the browser is running |
| Timers with screen locked / tab hidden | Throttled or paused | Throttled or paused | Throttled in hidden tabs |
| Wake lock | Supported | Supported on recent versions | Supported |
| App badge | Installed PWA | Installed PWA (16.4+) | Installed PWA |
| Wispr Flow form | Floating bubble (Android 13+) | Keyboard | Hotkey, pastes into the focused field |

**Consequence:** the MVP reminder works while the app is open and visible. A reminder for a phone locked in a pocket needs web push (§8.5) or a native app. The demo shows the in-app reminder and states push as the next step. On iOS the visual alert and notification carry the reminder.

---

## 11. Setup and environment

```bash
npm create vite@latest moneta -- --template react-ts
cd moneta
npm i react-router-dom @tanstack/react-query zustand idb-keyval @supabase/supabase-js \
      react-day-picker date-fns @xyflow/react browser-image-compression zod
npm i -D tailwindcss @tailwindcss/vite vite-plugin-pwa vitest @testing-library/react jsdom
npx supabase init && npx supabase link --project-ref <ref>
npx supabase db push            # applies supabase/migrations
```

`.env.local`

```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable anon key>
VITE_DEMO=1                      # enables demo auto-sign-in and "Load demo data"
VITE_DEMO_EMAIL=demo@moneta.app
VITE_DEMO_PASSWORD=<password>
VITE_VAPID_PUBLIC_KEY=<only for web push>
```

Edge Function secrets (stretch): `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `AI_API_KEY`.

**Supabase dashboard:** enable Anonymous sign-ins and Email; create the demo user; add the deployed URL to Auth → URL configuration.

**Deploy:** Vercel or Netlify with SPA fallback (`/* → /index.html`). HTTPS is required for the service worker, notifications and wake lock. Test the deployed URL, not only localhost, on both demo devices.

---

## 12. Testing

### Unit (Vitest)
- `parseVoiceTags`: every row of the table in §7.4, plus empty text, multiple sentences ending in a question, newline-separated last line, trailing whitespace, duplicate names, names with trailing quotes.
- `reminderReducer`: with fake time — first alert at exactly delay; INPUT resets; repeats at interval; `Stale` after max repeats; SAVE from each state; reload resumes from stored `nextAlertAt`; a long gap (simulating a hidden tab) produces exactly one alert, not a burst.
- `escapeLike`, `localDate` (23:59 and 00:01 local, across a UTC date boundary in `Asia/Kolkata`).
- Outbox: retry with backoff, idempotent re-send, order preserved.

### Manual QA checklist (run on both demo devices)
- [ ] Wispr dictation lands in the capture box on first open (desktop), one tap (phone)
- [ ] "…Press enter." saves (desktop; check the phone too)
- [ ] Voice tag "Tag medicine." strips and tags
- [ ] Reload mid-draft restores text and photos
- [ ] Reminder fires at 60 s, repeats, goes stale, stops on save
- [ ] Reminder banner visible on Day and Palaces screens too
- [ ] Notification appears when the tab is in the background (desktop) / app backgrounded (Android)
- [ ] Airplane mode: save works, chip shows waiting, syncs on reconnect without duplicates
- [ ] Edit time across midnight moves the entry to the other day
- [ ] Delete + Undo; delete and close tab: entry gone on reopen, photo file removed
- [ ] Calendar dots correct for the month
- [ ] Tag merge moves entries, no duplicates
- [ ] Palace: create Home, move, note, link, reload — persists
- [ ] Text size Extra large: no layout breaks
- [ ] `prefers-reduced-motion`: only the banner pulses

---

## 13. Build plan, team split and time budget

Each phase ends in something demonstrable. Do not start a phase until the previous one passes its checks. Percentages are of total hackathon time (adjust to the event length).

| Phase | Budget | Contents | Check |
|---|---|---|---|
| **0 — Setup** | 5% | Vite, Tailwind, PWA, Supabase project, migrations 0001–0003, demo account, deploy pipeline | App loads on the deployed URL on both devices, installs, writes a test row |
| **1 — Capture and log** | 25% | Capture box and focus, draft store, save pipeline with outbox, photos, Day view with calendar, edit, delete + Undo | Wispr sentence + Enter appears in today's timeline; reload mid-draft restores; past dates show their entries |
| **2 — Reminder** | 15% | Reducer + tests, `useReminder`, banner, vibration, notification, sound, wake lock, settings, discard | Alert at delay, repeats, stops on save; reopening restores the draft |
| **3 — Tags** | 15% | Tag CRUD, chips, `parseVoiceTags` + tests, tag detail by month/year, merge | "…Tag study." saves with the tag; tag view spans several days |
| **4 — Palaces** | 20% | List, Home template, canvas, node panel, entry linking | Palace acceptance criteria (§7.5) |
| **5 — Polish** | 20% | Onboarding, search, accessibility pass, seed data, demo rehearsal, recorded backup; then stretch items in order: web push → rehearsal → AI | QA checklist (§12) passes |

### Suggested team split (4 people; merge roles for fewer)

| Person | Owns |
|---|---|
| A — Capture | `features/capture`, `lib/outbox.ts`, `lib/notify.ts`, reminder, service worker |
| B — Log and data | Supabase migrations, auth, `lib/queries`, Day view, Search, photos |
| C — Tags and polish | Tags screens, `parseVoiceTags` tests, Settings, Onboarding, accessibility, seed data |
| D — Palaces and demo | Palace features, demo script, pitch, recorded backup video, Wispr setup on demo devices |

Shared contracts to agree in the first hour: the TypeScript types for `Entry`, `Tag`, `Palace`, `Node`; the query hook names; the outbox item shape.

---

## 14. Demo script and demo-day checklist

### Script (about 3 minutes)

1. **Set the scene (15 s).** "A person with a memory impairment forgets things within minutes. Typing a note is too slow, and if they're interrupted, the note is gone."
2. **Capture by voice only.** On the laptop, hold `Fn` and say: "Doctor said to take the blue tablet after dinner. Tag medicine. Press enter." Hands off the keyboard. The entry appears in the timeline with the `medicine` tag.
3. **Photo.** On the phone, tap the box, dictate "This is the blue tablet", add a photo, tap Save. Show it appear on the laptop (same account).
4. **Reminder.** Dictate "My sister is visiting on Sunday" and walk away from it (for the demo, set the delay to 20 s beforehand). The banner pulses slowly and the phone vibrates. Tap **Save it**.
5. **Recall.** Open the calendar, jump to an earlier day (seed data), then open the `medicine` tag to show entries across weeks.
6. **Palace.** Open the Home palace, tap "Kitchen", show its note ("Pill box is on the top shelf") and the linked entry.
7. **Close.** "The user speaks, Moneta keeps it, and nothing is lost."

### Demo-day checklist
- [ ] Wispr Flow installed, signed in and tested on the laptop and the Android phone; "press enter" turned on in Experimental settings
- [ ] Both devices signed in to the demo account; app installed to the phone's home screen
- [ ] Notification permission granted on both; phone not in Do Not Disturb; volume and vibration on
- [ ] Reminder delay set to 20 s for the demo, back to 60 s after
- [ ] Seed data loaded (Appendix A); today's entries cleared so the live ones stand out
- [ ] Venue Wi-Fi tested; phone hotspot as backup; outbox will cover a short dropout
- [ ] `?fallback=1` Web Speech fallback tested in case Wispr fails
- [ ] Recorded backup video of the full script ready to play

---

## 15. Risks and open decisions

| Risk | Mitigation |
|---|---|
| Wispr Flow fails live | Test on demo devices early; Web Speech fallback; recorded run |
| "Press enter" behaves differently on the Android bubble | Laptop does the hands-free save; phone uses the Save button |
| Reminder not firing with a locked screen | State the limit honestly; demo in-app; web push as the next step |
| Reminder fires during a long dictation | 60 s default; calm banner; next input clears it |
| Data does not sync between devices | Same demo account on both (§8.4); test early on the deployed URL |
| Palace canvas eats time | Cap at the Phase 4 spec; template and rehearsal are optional |
| Voice-tag false positives | Final-sentence rule, Undo on the toast, unit tests |
| Venue network drops | Outbox; hotspot |
| Over-claiming | Present Moneta as a memory-support tool; no medical claims |

### Open decisions (confirm with the team)
1. **Backend:** Supabase (sync across devices) or Dexie (fully local, simpler demo)? *Recommendation: Supabase with one demo account, because the cross-device moment in step 3 is strong.*
2. **Primary demo device:** *Recommendation: laptop (Mac) for capture, since the `Fn` hotkey and "press enter" are the most reliable; Android phone for photo and vibration.*
3. **Reminder defaults:** 60 s delay, 30 s interval, 3 repeats. Ask anyone on the team with lived or caregiving experience of TBI whether these feel right.
4. **Hackathon length:** fill in hours for the budget in §13.
5. **Stretch priority:** web push first (it completes the core promise), then palace rehearsal, then AI features.

---

## Appendix A — Seed data

`lib/demoData.ts` generates, for the signed-in user, relative to today:

- Tags: `medicine` (blue), `doctor` (green), `family` (purple), `home` (amber), `study` (teal).
- About 40 entries across the last 21 days, 1–4 per day at realistic times (08:00–22:00), for example:
  - "Took the blue tablet after breakfast." — medicine
  - "Dr. Mehta said to walk 20 minutes every morning." — doctor
  - "Keys are in the bowl by the front door." — home
  - "Riya called, she's visiting on Sunday." — family
  - "Read chapter 3, the part about the water cycle." — study
- A "Home" palace from the template, with notes: Entrance "Keys in the bowl by the door", Kitchen "Pill box on the top shelf, blue tablet after dinner", Bedroom "Charger in the left drawer", and one or two seeded entries linked to Kitchen and Entrance.
- Today left empty for live demo entries.

The "Load demo data" button (demo builds only) first asks "Replace all notes on this account with demo data?" and then deletes and re-seeds.

---

## Appendix B — Submission text (corrected)

> **Problem.** People with traumatic brain injury or short-term memory loss often forget what just happened, what they were told, or what they were about to do. Many rely on typed logs, but typing is slow, a distraction mid-sentence can make them lose the note entirely, and notes end up scattered and hard to find.
>
> **Moneta** is a voice-first memory companion. The user speaks, and Moneta keeps the record in order.
>
> 1. **Voice capture with Wispr Flow.** The user triggers Wispr Flow and speaks. Their words land in Moneta and are saved as a timestamped entry, by pressing Enter or simply by saying "press enter". Photos can be attached, for example of a medicine or a handwritten note.
> 2. **Nothing gets lost.** Every word is saved on the device as it arrives. If the user is distracted and forgets to save, Moneta reminds them with a calm on-screen alert, a vibration and a notification, and the note is still there when they come back.
> 3. **Daily logs.** Each day has a timeline of editable entries. The user can pick any date on a calendar and see everything they recorded that day.
> 4. **Custom tags.** The user creates their own tags, such as "medicine" or "family", and adds them to any entry, even by voice ("…Tag medicine."). A tag view brings matching entries together across a month or a year.
> 5. **Memory palaces.** The user builds a canvas of places they know, such as the rooms of their home, and attaches things to remember to each place. Each place links back to related log entries, and the user can make separate palaces for different purposes.
>
> **Why it works.** Speaking is faster and takes less effort than typing. The reminder covers the moment a distraction would otherwise erase a note. The user decides how everything is organized, and logs, tags and palaces share one record, so nothing is stored twice.
>
> *Moneta is a memory-support tool, not a medical treatment. Its effect on retention would need clinical testing.*
