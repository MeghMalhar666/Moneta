export interface InkColorOption {
  id: string;
  name: string;
  light: string;
  dark: string;
}

export const TAG_PALETTE: InkColorOption[] = [
  { id: 'brick', name: 'Brick', light: '#9A3B26', dark: '#D05B41' },
  { id: 'moss', name: 'Moss', light: '#3F5B3A', dark: '#5F8A58' },
  { id: 'indigo-ink', name: 'Slate blue', light: '#2F4E6E', dark: '#5383B5' },
  { id: 'ochre', name: 'Ochre', light: '#7A5A1E', dark: '#A37828' },
  { id: 'plum', name: 'Plum', light: '#6B3F5E', dark: '#A96C97' },
  { id: 'deep-teal', name: 'Deep teal', light: '#2E6463', dark: '#418E8C' },
  { id: 'graphite', name: 'Graphite', light: '#5B574F', dark: '#878175' },
  { id: 'sienna', name: 'Sienna', light: '#A0522D', dark: '#C76739' },
];

export const PALACE_NODE_COLORS = TAG_PALETTE.slice(0, 6);

export function nextTagColor(existingCount: number): string {
  return TAG_PALETTE[existingCount % TAG_PALETTE.length].light;
}

export function resolveInkColor(lightHex: string | null | undefined, isDark: boolean): string {
  if (!lightHex) return TAG_PALETTE[0][isDark ? 'dark' : 'light'];
  const match = TAG_PALETTE.find(
    (c) => c.light.toLowerCase() === lightHex.toLowerCase() || c.dark.toLowerCase() === lightHex.toLowerCase()
  );
  if (match) return isDark ? match.dark : match.light;
  return lightHex;
}
