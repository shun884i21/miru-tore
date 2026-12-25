// 🌌 ほしのながれ — バラバラに動く点の中から全体の流れを読む（運動知覚トレーニング）
(function () {
  const COHERENCE = [0.9, 0.75, 0.62, 0.5, 0.42, 0.35, 0.29, 0.24, 0.2, 0.16, 0.13, 0.1]; // そろって動く星の割合
  const VEC = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // dirPad と同じ順 → ↓ ← ↑

  const G = {
    id: 'motion',
    name: 'ほしのながれ',
    emoji: '🌌',
    color: '#4f46e5',
    desc: 'たくさんの星、みんなはどっちへ流れてる？',
    training: '運動知覚（全体の動きをつかむ力）',
    howto: [
      '星がたくさん動いているよ。バラバラの星にまどわされず、全体がどっちへ流れているか答えよう。',
      'せいかいするほど、まぎらわしい星がふえる！45秒勝負。'
    ],
    duration: 45,
    bestText: b => (b.motion ? `ベスト Lv.${b.motion}` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timer = null, raf = null, timeouts = [];
  let level, score, okStreak, maxLevel, dir, dots, cv, g2, W, H, last;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function spawn(d) {
    d.x = Math.random() * W; d.y = Math.random() * H;
    d.life = 0.4 + Math.random() * 0.8; // 1つの星だけを追っても答えが出ないように寿命をつける
    if (Math.random() < COHERENCE[level - 1]) [d.vx, d.vy] = VEC[dir];
    else { const a = Math.random() * Math.PI * 2; d.vx = Math.cos(a); d.vy = Math.sin(a); }
    return d;
  }

  function fit() {
    const w = ctx.stage.clientWidth || 320, h = ctx.stage.clientHeight || 400;
    if (w === W && h === H) return;
    W = w; H = h;
    const r = Math.min(3, window.devicePixelRatio || 1);
    cv.width = W * r; cv.height = H * r;
    g2.setTransform(r, 0, 0, r, 0, 0);
  }

  function trial() {
    if (ended) return;
    dir = Math.floor(Math.random() * 4);
    fit();
    dots = Array.from({ length: 130 }, () => spawn({}));
    G._trial = { dir, level };
  }

  function loop(now) {
    if (ended) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    fit();
    g2.clearRect(0, 0, W, H);
    if (dir >= 0) {
      g2.fillStyle = '#e0e7ff';
      dots.forEach(d => {
        d.x += d.vx * 85 * dt; d.y += d.vy * 85 * dt; d.life -= dt;
        if (d.life <= 0) spawn(d);
        else { d.x = (d.x + W) % W; d.y = (d.y + H) % H; }
        g2.beginPath(); g2.arc(d.x, d.y, 2.4, 0, 7); g2.fill();
      });
    }
    raf = requestAnimationFrame(loop);
  }

  function pick(d) {
    if (ended || dir < 0) return;
    const ok = d === dir, ans = DIR_ARROWS[dir];
    dir = -1;
    if (ok) {
      score++; okStreak++;
      ctx.ok();
      maxLevel = Math.max(maxLevel, level);
      if (okStreak >= 2) { level = Math.min(COHERENCE.length, level + 1); okStreak = 0; }
    } else {
      ctx.bad();
      level = Math.max(1, level - 1);
      okStreak = 0;
    }
    flashMark(ctx.stage, ok, ok ? '' : 'こたえ ' + ans);
    later(trial, ok ? 450 : 800);
  }

  function halt() {
    ended = true;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout); timeouts = [];
  }

  function end() {
    if (ended) return;
    halt();
    ctx.finish({
      xp: Math.max(10, score * 3 + maxLevel * 5),
      lines: [['せいかい', `${score}こ`], ['読みとったレベル', `Lv.${maxLevel}`]],
      best: { key: 'motion', value: maxLevel, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; score = 0; okStreak = 0; maxLevel = 1; dir = -1; dots = []; W = H = 0;
    ctx.panel.appendChild(dirPad(pick, 'どっちへ？'));
    cv = document.createElement('canvas');
    cv.className = 'sky-canvas';
    g2 = cv.getContext('2d');
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(cv);
    const t0 = Date.now();
    const tick = () => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　✔${score}`);
      if (left <= 0) end();
    };
    timer = setInterval(tick, 250);
    tick();
    trial();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  G.stop = halt;

  window.GAMES = window.GAMES || {};
  window.GAMES.motion = G;
})();
