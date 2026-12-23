/*! live-slides engine. Contains three.js (MIT). Portions match 3d-showdeck (MIT, Copyright (c) 2026 awesomejun). See THIRD_PARTY_NOTICES.md */
// live-slides engine entry. Exposes the global `Deck`.
import * as THREE from 'three';
import { scene, transition, start } from './deck.js';
import { theme, setTheme } from './theme.js';
import * as util from './util.js';
import { ease } from './util.js';
import { FONTS, layoutText, paintText, parseMarkup } from './type.js';
import { path } from './layer.js';
import { points, BACKGROUNDS, TRANSITIONS } from './fx.js';
import * as kit from './kits.js';
import { injectCss } from './ui.js';
import { diag } from './diag.js';
import { keys, captions } from './world.js';
import { mount, fit, camKeys } from './canvas.js';

injectCss();
const Deck = {
  version: '0.5.0',
  THREE, scene, transition, start,
  /** Merge theme values (colours, radius, default post). Call before scenes are created (in deck.js). */
  theme: (t) => setTheme(t), colors: theme,
  /** Add or override a font role: Deck.font('display', { family: '"My Font", sans-serif', weight: 800 }). */
  font(name, def) { FONTS[name] = def; },
  /** Deck metadata: Deck.meta({ title: '...' }) sets the browser tab title. */
  meta(m = {}) { if (m.title) document.title = m.title; Deck.info = { ...(Deck.info || {}), ...m }; },
  ease, util, path, points, kit: { ...kit, captions }, keys, mount, fit, camKeys,
  /** Page definitions to mount on a canvas: Deck.pages.name = { title, beats, notes, create(ctx) }. */
  pages: {}, draw: kit.draw, layoutText, paintText, parseMarkup,
  /** Measure text before placing it: Deck.measure('文字', { size, font, maxWidth }) -> { width, height, lines }. */
  measure(text, o) { const L = layoutText(text, o); return { width: L.width, height: L.height, lines: L.lines.length }; },
  /** Layout warnings collected so far (also printed by scripts/shot.mjs). */
  get warnings() { return diag.warnings; },
  backgrounds: Object.keys(BACKGROUNDS), transitions: Object.keys(TRANSITIONS),
};
window.Deck = Deck;
