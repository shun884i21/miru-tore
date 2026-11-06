// 🔭 とおちかスイッチ — 遠くを見る→合図で画面にもどる（ピント調節の切りかえ練習）
(function () {
  const G = {
    id: 'nearfar',
    name: 'とおちかスイッチ',
    emoji: '🔭',
    color: '#10b981',
    desc: '遠くを見て→合図ですぐ画面！ピントを切りかえよう',
    training: 'ピント調節の切りかえ',
    howto: [
      '「とおくを見て！」が出たら、まどの外など遠く（6m以上）を見よう。',
      '「ピッ」と鳴ったら画面にもどって、小さな「C」のすき間の向きをすぐこたえる！全8問。（おとをオンにしてね）'
    ],
    rounds: 8,
    bestText: b => (b.nearfar != null ? `ベスト ${(b.nearfar / 1000).toFixed(2)}秒` : 'まだ記録なし')
  };

  let ctx = null, ended = true, timeouts = [];
  let level, okStreak, q, correct, rts, cur, box, pad;

  function later(fn, ms) { const id = setTimeout(fn, ms); timeouts.push(id); return id; }

  function next() {
    if (ended) return;
    q++;
    if (q > G.rounds) { end(); return; }
    ctx.setHud(`もんだい ${q}/${G.rounds}`);
    cur = null;
    pad.classList.add('off');
    box.className = 'nf-box far';
    box.innerHTML = '<div class="nf-far-emoji">🌳</div><div class="nf-far-text">とおくを見て！</div><div class="nf-far-sub">「ピッ」と鳴ったら もどってきてね</div>';
    later(showNear, 2500 + Math.random() * 1500); // 合図のタイミングは毎回ランダム
  }

  function showNear() {
    if (ended) return;
    const dir = Math.floor(Math.random() * 4);
    const size = Math.max(14, 42 - 3 * level);
    box.className = 'nf-box near';
    box.innerHTML = landoltSVG(dir, size);
    pad.classList.remove('off');
    ctx.cue();
    const trial = { dir, t0: performance.now() };
    cur = trial;
    G._trial = { dir, level, size }; // 動作検証用
    later(() => { if (cur === trial) judge(-1); }, 4000);
  }

  function judge(d) {
    const t = cur;
    if (!t) return;
    cur = null;
    pad.classList.add('off');
    const rt = Math.round(performance.now() - t.t0);
    const ok = d === t.dir;
    if (ok) {
      correct++; okStreak++;
      rts.push(rt);
      ctx.ok();
      if (okStreak >= 2) { level = Math.min(10, level + 1); okStreak = 0; }
    } else {
      ctx.bad();
      level = Math.max(1, level - 1);
      okStreak = 0;
    }
    const note = ok ? `${(rt / 1000).toFixed(2)}秒` : (d < 0 ? 'じかんぎれ… ' : 'こたえ ') + DIR_ARROWS[t.dir];
    flashMark(ctx.stage, ok, note);
    later(next, 1000);
  }

  function pick(d) {
    if (ended || !cur) return;
    judge(d);
  }

  function end() {
    if (ended) return;
    ended = true;
    timeouts.forEach(clearTimeout); timeouts = [];
    const avg = rts.length ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : 0;
    ctx.finish({
      xp: Math.max(10, correct * 6 + (avg && avg < 1500 ? 10 : 0)),
      lines: [['せいかい', `${correct} / ${G.rounds}もん`], ['へいきん切りかえ', avg ? `${(avg / 1000).toFixed(2)}秒` : '—']],
      best: avg ? { key: 'nearfar', value: avg, higher: false } : null
    });
  }

  G.start = function (c) {
    ctx = c; ended = false;
    level = 1; okStreak = 0; q = 0; correct = 0; rts = []; cur = null;

    box = document.createElement('div');
    box.className = 'nf-box near';
    ctx.stage.innerHTML = '';
    ctx.stage.appendChild(box);
    pad = dirPad(pick);
    ctx.panel.appendChild(pad);

    later(next, 300);
  };

  G.stop = function () {
    ended = true;
    timeouts.forEach(clearTimeout); timeouts = [];
  };

  window.GAMES = window.GAMES || {};
  window.GAMES.nearfar = G;
})();
