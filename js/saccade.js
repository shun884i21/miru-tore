// 🔢 すうじダッシュ — 数字を順にタッチ（跳躍性眼球運動トレーニング）
(function () {
  const COLORS = ['#f472b6', '#60a5fa', '#34d399', '#fbbf24', '#a78bfa', '#fb923c'];

  const G = {
    id: 'saccade',
    name: 'すうじダッシュ',
    emoji: '🔢',
    color: '#3b82f6',
    desc: '1から順番に すばやくタッチ！',
    training: '跳躍性眼球運動（視線ジャンプ）',
    howto: [
      'バラバラにちらばった数字を、1→2→3…の順にタッチ！',
      '顔は動かさず、目だけをジャンプさせるのがコツ。'
    ],
    duration: null,
    options: [
      { label: 'かんたん（10こ）', value: 10 },
      { label: 'ふつう（15こ）', value: 15 },
      { label: 'むずかしい（20こ）', value: 20 }
    ],
    bestText: b => {
      const p = [10, 15, 20].filter(n => b['saccade' + n] != null).map(n => `${n}こ:${b['saccade' + n]}秒`);
      return p.length ? 'ベスト ' + p.join(' / ') : 'まだ記録なし';
    }
  };

  let ctx = null, timer = null, ended = true;
  let next, miss, count, t0;

  function place(n, W, H, d) {
    const margin = 6;
    const pts = [];
    let minDist = d * 1.24;
    for (let i = 0; i < n; i++) {
      let p = null;
      for (let tries = 0; tries < 300; tries++) {
        const x = margin + Math.random() * (W - d - margin * 2);
        const y = margin + Math.random() * (H - d - margin * 2);
        if (pts.every(q => Math.hypot(q.x - x, q.y - y) >= minDist)) { p = { x, y }; break; }
        if (tries % 60 === 59) minDist = Math.max(d * 1.03, minDist - 3);
      }
      pts.push(p || { x: margin + Math.random() * (W - d - margin * 2), y: margin + Math.random() * (H - d - margin * 2) });
    }
    return pts;
  }

  function build() {
    const W = ctx.stage.clientWidth || 320;
    const H = ctx.stage.clientHeight || 420;
    const d = Math.round(Math.max(38, Math.min(58, Math.sqrt(W * H / count) * 0.6)));
    const pts = place(count, W, H, d);
    ctx.stage.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const b = document.createElement('button');
      b.className = 'num-bubble';
      b.textContent = i + 1;
      b.style.width = b.style.height = d + 'px';
      b.style.fontSize = Math.round(d * 0.38) + 'px';
      b.style.left = pts[i].x + 'px';
      b.style.top = pts[i].y + 'px';
      b.style.background = COLORS[i % COLORS.length];
      b.addEventListener('pointerdown', () => tap(i + 1, b), { passive: true });
      ctx.stage.appendChild(b);
    }
  }

  function tap(num, el) {
    if (ended) return;
    if (num === next) {
      ctx.ok();
      el.classList.add('done');
      next++;
      if (next > count) end();
    } else {
      ctx.bad();
      miss++;
      el.classList.remove('ng');
      void el.offsetWidth; // アニメ再発火
      el.classList.add('ng');
    }
  }

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    const time = Math.round((Date.now() - t0) / 100) / 10;
    const par = count * 1.9;
    const xp = Math.max(12, Math.min(66, Math.round(66 - Math.max(0, time - par) * 3 - miss * 2)));
    ctx.finish({
      xp,
      lines: [['タイム', `${time}秒`], ['おてつき', `${miss}回`]],
      best: { key: 'saccade' + count, value: time, higher: false }
    });
  }

  G.start = function (c, opt) {
    ctx = c; ended = false;
    count = opt || 10; next = 1; miss = 0; t0 = Date.now();
    timer = setInterval(() => {
      ctx.setHud(`⏱${((Date.now() - t0) / 1000).toFixed(1)}　つぎ→${next <= count ? next : '🏁'}`);
    }, 100);
    build(); // clientWidth読み取りで同期レイアウトされるので直接呼んでよい
  };

  G.stop = function () { ended = true; clearInterval(timer); };

  window.GAMES = window.GAMES || {};
  window.GAMES.saccade = G;
})();
