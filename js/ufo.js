// 🛸 UFOをおえ！ — 同じ見た目の中から複数の目標を追いつづける（複数物体追跡トレーニング）
(function () {
  const LEVELS = [[5, 2], [6, 2], [6, 3], [7, 3], [8, 3], [8, 4]]; // [全体の数, 追う数]

  const G = {
    id: 'ufo',
    name: 'UFOをおえ！',
    emoji: '🛸',
    color: '#0891b2',
    desc: '光ったUFOを おぼえて、さいごまで見うしなうな！',
    training: '複数追跡（いくつも同時に追う力）',
    howto: [
      'さいしょに光ったUFOをおぼえて、動いているあいだ目で追いつづけよう。',
      '止まったら、光っていたUFOを全部タップ！ぜんぶ当てるとレベルアップ。全6回！'
    ],
    rounds: 6,
    bestText: b => (b.ufo ? `ベスト Lv.${b.ufo}` : 'まだ記録なし')
  };

  let ctx = null, ended = true, raf = null, timeouts = [];
  let level, q, perfect, found, asked, maxLevel, ufos, sky, tip, phase, last, size;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }
  const dims = () => [sky.clientWidth || 320, sky.clientHeight || 400];
  const put = u => { u.el.style.transform = `translate(${u.x}px,${u.y}px)`; };

  function next() {
    if (ended) return;
    q++;
    if (q > G.rounds) { end(); return; }
    ctx.setHud(`${q}/${G.rounds}回　Lv.${level}`);
    const [n, t] = LEVELS[level - 1];
    const [W, H] = dims();
    size = Math.max(38, Math.min(52, Math.sqrt(W * H / n) * 0.36));
    const speed = 70 + level * 14;
    sky.querySelectorAll('.ufo').forEach(e => e.remove());
    ufos = [];
    for (let i = 0; i < n; i++) {
      let x, y, tries = 0;
      do { x = Math.random() * (W - size); y = Math.random() * (H - size); tries++; }
      while (tries < 200 && ufos.some(o => Math.hypot(o.x - x, o.y - y) < size * 1.25));
      const a = Math.random() * Math.PI * 2;
      const el = document.createElement('button');
      el.className = 'ufo';
      el.textContent = '🛸';
      el.style.cssText = `width:${size}px;height:${size}px;font-size:${size * 0.72}px`;
      const u = { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, el, target: i < t, picked: false };
      el.addEventListener('pointerdown', () => pick(u), { passive: true });
      if (u.target) el.classList.add('lit');
      put(u);
      sky.appendChild(el);
      ufos.push(u);
    }
    phase = 'show';
    G._round = { ufos, level };
    ctx.say(tip, `この${t}つを おぼえて！`);
    later(() => {
      ufos.forEach(u => u.el.classList.remove('lit'));
      ctx.say(tip, '目で追いつづけて…');
      phase = 'move';
      last = performance.now();
      raf = requestAnimationFrame(move);
      later(() => {
        cancelAnimationFrame(raf);
        phase = 'pick';
        ctx.cue();
        ctx.say(tip, `光っていた ${t}つを タップ！`);
      }, 4500);
    }, 1700);
  }

  function move(now) {
    if (ended || phase !== 'move') return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    const [W, H] = dims();
    ufos.forEach(u => {
      u.x += u.vx * dt; u.y += u.vy * dt;
      if (u.x < 0) { u.x = 0; u.vx = Math.abs(u.vx); }
      if (u.x > W - size) { u.x = W - size; u.vx = -Math.abs(u.vx); }
      if (u.y < 0) { u.y = 0; u.vy = Math.abs(u.vy); }
      if (u.y > H - size) { u.y = H - size; u.vy = -Math.abs(u.vy); }
    });
    // 重なると見分けがつかなくなるので、近づいたら跳ね返す
    for (let i = 0; i < ufos.length; i++) for (let j = i + 1; j < ufos.length; j++) {
      const a = ufos[i], b = ufos[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d >= size) continue;
      const nx = dx / d, ny = dy / d;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) { a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny; }
      const push = (size - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    }
    ufos.forEach(put);
    raf = requestAnimationFrame(move);
  }

  function pick(u) {
    if (ended || phase !== 'pick' || u.picked) return;
    u.picked = true;
    u.el.classList.add(u.target ? 'hit' : 'miss');
    const t = LEVELS[level - 1][1];
    const picked = ufos.filter(o => o.picked);
    if (picked.length < t) return;
    phase = 'done';
    const got = picked.filter(o => o.target).length;
    ufos.forEach(o => { if (o.target && !o.picked) o.el.classList.add('lit'); });
    found += got; asked += t;
    const ok = got === t;
    if (ok) {
      perfect++;
      maxLevel = Math.max(maxLevel, level);
      level = Math.min(LEVELS.length, level + 1);
      ctx.ok();
    } else {
      level = Math.max(1, level - 1);
      ctx.bad();
    }
    ctx.say(tip, ok ? 'ぜんぶ せいかい！' : `${t}つのうち ${got}つ せいかい`);
    later(next, 1300);
  }

  function halt() {
    ended = true;
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout); timeouts = [];
  }

  function end() {
    if (ended) return;
    halt();
    ctx.finish({
      xp: Math.max(10, found * 3 + maxLevel * 5),
      lines: [['見つけたUFO', `${found} / ${asked}`], ['かんぺき', `${perfect} / ${G.rounds}回`], ['クリアレベル', maxLevel ? `Lv.${maxLevel}` : '—']],
      best: maxLevel ? { key: 'ufo', value: maxLevel, higher: true } : null
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; q = 0; perfect = 0; found = 0; asked = 0; maxLevel = 0; phase = '';
    tip = document.createElement('div');
    tip.className = 'tip-bar';
    ctx.panel.appendChild(tip);
    ctx.say(tip, 'よーい…');
    sky = document.createElement('div');
    sky.className = 'night';
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(sky);
    later(next, 200);
  };
  G.stop = halt;

  window.GAMES = window.GAMES || {};
  window.GAMES.ufo = G;
})();
