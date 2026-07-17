// 🍎 はしっこキャッチ — 中心を見たまま周辺のフルーツに気づく（周辺視野トレーニング）
(function () {
  const FRUITS = ['🍎', '🍋', '🍇', '🍊'];

  const G = {
    id: 'peripheral',
    name: 'はしっこキャッチ',
    emoji: '🍎',
    color: '#f59e0b',
    desc: 'まん中の⭐を見たまま、すみっこのフルーツをキャッチ！',
    training: '周辺視野（まわりに気づく力）',
    howto: [
      'ずっと まん中の⭐だけを見つめてね（よそ見きんし！）。',
      'すみっこにフルーツがチラッと出たら、出た場所（画面の4分の1）をすぐタップ！40秒勝負。'
    ],
    duration: 40,
    bestText: b => (b.peripheral != null ? `ベスト ${b.peripheral}キャッチ` : 'まだ記録なし')
  };

  let ctx = null, ended = true;
  let timer = null, timeouts = [];
  let box, hits, wrong, total, active, rts, flashMs;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function scheduleFlash() {
    later(flash, 1200 + Math.random() * 1100);
  }

  function flash() {
    if (ended) return;
    const W = box.clientWidth, H = box.clientHeight;
    const q = Math.floor(Math.random() * 4); // 0:左上 1:右上 2:左下 3:右下
    const fx = (q % 2 === 0)
      ? W * (0.06 + Math.random() * 0.22)
      : W * (0.64 + Math.random() * 0.22);
    const fy = (q < 2)
      ? H * (0.08 + Math.random() * 0.22)
      : H * (0.62 + Math.random() * 0.22);
    const el = document.createElement('span');
    el.className = 'fruit';
    el.textContent = FRUITS[Math.floor(Math.random() * FRUITS.length)];
    el.style.left = fx + 'px';
    el.style.top = fy + 'px';
    el.style.animationDuration = flashMs + 'ms';
    box.appendChild(el);
    later(() => el.remove(), flashMs + 50);

    total++;
    const a = { q, t: Date.now() };
    active = a;
    later(() => { if (active === a) active = null; }, 1500); // 時間切れ
    scheduleFlash();
  }

  function answer(q) {
    if (ended || !active) return;
    const rt = Date.now() - active.t;
    if (q === active.q) {
      hits++; rts.push(rt); ctx.ok();
      if (hits % 4 === 0) flashMs = Math.max(200, flashMs - 30); // だんだん短く
    } else {
      wrong++; ctx.bad();
    }
    active = null;
  }

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
    const avg = rts.length ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : 0;
    ctx.finish({
      xp: Math.max(10, hits * 5 - wrong),
      lines: [['キャッチ', `${hits} / ${total}回`], ['はんのう速度', avg ? `${avg}ミリ秒` : '—']],
      best: { key: 'peripheral', value: hits, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    hits = 0; wrong = 0; total = 0; active = null; rts = []; flashMs = 340;

    box = document.createElement('div');
    box.className = 'night';
    const star = document.createElement('span');
    star.className = 'fix-star';
    star.textContent = '⭐';
    box.appendChild(star);
    const note = document.createElement('div');
    note.className = 'periph-note';
    note.textContent = '⭐だけを見てね！';
    box.appendChild(note);
    later(() => note.remove(), 1600);

    // 4分割のタップゾーン
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([cx, cy], i) => {
      const z = document.createElement('div');
      z.className = 'quad';
      z.style.left = cx * 50 + '%';
      z.style.top = cy * 50 + '%';
      const q = cy * 2 + cx; // 0:左上 1:右上 2:左下 3:右下
      z.addEventListener('pointerdown', () => answer(q), { passive: true });
      box.appendChild(z);
    });

    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(box);

    const t0 = Date.now();
    timer = setInterval(() => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　🍎${hits}`);
      if (left <= 0) end();
    }, 250);
    ctx.setHud(`⏱${G.duration}　🍎0`);

    later(scheduleFlash, 800);
    G._state = () => active; // 動作検証用
  };

  G.stop = function () {
    ended = true;
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
  };

  window.GAMES = window.GAMES || {};
  window.GAMES.peripheral = G;
})();
