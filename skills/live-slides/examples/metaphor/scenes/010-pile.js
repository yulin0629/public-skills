// 論點：每件延後的小事都還在，而且會疊高。  文字處理：轉成畫面（一疊越來越高的箱子）。
Deck.scene({
  id: 'pile', title: '先放著', enterWith: 'fade',
  beats: [{ dur: 3.5 }, { dur: 8 }, { dur: 5 }],
  notes: [
    '每個小組都有這種事：一張沒回的工單、一份沒更新的文件。當下決定先放著，很合理。',
    '問題是它不會消失。上一季我們數了一次，光是我們這一組就有 40 件。',
    '疊到這個高度，新的事情一放上去，整疊就開始歪。接下來每做一件正事，都要先扶著它。',
  ],
  post: { bloom: 0.08, vignette: 0.25, grain: 0.03 },
  create(ctx) {
    const U = Deck.util, Ez = Deck.ease, N = 40, H = 0.5;
    const W = ctx.world({ sky: 'day', fov: 36, drift: 0.03, exposure: 0.62 });
    W.sky({ sunDir: [0.5, 0.5, 0.6], clouds: 0.25 }).fog(0.006);
    W.light({ key: { dir: [0.5, 0.8, 0.6], color: '#fff2dc', intensity: 2.6, shadow: true, area: 16 }, fill: { sky: '#cfe0ff', ground: '#7d7468', intensity: 1.3 } });
    W.ground({ color: '#b9b2a6' });
    // 40 個箱子共用一個 InstancedMesh；每個箱子的位置、歪斜都由編號決定，倒退與跳頁才會得到同一個畫面
    const boxes = W.instances([1.5, H, 1.5], W.mat('#ffffff', { roughness: 0.8 }), N);
    const TONES = ['#d9a05b', '#c98b4a', '#e2b377', '#b97a3d'];
    const L = ctx.layer();
    Deck.kit.captions(L, [
      { t: '一件小事，先放著。', at: 0.9 },
      { t: '它不會消失，只會往上疊。', at: 0.6 },
      { t: '疊到第 40 件，它開始歪。', at: 0.6 },
    ], { pos: 'tl', size: 80 });
    const count = L.text('1', { x: 520, y: 760, size: 200, font: 'black', color: '#ffffff', align: 'right', markup: false, in: { beat: 1, at: 0.4, dur: 0.6, style: 'fade' } });
    L.text('件', { x: 530, y: 872, size: 56, font: 'bold', color: '#ffffff', in: { beat: 1, at: 0.4, dur: 0.6, style: 'fade' } });
    W.shots([
      { beat: 0, at: 0, pos: [3.2, 1.3, 7.5], look: [0, 0.4, 0] },
      { beat: 0, at: 3.5, pos: [2.6, 1.5, 7.0], look: [0, 0.5, 0], ease: 'out2' },
      { beat: 1, at: 0, pos: [2.6, 1.5, 7.0], look: [0, 0.5, 0] },
      { beat: 1, at: 7.6, pos: [1, 9, 36], look: [-5, 10.2, 0], ease: 'io2' },   // 鏡頭跟著箱子升高、拉遠；看向箱子左邊，讓它落在畫面右側、不壓到字幕
      { beat: 2, at: 0, pos: [1, 9, 36], look: [-5, 10.2, 0] },
      { beat: 2, at: 5, pos: [-1, 7.5, 34], look: [-5.4, 10.4, 0], ease: 'io2' },
    ]);
    let shown = '';
    return {
      update(s) {
        let n = 0;
        for (let i = 0; i < N; i++) {
          // 第 0 個箱子在第 0 拍落下，其餘在第 1 拍依序落下
          const k = i === 0 ? s.k(0, 0.3, 1.0, Ez.out3) : s.k(1, 0.4 + (i - 1) * 0.16, 0.9 + (i - 1) * 0.16, Ez.out3);
          if (k > 0.5) n++;
          boxes.put(i, {
            pos: [(U.hash(i * 1.7) - 0.5) * 0.36, H / 2 + i * H + (1 - k) * 3, (U.hash(i * 2.9) - 0.5) * 0.36],
            rot: [0, (U.hash(i * 4.1) - 0.5) * 0.7, 0], scale: k > 0 ? 1 : 0.0001, color: TONES[i % 4],
          });
        }
        boxes.commit();
        // 第 2 拍：整疊以地面為軸傾斜，再輕微晃動
        const lean = s.k(2, 0.4, 2.4, Ez.io2);
        boxes.rotation.z = lean * (0.085 + Math.sin(s.t * 1.3) * 0.006);
        const str = String(Math.max(1, n)); if (str !== shown) { shown = str; count.set(str); }
      },
    };
  },
});
