// ごほうびの定義（★の目標・バッジ・ミッション選び）
(function () {
  const lv = v => `Lv.${v}`;
  // t: ★1〜★3 の基準。lo:true は小さいほど良い記録
  const GOALS = {
    gabor: [{ k: 'gabor', t: [3, 6, 9], f: lv }],
    search: [{ k: 'search', t: [8, 14, 20], f: v => `${v}こ` }],
    vernier: [{ k: 'vernier', t: [4, 7, 10], f: lv }],
    trace: [{ k: 'trace', t: [4, 7, 10], f: v => `${v}こ` }],
    pursuit: [{ k: 'pursuit', t: [50, 75, 95], f: v => `${v}%` }],
    dynamic: [{ k: 'dynamic', t: [3, 5, 8], f: lv }],
    motion: [{ k: 'motion', t: [4, 6, 8], f: lv }],
    ufo: [{ k: 'ufo', t: [2, 4, 6], f: lv }],
    saccade: [
      { k: 'saccade10', t: [15, 10, 7], lo: true, f: v => `10こを${v}秒` },
      { k: 'saccade15', t: [25, 18, 13], lo: true, f: v => `15こを${v}秒` },
      { k: 'saccade20', t: [38, 28, 20], lo: true, f: v => `20こを${v}秒` }
    ],
    peripheral: [{ k: 'peripheral', t: [10, 15, 19], f: v => `${v}キャッチ` }],
    flash: [{ k: 'flash', t: [4, 5, 7], f: v => `${v}けた` }],
    nearfar: [{ k: 'nearfar', t: [2000, 1400, 1000], lo: true, f: v => `${v / 1000}秒` }]
  };

  const reached = (g, v) => v == null ? 0 : g.t.filter(t => (g.lo ? v <= t : v >= t)).length;

  function stars(id, bests) {
    return Math.max(...GOALS[id].map(g => reached(g, bests[g.k])));
  }

  function nextGoal(id, bests, key) {
    const n = stars(id, bests);
    if (n >= 3) return null;
    const g = GOALS[id].find(x => x.k === key) || GOALS[id][0];
    return { star: n + 1, text: g.f(g.t[n]) };
  }

  const BADGES = [
    { id: 'first', e: '🌱', n: 'はじめの一歩', d: 'はじめてプレイ', ok: c => c.rounds >= 1 },
    { id: 'streak3', e: '🔥', n: '3日れんぞく', d: '3日つづける', ok: c => c.streak >= 3 },
    { id: 'streak7', e: '🌟', n: '1週間マスター', d: '7日つづける', ok: c => c.streak >= 7 },
    { id: 'streak30', e: '👑', n: '1か月のおうさま', d: '30日つづける', ok: c => c.streak >= 30 },
    { id: 'mission1', e: '🎯', n: 'ミッションクリア', d: 'きょうのミッションを全部', ok: c => c.missions >= 1 },
    { id: 'mission7', e: '🚀', n: 'ミッション名人', d: 'ミッション全部を7回', ok: c => c.missions >= 7 },
    { id: 'rest10', e: '🌳', n: '目やすみ名人', d: '目やすみを10回', ok: c => c.breaks >= 10 },
    { id: 'rest50', e: '🧘', n: '目やすみ仙人', d: '目やすみを50回', ok: c => c.breaks >= 50 },
    { id: 'all', e: '🎪', n: 'ぜんぶ体験', d: '12種類すべてプレイ', ok: c => c.kinds >= 12 },
    { id: 'combo10', e: '⚡', n: '10れんぞく', d: '10回つづけてせいかい', ok: c => c.combo >= 10 },
    { id: 'star12', e: '🥈', n: '★12こ', d: '★を12こ集める', ok: c => c.stars >= 12 },
    { id: 'star36', e: '🏆', n: '★コンプリート', d: '★を36こ全部', ok: c => c.stars >= 36 }
  ];

  // まだ遊んでいない・回数の少ないゲームを優先。同じ回数なら日替わり
  function pickMissions(ids, plays, date) {
    const h = s => { let x = 7; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return (x ^ (x >>> 13)) % 9973; };
    return ids.slice().sort((a, b) => (plays[a] || 0) - (plays[b] || 0) || h(date + a) - h(date + b)).slice(0, 3);
  }

  window.REWARDS = { stars, nextGoal, BADGES, pickMissions };
})();
