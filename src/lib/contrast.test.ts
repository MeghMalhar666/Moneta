import { describe, it, expect } from 'vitest';
import { contrastRatio, LIGHT_TOKENS, DARK_TOKENS } from './contrast';
import { TAG_PALETTE } from './palette';

describe('WCAG AA color token contrast', () => {
  it('light theme text and UI pairs meet WCAG AA (4.5:1 text, 3:1 UI)', () => {
    const pairs: Array<[string, string, number, string]> = [
      [LIGHT_TOKENS.ink, LIGHT_TOKENS.paper, 4.5, 'ink on paper'],
      [LIGHT_TOKENS.ink, LIGHT_TOKENS.surface, 4.5, 'ink on surface'],
      [LIGHT_TOKENS.inkMuted, LIGHT_TOKENS.paper, 4.5, 'ink-muted on paper'],
      [LIGHT_TOKENS.inkMuted, LIGHT_TOKENS.surface, 4.5, 'ink-muted on surface'],
      [LIGHT_TOKENS.accentInk, LIGHT_TOKENS.accent, 4.5, 'accent-ink on accent'],
      [LIGHT_TOKENS.accent, LIGHT_TOKENS.paper, 4.5, 'accent on paper'],
      [LIGHT_TOKENS.accent, LIGHT_TOKENS.surface, 4.5, 'accent on surface'],
      [LIGHT_TOKENS.moss, LIGHT_TOKENS.paper, 4.5, 'moss on paper'],
      [LIGHT_TOKENS.moss, LIGHT_TOKENS.surface, 4.5, 'moss on surface'],
      [LIGHT_TOKENS.alertInk, LIGHT_TOKENS.alertBg, 4.5, 'alert-ink on alert-bg'],
      [LIGHT_TOKENS.danger, LIGHT_TOKENS.paper, 4.5, 'danger on paper'],
      [LIGHT_TOKENS.danger, LIGHT_TOKENS.surface, 4.5, 'danger on surface'],
    ];

    for (const [fg, bg, min, label] of pairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(min);
    }

    for (const c of TAG_PALETTE) {
      expect(contrastRatio(c.light, LIGHT_TOKENS.paper), `${c.name} light on paper`).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(c.light, LIGHT_TOKENS.surface), `${c.name} light on surface`).toBeGreaterThanOrEqual(3.0);
    }
  });

  it('dark theme text and UI pairs meet WCAG AA (4.5:1 text, 3:1 UI)', () => {
    const pairs: Array<[string, string, number, string]> = [
      [DARK_TOKENS.ink, DARK_TOKENS.paper, 4.5, 'dark ink on paper'],
      [DARK_TOKENS.ink, DARK_TOKENS.surface, 4.5, 'dark ink on surface'],
      [DARK_TOKENS.inkMuted, DARK_TOKENS.paper, 4.5, 'dark ink-muted on paper'],
      [DARK_TOKENS.inkMuted, DARK_TOKENS.surface, 4.5, 'dark ink-muted on surface'],
      [DARK_TOKENS.accentInk, DARK_TOKENS.accent, 4.5, 'dark accent-ink on accent'],
      [DARK_TOKENS.accent, DARK_TOKENS.paper, 4.5, 'dark accent on paper'],
      [DARK_TOKENS.accent, DARK_TOKENS.surface, 4.5, 'dark accent on surface'],
      [DARK_TOKENS.moss, DARK_TOKENS.paper, 4.5, 'dark moss on paper'],
      [DARK_TOKENS.moss, DARK_TOKENS.surface, 4.5, 'dark moss on surface'],
      [DARK_TOKENS.alertInk, DARK_TOKENS.alertBg, 4.5, 'dark alert-ink on alert-bg'],
      [DARK_TOKENS.danger, DARK_TOKENS.paper, 4.5, 'dark danger on paper'],
      [DARK_TOKENS.danger, DARK_TOKENS.surface, 4.5, 'dark danger on surface'],
    ];

    for (const [fg, bg, min, label] of pairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(min);
    }

    for (const c of TAG_PALETTE) {
      expect(contrastRatio(c.dark, DARK_TOKENS.paper), `${c.name} dark on paper`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.dark, DARK_TOKENS.surface), `${c.name} dark on surface`).toBeGreaterThanOrEqual(3.0);
    }
  });
});
