// 🏃 うごくCキャッチ — 動くランドルト環のすき間を見きわめる（動体視力トレーニング）
(function () {
  const G = {
    id: 'dynamic',
    name: 'うごくCキャッチ',
    emoji: '🏃',
    color: '#ef4444',
    desc: 'ビュンと動く「C」のすき間を見きわめろ！',
    training: '動体視力（動くものを見る力）',
    howto: [
      '視力検査の「C」が画面を横切るよ。すき間がどっちを向いているか見きわめて、矢印でこたえよう。',
      'せいかいするほどスピードアップ！45秒勝負。'
    ],
    duration: 45,
    bestText: b => (b.dynamic ? `ベスト Lv.${b.dynamic}` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timer = null, timeouts = [];
  let level, score, okStreak, maxLevel, cur, track;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function launch() {
    if (ended) return;
    const W = track.clientWidth || 320, H = track.clientHeight || 400;
    const size = Math.max(34, 74 - 3 * level);
    const speed = 110 + 40 * level; // px/秒
    const dir = Math.floor(Math.random() * 4);
    const ltr = Math.random() < 0.5;
    const yr = () => 16 + Math.random() * Math.max(10, H - size - 32);
    const y0 = yr(), y1 = yr();
    const x0 = ltr ? -size : W, x1 = ltr ? W : -size;
    const ms = Math.hypot(x1 - x0, y1 - y0) / speed * 1000;

    const el = document.createElement('div');
    el.className = 'mover';
    el.innerHTML = landoltSVG(dir, size);
    el.style.transform = `translate(${x0}px,${y0}px)`;
    track.appendChild(el);
    el.animate(
      [{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x1}px,${y1}px)` }],
      { duration: ms, easing: 'linear', fill: 'forwards' }
    );
    const trial = { dir, el, done: false };
    cur = trial;
    later(() => { if (cur === trial) resolve(false, 'みのがし… ' + DIR_ARROWS[dir]); }, ms + 700);
    G._trial = { dir, level }; // 動作検証用
  }

  function resolve(ok, note) {
    const t = cur;
    if (!t || t.done) return;
    t.done = true;
    cur = null;
    t.el.remove();
    if (ok) {
      score++; okStreak++;
      ctx.ok();
      if (okStreak >= 2) { level = Math.min(12, level + 1); okStreak = 0; }
      maxLevel = Math.max(maxLevel, level);
    } else {
      ctx.bad();
      level = Math.max(1, level - 1);
      okStreak = 0;
    }
    flashMark(ctx.stage, ok, note);
    later(launch, 600);
  }

  function pick(d) {
    if (ended || !cur) return;
    resolve(d === cur.dir, d === cur.dir ? '' : 'こたえ ' + DIR_ARROWS[cur.dir]);
  }

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
    track.innerHTML = '';
    ctx.finish({
      xp: Math.max(10, score * 6 + maxLevel * 5),
      lines: [['せいかい', `${score}こ`], ['さいこうスピード', `Lv.${maxLevel}`]],
      best: { key: 'dynamic', value: maxLevel, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; score = 0; okStreak = 0; maxLevel = 1; cur = null;

    track = document.createElement('div');
    track.className = 'track';
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(track);
    ctx.panel.appendChild(dirPad(pick));

    const t0 = Date.now();
    timer = setInterval(() => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　✔${score}`);
      if (left <= 0) end();
    }, 250);
    ctx.setHud(`⏱${G.duration}　✔0`);
    later(launch, 600);
  };

  G.stop = function () {
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
    if (track) track.innerHTML = '';
  };

  window.GAMES = window.GAMES || {};
  window.GAMES.dynamic = G;
})();
