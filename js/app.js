// みるトレ — 本体（画面遷移・記録・XP/レベル・目やすみ）
(function () {
  const KEY = 'mirutore-v1';
  const ORDER = ['gabor', 'saccade', 'pursuit', 'peripheral', 'dynamic', 'flash', 'search', 'nearfar'];
  const STAGES = [
    { min: 1, e: '🥚', n: 'たまご' },
    { min: 2, e: '🐣', n: 'ぴよ' },
    { min: 4, e: '🐥', n: 'ぴよまる' },
    { min: 6, e: '🦉', n: 'ホーくん' },
    { min: 9, e: '🦅', n: 'イーグルアイ' }
  ];
  const TH = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

  const DEF = {
    xp: 0,
    streak: { count: 0, last: '' },
    bests: {},
    today: { date: '', seconds: 0, rounds: 0, breaks: 0 },
    settings: { sound: true, limitMin: 10 },
    onboarded: false
  };

  const $ = s => document.querySelector(s);

  // ---- 状態 ----
  function load() {
    const d = JSON.parse(JSON.stringify(DEF));
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      for (const k in d) {
        if (s[k] === undefined) continue;
        if (typeof d[k] === 'object' && d[k] !== null) Object.assign(d[k], s[k]);
        else d[k] = s[k];
      }
    } catch (e) { /* 壊れていたら初期化 */ }
    return d;
  }
  let S = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  const dstr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayStr = () => dstr(new Date());

  function rollDay() {
    const t = todayStr();
    if (S.today.date !== t) {
      S.today = { date: t, seconds: 0, rounds: 0, breaks: 0 };
      save();
    }
  }

  function updStreak() {
    const t = todayStr();
    if (S.streak.last === t) return;
    const ys = dstr(new Date(Date.now() - 864e5));
    S.streak.count = (S.streak.last === ys) ? S.streak.count + 1 : 1;
    S.streak.last = t;
  }

  function levelInfo(xp) {
    let lv = 1;
    while (lv < TH.length && xp >= TH[lv]) lv++;
    let lo, hi;
    if (lv < TH.length) { lo = TH[lv - 1]; hi = TH[lv]; }
    else {
      lo = TH[TH.length - 1];
      while (xp >= lo + 900) { lo += 900; lv++; }
      hi = lo + 900;
    }
    return { lv, pct: Math.min(100, Math.round((xp - lo) / (hi - lo) * 100)), toNext: hi - xp };
  }

  const stageOf = lv => STAGES.filter(s => lv >= s.min).pop();
  const limitReached = () => S.settings.limitMin > 0 && S.today.seconds >= S.settings.limitMin * 60;

  // ---- 音（WebAudio） ----
  let ac = null;
  function beep(freq, dur, type, gain) {
    if (!S.settings.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch (e) { /* 音は出なくてもゲームは続行 */ }
  }
  const sndOk = () => { beep(880, 0.09, 'triangle'); if (navigator.vibrate) navigator.vibrate(15); };
  const sndBad = () => beep(160, 0.16, 'sawtooth', 0.08);
  const sndFanfare = () => { beep(660, 0.1, 'triangle'); setTimeout(() => beep(880, 0.1, 'triangle'), 110); setTimeout(() => beep(1320, 0.22, 'triangle'), 220); };

  // ---- 画面遷移 ----
  const screens = ['home', 'game', 'result', 'break', 'about', 'settings'];
  function show(id) {
    screens.forEach(s => $('#scr-' + s).classList.toggle('on', s === id));
    window.scrollTo(0, 0);
  }

  let cur = null;          // 現在のゲームid
  let curOpt = null;       // 選択中の難易度
  let playing = false;
  let roundT0 = 0;
  let breakTimer = null;
  let lastResult = null;

  function stopGame() {
    if (playing && cur && GAMES[cur].stop) GAMES[cur].stop();
    playing = false;
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._id);
    toast._id = setTimeout(() => { t.hidden = true; }, 1800);
  }

  // ---- ホーム ----
  function renderHome() {
    rollDay();
    const info = levelInfo(S.xp);
    const st = stageOf(info.lv);
    $('#mascot').textContent = st.e;
    $('#mascot-name').textContent = st.n;
    $('#lv').textContent = 'Lv.' + info.lv;
    $('#xpfill').style.width = info.pct + '%';
    $('#xpnote').textContent = `つぎのレベルまで ${info.toNext}XP（いま ${S.xp}XP）`;
    $('#st-streak').textContent = S.streak.count + '日';
    $('#st-today').textContent = Math.floor(S.today.seconds / 60) + '分';
    $('#st-breaks').textContent = S.today.breaks + '回';

    const locked = limitReached();
    $('#limit-banner').hidden = !locked;

    const cards = $('#cards');
    cards.innerHTML = '';
    ORDER.forEach(id => {
      const g = GAMES[id];
      const c = document.createElement('button');
      c.className = 'game-card' + (locked ? ' off' : '');
      c.setAttribute('aria-label', g.name);
      c.style.setProperty('--c', g.color);
      c.innerHTML = `<div class="gc-emoji">${g.emoji}</div>
        <div class="gc-name">${g.name}</div>
        <div class="gc-desc">${g.desc}</div>
        <div class="gc-best">${g.bestText(S.bests)}</div>`;
      c.addEventListener('click', () => openGame(id));
      cards.appendChild(c);
    });
    show('home');
  }

  // ---- ゲームのイントロ ----
  function openGame(id) {
    rollDay();
    if (limitReached()) { renderHome(); return; }
    stopGame();
    cur = id;
    const g = GAMES[id];
    $('#game-title').textContent = `${g.emoji} ${g.name}`;
    $('#hud').textContent = '';
    $('#panel').innerHTML = '';

    const intro = document.createElement('div');
    intro.className = 'intro';
    intro.innerHTML = `<div class="intro-emoji">${g.emoji}</div>
      <h2>${g.name}</h2>
      <span class="chip">きたえる力: ${g.training}</span>
      <p>${g.howto.join('<br>')}</p>`;

    if (g.options) {
      const row = document.createElement('div');
      row.className = 'opt-row';
      g.options.forEach(o => {
        const b = document.createElement('button');
        b.className = 'btn opt';
        b.textContent = o.label;
        b.addEventListener('click', () => startRound(o.value));
        row.appendChild(b);
      });
      intro.appendChild(row);
    } else {
      const b = document.createElement('button');
      b.className = 'btn primary';
      b.style.maxWidth = '260px';
      b.textContent = 'スタート！';
      b.addEventListener('click', () => startRound(null));
      intro.appendChild(b);
    }
    const stage = $('#stage');
    stage.innerHTML = '';
    stage.appendChild(intro);
    show('game');
  }

  function startRound(opt) {
    curOpt = opt;
    const g = GAMES[cur];
    $('#stage').innerHTML = '';
    $('#panel').innerHTML = '';
    roundT0 = Date.now();
    playing = true;
    g.start({
      stage: $('#stage'),
      panel: $('#panel'),
      setHud: t => { $('#hud').textContent = t; },
      ok: sndOk,
      cue: () => { beep(1040, 0.14, 'square', 0.1); if (navigator.vibrate) navigator.vibrate(90); },
      bad: sndBad,
      finish: onFinish
    }, opt);
  }

  // ---- 結果 ----
  function onFinish(res) {
    if (!playing) return;
    playing = false;
    const g = GAMES[cur];
    if (g.stop) g.stop();

    const sec = Math.min(180, Math.round((Date.now() - roundT0) / 1000));
    rollDay();
    const prevLv = levelInfo(S.xp).lv;
    S.xp += res.xp;
    S.today.rounds++;
    S.today.seconds += sec;
    updStreak();

    let isNew = false;
    if (res.best) {
      const b = S.bests[res.best.key];
      isNew = (b === undefined) || (res.best.higher ? res.best.value > b : res.best.value < b);
      if (isNew) S.bests[res.best.key] = res.best.value;
    }
    save();

    const lvUp = levelInfo(S.xp).lv > prevLv;
    lastResult = res;
    $('#res-emoji').textContent = g.emoji;
    $('#res-title').textContent = g.name;
    $('#res-new').hidden = !isNew;
    $('#res-lvup').hidden = !lvUp;
    const dl = $('#res-lines');
    dl.innerHTML = '';
    res.lines.forEach(([k, v]) => {
      const row = document.createElement('div');
      row.innerHTML = `<dt>${k}</dt><dd>${v}</dd>`;
      dl.appendChild(row);
    });
    $('#res-xp').textContent = `+${res.xp} XP`;
    if (isNew || lvUp) sndFanfare(); else beep(660, 0.15, 'triangle');
    show('result');
  }

  // ---- 目やすみ ----
  function startBreak() {
    show('break');
    const total = 20;
    const t0 = Date.now();
    clearInterval(breakTimer);
    breakTimer = setInterval(() => {
      const el = (Date.now() - t0) / 1000;
      const left = Math.max(0, Math.ceil(total - el));
      $('#ring-num').textContent = left;
      $('#ring').style.background = `conic-gradient(#6366f1 ${Math.min(100, el / total * 100)}%, #e2e8f0 0)`;
      if (el >= total) {
        clearInterval(breakTimer);
        S.xp += 20;
        rollDay();
        S.today.breaks++;
        save();
        sndFanfare();
        toast('目やすみボーナス +20XP ✨');
        openGame(cur);
      }
    }, 200);
  }

  // ---- はじめての説明 ----
  function onboarding() {
    const ob = $('#onboard');
    ob.hidden = false;
    let i = 0;
    const slides = ob.querySelectorAll('.ob-slide');
    const dots = ob.querySelectorAll('.ob-dots i');
    $('#ob-next').addEventListener('click', () => {
      if (i < 2) {
        i++;
        slides.forEach((s, j) => { s.hidden = j !== i; });
        dots.forEach((d, j) => d.classList.toggle('on', j === i));
        if (i === 2) $('#ob-next').textContent = 'はじめる！';
      } else {
        ob.hidden = true;
        S.onboarded = true;
        save();
      }
    });
  }

  // ---- せってい ----
  function renderSettings() {
    $('#set-sound').checked = S.settings.sound;
    markLimit();
    show('settings');
  }

  function markLimit() {
    document.querySelectorAll('#set-limit button').forEach(b => {
      const on = Number(b.dataset.v) === S.settings.limitMin;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
  }

  // ---- イベント ----
  $('#btn-settings').addEventListener('click', renderSettings);
  $('#btn-about').addEventListener('click', () => show('about'));
  $('#btn-about-back').addEventListener('click', renderHome);
  $('#btn-set-back').addEventListener('click', renderHome);
  $('#btn-back').addEventListener('click', () => { stopGame(); renderHome(); });
  $('#btn-res-home').addEventListener('click', renderHome);
  $('#btn-break').addEventListener('click', startBreak);
  $('#btn-skip').addEventListener('click', () => { clearInterval(breakTimer); openGame(cur); });
  $('#set-sound').addEventListener('change', e => { S.settings.sound = e.target.checked; save(); });
  $('#set-limit').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    S.settings.limitMin = Number(b.dataset.v);
    save();
    markLimit();
  });
  $('#btn-reset').addEventListener('click', () => {
    if (confirm('きろく（XP・ベスト・れんぞく日数）をぜんぶ消します。いい？')) {
      S = JSON.parse(JSON.stringify(DEF));
      save();
      toast('リセットしました');
      renderHome();
    }
  });

  // 音のアンロック（スマホは初回タッチが必要）
  document.addEventListener('pointerdown', function unlock() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { }
    document.removeEventListener('pointerdown', unlock);
  }, { once: true });

  // ---- 起動 ----
  renderHome();
  if (!S.onboarded) onboarding();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  }

  // 動作検証用フック
  window.__MIRUTORE = { state: () => S, levelInfo };
})();
