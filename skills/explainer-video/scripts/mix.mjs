// 混音：旁白 + 配樂 + 音效 → build/mix.wav。音效和內建配樂都是程式合成的，沒有授權問題。
import fs from 'node:fs';
import path from 'node:path';
import { SR, die, loudness, readAudio, writeWav } from './lib.mjs';

// 音效峰值（dBFS）。旁白峰值約 -1.5，低 9 到 13 dB 才聽得到又不搶話
export const PEAK = { whoosh: -11, click: -13, pop: -13, connect: -12, success: -11, error: -12, ding: -13, crack: -6, rumble: -5 };
const OWN = -5; // 自己放進 sfx/ 的聲音是主角（雷聲、心跳），跟旁白差不多大
const db = (x) => 10 ** (x / 20), TAU = Math.PI * 2;

function noise(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;
}
function tone(sec, fn) {
  const a = new Float32Array(Math.round(sec * SR));
  for (let i = 0; i < a.length; i++) a[i] = fn(i / SR);
  return a;
}
const bell = (f, d) => (t) => (t < 0 ? 0 : Math.min(1, t / 0.004) * Math.exp(-t / d) * (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * f * 2.01 * t)));
const SOUND = {
  click: () => tone(0.07, (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.012) * Math.sin(TAU * (1500 - 6000 * t) * t)),
  pop: () => tone(0.16, (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.04) * Math.sin(TAU * (360 * t + 1500 * t * t))),
  connect: () => tone(0.35, (t) => bell(587, 0.06)(t) + bell(880, 0.08)(t - 0.09)),
  success: () => tone(0.9, (t) => bell(659, 0.12)(t) + bell(880, 0.14)(t - 0.1) + bell(1319, 0.22)(t - 0.2)),
  error: () => tone(0.45, (t) => bell(247, 0.09)(t) + bell(185, 0.13)(t - 0.13)),
  ding: () => tone(1.1, (t) => bell(784, 0.3)(t) + 0.5 * bell(1175, 0.2)(t)),
  // 裂開、斷掉：一下脆響，後面幾聲碎裂
  crack: () => {
    const r = noise(11), hits = [[0, 1, 0.05], [0.05, 0.5, 0.03], [0.09, 0.35, 0.03], [0.16, 0.25, 0.04], [0.27, 0.12, 0.05]];
    return tone(0.6, (t) => hits.reduce((v, [a, g, d]) => (t < a ? v : v + g * Math.exp(-(t - a) / d)), 0) * r() + (0.8 * Math.exp(-t / 0.07)) * Math.sin(TAU * 95 * t));
  },
  // 雷聲、爆炸、重物落地：低沉的轟隆，慢慢散掉
  rumble: () => {
    const r = noise(5), q = noise(23);
    let a = 0, b = 0, w = 1;
    return tone(3.2, (t) => {
      a += 0.03 * (r() - a);
      b += 0.03 * (a - b);
      w += 0.0004 * (1 + 1.6 * q() - w);
      return b * w * Math.min(1, t / 0.03) * (Math.exp(-t / 0.35) + 0.55 * Math.exp(-t / 1.1)) * Math.min(1, (3.2 - t) / 0.4);
    });
  },
  whoosh: () => {
    const r = noise(7), n = 0.6;
    let lo = 0, bp = 0;
    return tone(n, (t) => {
      const u = t / n, f = 2 * Math.sin(Math.PI * (300 + 2600 * Math.sin(Math.PI * u) ** 2) / SR), hi = r() - lo - 0.7 * bp;
      bp += f * hi;
      lo += f * bp;
      return bp * Math.sin(Math.PI * u) ** 2;
    });
  },
};

// 內建配樂：100 BPM、8 小節循環，柔和的鼓點加撥奏。尾音繞回開頭，所以接縫聽不出來
function builtinMusic(drums = true) {
  const beat = 60 / 100, n = Math.round(beat * 32 * SR), L = new Float32Array(n), R = new Float32Array(n), r = noise(3);
  const add = (at, sec, pan, fn) => {
    const o = Math.round(at * SR), m = Math.round(sec * SR);
    for (let i = 0; i < m; i++) {
      const v = fn(i / SR), j = (o + i) % n;
      L[j] += v * (1 - pan);
      R[j] += v * (1 + pan);
    }
  };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 69]]; // Am7 Fmaj7 Cmaj7 G
  const arp = [0, 2, 1, 3, 2, 1, 3, 2];
  for (let bar = 0; bar < 8; bar++) {
    const c = chords[Math.floor(bar / 2) % 4], t0 = bar * 4 * beat;
    // 沒有節拍的版本：和弦慢慢換，不會跟數秒、心跳這類聲音打架
    if (!drums && bar % 2) continue;
    const len = (drums ? 4 : 8) * beat + (drums ? 0.8 : 2);
    for (const m of c) add(t0, len, (m % 3 - 1) * 0.3, (t) => 0.035 * Math.min(1, t / (drums ? 0.6 : 2)) * Math.min(1, Math.max(0, len - t) / (drums ? 0.8 : 2)) * (Math.sin(TAU * hz(m) * t) + 0.3 * Math.sin(TAU * hz(m) * 1.003 * t)));
    if (!drums) continue;
    for (let k = 0; k < 8; k++) {
      const f = hz(c[arp[k]] + 12), pan = k % 2 ? 0.35 : -0.35;
      if (!(bar % 2 && k === 7)) add(t0 + k * beat / 2, 0.5, pan, (t) => 0.13 * Math.min(1, t / 0.003) * Math.exp(-t / 0.13) * (Math.sin(TAU * f * t) + 0.3 * Math.exp(-t / 0.05) * Math.sin(TAU * f * 3 * t)));
      let lp = 0;
      if (k % 2) add(t0 + k * beat / 2, 0.06, 0.15, (t) => {
        const x = r(), h = x - lp;
        lp += 0.5 * (x - lp);
        return 0.035 * Math.exp(-t / 0.014) * h;
      });
    }
    for (let k = 0; k < 4; k++) {
      add(t0 + k * beat, 0.25, 0, (t) => (k % 2 ? 0.1 : 0.24) * Math.min(1, t / 0.002) * Math.exp(-t / 0.075) * Math.sin(TAU * (46 * t + 2.6 * (1 - Math.exp(-t / 0.025)))));
      add(t0 + k * beat, beat * 0.9, 0, (t) => 0.1 * Math.min(1, t / 0.01) * Math.exp(-t / 0.3) * Math.sin(TAU * hz(c[0] - 12) * t));
    }
  }
  const out = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) (out[2 * i] = L[i]), (out[2 * i + 1] = R[i]);
  return { data: out, loop: true };
}

// 把音樂鋪滿整支影片。自備音樂太短時，用 4 秒交疊重複
function fill(mus, N) {
  const src = mus.data, n = src.length / 2, out = new Float32Array(N * 2), X = mus.loop ? 0 : Math.min(4 * SR, n >> 2);
  for (let pos = 0; pos < N; pos += n - X) {
    for (let i = 0; i < n && pos + i < N; i++) {
      let g = 1;
      if (X && pos && i < X) g = Math.sin(Math.PI / 2 * i / X);
      if (X && i >= n - X && pos + n < N) g *= Math.cos(Math.PI / 2 * (i - (n - X)) / X);
      out[2 * (pos + i)] += src[2 * i] * g;
      out[2 * (pos + i) + 1] += src[2 * i + 1] * g;
    }
  }
  return out;
}

export function mix(P, TL, cues, moments = []) {
  const N = Math.round(TL.duration * SR), out = new Float32Array(N * 2), voice = readAudio(path.join(P.build, 'voice.wav'));
  for (let i = 0; i < Math.min(N, voice.length); i++) out[2 * i] = out[2 * i + 1] = voice[i];

  if (P.music) {
    const file = path.resolve(P.dir, P.music);
    const made = { builtin: () => builtinMusic(), ambient: () => builtinMusic(false) }[P.music];
    if (!made && !fs.existsSync(file)) die('找不到配樂：' + file);
    const mus = made ? made() : { data: readAudio(file, 2) };
    // 旁白下約比人聲低 20 dB；段落之間高 3 dB；開頭和結尾沒人說話時高 8 dB
    const base = db(-20 - loudness(mus.data, 2).I), bed = fill(mus, N), trim = +P.musicTrim || 0;
    const iv = [];
    for (const [s, e] of TL.speech) (iv.length && s - iv.at(-1)[1] < 1.4) ? (iv.at(-1)[1] = e + 0.25) : iv.push([s - 0.3, e + 0.25]);
    // 最關鍵的一刻，旁白停下來讓觀眾看和聽時，配樂幾乎收掉
    const hush = moments.map((m) => {
      const i = TL.speech.findLastIndex(([s]) => s <= m.T + 0.1);
      return [i < 0 ? m.T : TL.speech[i][1] - 0.2, Math.min(TL.speech[i + 1]?.[0] ?? m.end, m.end)];
    }).filter(([a, b]) => b - a >= 1.7); // 視窗從旁白結束前 0.2 秒算起，所以是停 1.5 秒以上
    let cur = -9, k = 0;
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      while (k < iv.length && t >= iv[k][1]) k++;
      const talk = k < iv.length && t >= iv[k][0], edge = !iv.length || t < iv[0][0] || t >= iv.at(-1)[1];
      const goal = hush.some(([a, b]) => t >= a && t < b) ? -36 : talk ? -17 : edge ? -9 : -14;
      cur += (goal - cur) * (1 - Math.exp(-1 / ((goal < cur ? 0.25 : 0.9) * SR)));
      const g = base * db(cur + trim) * Math.min(1, t / 0.5) * Math.min(1, (TL.duration - t) / 2);
      out[2 * i] += bed[2 * i] * g;
      out[2 * i + 1] += bed[2 * i + 1] * g;
    }
  }
  if (P.sfx !== false) {
    const made = {}, load = (name) => {
      if (SOUND[name]) return SOUND[name]();
      const f = ['.wav', '.mp3', '.m4a'].map((x) => path.join(P.dir, 'sfx', name + x)).find((f) => fs.existsSync(f));
      if (!f) die('沒有這種音效：' + name + '（可用：' + Object.keys(SOUND).join('、') + '，或把檔案放在專案的 sfx/' + name + '.wav）');
      return readAudio(f);
    };
    for (const c of cues) {
      const s = (made[c.name] ||= load(c.name)), top = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      const g = db((PEAK[c.name] ?? OWN) - (c.auto ? 3 : 0) + (c.gain || 0)) / top, o = Math.round(c.t * SR);
      for (let i = 0; i < s.length && o + i < N; i++) (out[2 * (o + i)] += s[i] * g), (out[2 * (o + i) + 1] += s[i] * g);
    }
  }
  const I = loudness(out, 2).I, gain = I > -50 ? Math.max(-12, Math.min(20, -16 - I)) : 0; // 整支 -16 LUFS；草稿沒有人聲時不硬拉
  const lines = P.scenes.flatMap((s) => s.lines).length, has = !lines || TL.draft.length < lines; // 本來就沒有旁白的片也要拉到 -16
  writeWav(path.join(P.build, 'mix.wav'), out, 2, 'volume=' + (has ? gain : 0).toFixed(2) + 'dB,alimiter=limit=0.86:attack=3:release=60:level=disabled');
}
