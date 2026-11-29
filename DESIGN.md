Feeling: a quiet printed page. Restraint is the design: few elements, few colors, many margins, precise alignment. Everything that is not content is removed.

Palette (tokens already in index.css):
- paper #f2ede4
- ink #1c1a17
- muted ink #5c564d
- hairline #d9d2c5
- accent terracotta #a84632 (primary action, active nav link, reminder banner and link hover only)
- Dark mode only via data-theme="dark". Tag dots keep their colors. Never lavender, green, blue or gradients.

Type: Newsreader (serif) for the wordmark, headings and dates. Instrument Sans for everything else. Scale (base 18px, ratio about 1.25):
- Display (Capture date): 3.5rem/1.05 serif, weight 500, letter-spacing -0.02em
- H1 (page titles): 2.75rem/1.1 serif, weight 500
- H2 (section titles): 1.75rem/1.2 serif
- Body: 1rem/1.6 sans
- Meta (times, counts, labels): 0.9rem/1.4 sans, muted ink, sentence case, tabular numerals. Never below 16px effective.
Use text-wrap: balance on headings and text-wrap: pretty on paragraphs. Maximum paragraph width 62ch.

Spacing (8px base): 8, 16, 24, 40, 64, 96. Use 64 or 96 between major sections, 24 inside groups, 40 between header and content. Never use identical padding everywhere; let the rhythm vary.

Frame: one outer container `mx-auto w-full max-w-[960px] px-6 md:px-10`. At 1024px and up it is a two-column grid: a 160px left gutter (meta: times, counts, section labels) and a content column of at most 680px. Header and content share this container, so the wordmark's left edge equals the content's left edge. Below 1024px: single column, bottom nav bar.

Header: wordmark "Moneta" (serif, 1.5rem) at left, then text‑only links: Capture, Day, Tags, Palaces, Settings. `pt-6 pb-4`, items-baseline, gap-8, hairline below. Active link: accent color with a 2px underline at 6px offset. Mobile bottom bar: 5 labeled text items, min 56px tall, hairline above, paper background.

Components:
- Primary button: solid accent, paper‑colored text, 2px radius, min-height 56px, min-width 200px, no icon. Hover: darken accent 8%. 150ms color transition.
- Everything else: plain text links, underlined with `underline-offset-4 decoration-1`, thickness 2px on hover and focus. No borders, no backgrounds, no icons (only the mic beside "Speak note"). Danger text uses the danger color.
- Inputs: transparent, no border except a 1px bottom hairline that becomes a 2px accent line on focus; visible label above; no outline ring on the input itself (the line is the focus indicator).
- Lists (tags, palaces, entries, settings rows): rows separated by 1px hairlines, no boxes. Meta in the left gutter at 1024px and up.
- Empty states: left‑aligned muted text with one accent text link. Written in a plain, human voice.
- Tag: 8px round dot (`data-dot`) plus the name, no border or background. Selected tag is underlined.
- Dialogs: flat paper panel, 1px hairline border, 2px radius, no shadow, over a 40% ink overlay without blur. Close is a text link. The focus trap and behavior stay as they are.
- Toasts: flat ink bar with paper text, 2px radius, a text "Undo" link.
- Reminder banner: full‑width solid accent bar, paper text, two text‑labeled actions, slow pulse (2s, never faster than once per second).
- Palace canvas: 1px outlined rectangles (2px radius) on the paper background, room number as a large light serif numeral (3rem, muted), name in sans, note muted. Dashed hairline edges. Zoom controls are text buttons.
- Settings: sections separated by hairlines, section titles in H2 serif, each setting a row with the label at left and the control at right. Text size is three text choices (Normal, Large, Extra large), the selected one underlined.

Motion: 150 to 250ms opacity fades and 8px translations only, ease-out. A soft page fade on route change. No bounce, scale or parallax. Respect prefers-reduced-motion (except the reminder pulse).

Banned: gradients, glassmorphism or blur, glows, shadows, purple/indigo/blue defaults, emoji, icons in colored circles, sparkle icons, card grids, bento layouts, hover scale, centered hero sections, uniform padding, decorative illustrations, outlined ghost buttons, all‑caps tracked labels.

Accessibility: contrast at least 4.5:1, touch targets at least 48px, visible focus on every control, visible text labels, never rely on color alone.
