// 🌀 ガボールさがし — ガボール・パッチの仲間はずれ探し（コントラスト感度トレーニング）
(function () {
  const G = {
    id: 'gabor',
    name: 'ガボールさがし',
    emoji: '🌀',
    color: '#8b5cf6',
    desc: 'なかまはずれの しまもよう をさがせ！',
    training: 'コントラスト感度（脳の解像度）',
    howto: [
      'モヤモヤした縞模様の中に、1つだけ「向き」がちがうものがいるよ。',
      '見つけてタップ！ 正解するほどムズかしくなる。60秒勝負！'
    ],
    duration: 60,
    bestText: b => (b.gabor ? `ベスト Lv.${b.gabor}` : 'まだ記録なし')
  };

  let ctx = null, timer = null, ended = true;
  let level, score, okStreak, maxLevel, locking;

  function drawGabor(cv, deg, contrast) {
    const n = 144;
    cv.width = n; cv.height = n;
    const g = cv.getContext('2d');
    const img = g.createImageData(n, n);
    const th = deg * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
    const c = n / 2, sig = n / 5.6, k = 2 * Math.PI * 5.5 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = x - c, dy = y - c;
        const env = Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig));
        const v = Math.round(137 + 118 * contrast * env * Math.cos(k * (dx * cs + dy * sn)));
        const i = (y * n + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }

  function gridSize() {
    return level <= 2 ? [2, 2] : level <= 5 ? [3, 3] : [4, 3]; // [rows, cols]
  }

  function trial() {
    locking = false;
    const [rows, cols] = gridSize();
    const n = rows * cols;
    const base = Math.random() * 180;
    const delta = Math.max(8, 48 - 4 * level) * (Math.random() < 0.5 ? -1 : 1);
    const odd = (base + delta + 180) % 180;
    const oddI = Math.floor(Math.random() * n);
    const contrast = Math.max(0.15, 1 - 0.075 * level);

    const wrap = document.createElement('div');
    wrap.className = 'gabor-grid';
    const W = ctx.stage.clientWidth || 320, H = ctx.stage.clientHeight || 420;
    const cell = Math.floor(Math.min(190, (W - 28 - 10 * (cols - 1)) / cols, (H - 28 - 10 * (rows - 1)) / rows));
    wrap.style.gridTemplateColumns = `repeat(${cols},${cell}px)`;
    for (let i = 0; i < n; i++) {
      const cv = document.createElement('canvas');
      cv.className = 'gabor-patch';
      drawGabor(cv, i === oddI ? odd : base, contrast);
      cv.addEventListener('pointerdown', () => pick(i === oddI, cv), { passive: true });
      wrap.appendChild(cv);
    }
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(wrap);
    G._trial = { oddI, level }; // 動作検証用
  }

  function pick(hit, cv) {
    if (locking || ended) return;
    locking = true;
    if (hit) {
      score++; okStreak++;
      ctx.ok();
      cv.classList.add('hit');
      if (okStreak >= 2) { level = Math.min(12, level + 1); okStreak = 0; }
      maxLevel = Math.max(maxLevel, level);
    } else {
      ctx.bad();
      cv.classList.add('miss');
      level = Math.max(1, level - 1);
      okStreak = 0;
    }
    setTimeout(() => { if (!ended) trial(); }, 380);
  }

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    ctx.finish({
      xp: score * 6 + maxLevel * 5,
      lines: [['せいかい', `${score}こ`], ['とうたつレベル', `Lv.${maxLevel}`]],
      best: { key: 'gabor', value: maxLevel, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; score = 0; okStreak = 0; maxLevel = 1; locking = false;
    const t0 = Date.now();
    timer = setInterval(() => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　✔${score}`);
      if (left <= 0) end();
    }, 250);
    ctx.setHud(`⏱${G.duration}　✔0`);
    trial();
  };

  G.stop = function () { ended = true; clearInterval(timer); };

  window.GAMES = window.GAMES || {};
  window.GAMES.gabor = G;
})();
