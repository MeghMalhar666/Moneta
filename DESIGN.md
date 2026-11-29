# MONETA — Theme & Design System Specification

**Design Concept: A minimal, warm, paper-inspired productivity journal.**

Moneta's visual identity is modeled directly after physical matte stationery and artisanal notebook paper, paired with functional charcoal ink controls and refined olive/warm-yellow accents.

---

## 1. Palette & Surface Tokens (Exact Reference Palette)

The application adheres strictly to the reference palette:

- **Warm Beige (Main Canvas)**: `#FCF0DA` (`--paper`)
  - Dominates the entire application viewport across all routes.
  - Serves as the tactile writing desk foundation.
- **Lighter Beige (Surfaces & Cards)**: `#FFF9EE` (`--surface`)
  - Used for individual paper cards, note entries, modals, and input containers.
  - Subtle hover surface: `#F8EACF` (`--surface-hover`).
- **Dark Charcoal (Primary Action & Typography)**: `#4C4541` (`--ink`, `--accent`)
  - Primary buttons, active navigation states, functional icons, and high-contrast text.
  - Hover state: `#36302D` (`--accent-hover`).
  - Text ink on dark controls: `#FCF0DA` (`--accent-ink`).
- **Muted Olive Green (Secondary Accent)**: `#AEAC78` (`--olive`)
  - Used selectively for tags, status indicators, and subtle decorative borders.
  - Hover: `#9D9A66`, background tint: `#F4F3E4`.
- **Warm Yellow (Highlight Accent)**: `#F2C46A` (`--yellow`)
  - Used for search keyword highlights, warning/reminder states, and badge highlights.
  - Text ink on yellow: `#543E11` (`--yellow-ink`).
- **Pencil Rules & Dividers**:
  - Soft divider: `#E5D5BA` (`--rule`).
  - Darker border: `#D4C1A3` (`--rule-dark`).

---

## 2. Visible Paper-Canvas Texture

A realistic, visible matte paper texture is permanently fixed across the entire website viewport (`body::before`):
- **SVG Multi-Octave Fractal Noise**: Emulates physical paper fibers, natural pulp irregularities, and authentic grain (`opacity: 0.085`, `mix-blend-mode: multiply`).
- **Full Viewport Continuity**: The paper texture covers areas behind navigation, cards, palace canvases, and empty states.
- **Ruled Notebook Texture**: The primary writing canvas (`CaptureBox`) features faint notebook ruled lines (`.notebook-ruled`) at 34px vertical intervals.

---

## 3. Typography Hierarchy

- **Serif Display**: *Lora* / *Newsreader* for the Moneta brand mark, date display, section titles, and dialog headers.
- **Sans-Serif System**: *Inter* for buttons, body text, form inputs, metadata timestamps, and tag chips.
- **Tabular Numerals**: Applied to all timestamps, character counts, and walk-order numbers.

---

## 4. Page Implementations

- **Capture (`/`)**: Notebook-like writing area with ruled lines, date greeting, charcoal primary "Save note" button, and photo strip.
- **Daily Log (`/day/:date`)**: Vertical diary timeline connected with a fine pencil rule, charcoal entry dot markers, and paper entry cards with inline tags.
- **Tags (`/tags`)**: 2-column grid of paper cards with olive and warm-yellow accent dots, transactional merge confirmation, and "Create tag" form.
- **Memory Palaces (`/palaces/:id`)**: Architectural sketching floor-plan canvas with a dotted grid, charcoal room cards (`PlaceNode`), and a dedicated 340px editor sidebar column that never overlaps the canvas.
- **Search (`/search`)**: Prominent search bar with warm-yellow text highlights and Groq AI Q&A card.
- **Settings (`/settings`)**: Segmented paper panels with charcoal steppers and toggles for uncommitted draft reminders.
