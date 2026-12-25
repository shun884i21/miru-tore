// 複数のゲームで使う部品（ランドルト環・方向パッド・○×表示）
(function () {
  const ANG = [0, 90, 180, 270]; // すき間の向き 0:→ 1:↓ 2:← 3:↑
  const ARROWS = ['→', '↓', '←', '↑'];
  const NAMES = ['みぎ', 'した', 'ひだり', 'うえ'];
  window.DIR_ARROWS = ARROWS;

  // 視力検査の「C」。すき間はリングの太さと同じ幅
  window.landoltSVG = function (dir, px, color) {
    const th = ANG[dir] * Math.PI / 180, h = 0.2527, r = 2, c = 2.5;
    const p = a => `${(c + r * Math.cos(a)).toFixed(3)} ${(c + r * Math.sin(a)).toFixed(3)}`;
    return `<svg viewBox="0 0 5 5" width="${px}" height="${px}" aria-hidden="true">` +
      `<path d="M ${p(th + h)} A 2 2 0 1 1 ${p(th - h)}" fill="none" stroke="${color || '#0f172a'}" stroke-width="1"/></svg>`;
  };

  window.dirPad = function (onPick, question) {
    const pad = document.createElement('div');
    pad.className = 'dir-pad';
    [[3, 'u'], [2, 'l'], [0, 'r'], [1, 'd']].forEach(([d, area]) => {
      const b = document.createElement('button');
      b.textContent = ARROWS[d];
      b.style.gridArea = area;
      b.setAttribute('aria-label', NAMES[d]);
      b.dataset.dir = d;
      b.addEventListener('pointerdown', () => onPick(d), { passive: true });
      pad.appendChild(b);
    });
    const hint = document.createElement('span');
    hint.className = 'dir-hint';
    hint.style.gridArea = 'c';
    hint.textContent = question || 'すき間は どっち？';
    pad.appendChild(hint);
    return pad;
  };

  window.flashMark = function (stage, ok, note) {
    const m = document.createElement('div');
    m.className = 'mark';
    m.innerHTML = `<span>${ok ? '⭕' : '❌'}</span>${note ? `<small>${note}</small>` : ''}`;
    stage.appendChild(m);
    setTimeout(() => m.remove(), 700);
  };
})();
