// Layout diagnostics collected while scenes are built; printed by scripts/shot.mjs as [layout] warnings.
export const diag = { scene: '', box: null, mute: false, warnings: [] };
export function warn(msg) {
  if (diag.mute) return;
  const m = `[${diag.scene || 'deck'}] ${msg}`;
  if (!diag.warnings.includes(m)) diag.warnings.push(m);
}
export const clip = (t) => { const s = (typeof t === 'string' ? t : (t || []).map((r) => (typeof r === 'string' ? r : r.t)).join('')).replace(/\s+/g, ' '); return s.length > 18 ? s.slice(0, 18) + '…' : s; };
