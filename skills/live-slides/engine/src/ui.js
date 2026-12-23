// Presenter chrome (DOM): page indicator, speaker notes, overview grid, help, keyboard, URL hash.
export const CSS = `
html,body{height:100%}
body{margin:0;overflow:hidden;background:#000;color:#f2f4f8;font:15px/1.5 system-ui,-apple-system,"Segoe UI","PingFang TC","Noto Sans TC",sans-serif}
#stage{position:fixed;inset:0;width:100%;height:100%;display:block;outline:none;touch-action:none}
#ui{position:fixed;inset:0;pointer-events:none}
#ui>*{pointer-events:auto}
body.cd-idle{cursor:none}
.cd-pg{position:absolute;right:22px;bottom:14px;font:500 13px ui-monospace,Menlo,monospace;color:rgba(255,255,255,.42);mix-blend-mode:difference;pointer-events:none!important;font-variant-numeric:tabular-nums}
.cd-bar{position:absolute;left:0;bottom:0;height:3px;background:rgba(255,255,255,.35);mix-blend-mode:difference;transition:width .5s;pointer-events:none!important}
.cd-notes{position:absolute;left:0;right:0;bottom:0;max-height:34vh;box-sizing:border-box;padding:14px 28px 16px;background:rgba(16,18,24,.95);display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:minmax(0,1fr) auto;gap:10px 32px}
.cd-notes p{margin:0;max-width:80ch;font-size:19px;white-space:pre-line}
.cd-nav{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;padding-bottom:8px}
.cd-nav button{all:unset;cursor:pointer;flex:none;padding:5px 11px;border-radius:6px;background:rgba(255,255,255,.08);color:#c9ced8;font-size:14px;white-space:nowrap;max-width:11em;overflow:hidden;text-overflow:ellipsis}
.cd-nav button:hover{background:rgba(255,255,255,.2);color:#fff}
.cd-nav button[aria-current=true]{background:#5b9dff;color:#06101f;font-weight:600}
/* timeline (N): one row per page (a scene, or one of a scene's marks), its beats along the row; scrolls vertically */
.cd-tl{grid-column:1/-1;overflow-y:auto;min-height:0;padding:0 6px 4px 0;display:grid;gap:3px;align-content:start}
.cd-tl .g{font-size:12px;color:#a4abb8;border-left:5px solid #5f6676;padding:2px 8px;margin-top:6px}
.cd-tl .g:first-child{margin-top:0}
.cd-tl .r{display:grid;grid-template-columns:minmax(160px,22em) 1fr;gap:12px;align-items:center}
.cd-tl button{all:unset;cursor:pointer;box-sizing:border-box}
.cd-tl .c{padding:4px 10px;border-radius:5px;background:rgba(255,255,255,.08);color:#c9ced8;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.cd-tl .c:hover{background:rgba(255,255,255,.22);color:#fff}
.cd-tl .r[aria-current=true] .c{background:#5b9dff;color:#06101f;font-weight:600}
.cd-tl .bs{display:flex;gap:4px;flex-wrap:wrap}
.cd-tl .b{width:38px;height:24px;border-radius:4px;background:rgba(255,255,255,.12);color:#8d94a3;font:500 12px/24px ui-monospace,Menlo,monospace;text-align:center}
.cd-tl .b:hover{background:rgba(255,255,255,.45);color:#fff}
.cd-tl .b.done{background:rgba(91,157,255,.45);color:#dbe7ff}
.cd-tl .b[aria-current=true]{background:#fff;color:#06101f}
.cd-notes .m{color:#a4abb8;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.cd-over{position:absolute;inset:0;background:rgba(10,11,15,.97);overflow:auto;padding:36px;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:20px;align-content:start}
.cd-over button{all:unset;cursor:pointer;display:grid;gap:6px}
.cd-over .th{aspect-ratio:16/9;background:#1b1e26 center/cover;outline:2px solid transparent;outline-offset:3px;border-radius:4px}
.cd-over button:hover .th,.cd-over button:focus-visible .th,.cd-over button[aria-current=true] .th{outline-color:#5b9dff}
.cd-over span{color:#a4abb8;font-size:13px}
.cd-help{position:absolute;right:24px;bottom:24px;background:rgba(16,18,24,.93);padding:18px 22px;display:grid;grid-template-columns:auto auto;gap:4px 20px;border-radius:8px}
.cd-help b{font-weight:500}.cd-help span{color:#a4abb8}
.cd-toast{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);background:rgba(16,18,24,.93);padding:8px 16px;font-size:14px;transition:opacity .4s;border-radius:6px}
.cd-load{position:absolute;inset:0;background:#0a0c11;color:#98a2b3;display:grid;place-content:center;gap:14px;font-size:16px}
.cd-load p{margin:0;text-align:center}
.cd-load div{width:min(320px,70vw);height:4px;background:#222733;border-radius:2px;overflow:hidden}
.cd-load i{display:block;height:100%;width:0;background:#5b9dff}
.cd-fatal{position:absolute;inset:0;display:grid;place-content:center;padding:40px;font-size:20px;text-align:center;background:#0a0c11}
`;

export function injectCss() { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

export function mountUi(deck, ui) {
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const pg = el('cd-pg'), bar = el('cd-bar'); ui.append(bar, pg);
  let notes = null, over = null, help = null, popup = null, t0 = 0;
  const clock = () => { if (!t0) return '0:00'; const s = Math.floor((performance.now() - t0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const toast = (msg) => { const t = el('cd-toast', msg); ui.append(t); setTimeout(() => { t.style.opacity = 0; }, 1300); setTimeout(() => t.remove(), 1800); };
  function sync() {
    const i = deck.info(); const meta = `${clock()}<br>${i.index + 1} / ${i.total} · ${i.beat + 1} / ${i.beats}`;
    pg.textContent = `${i.index + 1} / ${i.total}`; bar.style.width = ((i.index + (i.beat + 1) / i.beats) / i.total) * 100 + '%';
    if (notes) {
      notes.querySelector('p').textContent = i.notes; notes.querySelector('.m').innerHTML = meta;
      const g = notes._off[i.index] + i.beat;
      if (notes._cur !== g) { notes._cur = g; let cur = null;
        notes.querySelectorAll('.cd-tl .b').forEach((b, j) => { b.setAttribute('aria-current', j === g); b.classList.toggle('done', j < g); });
        notes.querySelectorAll('.cd-tl .r').forEach((r) => { const on = g >= +r.dataset.a && g < +r.dataset.z; r.setAttribute('aria-current', on); if (on) cur = r; });
        if (cur) cur.scrollIntoView({ block: 'center', inline: 'nearest' }); }
    }
    if (popup && !popup.closed) { const d = popup.document; d.getElementById('n').textContent = i.notes; d.getElementById('m').innerHTML = meta; d.getElementById('s').textContent = i.title; }
  }
  deck.on('move', () => {
    if (!t0) t0 = performance.now(); sync();
    const i = deck.info(); try { history.replaceState(null, '', '#' + i.scene + (i.beat ? '-' + (i.beat + 1) : '')); } catch { /* file:// may refuse */ }
  });
  setInterval(sync, 1000); sync();
  const toggleNotes = () => {
    if (notes) { notes.remove(); notes = null; return; }
    notes = el('cd-notes', '<div class="cd-tl"></div><p></p><div class="m"></div>');
    // timeline: one row per page - a scene, or each of a scene's marks: [{ beat, title, group, color }] - with that page's
    // beats along the row; rows are grouped (chapters) and the list scrolls. Click a title to jump to the page's first beat,
    // click a beat to jump to it. A deck that is one long take is still easy to navigate.
    const tl = notes.querySelector('.cd-tl'), off = []; let total = 0, lastGroup = null;
    deck.scenes.forEach((d, si) => {
      const n = Math.max(1, Array.isArray(d.beats) ? d.beats.length : (+d.beats || 0), (d.notes || []).length); off.push(total);
      const ms = (d.marks && d.marks.length ? [...d.marks].sort((p, q) => p.beat - q.beat) : [{ beat: 0, title: d.title || d.id }]);
      ms.forEach((m, k) => {
        const z = k + 1 < ms.length ? ms[k + 1].beat : n, group = m.group || '';
        if (group !== lastGroup) { lastGroup = group; if (group) { const g = el('g'); g.textContent = group; if (m.color) g.style.borderLeftColor = m.color; tl.append(g); } }
        const r = el('r'); r.dataset.a = total + m.beat; r.dataset.z = total + z;
        const c = document.createElement('button'); c.className = 'c'; c.textContent = m.title; c.title = m.title; c.onclick = () => { c.blur(); deck.jump(si, m.beat); };
        const bs = el('bs');
        for (let b = m.beat; b < z; b++) { const e = document.createElement('button'); e.className = 'b'; e.textContent = b - m.beat + 1; e.onclick = () => { e.blur(); deck.jump(si, b); }; bs.append(e); }
        r.append(c, bs); tl.append(r);
      });
      total += n;
    });
    notes._off = off;
    ui.append(notes); sync();
  };
  const toggleOver = () => {
    if (over) { over.remove(); over = null; return; }
    over = el('cd-over');
    deck.scenes.forEach((d, i) => {
      const b = document.createElement('button'); b.innerHTML = '<div class="th"></div><span></span>';
      b.querySelector('span').textContent = `${i + 1}. ${d.title || d.id}`;
      const th = deck.thumb(i); if (th) b.querySelector('.th').style.backgroundImage = `url(${th})`;
      b.setAttribute('aria-current', deck.info().index === i); b.onclick = () => { toggleOver(); deck.jump(i); }; over.append(b);
    });
    ui.append(over); over.querySelector('[aria-current=true]')?.focus();
  };
  const toggleHelp = () => {
    if (help) { help.remove(); help = null; return; }
    help = el('cd-help', [['Next', '→ / Space / click'], ['Back', '← / right-click'], ['Full screen', 'F'], ['Play by itself', 'A'], ['Speaker notes', 'N'], ['Notes in a second window', 'P'], ['All slides', 'O'], ['Black screen', '.'], ['Reduced motion on / off', 'M'], ['First / last', 'Home / End']].map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join(''));
    ui.append(help);
  };
  const openPopup = () => {
    try {
      popup = open('', 'cd-notes', 'width=900,height=600'); if (!popup) throw 0;
      popup.document.title = 'Speaker notes';
      popup.document.body.innerHTML = '<style>body{margin:0;background:#101218;color:#f2f4f8;font:28px/1.5 system-ui,"PingFang TC",sans-serif;padding:40px;display:grid;gap:24px;align-content:start}#n{white-space:pre-line}#m,#s{color:#a4abb8;font-size:20px;font-variant-numeric:tabular-nums}</style><div id="s"></div><div id="n"></div><div id="m"></div>';
      popup.document.onkeydown = key; sync();
    } catch { if (!notes) toggleNotes(); }
  };
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (over && k !== 'Escape' && k !== 'o' && k !== 'O') return;
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); if (!e.repeat) deck.advance(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); if (!e.repeat) deck.back(); }
    else if (k === 'Home') deck.jump(0);
    else if (k === 'End') deck.jump(deck.scenes.length - 1);
    else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
    else if (k === 'a' || k === 'A') { deck.setAuto(!deck.auto); toast(deck.auto ? 'Playing by itself' : 'Manual'); }
    else if (k === 'm' || k === 'M') { deck.setReduced(!deck.reduced); toast(deck.reduced ? 'Reduced motion' : 'Full motion'); }
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 'p' || k === 'P') openPopup();
    else if (k === 'o' || k === 'O') toggleOver();
    else if (k === '?' || k === 'h' || k === 'H') toggleHelp();
    else if (k === '.' || k === 'b' || k === 'B') deck.toggleBlack();
    else if (k === 'Escape') { if (over) toggleOver(); if (help) toggleHelp(); if (notes) toggleNotes(); }
  }
  addEventListener('keydown', key);
  let idle; const wake = () => { document.body.classList.remove('cd-idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('cd-idle'), 2200); };
  addEventListener('pointermove', wake); wake();
  addEventListener('hashchange', () => {
    const m = /^#([a-z][a-z0-9]*)(?:-(\d+))?$/.exec(location.hash); if (!m) return;
    const i = deck.info(); const b = m[2] ? +m[2] - 1 : 0; if (m[1] !== i.scene || b !== i.beat) deck.jump(m[1], b);
  });
}
