// 🧵 せんたどり — からまった線を指を使わず目だけでたどる（視線コントロールのトレーニング）
(function () {
  const ENDS = ['🐶', '🐱', '🐰', '🐻', '🐸', '🐵'];

  const G = {
    id: 'trace',
    name: 'せんたどり',
    emoji: '🧵',
    color: '#db2777',
    desc: 'からまった線を 目だけでたどって ゴールを当てよう！',
    training: '視線コントロール（ていねいに目でたどる力）',
    howto: [
      '⭐から出ている線を、指を使わずに目だけでたどろう。',
      'たどりついた先の どうぶつをタップ！せいかいすると線がふえる。50秒勝負！'
    ],
    duration: 50,
    bestText: b => (b.trace ? `ベスト ${b.trace}こ` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timer = null, timeouts = [];
  let level, score, miss, box, goal, locked;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function trial() {
    if (ended) return;
    locked = false;
    const W = box.clientWidth || 320, H = box.clientHeight || 400;
    const n = Math.min(6, 3 + Math.floor((level - 1) / 2));
    const steps = Math.min(6, 2 + Math.ceil(level / 2));
    const laneW = W / n, top = 40, bottom = H - 58;
    const x = lane => laneW * (lane + 0.5);
    const y = k => top + (bottom - top) * k / steps;

    let order = Array.from({ length: n }, (_, i) => i); // order[レーン] = 線の番号
    const lanes = order.map(i => [i]);
    for (let k = 0; k < steps; k++) {
      const before = order.join();
      do { for (let s = 0; s < n; s++) { const i = Math.floor(Math.random() * (n - 1)); [order[i], order[i + 1]] = [order[i + 1], order[i]]; } }
      while (order.join() === before);
      order.forEach((line, lane) => lanes[line].push(lane));
    }
    const path = l => l.map((lane, k) => {
      if (!k) return `M ${x(lane)} ${y(0)}`;
      const m = (y(k - 1) + y(k)) / 2;
      return `C ${x(l[k - 1])} ${m} ${x(lane)} ${m} ${x(lane)} ${y(k)}`;
    }).join(' ');

    const start = Math.floor(Math.random() * n);
    goal = lanes[start][steps];
    box.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true"><g fill="none" stroke-linecap="round">` +
      lanes.map(l => `<path d="${path(l)}" stroke="#fff" stroke-width="7"/><path d="${path(l)}" stroke="#64748b" stroke-width="3"/>`).join('') +
      `<path class="trace-ans" d="${path(lanes[start])}" stroke="#ec4899" stroke-width="6" visibility="hidden"/></g></svg>` +
      `<span class="trace-start" style="left:${x(start)}px">⭐</span>`;
    for (let i = 0; i < n; i++) {
      const b = document.createElement('button');
      b.className = 'trace-end';
      b.textContent = ENDS[i];
      b.style.left = x(i) + 'px';
      b.style.width = Math.min(52, laneW - 4) + 'px';
      b.addEventListener('pointerdown', () => pick(i, b), { passive: true });
      box.appendChild(b);
    }
    G._trial = { goal, level, n };
  }

  function pick(i, el) {
    if (ended || locked) return;
    locked = true;
    const ok = i === goal;
    box.querySelector('.trace-ans').setAttribute('visibility', 'visible');
    el.classList.add(ok ? 'hit' : 'miss');
    if (ok) { score++; level = Math.min(10, level + 1); ctx.ok(); }
    else { miss++; level = Math.max(1, level - 1); ctx.bad(); }
    later(trial, ok ? 650 : 1200);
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
      xp: Math.max(10, score * 6 - miss * 2),
      lines: [['たどれた', `${score}こ`], ['まちがい', `${miss}回`]],
      best: score ? { key: 'trace', value: score, higher: true } : null
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; score = 0; miss = 0;
    const tip = document.createElement('div');
    tip.className = 'tip-bar';
    ctx.panel.appendChild(tip);
    ctx.say(tip, '⭐の線は どこにつながってる？');
    box = document.createElement('div');
    box.className = 'plain-box';
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(box);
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
  window.GAMES.trace = G;
})();
