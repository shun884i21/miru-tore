// 📏 ズレみっけ — 上下の線のわずかなズレを見ぬく（副尺視力トレーニング）
(function () {
  const OFFSETS = [12, 10, 8, 6.5, 5, 4, 3, 2.3, 1.7, 1.2, 0.8, 0.5]; // レベルごとのズレ幅(px)

  const G = {
    id: 'vernier',
    name: 'ズレみっけ',
    emoji: '📏',
    color: '#6366f1',
    desc: '上と下の線、ほんのちょっとのズレを見ぬけ！',
    training: '副尺視力（こまかいズレに気づく力）',
    howto: [
      '上と下に線が1本ずつ出るよ。下の線は、上の線より左右どっちにズレているかな？',
      'せいかいするほどズレが小さくなる！45秒勝負。'
    ],
    duration: 45,
    bestText: b => (b.vernier ? `ベスト Lv.${b.vernier}` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timer = null, timeouts = [];
  let level, score, okStreak, maxLevel, side, box;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function trial() {
    if (ended) return;
    const W = box.clientWidth || 320, H = box.clientHeight || 400;
    const off = OFFSETS[level - 1];
    side = Math.random() < 0.5 ? -1 : 1;
    const len = Math.min(110, (H - 50) / 2);
    const x = W / 2 + (Math.random() - 0.5) * W * 0.4; // 枠からの距離で答えが分からないよう毎回ずらす
    const top = (H - len * 2 - 8) / 2;
    box.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true">
      <rect x="${x - 2}" y="${top}" width="4" height="${len}" fill="#1e293b"/>
      <rect x="${x - 2 + side * off}" y="${top + len + 8}" width="4" height="${len}" fill="#1e293b"/></svg>`;
    G._trial = { side, level };
  }

  function pick(s) {
    if (ended || !side) return;
    const ok = s === side;
    const ans = side < 0 ? 'ひだり' : 'みぎ';
    side = 0;
    if (ok) {
      score++; okStreak++;
      ctx.ok();
      maxLevel = Math.max(maxLevel, level);
      if (okStreak >= 2) { level = Math.min(OFFSETS.length, level + 1); okStreak = 0; }
    } else {
      ctx.bad();
      level = Math.max(1, level - 1);
      okStreak = 0;
    }
    flashMark(ctx.stage, ok, ok ? '' : 'こたえ ' + ans);
    later(trial, ok ? 420 : 800);
  }

  function halt() {
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
  }

  function end() {
    if (ended) return;
    halt();
    ctx.finish({
      xp: Math.max(10, score * 2 + maxLevel * 5),
      lines: [['せいかい', `${score}こ`], ['見ぬいたレベル', `Lv.${maxLevel}`]],
      best: { key: 'vernier', value: maxLevel, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; score = 0; okStreak = 0; maxLevel = 1; side = 0;
    box = document.createElement('div');
    box.className = 'plain-box';
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(box);
    const row = document.createElement('div');
    row.className = 'lr-btns';
    [[-1, '← ひだり'], [1, 'みぎ →']].forEach(([s, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.dataset.side = s;
      b.addEventListener('pointerdown', () => pick(s), { passive: true });
      row.appendChild(b);
    });
    ctx.panel.appendChild(row);
    const t0 = Date.now();
    const tick = () => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　✔${score}`);
      if (left <= 0) end();
    };
    timer = setInterval(tick, 250);
    tick();
    trial();
  };
  G.stop = halt;

  window.GAMES = window.GAMES || {};
  window.GAMES.vernier = G;
})();
