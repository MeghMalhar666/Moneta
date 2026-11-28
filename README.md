# Moneta

*A voice-first memory companion for people with traumatic brain injury and short-term memory loss, built for the Wispr Flow Hackathon.*

Moneta is a memory-support tool designed like a calm, high-contrast paper journal. The user speaks via **Wispr Flow** (or types), and Moneta keeps every note in order: continuous draft saving on the device, gentle unsaved-note reminders, a calendar daily log, custom voice-driven tags, and 2D memory palaces linked back to real log notes.

> Moneta is a memory-support tool, not a medical treatment.

---

## Features

- **Voice-first Capture (`/`)**: Opens straight into a focused ruled-paper writing box (`autoFocus` on desktop; `"Tap here, then speak"` on touch devices). Save with `Enter`, Wispr Flow's `"press enter"` voice command, or the 64 px **Save note** button. Supports up to 6 compressed photos per note (camera upload or image paste), tag chips, and a 8 s **Undo** toast that restores text, photos, and tags.
- **Unsaved-note Reminder**: Pure reducer (`reminderReducer`) backed by `useReminder` with timestamp-based catch-up across hidden tabs, `navigator.locks` single-tab coordination, `BroadcastChannel` draft sync across tabs, Screen Wake Lock while drafting, Web Audio soft chime (unlocked on first interaction), vibration (`navigator.vibrate`), background service-worker notifications, app badge (`navigator.setAppBadge`), and a sticky amber **You have an unsaved note** banner across every screen.
- **Daily Log (`/day/:date`)**: Printed-diary margin timeline sorted oldest-to-newest, calendar popover with entry dots (`entry_days`), tag filtering, inline/sheet editor (editing time recomputes `entry_date` and notifies when a note moves across days), soft delete with 8 s Undo and photo storage purge, and full-screen photo viewer.
- **Search (`/search`)**: Dictatable search input with escaped `ilike` matching (`escapeLike`), tag and date-range filters, bold keyword highlighting, and direct jump to `/day/:date?highlight=:id`.
- **Tags (`/tags`, `/tags/:id`)**: Voice tagging via `parseVoiceTags` (e.g. `"Doctor said take it twice daily. Tags medicine and doctor."` or `#hashtags`), tag CRUD with 8 accessible ink colours, Month / Year / All time grouped detail view, and transactional `merge_tags` with explicit confirmation.
- **Memory Palaces (`/palaces`, `/palaces/:id`)**: Interactive floor-plan canvas (`@xyflow/react`) with a 6-room **Home** template, custom `PlaceNode` cards, drag-and-save positioning, edges, side/bottom node panel with 1 s idle autosave, note linking without duplicating entries, and Undo on delete.
- **Offline-first Outbox & Dual Data Adapter**: Writes never block on the network. Uses `supabaseAdapter` when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, and automatically falls back to `localAdapter` (Dexie / IndexedDB) when credentials are omitted.

---

## Quick Start

```bash
npm install
npm run dev
```

When `VITE_SUPABASE_URL` is not set, Moneta runs completely offline-ready using `localAdapter` (Dexie IndexedDB) with demo mode enabled.

### Production Build & PWA

```bash
npm run build
npm run preview
```

---

## Environment Variables

Create `.env.local` for Supabase cloud sync and/or server-side Groq Whisper & Q&A:

```env
GROQ_API_KEY=gsk_...
GROQ_WHISPER_MODEL=whisper-large-v3-turbo
GROQ_CHAT_MODEL=openai/gpt-oss-20b

VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable-anon-key>
VITE_DEMO=1
VITE_DEMO_EMAIL=demo@moneta.app
VITE_DEMO_PASSWORD=<password>
```

> `GROQ_API_KEY` stays strictly server-side (loaded by Vite middleware in dev/preview or Supabase Edge Functions `transcribe`, `ask`, `suggest-palace` via `AI_API_KEY`) and is never bundled into browser JavaScript.

---

## Supabase Setup (from `Moneta_Spec.md` §11)

Migrations live in `supabase/migrations/`:

1. `0001_schema.sql` — tables (`entries`, `entry_photos`, `tags`, `entry_tags`, `palaces`, `palace_nodes`, `palace_edges`, `node_entry_links`, `user_settings`), `tag_counts` view, `entry_days`, `merge_tags`, and `touch_palace` trigger
2. `0002_rls.sql` — Row Level Security `own_rows` policy on every table
3. `0003_storage.sql` — private `entry-photos` bucket and storage object policies

Apply them with the Supabase CLI:

```bash
npx supabase init
npx supabase link --project-ref <project-ref>
npx supabase db push
```

In the Supabase dashboard:
- Enable **Anonymous sign-ins** and **Email** provider under Authentication.
- Create your shared demo email/password user (if using `VITE_DEMO=1` for cross-device sync).
- Add your deployed HTTPS URL to **Authentication → URL Configuration**.

---

## Enabling Wispr Flow's "Press Enter" Command

Moneta works out of the box with Wispr Flow into any focused text input. To save notes completely hands-free:

1. Open **Wispr Flow Hub → Settings → Experimental**.
2. Turn on **"Press enter" voice command**.
3. Speak a note ending with a tag and save command, for example:
   `"Doctor said to take the blue tablet after dinner. Tag medicine. Press enter."`

For backup demos without Wispr Flow installed, append `?fallback=1` to the URL (e.g. `/?fallback=1`) to reveal a browser Web Speech microphone button.

---

## Loading Demo Data

1. Open **Settings** (gear icon in the header or bottom of the left rail).
2. Under **Demo data**, tap **Load demo data** and confirm.
3. This seeds 5 tags (`medicine`, `doctor`, `family`, `home`, `study`), ~40 notes across the past 21 days (leaving today empty for live capture), and the **Home** memory palace with linked notes.

---

## Testing

```bash
# TypeScript check
npx tsc --noEmit

# Unit tests (Vitest: parseVoiceTags, reminderReducer, localDate, escapeLike, outbox, WCAG AA contrast)
npm run test

# End-to-end & visual audit tests (Playwright: desktop 1440x900 + iPhone 14)
npm run build && npm run test:e2e
```

---

## Known Platform Limits

| Capability | Android Chrome | iOS Safari | Desktop Chrome/Edge |
|---|---|---|---|
| Vibration API | Active when page open | Not supported | No hardware |
| Background notifications | Works | Requires Home Screen PWA install (iOS 16.4+) | Works while browser runs |
| Locked-screen timers | Throttled/paused by OS | Throttled/paused by OS | Throttled in hidden tabs |
| Wispr Flow input | Floating bubble (Android 13+) | Wispr keyboard | System hotkey + paste |

Because mobile browsers throttle timers when the screen is locked in a pocket, the core reminder operates while Moneta is open; locked-device delivery is designed for the Web Push extension (`0004_push.sql`).

---

## Screenshots

Captured automatically by Playwright during verification in [`screenshots/`](./screenshots/):

- Desktop Capture (Light, Dark, Extra large text): [`01-desktop-capture-light.png`](./screenshots/01-desktop-capture-light.png), [`08-desktop-capture-dark.png`](./screenshots/08-desktop-capture-dark.png), [`09-desktop-capture-xlarge.png`](./screenshots/09-desktop-capture-xlarge.png)
- Desktop Day, Tags, Search, Palaces & Settings: [`02-desktop-day-light.png`](./screenshots/02-desktop-day-light.png), [`03-desktop-tags-light.png`](./screenshots/03-desktop-tags-light.png), [`04-desktop-palace-light.png`](./screenshots/04-desktop-palace-light.png), [`05-desktop-search-light.png`](./screenshots/05-desktop-search-light.png), [`06-desktop-settings-light.png`](./screenshots/06-desktop-settings-light.png), [`08b-desktop-palace-dark.png`](./screenshots/08b-desktop-palace-dark.png)
- Reminder Banner (Desktop & Phone): [`07-desktop-reminder-banner.png`](./screenshots/07-desktop-reminder-banner.png), [`13-phone-reminder-banner.png`](./screenshots/13-phone-reminder-banner.png)
- Phone (iPhone 14): [`10-phone-capture-light.png`](./screenshots/10-phone-capture-light.png), [`11-phone-day-light.png`](./screenshots/11-phone-day-light.png), [`12-phone-palace-light.png`](./screenshots/12-phone-palace-light.png)
