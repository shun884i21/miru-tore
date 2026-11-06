// ⚡ ぱっと見メモリー — 一瞬だけ出る数字をとらえる（瞬間視トレーニング）
(function () {
  const G = {
    id: 'flash',
    name: 'ぱっと見メモリー',
    emoji: '⚡',
    color: '#eab308',
    desc: '一瞬だけ出る数字を ひと目でおぼえよう！',
    training: '瞬間視（ひと目でとらえる力）',
    howto: [
      'まん中の「＋」を見ていると、数字が横に広がって一瞬だけパッと出るよ。',
      '見えた数字を、左から順に入力しよう。全10問！'
    ],
    rounds: 10,
    bestText: b => (b.flash ? `ベスト ${b.flash}けた` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timeouts = [];
  let level, q, correct, maxDigits, answer, typed, accepting, disp, slots;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }
  const digitsFor = l => 3 + Math.floor((l - 1) / 2); // Lv1-2:3けた, Lv3-4:4けた …
  const msFor = l => (l % 2 ? 650 : 400);             // 同じけた数で、表示時間が短くなる

  function renderSlots() {
    slots.innerHTML = '';
    for (let i = 0; i < answer.length; i++) {
      const s = document.createElement('i');
      s.textContent = typed[i] || '';
      slots.appendChild(s);
    }
  }

  function next() {
    if (ended) return;
    q++;
    if (q > G.rounds) { end(); return; }
    ctx.setHud(`もんだい ${q}/${G.rounds}`);
    accepting = false;
    typed = '';
    const n = digitsFor(level);
    answer = Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
    G._trial = { answer, level }; // 動作検証用

    slots.innerHTML = '';
    disp.className = 'flash-disp center';
    disp.style.fontSize = '44px';
    disp.textContent = '＋';
    later(() => {
      if (ended) return;
      const W = disp.clientWidth || 300;
      disp.className = 'flash-disp';
      disp.style.fontSize = Math.min(52, Math.floor((W - 24) / n * 0.8)) + 'px';
      disp.innerHTML = answer.split('').map(d => `<span>${d}</span>`).join('');
      later(() => {
        if (ended) return;
        disp.className = 'flash-disp center prompt';
        disp.style.fontSize = '';
        disp.textContent = 'なんだった？';
        renderSlots();
        accepting = true;
      }, msFor(level));
    }, 700);
  }

  function key(k) {
    if (ended || !accepting) return;
    if (k === 'del') { typed = typed.slice(0, -1); renderSlots(); return; }
    typed += k;
    renderSlots();
    if (typed.length < answer.length) return;

    accepting = false;
    const ok = typed === answer;
    if (ok) {
      correct++;
      maxDigits = Math.max(maxDigits, answer.length);
      ctx.ok();
      level = Math.min(12, level + 1);
    } else {
      ctx.bad();
      level = Math.max(1, level - 1);
    }
    flashMark(ctx.stage, ok, ok ? '' : 'こたえ ' + answer);
    later(next, 1000);
  }

  function end() {
    if (ended) return;
    ended = true;
    timeouts.forEach(clearTimeout); timeouts = [];
    ctx.finish({
      xp: Math.max(10, correct * 6 + maxDigits * 4),
      lines: [['せいかい', `${correct} / ${G.rounds}もん`], ['さいこう けた数', maxDigits ? `${maxDigits}けた` : '—']],
      best: maxDigits ? { key: 'flash', value: maxDigits, higher: true } : null
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; q = 0; correct = 0; maxDigits = 0; accepting = false;

    const box = document.createElement('div');
    box.className = 'flash-box';
    disp = document.createElement('div');
    slots = document.createElement('div');
    slots.className = 'flash-slots';
    box.append(disp, slots);
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(box);

    const pad = document.createElement('div');
    pad.className = 'numpad';
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', ''].forEach(k => {
      const b = document.createElement('button');
      if (k === 'del') { b.textContent = '⌫ けす'; b.className = 'sub'; }
      else if (k === '') { b.className = 'blank'; b.tabIndex = -1; }
      else b.textContent = k;
      if (k !== '') b.addEventListener('pointerdown', () => key(k), { passive: true });
      pad.appendChild(b);
    });
    ctx.panel.appendChild(pad);

    later(next, 300);
  };

  G.stop = function () {
    ended = true;
    timeouts.forEach(clearTimeout); timeouts = [];
  };

  window.GAMES = window.GAMES || {};
  window.GAMES.flash = G;
})();
