// 🔍 にてる字さがし — そっくりな字の中から1つを見つける（視覚探索トレーニング）
(function () {
  // レベルが上がるほど、見分けにくいペアになる
  const TIERS = [
    [['O', 'Q'], ['E', 'F'], ['あ', 'お'], ['ク', 'タ'], ['m', 'n'], ['大', '犬']],
    [['b', 'd'], ['p', 'q'], ['ね', 'れ'], ['め', 'ぬ'], ['6', '9'], ['日', '目']],
    [['シ', 'ツ'], ['ソ', 'ン'], ['士', '土'], ['未', '末'], ['人', '入'], ['C', 'G']]
  ];

  const G = {
    id: 'search',
    name: 'にてる字さがし',
    emoji: '🔍',
    color: '#14b8a6',
    desc: 'そっくりな字の中から 1つだけを見つけろ！',
    training: '視覚探索（さがす力・見分ける力）',
    howto: [
      '下に出ている「さがす字」を、にている字の中から見つけてタップ！',
      '見つけるほど字がふえて、どんどんソックリに。45秒勝負！'
    ],
    duration: 45,
    bestText: b => (b.search != null ? `ベスト ${b.search}こ` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timer = null, timeouts = [];
  let level, score, miss, wrap, bar, locking;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function gridFor(l) { // [cols, rows]
    return l <= 2 ? [4, 5] : l <= 5 ? [5, 6] : l <= 8 ? [6, 7] : [6, 8];
  }

  function trial() {
    if (ended) return;
    locking = false;
    const tier = TIERS[level <= 3 ? 0 : level <= 7 ? 1 : 2];
    let [target, other] = tier[Math.floor(Math.random() * tier.length)];
    if (Math.random() < 0.5) [target, other] = [other, target];
    const [cols, rows] = gridFor(level);
    const n = cols * rows;
    const ti = Math.floor(Math.random() * n);

    const W = wrap.clientWidth || 320, H = wrap.clientHeight || 400;
    const cell = Math.floor(Math.min((W - 12) / cols, (H - 12) / rows));
    const grid = document.createElement('div');
    grid.className = 'search-grid';
    grid.style.gridTemplateColumns = `repeat(${cols}, ${cell}px)`;
    grid.style.gridAutoRows = cell + 'px';
    grid.style.fontSize = Math.floor(cell * 0.58) + 'px';
    for (let i = 0; i < n; i++) {
      const b = document.createElement('button');
      b.textContent = i === ti ? target : other;
      b.addEventListener('pointerdown', () => tap(i === ti, b), { passive: true });
      grid.appendChild(b);
    }
    wrap.innerHTML = '';
    wrap.appendChild(grid);
    bar.querySelector('b').textContent = target;
    G._trial = { ti, target, level }; // 動作検証用
  }

  function tap(hit, el) {
    if (ended || locking) return;
    if (hit) {
      locking = true;
      score++;
      level = Math.min(12, level + 1);
      ctx.ok();
      el.classList.add('hit');
      later(trial, 280);
    } else {
      miss++;
      ctx.bad();
      el.classList.remove('ng');
      void el.offsetWidth;
      el.classList.add('ng');
    }
  }

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
    ctx.finish({
      xp: Math.max(10, score * 5 - miss * 2),
      lines: [['みつけた', `${score}こ`], ['おてつき', `${miss}回`]],
      best: { key: 'search', value: score, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; score = 0; miss = 0; locking = false;

    wrap = document.createElement('div');
    wrap.className = 'search-wrap';
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(wrap);
    bar = document.createElement('div');
    bar.className = 'find-bar';
    bar.innerHTML = 'さがす字 <b></b>';
    ctx.panel.appendChild(bar);

    const t0 = Date.now();
    timer = setInterval(() => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　🔍${score}`);
      if (left <= 0) end();
    }, 250);
    ctx.setHud(`⏱${G.duration}　🔍0`);
    trial();
  };

  G.stop = function () {
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
  };

  window.GAMES = window.GAMES || {};
  window.GAMES.search = G;
})();
