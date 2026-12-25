// 🐟 おさかなウォッチ — 泳ぐ魚を目で追う（追従性眼球運動トレーニング）
(function () {
  const CREATURES = ['🐙', '🦀', '🐡', '🐢'];

  const G = {
    id: 'pursuit',
    name: 'おさかなウォッチ',
    emoji: '🐟',
    color: '#0ea5e9',
    desc: 'およぐ魚を目で追いかけて、へんしんをキャッチ！',
    training: '追従性眼球運動（なめらかな視線）',
    howto: [
      'およぐ🐟を、顔を動かさず目だけで追いかけよう。',
      '魚がとつぜん「へんしん」したら、同じ生きもののボタンをすぐタップ！45秒勝負。'
    ],
    duration: 45,
    bestText: b => (b.pursuit != null ? `ベスト キャッチ率${b.pursuit}%` : 'まだ記録なし')
  };

  let ctx = null, ended = true;
  let raf = null, timer = null, timeouts = [];
  let fish, W, H, t0;
  let hits, wrong, changes, active;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function loop() {
    if (ended) return;
    W = ctx.stage.clientWidth || 320; // 画面を回転しても枠内を泳ぐように毎回測る
    H = ctx.stage.clientHeight || 420;
    const t = (Date.now() - t0) / 1000;
    const w = 0.55 + 0.06 * Math.floor(t / 10); // 10秒ごとにスピードアップ
    const ax = (W - 66) / 2, ay = (H - 76) / 2;
    const x = (W - 56) / 2 + ax * Math.sin(w * 1.0 * t + 1.2);
    const y = (H - 56) / 2 + ay * Math.sin(w * 1.37 * t + 0.4);
    const vx = Math.cos(w * 1.0 * t + 1.2); // 進行方向で向きを反転
    fish.style.transform = `translate(${x}px,${y}px) scaleX(${vx > 0 ? -1 : 1})`;
    raf = requestAnimationFrame(loop);
  }

  function scheduleChange() {
    later(doChange, 2200 + Math.random() * 1200);
  }

  function doChange() {
    if (ended) return;
    const sym = CREATURES[Math.floor(Math.random() * CREATURES.length)];
    changes++;
    active = { sym, answered: false };
    fish.textContent = sym;
    later(() => { if (!ended) fish.textContent = '🐟'; }, 700);
    later(() => {
      if (active && !active.answered) active = null; // 時間切れ＝ミス（未回答）
    }, 1700);
    scheduleChange();
  }

  function answer(sym) {
    if (ended || !active || active.answered) return;
    active.answered = true;
    if (sym === active.sym) { hits++; ctx.ok(); } else { wrong++; ctx.bad(); }
    active = null;
  }

  function end() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
    const pct = Math.round(hits / Math.max(1, changes) * 100);
    ctx.finish({
      xp: Math.max(10, hits * 6 - wrong * 2),
      lines: [['キャッチ', `${hits} / ${changes}回`], ['おてつき', `${wrong}回`]],
      best: { key: 'pursuit', value: pct, higher: true }
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    hits = 0; wrong = 0; changes = 0; active = null; t0 = Date.now();

    const sea = document.createElement('div');
    sea.className = 'ocean';
    fish = document.createElement('span');
    fish.className = 'fish';
    fish.textContent = '🐟';
    sea.appendChild(fish);
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(sea);

    const btns = document.createElement('div');
    btns.className = 'creature-btns';
    CREATURES.forEach(sym => {
      const b = document.createElement('button');
      b.textContent = sym;
      b.addEventListener('pointerdown', () => answer(sym), { passive: true });
      btns.appendChild(b);
    });
    ctx.panel.appendChild(btns);

    timer = setInterval(() => {
      const left = G.duration - Math.floor((Date.now() - t0) / 1000);
      ctx.setHud(`⏱${Math.max(0, left)}　🎯${hits}`);
      if (left <= 0) end();
    }, 250);
    ctx.setHud(`⏱${G.duration}　🎯0`);

    loop();
    scheduleChange();
    G._state = () => active; // 動作検証用
  };

  G.stop = function () {
    ended = true;
    cancelAnimationFrame(raf);
    clearInterval(timer);
    timeouts.forEach(clearTimeout); timeouts = [];
  };

  window.GAMES = window.GAMES || {};
  window.GAMES.pursuit = G;
})();
