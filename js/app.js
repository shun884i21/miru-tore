// みるトレ — 本体（画面遷移・記録・XP/レベル・目やすみ）
(function () {
  const KEY = 'mirutore-v1';
  const GROUPS = [
    { n: '🔎 見わける力', ids: ['gabor', 'search', 'vernier', 'trace'] },
    { n: '🏃 うごきを追う力', ids: ['pursuit', 'dynamic', 'motion', 'ufo'] },
    { n: '⚡ すばやく・ひろく見る力', ids: ['saccade', 'peripheral', 'flash', 'nearfar'] }
  ];
  const ORDER = GROUPS.flatMap(g => g.ids);
  const MISSION_BONUS = 50;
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
    plays: {},   // ゲームごとのプレイ回数
    days: {},    // 遊んだ日 { 'YYYY-MM-DD': 1 }
    totals: { rounds: 0, breaks: 0, missions: 0, combo: 0 },
    badges: {},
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

  const dayAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dstr(d); };

  function rollDay() {
    const t = todayStr();
    if (S.today.date !== t) S.today = { date: t, seconds: 0, rounds: 0, breaks: 0 };
    if (!S.today.missions) {
      S.today.missions = REWARDS.pickMissions(ORDER, S.plays, t);
      S.today.done = {};
      S.today.bonus = false;
      save();
    }
  }

  // v1.2以前の記録から、スタンプとバッジ用の数字をおぎなう
  function migrate() {
    if (S.streak.last && !Object.keys(S.days).length) {
      const [y, m, d] = S.streak.last.split('-').map(Number);
      for (let i = 0; i < Math.min(60, S.streak.count); i++) S.days[dstr(new Date(y, m - 1, d - i))] = 1;
      S.totals.rounds = Math.max(S.totals.rounds, 1);
      ORDER.forEach(id => { if (!S.plays[id] && REWARDS.stars(id, S.bests) > 0) S.plays[id] = 1; });
    }
  }

  function updStreak() {
    const t = todayStr();
    S.days[t] = 1;
    Object.keys(S.days).sort().slice(0, -60).forEach(k => delete S.days[k]);
    if (S.streak.last === t) return;
    S.streak.count = (S.streak.last === dayAgo(1)) ? S.streak.count + 1 : 1;
    S.streak.last = t;
  }
  // きのうも今日も遊んでいなければ、れんぞくは途切れている
  const streakNow = () => (S.streak.last === todayStr() || S.streak.last === dayAgo(1)) ? S.streak.count : 0;

  const starsOf = id => REWARDS.stars(id, S.bests);
  const totalStars = () => ORDER.reduce((a, id) => a + starsOf(id), 0);

  const missionDone = id => !!(S.today.done && S.today.done[id]);
  const nextMission = () => S.today.missions.find(id => !missionDone(id)) || null;
  const missionCount = () => S.today.missions.filter(missionDone).length + (S.today.breaks > 0 ? 1 : 0);

  function checkMissionBonus() {
    if (S.today.bonus || missionCount() < 4) return false;
    S.today.bonus = true;
    S.totals.missions++;
    S.xp += MISSION_BONUS;
    return true;
  }

  function checkBadges() {
    const c = {
      rounds: S.totals.rounds, breaks: S.totals.breaks, missions: S.totals.missions, combo: S.totals.combo,
      streak: streakNow(), stars: totalStars(), kinds: ORDER.filter(id => S.plays[id]).length
    };
    const got = REWARDS.BADGES.filter(b => !S.badges[b.id] && b.ok(c));
    got.forEach(b => { S.badges[b.id] = todayStr(); });
    return got;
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
  const sndOk = n => { beep(880 * Math.pow(1.06, Math.min(8, n || 0)), 0.09, 'triangle'); if (navigator.vibrate) navigator.vibrate(15); };
  const sndBad = () => beep(160, 0.16, 'sawtooth', 0.08);
  const sndFanfare = () => { beep(660, 0.1, 'triangle'); setTimeout(() => beep(880, 0.1, 'triangle'), 110); setTimeout(() => beep(1320, 0.22, 'triangle'), 220); };

  // ---- 画面遷移 ----
  const screens = ['home', 'game', 'result', 'break', 'about', 'settings', 'album'];
  function show(id) {
    screens.forEach(s => $('#scr-' + s).classList.toggle('on', s === id));
    window.scrollTo(0, 0);
  }

  let cur = null;          // 現在のゲームid
  let combo = 0;           // れんぞく正解
  let countTimer = null;   // 3・2・1
  let playing = false;
  let roundT0 = 0;
  let breakTimer = null;

  function stopGame() {
    if (playing && cur && GAMES[cur].stop) GAMES[cur].stop();
    playing = false;
    clearTimeout(countTimer);
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._id);
    toast._id = setTimeout(() => { t.hidden = true; }, 2200);
  }

  function confetti(host, n) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fx = document.createElement('div');
    fx.className = 'fx';
    const col = ['#f472b6', '#60a5fa', '#34d399', '#fbbf24', '#a78bfa'];
    for (let i = 0; i < (n || 36); i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random() * 100}%;background:${col[i % 5]};animation-delay:${Math.random() * 0.5}s;animation-duration:${1.4 + Math.random()}s`;
      fx.appendChild(p);
    }
    host.appendChild(fx);
    setTimeout(() => fx.remove(), 3200);
  }

  const starHTML = n => [1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('');

  // ---- ホーム ----
  function speech(locked) {
    const left = 4 - missionCount(), st = streakNow();
    if (locked) return 'きょうは おしまい！ 目をゆっくり休めてね🌙';
    if (left === 0) return 'ミッションぜんぶクリア！ きょうは もう休んでもいいよ🎉';
    if (!S.totals.rounds) return 'はじめまして！ まずは1つ やってみよう！';
    if (left === 1 && !S.today.breaks) return 'あとは目やすみだけ！ 遠くを見よう🌳';
    if (left < 4) return `いいちょうし！ あと${left}つで たからばこ🎁`;
    if (S.days[todayStr()]) return 'スタンプゲット！ ミッションもやってみる？🎯';
    if (st >= 2) return `${st}日れんぞく中！ きょうもスタンプをおそう🔥`;
    return 'きょうも ちょっとだけ やってみよう！';
  }

  function renderHome() {
    rollDay();
    const info = levelInfo(S.xp);
    const st = stageOf(info.lv);
    const locked = limitReached();
    const h = new Date().getHours();
    $('#hero').className = 'hero ' + (h >= 5 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night-sky');
    $('#speech').textContent = speech(locked);
    $('#mascot').textContent = st.e;
    $('#mascot-name').textContent = st.n;
    $('#lv').textContent = 'Lv.' + info.lv;
    $('#xpfill').style.width = info.pct + '%';
    const nx = STAGES.find(s => s.min > info.lv);
    $('#xpnote').textContent = `あと${info.toNext}XPで Lv.${info.lv + 1}` + (nx ? `・Lv.${nx.min}で進化` : '');

    // 1週間スタンプ
    const wd = ['日', '月', '火', '水', '木', '金', '土'];
    $('#week').innerHTML = [6, 5, 4, 3, 2, 1, 0].map(n => {
      const d = new Date(); d.setDate(d.getDate() - n);
      const on = S.days[dstr(d)];
      return `<div class="wd${on ? ' on' : ''}${n ? '' : ' now'}"><b>${on ? '👁️' : ''}</b><span>${n ? wd[d.getDay()] : 'きょう'}</span></div>`;
    }).join('');
    $('#st-streak').textContent = streakNow();

    // ミッション
    const rows = S.today.missions.map(id => ({ id, e: GAMES[id].emoji, n: GAMES[id].name, done: missionDone(id) }));
    rows.push({ id: '', e: '🌳', n: '目やすみ20秒', done: S.today.breaks > 0 });
    $('#missions').innerHTML = rows.map(m =>
      `<button class="ms${m.done ? ' done' : ''}" data-id="${m.id}"${locked && m.id ? ' disabled' : ''}><span class="ms-e">${m.done ? '✅' : m.e}</span><span class="ms-n">${m.n}</span></button>`).join('');
    const cnt = missionCount();
    $('#ms-count').textContent = `${cnt}/4`;
    $('#ms-bar').style.width = cnt * 25 + '%';
    $('#ms-chest').textContent = S.today.bonus ? '🎉' : '🎁';
    const min = Math.floor(S.today.seconds / 60);
    $('#st-today').textContent = S.settings.limitMin ? `きょう ${min}分 / ${S.settings.limitMin}分` : `きょう ${min}分`;

    const cta = $('#btn-go'), nm = nextMission();
    if (S.today.bonus || (locked && S.today.breaks)) cta.hidden = true;
    else {
      cta.hidden = false;
      const g = !locked && nm ? GAMES[nm] : null;
      cta.dataset.id = g ? nm : '';
      cta.textContent = g ? `▶ ${g.name}を はじめる` : '🌳 目やすみを はじめる';
    }
    $('#limit-banner').hidden = !locked;

    // ゲーム一覧
    $('#star-total').textContent = `★ ${totalStars()} / ${ORDER.length * 3}`;
    const cards = $('#cards');
    cards.innerHTML = '';
    GROUPS.forEach(gr => {
      const t = document.createElement('h3');
      t.className = 'group-title';
      t.textContent = gr.n;
      const grid = document.createElement('div');
      grid.className = 'cards';
      gr.ids.forEach(id => {
        const g = GAMES[id], n = starsOf(id);
        const c = document.createElement('button');
        c.className = 'game-card' + (locked ? ' off' : '');
        c.dataset.id = id;
        c.setAttribute('aria-label', `${g.name}　★${n}`);
        c.style.setProperty('--c', g.color);
        c.innerHTML = `${S.plays[id] ? '' : '<span class="gc-new">NEW</span>'}<div class="gc-emoji">${g.emoji}</div>
          <div class="gc-name">${g.name}</div>
          <div class="gc-desc">${g.desc}</div>
          <div class="gc-stars">${starHTML(n)}</div>
          <div class="gc-best">${g.bestText(S.bests)}</div>`;
        c.addEventListener('click', () => openGame(id));
        grid.appendChild(c);
      });
      cards.append(t, grid);
    });
    show('home');
  }

  // ---- あつめたもの ----
  function renderAlbum() {
    const lv = levelInfo(S.xp).lv;
    $('#evo').innerHTML = STAGES.map(s => `<div class="evo${lv >= s.min ? '' : ' lock'}"><b>${s.e}</b><span>${lv >= s.min ? s.n : 'Lv.' + s.min}</span></div>`).join('');
    const got = REWARDS.BADGES.filter(b => S.badges[b.id]).length;
    $('#badge-count').textContent = `${got} / ${REWARDS.BADGES.length}`;
    $('#badges').innerHTML = REWARDS.BADGES.map(b =>
      `<div class="bdg${S.badges[b.id] ? '' : ' lock'}"><b>${b.e}</b><strong>${b.n}</strong><span>${b.d}</span></div>`).join('');
    show('album');
  }

  // ---- ゲームのイントロ ----
  function openGame(id) {
    rollDay();
    if (limitReached()) { renderHome(); return; }
    stopGame();
    cur = id;
    const g = GAMES[id];
    setTitle();
    $('#hud').textContent = '';
    const panel = $('#panel');
    panel.innerHTML = '';
    const goal = REWARDS.nextGoal(id, S.bests);

    const intro = document.createElement('div');
    intro.className = 'intro';
    intro.innerHTML = `<div class="intro-in"><div class="intro-emoji">${g.emoji}</div>
      <h2>${g.name}</h2>
      <div class="gc-stars big">${starHTML(starsOf(id))}</div>
      <span class="chip">${g.training}</span>
      <p>${g.howto.join('<br>')}</p>
      <div class="goal">${goal ? `つぎの★：<b>${goal.text}</b>` : '★3つ達成！ じこベストに挑戦'}</div></div>`;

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
      panel.appendChild(row);
    } else {
      const b = document.createElement('button');
      b.className = 'btn primary';
      b.textContent = 'スタート！';
      b.addEventListener('click', () => startRound(null));
      panel.appendChild(b);
    }
    const stage = $('#stage');
    stage.innerHTML = '';
    stage.appendChild(intro);
    show('game');
  }

  function setTitle() {
    const g = GAMES[cur], t = $('#game-title');
    t.classList.toggle('hot', combo >= 3);
    t.textContent = combo >= 3 ? `🔥 ${combo}れんぞく！` : `${g.emoji} ${g.name}`;
  }

  function startRound(opt) {
    const stage = $('#stage');
    $('#panel').innerHTML = '';
    let n = 3;
    clearTimeout(countTimer);
    (function count() {
      if (n === 0) { begin(opt); return; }
      stage.innerHTML = `<div class="count"><b>${n}</b></div>`;
      beep(520, 0.08, 'triangle');
      n--;
      countTimer = setTimeout(count, 550);
    })();
  }

  function begin(opt) {
    const g = GAMES[cur];
    $('#stage').innerHTML = '';
    beep(1040, 0.16, 'triangle');
    combo = 0;
    roundT0 = Date.now();
    playing = true;
    g.start({
      stage: $('#stage'),
      panel: $('#panel'),
      setHud: t => { $('#hud').textContent = t; },
      say: (el, t) => { el.textContent = t; },
      ok: () => { combo++; S.totals.combo = Math.max(S.totals.combo, combo); sndOk(combo); setTitle(); },
      cue: () => { beep(1040, 0.14, 'square', 0.1); if (navigator.vibrate) navigator.vibrate(90); },
      bad: () => { combo = 0; sndBad(); setTitle(); },
      finish: onFinish
    }, opt);
  }

  // ---- 結果 ----
  function onFinish(res) {
    if (!playing) return;
    playing = false;
    const g = GAMES[cur];
    if (g.stop) g.stop();
    combo = 0;

    const sec = Math.min(180, Math.round((Date.now() - roundT0) / 1000));
    rollDay();
    const prevLv = levelInfo(S.xp).lv, prevStars = starsOf(cur);
    S.xp += res.xp;
    S.today.rounds++;
    S.today.seconds += sec;
    S.totals.rounds++;
    S.plays[cur] = (S.plays[cur] || 0) + 1;
    updStreak();

    let isNew = false;
    if (res.best) {
      const b = S.bests[res.best.key];
      isNew = (b === undefined) || (res.best.higher ? res.best.value > b : res.best.value < b);
      if (isNew) S.bests[res.best.key] = res.best.value;
    }
    const missionNow = S.today.missions.includes(cur) && !missionDone(cur);
    if (missionNow) S.today.done[cur] = 1;
    const chest = checkMissionBonus();
    const badges = checkBadges();
    save();

    const info = levelInfo(S.xp), n = starsOf(cur);
    const lvUp = info.lv > prevLv;
    const evo = lvUp && stageOf(info.lv) !== stageOf(prevLv);
    const goal = REWARDS.nextGoal(cur, S.bests, res.best && res.best.key);

    $('#res-emoji').textContent = evo ? stageOf(info.lv).e : g.emoji;
    $('#res-title').textContent = evo ? `${stageOf(info.lv).n}に しんかした！` : n > prevStars ? '★ゲット！ すごい！' : isNew ? 'じこベスト！ やったね！' : 'おつかれさま！';
    $('#res-stars').innerHTML = [1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}${i <= n && i > prevStars ? ' pop' : ''}">★</i>`).join('');
    $('#res-goal').textContent = goal ? `つぎの★：${goal.text}` : '★3つ達成！';
    const tags = [];
    if (isNew) tags.push('🏆 じこベスト更新');
    if (lvUp) tags.push(`🎉 レベル${info.lv}に アップ`);
    if (missionNow) tags.push('🎯 ミッションクリア');
    if (chest) tags.push(`🎁 たからばこ +${MISSION_BONUS}XP`);
    badges.forEach(b => tags.push(`${b.e} バッジ「${b.n}」`));
    $('#res-tags').innerHTML = tags.map(t => `<span class="badge">${t}</span>`).join('');
    $('#res-lines').innerHTML = res.lines.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('#res-xp').textContent = `+${res.xp} XP`;
    $('#res-again').hidden = limitReached();
    const bar = $('#res-bar');
    bar.style.width = (lvUp ? 0 : Math.max(0, levelInfo(S.xp - res.xp).pct)) + '%';
    setTimeout(() => { bar.style.width = info.pct + '%'; }, 120);
    const party = isNew || lvUp || chest || badges.length || n > prevStars;
    show('result');
    if (party) { sndFanfare(); confetti($('#scr-result')); } else beep(660, 0.15, 'triangle');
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
        S.totals.breaks++;
        const chest = checkMissionBonus();
        const badges = checkBadges();
        save();
        sndFanfare();
        renderHome();
        toast(chest ? `🎁 ミッション全部クリア！ +${20 + MISSION_BONUS}XP` : badges.length ? `${badges[0].e} バッジ「${badges[0].n}」ゲット！` : '目やすみボーナス +20XP ✨');
        if (chest || badges.length) confetti($('#scr-home'), 48);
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
  $('#btn-album').addEventListener('click', renderAlbum);
  $('#btn-album-back').addEventListener('click', renderHome);
  $('#res-again').addEventListener('click', () => openGame(cur));
  const goTo = id => (id ? openGame(id) : startBreak());
  $('#btn-go').addEventListener('click', e => goTo(e.currentTarget.dataset.id));
  $('#missions').addEventListener('click', e => { const b = e.target.closest('.ms'); if (b) goTo(b.dataset.id); });
  $('#btn-about-back').addEventListener('click', renderHome);
  $('#btn-set-back').addEventListener('click', renderHome);
  $('#btn-back').addEventListener('click', () => { stopGame(); renderHome(); });
  $('#btn-res-home').addEventListener('click', renderHome);
  $('#btn-break').addEventListener('click', startBreak);
  $('#btn-skip').addEventListener('click', () => { clearInterval(breakTimer); renderHome(); });
  $('#set-sound').addEventListener('change', e => { S.settings.sound = e.target.checked; save(); });
  $('#set-limit').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    S.settings.limitMin = Number(b.dataset.v);
    save();
    markLimit();
  });
  $('#btn-reset').addEventListener('click', () => {
    if (confirm('きろく（XP・★・バッジ・れんぞく日数）をぜんぶ消します。いい？')) {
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
  migrate();
  renderHome();
  if (!S.onboarded) onboarding();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  }

  // 動作検証用フック
  window.__MIRUTORE = { state: () => S, levelInfo };
})();
