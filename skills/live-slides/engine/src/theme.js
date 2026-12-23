// Deck-wide theme. Deck.theme({...}) merges into this object; kits and markup read from it.
export const theme = {
  bg: '#0a0c11',        // stage clear colour
  ink: '#f2f4f8',       // primary text
  dim: '#98a2b3',       // secondary text
  faint: '#5b6474',     // tertiary / captions
  accent: '#5b9dff',    // main highlight
  accent2: '#b68cff',   // second highlight
  good: '#3ddc97',
  bad: '#ff5d5d',
  warn: '#ffc53d',
  code: '#8fd3ff',      // inline `code` colour
  strong: '',           // **strong** colour ('' = inherit)
  panel: 'rgba(255,255,255,0.055)',   // card fill
  panelStroke: 'rgba(255,255,255,0.13)',
  radius: 22,
  post: { bloom: 0.35, vignette: 0.22, grain: 0.035 },   // default post for scenes that do not set `post`
};
export function setTheme(t = {}) {
  for (const k in t) theme[k] = k === 'post' ? { ...theme.post, ...t.post } : t[k];
  return theme;
}
/** Resolve a tone name ('accent' | 'good' | 'bad' | 'warn' | 'dim' | css colour) to a css colour. */
export const tone = (t, fallback = theme.accent) => (t ? theme[t] || t : fallback);
