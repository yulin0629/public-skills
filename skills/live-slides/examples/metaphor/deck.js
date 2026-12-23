// 範例：隱喻場景式（虛構題材「延後的小事」）。設計方向見同資料夾的 DESIGN.md。
Deck.meta({ title: '延後的小事（範例）' });
Deck.theme({
  bg: '#101318', ink: '#ffffff', dim: '#d5dbe6', accent: '#ffd84d', good: '#58d68d', bad: '#ff7a6b',
  post: { bloom: 0.25, vignette: 0.3, grain: 0.03 },
});
// 這份簡報共用的值掛在 Deck.my。NOTE 是第二頁便條鋪滿畫面時「截圖量到的」顏色（3D 場景經過打光與色調映射，
// 畫面上的顏色不等於材質的色碼），第三頁拿它當底色，兩頁才接得起來。
Deck.my = { NOTE: '#f9e248', INK: '#1d1a10' };
