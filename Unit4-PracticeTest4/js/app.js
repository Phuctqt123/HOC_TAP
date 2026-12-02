/* Unit 4 · Practice Test 4 — thuần HTML/JS, không cần build. Dữ liệu ở js/data.js (window.BANK). */
(function () {
  'use strict';

  var BANK = window.BANK || [];
  var LETTERS = 'ABCD';
  var COLORS = ['#ff58a8', '#ffe14a', '#15b9a6', '#ff9a4d', '#8fa6ff', '#c3a5ff', '#7bd389'];
  var AUTO_NEXT_MS = 750;
  var PREFIX = 'u4t4.';
  function partName(id) { return 'Phần ' + CH[id].label; }

  /* ---------- Chỉ mục câu hỏi ---------- */
  var QMAP = {};
  var ALL = [];
  var CH = {};
  BANK.forEach(function (ch, i) {
    ch.color = COLORS[i % COLORS.length];
    ch.ids = [];
    CH[ch.id] = ch;
    ch.qs.forEach(function (q) {
      var id = 'c' + ch.id + '-' + q.n;
      var item = { id: id, ch: ch.id, n: q.n, q: q.q, o: q.o, a: q.a, e: q.e || '', locked: isLocked(q.o) };
      QMAP[id] = item;
      ALL.push(id);
      ch.ids.push(id);
    });
  });

  // Câu có phương án kiểu "Cả a, b, c" / "Tất cả đều đúng" thì giữ nguyên thứ tự đáp án
  function isLocked(opts) {
    return opts.some(function (o) {
      return /đều đúng|đều sai|tất cả|các phương án|phương án trên|ý trên|câu trên|^cả\s|(^|[^\wÀ-ỹ])[a-d]\s*(,|và|\+|&)\s*[a-d]([^\wÀ-ỹ]|$)/i.test(o);
    });
  }

  /* ---------- Lưu trữ ---------- */
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ }
    }
  };
  var settings = Object.assign({ shuffleQ: true, shuffleO: true, exam: false, autoNext: true }, store.get('settings', {}));
  var stats = store.get('stats', {}); // id -> { c: số lần đúng, w: số lần sai, l: 1 nếu lần gần nhất đúng, 0 nếu sai }
  var best = store.get('best', {}); // chương -> % cao nhất
  var builder = Object.assign({ count: 20, chs: [] }, store.get('builder', {}));
  var session = store.get('session', null);
  if (session && !(session.items && session.items.length && session.items.every(function (it) { return QMAP[it.id]; }))) session = null;

  function saveSession() { store.set('session', session); }
  function saveStats() { store.set('stats', stats); store.set('best', best); }

  /* ---------- Tiện ích ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  // [[từ]] → gạch chân, ___ → ô trống
  function fmtQ(s) {
    return esc(s).replace(/\[\[(.+?)\]\]/g, '<u>$1</u>').replace(/_{3,}/g, '<span class="blank" aria-label="chỗ trống"></span>');
  }
  function explain(q) {
    return q.e ? '<div class="explain"><b>Giải thích:</b> ' + esc(q.e) + '</div>' : '';
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function wrongIds(pool) {
    return (pool || ALL).filter(function (id) { return stats[id] && stats[id].l === 0; });
  }
  function masteredCount(pool) {
    return (pool || ALL).filter(function (id) { return stats[id] && stats[id].l === 1; }).length;
  }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* bỏ qua */ } }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2000);
  }
  function fmtTime(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    var m = Math.floor(s / 60);
    return m ? m + ' phút ' + (s % 60) + 's' : s + 's';
  }

  var ICON = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>'
  };

  /* ---------- Sticker động (fun-isometric) ---------- */
  var STK = null;
  var players = [];
  var stkLoad = (function () {
    try {
      return import(new URL('js/stickers.js', document.baseURI).href).then(function (m) { STK = m; mountStickers(); }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  })();
  function sticker(name, emoji, extra) {
    return '<span class="stk" data-stk="' + name + '" data-emoji="' + (emoji || '') + '"' + (extra || '') + '><canvas aria-hidden="true"></canvas></span>';
  }
  function stopStickers() {
    players.forEach(function (p) { try { p.stop(); } catch (e) { /* bỏ qua */ } });
    players = [];
  }
  function mountStickers() {
    if (!STK) return;
    var scr = document.querySelector('.screen:not([hidden])');
    if (!scr) return;
    scr.querySelectorAll('.stk[data-stk]:not(.on)').forEach(function (el, i) {
      var icon = STK[el.getAttribute('data-stk')];
      if (!icon) return;
      el.classList.add('on');
      var once = el.hasAttribute('data-once');
      players.push(STK.play(el.querySelector('canvas'), icon, { offset: i * 20, enter: 0.05 + i * 0.08, loop: !once }));
    });
  }

  /* ---------- Điều hướng ---------- */
  var current = 'home';
  var RENDER = { home: renderHome, chapters: renderChapters, builder: renderBuilder, quiz: renderQuiz, result: renderResult };

  function go(name, mode) {
    if (name === 'quiz' && (!session || session.done)) name = 'home';
    if (name === 'result' && (!session || !session.done)) name = 'home';
    clearTimeout(autoTimer);
    closeOverlay();
    stopStickers();
    current = name;
    document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.getAttribute('data-screen') !== name; });
    RENDER[name]();
    if (mode === 'push') history.pushState({ s: name }, '');
    else if (mode === 'replace') history.replaceState({ s: name }, '');
    window.scrollTo(0, 0);
    mountStickers();
  }
  window.addEventListener('popstate', function (e) {
    if (!$('#overlay').hidden) { closeOverlay(); history.pushState({ s: current }, ''); return; }
    go((e.state && e.state.s) || 'home');
  });
  function back() {
    if (history.state && history.state.s && history.state.s !== 'home' && history.length > 1) history.back();
    else go('home', 'replace');
  }

  /* ---------- Trang chủ ---------- */
  function themeIcon() {
    var t = document.documentElement.getAttribute('data-theme');
    var dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    return dark ? ICON.sun : ICON.moon;
  }

  function renderHome() {
    var total = ALL.length;
    var mastered = masteredCount();
    var wrong = wrongIds().length;
    var seen = ALL.filter(function (id) { return stats[id]; }).length;
    var resume = session && !session.done ? session : null;
    var answered = resume ? Object.keys(resume.ans).length : 0;

    $('#s-home').innerHTML =
      '<header class="topbar">' +
        '<div class="brand"><div class="brand-mark">EN</div><div><b>Unit 4 · Practice Test 4</b><small>Tiếng Anh 11 · ASEAN and Viet Nam</small></div></div>' +
        '<button class="icon-btn" data-act="theme" aria-label="Đổi giao diện sáng/tối">' + themeIcon() + '</button>' +
      '</header>' +
      '<div class="card hero">' +
        '<div>' +
          '<h2>' + total + ' câu hỏi</h2>' +
          '<p>' + BANK.length + ' phần · có giải thích từng câu. Làm lại vài lượt là thuộc!</p>' +
          '<div class="meter" role="progressbar" aria-label="Đã thuộc" aria-valuenow="' + mastered + '" aria-valuemax="' + total + '"><i style="width:' + pct(mastered, total) + '%"></i></div>' +
          '<div class="hero-stats"><span><b>' + mastered + '</b>/' + total + ' đã đúng</span><span><b>' + seen + '</b> đã làm</span></div>' +
        '</div>' +
        sticker('pen', '✏️') +
      '</div>' +
      (resume ?
        '<div class="card resume">' +
          '<div><b>Đang làm dở: ' + esc(resume.title) + '</b><span>Câu ' + (resume.cur + 1) + '/' + resume.items.length + ' · đã trả lời ' + answered + '</span></div>' +
          '<button class="btn" data-act="resume">Làm tiếp</button>' +
        '</div>' : '') +
      '<div class="section-title">Chọn cách ôn</div>' +
      '<div class="modes">' +
        modeCard('chapters', 'notes', '📒', '#ffd4e8', 'Luyện theo phần', 'Đồng nghĩa · Trái nghĩa · Chọn từ điền chỗ trống') +
        modeCard('builder', 'gift', '🎁', '#fff1a8', 'Đề ngẫu nhiên', 'Tự chọn số câu, bốc ngẫu nhiên từ ngân hàng') +
        modeCard('all', 'streak', '🔥', '#ffd9bd', 'Làm hết ' + total + ' câu', 'Toàn bộ ngân hàng, trộn thứ tự') +
        modeCard('wrong', 'search', '🔍', '#c9f1eb', 'Ôn câu sai', wrong ? 'Làm lại những câu lần gần nhất bạn làm sai' : 'Chưa có câu sai nào. Cứ làm đề đã!', wrong) +
      '</div>' +
      '<div class="section-title">Cài đặt</div>' +
      '<div class="card settings">' +
        switchRow('shuffleQ', 'Trộn thứ tự câu hỏi', 'Áp dụng cho chế độ theo phần và làm hết') +
        switchRow('shuffleO', 'Trộn thứ tự đáp án', 'Câu có “Cả a, b, c” sẽ giữ nguyên thứ tự') +
        switchRow('autoNext', 'Tự chuyển câu khi đúng', 'Trả lời đúng là sang câu tiếp sau 0,75 giây') +
        switchRow('exam', 'Chế độ thi thử', 'Ẩn đáp án, chỉ chấm điểm khi nộp bài') +
      '</div>' +
      '<p class="foot">Tiến độ lưu trên trình duyệt của bạn.<br><button class="link-btn" data-act="reset">Xóa tiến độ</button></p>';
  }

  function modeCard(act, stk, emoji, bg, title, desc, badge) {
    var disabled = act === 'wrong' && !badge;
    return '<button class="card btn mode" data-act="mode-' + act + '"' + (disabled ? ' disabled' : '') + '>' +
      '<span class="stk-wrap" style="--c:' + bg + '">' + sticker(stk, emoji) + '</span>' +
      '<span><span class="t">' + title + '</span><span class="d">' + desc + '</span></span>' +
      (badge ? '<span class="badge">' + badge + '</span>' : ICON.chev) +
    '</button>';
  }
  function switchRow(key, title, desc) {
    return '<label class="switch-row"><span class="lbl"><b>' + title + '</b><small>' + desc + '</small></span>' +
      '<span class="switch"><input type="checkbox" data-setting="' + key + '"' + (settings[key] ? ' checked' : '') + '><span></span></span></label>';
  }

  /* ---------- Danh sách chương ---------- */
  function renderChapters() {
    $('#s-chapters').innerHTML =
      '<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Quay lại">' + ICON.back + '</button><h2>Luyện theo phần</h2></header>' +
      '<div class="chapters">' + BANK.map(function (ch) {
        var m = masteredCount(ch.ids);
        var w = wrongIds(ch.ids).length;
        return '<button class="card btn chap" data-act="chapter" data-ch="' + ch.id + '" style="--c:' + ch.color + '">' +
          '<span class="num">' + ch.label + '</span>' +
          '<span><span class="t">' + partName(ch.id) + ' · ' + esc(ch.name) + '</span><span class="d2">' + esc(ch.title) + '</span>' +
          '<span class="sub"><span>' + ch.ids.length + ' câu</span><span>Đã đúng ' + m + '/' + ch.ids.length + '</span>' +
          (best[ch.id] != null ? '<span>Cao nhất ' + best[ch.id] + '%</span>' : '') +
          (w ? '<span class="w">' + w + ' câu sai</span>' : '') + '</span>' +
          '<span class="meter"><i style="width:' + pct(m, ch.ids.length) + '%"></i></span></span>' +
        '</button>';
      }).join('') + '</div>';
  }

  /* ---------- Tạo đề ngẫu nhiên ---------- */
  function builderPool() {
    var chs = builder.chs.length ? builder.chs : BANK.map(function (c) { return c.id; });
    var pool = [];
    chs.forEach(function (id) { if (CH[id]) pool = pool.concat(CH[id].ids); });
    return pool;
  }
  function renderBuilder() {
    var pool = builderPool();
    var n = Math.min(builder.count, pool.length);
    var allOn = !builder.chs.length;
    var presets = [5, 10, 15, 20];
    $('#s-builder').innerHTML =
      '<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Quay lại">' + ICON.back + '</button><h2>Tạo đề ngẫu nhiên</h2></header>' +
      '<div class="field"><span class="label">Số câu</span><div class="chips">' +
        presets.map(function (p) {
          return '<button class="chip" data-act="count" data-n="' + p + '" aria-pressed="' + (builder.count === p) + '"' + (p > pool.length ? ' disabled' : '') + '>' + p + '</button>';
        }).join('') +
        '<button class="chip" data-act="count" data-n="all" aria-pressed="' + (builder.count >= pool.length) + '">Tất cả</button>' +
      '</div>' +
      '<div class="stepper"><button class="icon-btn" data-act="step" data-d="-5" aria-label="Bớt 5 câu">−</button>' +
        '<input id="count-input" type="number" inputmode="numeric" min="1" max="' + pool.length + '" value="' + n + '" aria-label="Số câu">' +
        '<button class="icon-btn" data-act="step" data-d="5" aria-label="Thêm 5 câu">+</button>' +
        '<span class="of">/ ' + pool.length + ' câu</span></div></div>' +
      '<div class="field"><span class="label">Lấy từ phần</span><div class="chips">' +
        '<button class="chip" data-act="chs-all" aria-pressed="' + allOn + '">Tất cả</button>' +
        BANK.map(function (ch) {
          return '<button class="chip chap-chip" style="--c:' + ch.color + '" data-act="chs" data-ch="' + ch.id + '" aria-pressed="' + (builder.chs.indexOf(ch.id) >= 0) + '">' + partName(ch.id) + ' · ' + esc(ch.name) + '</button>';
        }).join('') +
      '</div></div>' +
      '<div class="card summary" id="builder-summary">' + builderSummary() + '</div>' +
      '<div class="sticky-cta"><button class="btn btn-primary btn-lg btn-block" data-act="build-start">Bắt đầu làm bài</button></div>';
  }
  function builderSummary() {
    var pool = builderPool();
    var n = Math.max(1, Math.min(builder.count, pool.length));
    var scope = builder.chs.length ? builder.chs.slice().sort().map(partName).join(', ') : 'cả ' + BANK.length + ' phần';
    return 'Bốc ngẫu nhiên <b>' + n + ' câu</b> từ <b>' + pool.length + ' câu</b> của ' + scope + '.' +
      (settings.exam ? ' Đang bật <b>chế độ thi thử</b>.' : '');
  }

  /* ---------- Phiên làm bài ---------- */
  function makeOrder(id) {
    var q = QMAP[id];
    var o = q.o.map(function (_, i) { return i; });
    if (settings.shuffleO && !q.locked) shuffle(o);
    return o;
  }
  function startSession(opts) {
    var ids = opts.ids.slice();
    if (opts.shuffle) shuffle(ids);
    session = {
      title: opts.title, kind: opts.kind, ch: opts.ch || null, exam: !!settings.exam,
      items: ids.map(function (id) { return { id: id, ord: makeOrder(id) }; }),
      ans: {}, cur: 0, t0: Date.now(), done: false
    };
    saveSession();
    go('quiz', 'push');
  }

  var autoTimer;
  function answeredCount() { return Object.keys(session.ans).length; }
  function correctCount() {
    var c = 0;
    session.items.forEach(function (it, i) { if (session.ans[i] === QMAP[it.id].a) c++; });
    return c;
  }

  function renderQuiz() {
    var s = session;
    var n = s.items.length;
    var it = s.items[s.cur];
    var q = QMAP[it.id];
    var ch = CH[q.ch];
    var picked = s.ans[s.cur];
    var reveal = !s.exam && picked !== undefined;
    var done = answeredCount();
    var right = s.exam ? 0 : correctCount();
    var isLast = s.cur === n - 1;

    var opts = it.ord.map(function (oi, pos) {
      var cls = 'opt';
      if (reveal) {
        if (oi === q.a) cls += ' correct' + (picked === oi ? ' pop' : '');
        else if (oi === picked) cls += ' wrong';
        else cls += ' dim';
      } else if (picked === oi) cls += ' picked';
      return '<button class="' + cls + '" data-act="pick" data-o="' + oi + '"' + (reveal ? ' disabled' : '') + '>' +
        '<span class="key">' + (reveal && oi === q.a ? '✓' : reveal && oi === picked ? '✗' : LETTERS[pos]) + '</span>' +
        '<span>' + esc(q.o[oi]) + '</span></button>';
    }).join('');

    var fb = '';
    if (reveal) {
      var okPos = it.ord.indexOf(q.a);
      fb = picked === q.a
        ? '<div class="feedback ok" role="status">✓ Chính xác!</div>' + explain(q)
        : '<div class="feedback bad" role="status">✗ Chưa đúng. <span>Đáp án đúng là <b>' + LETTERS[okPos] + '</b>.</span></div>' + explain(q);
    }

    var nextBtn;
    if (isLast) {
      nextBtn = '<button class="btn btn-primary" data-act="submit">' + (s.exam ? 'Nộp bài' : 'Xem kết quả') + '</button>';
    } else {
      nextBtn = '<button class="btn ' + (reveal || (s.exam && picked !== undefined) ? 'btn-primary' : '') + '" data-act="next">' +
        (picked === undefined ? 'Bỏ qua' : 'Câu tiếp') + ' ' + ICON.next.replace('<svg', '<svg width="20" height="20"') + '</button>';
    }

    $('#s-quiz').innerHTML =
      '<div class="qhead">' +
        '<div class="qhead-row">' +
          '<button class="icon-btn" data-act="quit" aria-label="Thoát">' + ICON.close + '</button>' +
          '<div class="meter" role="progressbar" aria-label="Tiến độ" aria-valuenow="' + done + '" aria-valuemax="' + n + '"><i style="width:' + pct(done, n) + '%"></i></div>' +
          '<span class="qcount">' + (s.cur + 1) + '/' + n + '</span>' +
        '</div>' +
        '<div class="qmeta"><span class="tag" style="--c:' + ch.color + '">' + partName(q.ch) + ' · ' + esc(ch.name) + ' · Câu ' + q.n + '</span>' +
          (s.exam ? '<span class="tag">Thi thử</span>' :
            '<span class="score-pills"><span class="pill ok" aria-label="Số câu đúng">✓ ' + right + '</span><span class="pill bad" aria-label="Số câu sai">✗ ' + (done - right) + '</span></span>') +
        '</div>' +
      '</div>' +
      '<div class="qbody" id="qbody">' +
        '<p class="qtext">' + fmtQ(q.q) + '</p>' +
        '<div class="opts">' + opts + '</div>' +
        fb +
        '<p class="hint">Vuốt trái/phải để chuyển câu</p>' +
      '</div>' +
      '<div class="qfoot">' +
        '<button class="icon-btn" data-act="prev" aria-label="Câu trước"' + (s.cur === 0 ? ' disabled style="opacity:.4"' : '') + '>' + ICON.back + '</button>' +
        nextBtn +
        '<button class="icon-btn" data-act="nav" aria-label="Danh sách câu">' + ICON.grid + '</button>' +
      '</div>';
  }

  function pick(oi) {
    var s = session;
    if (!s || s.done) return;
    if (!s.exam && s.ans[s.cur] !== undefined) return;
    s.ans[s.cur] = oi;
    var q = QMAP[s.items[s.cur].id];
    if (!s.exam) {
      var ok = oi === q.a;
      record(q.id, ok);
      vibrate(ok ? 12 : [25, 40, 25]);
      clearTimeout(autoTimer);
      if (ok && settings.autoNext && s.cur < s.items.length - 1) {
        var at = s.cur;
        autoTimer = setTimeout(function () { if (session === s && s.cur === at && current === 'quiz') move(1); }, AUTO_NEXT_MS);
      }
    }
    saveSession();
    renderQuiz();
  }
  function record(id, ok) {
    var r = stats[id] || { c: 0, w: 0, l: 0 };
    if (ok) r.c++; else r.w++;
    r.l = ok ? 1 : 0;
    stats[id] = r;
    saveStats();
  }
  function move(d) {
    var s = session;
    var to = s.cur + d;
    if (to < 0 || to >= s.items.length) return;
    clearTimeout(autoTimer);
    s.cur = to;
    saveSession();
    renderQuiz();
    window.scrollTo(0, 0);
  }
  function jump(i) {
    clearTimeout(autoTimer);
    session.cur = i;
    saveSession();
    closeOverlay();
    renderQuiz();
    window.scrollTo(0, 0);
  }

  function trySubmit() {
    var s = session;
    var left = s.items.length - answeredCount();
    if (left > 0) {
      confirmBox(
        s.exam ? 'Nộp bài?' : 'Kết thúc lượt luyện?',
        'Bạn còn ' + left + ' câu chưa trả lời. Câu bỏ trống sẽ tính là sai.',
        s.exam ? 'Nộp bài' : 'Kết thúc',
        'Làm tiếp',
        finish
      );
    } else finish();
  }
  function finish() {
    var s = session;
    if (s.exam) {
      s.items.forEach(function (it, i) { if (s.ans[i] !== undefined) record(it.id, s.ans[i] === QMAP[it.id].a); });
    }
    s.done = true;
    s.t1 = Date.now();
    var p = pct(correctCount(), s.items.length);
    if (s.kind === 'chapter' && s.ch) best[s.ch] = Math.max(best[s.ch] || 0, p);
    saveStats();
    saveSession();
    closeOverlay();
    go('result', 'replace');
  }

  /* ---------- Hộp thoại / bảng câu ---------- */
  function openOverlay(html) {
    var o = $('#overlay');
    o.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
    o.hidden = false;
    var f = o.querySelector('button');
    if (f) f.focus({ preventScroll: true });
  }
  function closeOverlay() {
    var o = $('#overlay');
    if (!o.hidden) { o.hidden = true; o.innerHTML = ''; }
    confirmCb = null;
  }
  var confirmCb = null;
  function confirmBox(title, msg, okLabel, cancelLabel, cb) {
    openOverlay('<h3>' + title + '</h3><p>' + msg + '</p>' +
      '<div class="sheet-actions"><button class="btn" data-act="cancel">' + cancelLabel + '</button>' +
      '<button class="btn btn-primary" data-act="confirm">' + okLabel + '</button></div>');
    confirmCb = cb;
  }
  function openNav() {
    var s = session;
    var cells = s.items.map(function (it, i) {
      var a = s.ans[i];
      var cls = '';
      if (a !== undefined) cls = s.exam ? 'ans' : (a === QMAP[it.id].a ? 'ok' : 'bad');
      if (i === s.cur) cls += ' cur';
      return '<button class="' + cls + '" data-act="jump" data-i="' + i + '" aria-label="Câu ' + (i + 1) + '">' + (i + 1) + '</button>';
    }).join('');
    var legend = s.exam
      ? '<span><i style="background:var(--sel-bg)"></i>Đã chọn</span><span><i style="background:var(--card)"></i>Chưa làm</span>'
      : '<span><i style="background:var(--ok-bg)"></i>Đúng</span><span><i style="background:var(--bad-bg)"></i>Sai</span><span><i style="background:var(--card)"></i>Chưa làm</span>';
    openOverlay('<h3>' + esc(s.title) + '</h3><p>Đã trả lời ' + answeredCount() + '/' + s.items.length + ' câu. Chạm số để chuyển nhanh.</p>' +
      '<div class="legend">' + legend + '</div><div class="grid-nav">' + cells + '</div>' +
      '<div class="sheet-actions"><button class="btn" data-act="cancel">Đóng</button><button class="btn btn-primary" data-act="submit">' + (s.exam ? 'Nộp bài' : 'Kết thúc') + '</button></div>');
  }

  /* ---------- Kết quả ---------- */
  var reviewFilter = 'wrong';
  function renderResult() {
    var s = session;
    var n = s.items.length;
    var right = correctCount();
    var skipped = n - answeredCount();
    var wrong = n - right - skipped;
    var p = pct(right, n);
    var mood = p >= 80 ? ['trophy', '🏆', '#ffe14a', 'Xuất sắc! Giữ phong độ nhé.'] :
      p >= 50 ? ['heart', '💖', '#ffd4e8', 'Khá ổn! Ôn lại câu sai là lên điểm.'] :
        ['bulb', '💡', '#c9f1eb', 'Chưa sao, ôn câu sai rồi làm lại nhé.'];
    if (reviewFilter === 'wrong' && right === n) reviewFilter = 'all';

    var list = s.items.map(function (it, i) { return { it: it, i: i, q: QMAP[it.id], a: s.ans[i] }; }).filter(function (r) {
      if (reviewFilter === 'all') return true;
      var ok = r.a === r.q.a;
      return reviewFilter === 'right' ? ok : !ok;
    });

    $('#s-result').innerHTML =
      '<header class="topbar"><button class="icon-btn" data-act="home" aria-label="Về trang chủ">' + ICON.close + '</button><h2>Kết quả</h2></header>' +
      '<div class="card result-hero" style="--c:' + mood[2] + '">' +
        sticker(mood[0], mood[1], ' data-once') +
        '<div class="big">' + right + '<small>/' + n + '</small></div>' +
        '<div class="msg">' + mood[3] + '</div>' +
        '<div class="sub">' + esc(s.title) + ' · ' + p + '% · ' + fmtTime((s.t1 || Date.now()) - s.t0) + '</div>' +
      '</div>' +
      '<div class="stat-row">' +
        '<div class="card stat ok"><b>' + right + '</b><span>Đúng</span></div>' +
        '<div class="card stat bad"><b>' + wrong + '</b><span>Sai</span></div>' +
        '<div class="card stat"><b>' + skipped + '</b><span>Bỏ trống</span></div>' +
      '</div>' +
      '<div class="actions">' +
        (right < n ? '<button class="btn btn-primary btn-lg btn-block" data-act="retry-wrong">Làm lại ' + (n - right) + ' câu sai</button>' : '') +
        '<div class="actions-2"><button class="btn" data-act="retry">Làm lại đề</button><button class="btn" data-act="home">Trang chủ</button></div>' +
      '</div>' +
      '<div class="tabs" role="tablist">' +
        tab('wrong', 'Câu sai (' + (n - right) + ')') + tab('all', 'Tất cả (' + n + ')') + tab('right', 'Câu đúng (' + right + ')') +
      '</div>' +
      '<div class="review">' + (list.length ? list.map(reviewItem).join('') : '<p class="empty">Không có câu nào ở đây.</p>') + '</div>';
  }
  function tab(key, label) {
    return '<button class="chip" role="tab" data-act="filter" data-f="' + key + '" aria-pressed="' + (reviewFilter === key) + '" aria-selected="' + (reviewFilter === key) + '">' + label + '</button>';
  }
  function reviewItem(r) {
    var q = r.q;
    var ok = r.a === q.a;
    var skip = r.a === undefined;
    return '<div class="card rv">' +
      '<div class="rv-head"><span class="mark ' + (ok ? 'ok' : skip ? 'skip' : 'bad') + '">' + (ok ? '✓' : skip ? '–' : '✗') + '</span>' +
      'Câu ' + q.n + ' · ' + partName(q.ch) + ' · ' + esc(CH[q.ch].name) + '</div>' +
      '<p class="q">' + fmtQ(q.q) + '</p>' +
      (!ok && !skip ? '<div class="a bad">Bạn chọn: ' + esc(q.o[r.a]) + '</div>' : '') +
      (skip ? '<div class="a bad">Bạn bỏ trống câu này</div>' : '') +
      '<div class="a ok"><b>Đáp án:</b> ' + esc(q.o[q.a]) + '</div>' + (q.e ? '<div class="a ex">' + esc(q.e) + '</div>' : '') +
    '</div>';
  }

  /* ---------- Sự kiện ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act');
    switch (act) {
      case 'back': back(); break;
      case 'home': go('home', 'push'); break;
      case 'theme': {
        var cur = document.documentElement.getAttribute('data-theme');
        var dark = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
        var next = dark ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        store.set('theme', next);
        el.innerHTML = themeIcon();
        break;
      }
      case 'resume': go('quiz', 'push'); break;
      case 'mode-chapters': go('chapters', 'push'); break;
      case 'mode-builder': go('builder', 'push'); break;
      case 'mode-all': startSession({ title: 'Toàn bộ ' + ALL.length + ' câu', kind: 'all', ids: ALL, shuffle: settings.shuffleQ }); break;
      case 'mode-wrong': {
        var w = wrongIds();
        if (!w.length) { toast('Chưa có câu sai nào'); break; }
        startSession({ title: 'Ôn ' + w.length + ' câu sai', kind: 'wrong', ids: w, shuffle: true });
        break;
      }
      case 'reset':
        confirmBox('Xóa toàn bộ tiến độ?', 'Thống kê đúng/sai, điểm cao nhất và bài đang làm dở sẽ bị xóa. Không hoàn tác được.', 'Xóa', 'Hủy', function () {
          stats = {}; best = {}; session = null; saveStats(); saveSession(); closeOverlay(); renderHome(); mountStickers(); toast('Đã xóa tiến độ');
        });
        break;
      case 'chapter': {
        var ch = CH[+el.getAttribute('data-ch')];
        startSession({ title: partName(ch.id) + ': ' + ch.name, kind: 'chapter', ch: ch.id, ids: ch.ids, shuffle: settings.shuffleQ });
        break;
      }
      case 'count': {
        var v = el.getAttribute('data-n');
        builder.count = v === 'all' ? 9999 : +v;
        store.set('builder', builder);
        renderBuilder();
        break;
      }
      case 'step': {
        var pool = builderPool().length;
        var base = Math.min(builder.count, pool);
        builder.count = Math.max(1, Math.min(pool, base + (+el.getAttribute('data-d'))));
        store.set('builder', builder);
        renderBuilder();
        break;
      }
      case 'chs-all': builder.chs = []; store.set('builder', builder); renderBuilder(); break;
      case 'chs': {
        var id = +el.getAttribute('data-ch');
        var k = builder.chs.indexOf(id);
        if (k >= 0) builder.chs.splice(k, 1); else builder.chs.push(id);
        if (builder.chs.length === BANK.length) builder.chs = [];
        store.set('builder', builder);
        renderBuilder();
        break;
      }
      case 'build-start': {
        var p2 = builderPool();
        var cnt = Math.max(1, Math.min(builder.count, p2.length));
        var ids = shuffle(p2.slice()).slice(0, cnt);
        var scope = builder.chs.length ? ' · ' + builder.chs.slice().sort().map(partName).join(', ') : '';
        startSession({ title: 'Đề ngẫu nhiên ' + cnt + ' câu' + scope, kind: 'random', ids: ids, shuffle: false, chs: builder.chs.slice() });
        break;
      }
      case 'pick': pick(+el.getAttribute('data-o')); break;
      case 'next': move(1); break;
      case 'prev': move(-1); break;
      case 'nav': openNav(); break;
      case 'jump': jump(+el.getAttribute('data-i')); break;
      case 'submit': closeOverlay(); trySubmit(); break;
      case 'quit': back(); break;
      case 'cancel': closeOverlay(); break;
      case 'confirm': { var cb = confirmCb; if (cb) cb(); break; }
      case 'filter': reviewFilter = el.getAttribute('data-f'); stopStickers(); renderResult(); mountStickers(); break;
      case 'retry': {
        var s = session;
        startSession({ title: s.title, kind: s.kind, ch: s.ch, ids: s.items.map(function (it) { return it.id; }), shuffle: s.kind !== 'random' ? settings.shuffleQ : true });
        break;
      }
      case 'retry-wrong': {
        var s2 = session;
        var ids2 = s2.items.filter(function (it, i) { return s2.ans[i] !== QMAP[it.id].a; }).map(function (it) { return it.id; });
        startSession({ title: 'Làm lại ' + ids2.length + ' câu sai', kind: 'wrong', ids: ids2, shuffle: true });
        break;
      }
    }
  });

  $('#overlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeOverlay(); });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.matches('[data-setting]')) {
      settings[el.getAttribute('data-setting')] = el.checked;
      store.set('settings', settings);
      toast(el.closest('.switch-row').querySelector('b').textContent + (el.checked ? ': bật' : ': tắt'));
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'count-input') {
      var pool = builderPool().length;
      var v = parseInt(e.target.value, 10);
      if (!isNaN(v)) {
        builder.count = Math.max(1, Math.min(pool, v));
        store.set('builder', builder);
        document.querySelectorAll('#s-builder [data-act="count"]').forEach(function (c) {
          var n = c.getAttribute('data-n');
          c.setAttribute('aria-pressed', n === 'all' ? builder.count >= pool : +n === builder.count);
        });
        $('#builder-summary').innerHTML = builderSummary();
      }
    }
  });
  document.addEventListener('focusout', function (e) {
    if (e.target.id === 'count-input') e.target.value = Math.min(builder.count, builderPool().length);
  });

  // Phím tắt trên máy tính
  document.addEventListener('keydown', function (e) {
    if (e.target.matches('input')) return;
    if (e.key === 'Escape') { if (!$('#overlay').hidden) closeOverlay(); return; }
    if (current !== 'quiz' || !$('#overlay').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase();
    var idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (idx >= 0 && k.length === 1) {
      var b = document.querySelectorAll('#s-quiz .opt')[idx];
      if (b && !b.disabled) { e.preventDefault(); b.click(); }
    } else if (k === 'arrowright' || k === 'enter') {
      var nb = $('#s-quiz [data-act="next"], #s-quiz [data-act="submit"]');
      if (nb && document.activeElement && document.activeElement.classList.contains('opt') && k === 'enter') return;
      if (nb) { e.preventDefault(); nb.click(); }
    } else if (k === 'arrowleft') { e.preventDefault(); move(-1); }
  });

  // Vuốt để chuyển câu
  var sx = 0, sy = 0, st = 0;
  document.addEventListener('touchstart', function (e) {
    if (current !== 'quiz' || e.touches.length !== 1) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (current !== 'quiz' || !st || !$('#overlay').hidden) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx, dy = t.clientY - sy;
    var dt = Date.now() - st;
    st = 0;
    if (dt < 600 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) {
      if (dx < 0) { if (session.cur < session.items.length - 1) move(1); }
      else move(-1);
    }
  }, { passive: true });

  /* ---------- Khởi động ---------- */
  history.replaceState({ s: 'home' }, '');
  go('home');
})();
