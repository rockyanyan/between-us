(function () {
  'use strict';

  var C = window.CONTENT;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem('wzj_' + k); return v ? JSON.parse(v) : d; }
      catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem('wzj_' + k, JSON.stringify(v)); } catch (e) {}
    }
  };

  var S = {
    nameA: store.get('nameA', ''),
    nameB: store.get('nameB', ''),
    stage: store.get('stage', 'lover'),
    level: store.get('level', 1),
    mode: 'mix',
    turn: 0,
    deck: [],
    total: 0,
    drawn: 0,
    current: null,
    quiz: null,
    liked: store.get('liked', []),
    history: []
  };

  /* ---------------- 工具 ---------------- */
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('on'); }, 1500);
  }
  function buzz(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function who() { return S.turn === 0 ? (S.nameA || '玩家 A') : (S.nameB || '玩家 B'); }
  function other() { return S.turn === 0 ? (S.nameB || '玩家 B') : (S.nameA || '玩家 A'); }

  /* ---------------- 建牌堆 ---------------- */
  function buildDeck() {
    var out = [];
    var kinds = [];
    if (S.mode === 'mix') kinds = ['truth', 'dare', 'quiz', 'truth', 'dare'];
    else kinds = [S.mode];

    kinds.forEach(function (k) {
      C[k].forEach(function (item) {
        if (item.lv <= S.level) {
          out.push({ t: k, lv: item.lv, q: item.q, opts: item.opts, timer: item.timer || 0 });
        }
      });
    });
    // 如果高级别被选中，低级别少一些，保持新鲜
    S.deck = shuffle(out);
    S.total = S.deck.length;
    S.drawn = 0;
  }

  /* ---------------- 尺寸自适应 ---------------- */
  function fitText(el, len) {
    var size;
    if (len <= 14) size = 32;
    else if (len <= 26) size = 27;
    else if (len <= 42) size = 23;
    else if (len <= 60) size = 20;
    else size = 18;
    el.style.fontSize = size + 'px';
  }

  /* ---------------- 渲染一张牌 ---------------- */
  function render() {
    var deck = $('#deck');
    deck.innerHTML = '';
    var item = S.current;

    var lvName = C.levels[item.lv] ? C.levels[item.lv].name : '';
    var lvColor = C.levels[item.lv] ? C.levels[item.lv].color : '#fff';
    var tagMap = { truth: '真心话', dare: '大冒险', quiz: '默契考验' };

    var card = document.createElement('div');
    card.className = 'card in';

    var head = document.createElement('div');
    head.className = 'card-head';
    head.innerHTML =
      '<span class="tag ' + item.t + '">' + tagMap[item.t] + '</span>' +
      '<div class="card-meta" style="color:' + lvColor + '">' +
      '<span class="lvdot"></span>Lv.' + item.lv + ' ' + lvName +
      '</div>';

    var body = document.createElement('div');
    body.className = 'card-body';

    if (item.t === 'quiz') {
      body.appendChild(buildQuiz(item));
    } else {
      var txt = document.createElement('div');
      txt.className = 'text';
      txt.textContent = item.q;
      fitText(txt, item.q.length);
      body.appendChild(txt);
    }

    var foot = document.createElement('div');
    foot.className = 'card-foot';
    var turnTxt;
    if (item.t === 'quiz') {
      var st = S.quiz ? S.quiz.stage : 'ask';
      if (st === 'ask') turnTxt = '<div class="turn">由 <b>' + who() + '</b> 先答</div>';
      else if (st === 'pass') turnTxt = '<div class="turn">把手机交给 <b>' + other() + '</b></div>';
      else if (st === 'guess') turnTxt = '<div class="turn"><b>' + other() + '</b> 来猜猜看</div>';
      else turnTxt = '<div class="turn">答 案 揭 晓</div>';
    } else {
      turnTxt = '<div class="turn">轮到 <b>' + who() + '</b></div>';
    }
    foot.innerHTML = turnTxt;

    if (item.timer) {
      var tb = document.createElement('button');
      tb.className = 'timerbtn';
      tb.innerHTML = '⏱ ' + item.timer + ' 秒';
      tb.onclick = function () { startTimer(item.timer); };
      foot.appendChild(tb);
    }

    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(foot);
    deck.appendChild(card);

    // 拖拽 / 划卡
    bindDrag(card);
  }

  /* ---------------- 默契考验 ---------------- */
  function buildQuiz(item) {
    var wrap = document.createElement('div');
    wrap.style.width = '100%';

    var q = document.createElement('div');
    q.className = 'text';
    q.style.marginBottom = '18px';
    fitText(q, item.q.length);
    q.textContent = item.q;
    wrap.appendChild(q);

    var box = document.createElement('div');
    box.className = 'opts';

    var qz = S.quiz;
    var stage = qz.stage; // ask | pass | guess | done

    if (stage === 'pass') {
      var p = document.createElement('div');
      p.className = 'empty';
      p.style.margin = '18px 0 0';
      p.innerHTML = '答案已封存<br>把手机交给 <b style="color:#fff">' + other() + '</b>';
      wrap.appendChild(p);

      var b = document.createElement('button');
      b.className = 'act primary';
      b.style.width = '100%';
      b.style.marginTop = '18px';
      b.textContent = '交给 ' + other();
      b.onclick = function () {
        S.quiz.stage = 'guess';
        render();
      };
      wrap.appendChild(b);
      return wrap;
    }

    item.opts.forEach(function (o, i) {
      var btn = document.createElement('button');
      btn.className = 'opt';
      btn.innerHTML = '<span class="k">' + 'ABCD'[i] + '</span><span>' + o + '</span>';

      if (stage === 'done') {
        btn.disabled = true;
        if (i === qz.a) btn.classList.add('hit');
        if (i === qz.b && qz.b !== qz.a) btn.classList.add('miss');
        if (i === qz.b) btn.classList.add('sel');
      } else {
        btn.onclick = function () {
          if (stage === 'ask') {
            qz.a = i;
            qz.stage = 'pass';
            buzz(12);
            render();
          } else if (stage === 'guess') {
            qz.b = i;
            qz.stage = 'done';
            buzz(12);
            render();
          }
        };
      }
      box.appendChild(btn);
    });
    wrap.appendChild(box);

    if (stage === 'guess') {
      var tip = document.createElement('div');
      tip.className = 'empty';
      tip.style.margin = '14px 0 0';
      tip.style.fontSize = '12px';
      tip.innerHTML = '猜猜 <b style="color:#fff">' + who() + '</b> 刚才选了什么';
      wrap.insertBefore(tip, box);
    }

    if (stage === 'done') {
      var res = document.createElement('div');
      res.className = 'empty';
      res.style.margin = '16px 0 0';
      res.style.fontSize = '13px';
      var ok = qz.a === qz.b;
      res.innerHTML = ok
        ? '<span style="color:#4ecdc4;font-size:15px">默 契 +1</span><br>你们想到一块去了'
        : '<span style="color:#ff5f8f;font-size:15px">差 一 点</span><br>' + who() + ' 选的是「' + item.opts[qz.b] + '」';
      wrap.appendChild(res);
    }

    return wrap;
  }

  /* ---------------- 划卡手势 ---------------- */
  function bindDrag(card) {
    var sx = 0, sy = 0, dx = 0, dragging = false;
    card.addEventListener('touchstart', function (e) {
      if (e.target.closest('.opt') || e.target.closest('.timerbtn') || e.target.closest('.act')) return;
      dragging = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0;
      card.style.transition = 'none';
    }, { passive: true });

    card.addEventListener('touchmove', function (e) {
      if (!dragging) return;
      dx = e.touches[0].clientX - sx;
      var dy = e.touches[0].clientY - sy;
      if (Math.abs(dx) < Math.abs(dy)) return;
      card.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 28 + 'deg)';
    }, { passive: true });

    card.addEventListener('touchend', function () {
      if (!dragging) return;
      dragging = false;
      card.style.transition = '';
      if (Math.abs(dx) > 80) {
        card.style.transform = '';
        next(true);
      } else {
        card.style.transform = '';
      }
    });
  }

  /* ---------------- 抽牌 ---------------- */
  function draw(animate) {
    if (!S.deck.length) {
      showEnd();
      return;
    }
    S.current = S.deck.pop();
    S.drawn++;
    S.quiz = S.current.t === 'quiz' ? { stage: 'ask', a: -1, b: -1 } : null;
    S.history.push(S.current.q);
    updateCounter();
    render();
    updateLikeBtn();
  }

  function updateCounter() {
    $('#counter').textContent = '已抽 ' + S.drawn + ' / ' + S.total;
  }

  function next(silent) {
    var card = $('#deck .card');
    if (card) {
      card.classList.add('out');
      setTimeout(function () { draw(); }, 180);
    } else {
      draw();
    }
    S.turn = 1 - S.turn;
    if (!silent) buzz(8);
  }

  function showEnd() {
    var deck = $('#deck');
    deck.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'card in';
    card.innerHTML =
      '<div class="card-head"><span class="tag quiz">今晚结束</span></div>' +
      '<div class="card-body"><div class="text" style="font-size:24px">' +
      '牌已经抽完了<br><span style="font-size:14px;color:rgba(246,241,236,.5);line-height:2.2">' +
      '一共 ' + S.drawn + ' 张<br>剩下的时间，交给你们自己</span></div></div>' +
      '<div class="card-foot"><div class="turn">' + who() + ' & ' + other() + '</div></div>';
    deck.appendChild(card);
  }

  /* ---------------- 收藏 ---------------- */
  function isLiked(item) {
    return S.liked.some(function (x) { return x.q === item.q; });
  }
  function updateLikeBtn() {
    var b = $('#btnLike');
    if (S.current && isLiked(S.current)) {
      b.classList.add('liked');
      b.textContent = '♥ 已收藏';
    } else {
      b.classList.remove('liked');
      b.textContent = '♡ 收藏';
    }
  }
  function toggleLike() {
    if (!S.current) return;
    var i = S.liked.findIndex(function (x) { return x.q === S.current.q; });
    if (i >= 0) {
      S.liked.splice(i, 1);
      toast('已取消收藏');
    } else {
      S.liked.push({ q: S.current.q, t: S.current.t, lv: S.current.lv });
      toast('已放进收藏夹');
      buzz(10);
    }
    store.set('liked', S.liked);
    updateLikeBtn();
  }

  function openOverlay(kind) {
    var list = $('#ovList');
    list.innerHTML = '';
    if (kind === 'fav') {
      $('#ovTitle').textContent = '收藏夹';
      $('#ovSub').textContent = S.liked.length ? S.liked.length + ' 张牌 · 想再做一次的事' : '你舍不得跳过的那些牌';
      if (!S.liked.length) {
        list.innerHTML = '<div class="empty">还空着<br>抽到喜欢的牌，点一下「收藏」</div>';
      } else {
        S.liked.forEach(function (x) {
          var d = document.createElement('div');
          d.className = 'item';
          var tag = x.t === 'truth' ? '真心话' : x.t === 'dare' ? '大冒险' : '默契考验';
          d.innerHTML = '<div class="t">' + x.q + '</div><div class="m">' + tag + ' · Lv.' + x.lv + '</div>';
          list.appendChild(d);
        });
      }
    }
    $('#overlay').classList.add('on');
  }

  /* ---------------- 计时 ---------------- */
  var timerId = null;
  function startTimer(sec) {
    var box = $('#bigTimer');
    var num = $('#btNum');
    var left = sec;
    num.textContent = left;
    box.classList.add('on');
    clearInterval(timerId);
    timerId = setInterval(function () {
      left--;
      num.textContent = left > 0 ? left : 0;
      if (left <= 3 && left > 0) buzz(20);
      if (left <= 0) {
        clearInterval(timerId);
        buzz([90, 60, 90]);
        setTimeout(function () { box.classList.remove('on'); }, 600);
      }
    }, 1000);
  }
  $('#bigTimer').onclick = function () {
    clearInterval(timerId);
    this.classList.remove('on');
  };

  /* ---------------- 事件 ---------------- */
  function selectStage(el) {
    $$('#stages .chip').forEach(function (c) { c.classList.remove('sel'); });
    el.classList.add('sel');
    S.stage = el.dataset.stage;
  }
  function selectLevel(el) {
    $$('#levels .level').forEach(function (c) { c.classList.remove('sel'); });
    el.classList.add('sel');
    S.level = parseInt(el.dataset.lv, 10);
  }

  $$('#stages .chip').forEach(function (el) {
    el.onclick = function () { selectStage(el); };
  });
  $$('#levels .level').forEach(function (el) {
    el.onclick = function () { selectLevel(el); };
  });

  $('#btnStart').onclick = function () {
    var a = ($('#nameA').value || '').trim();
    var b = ($('#nameB').value || '').trim();
    if (!a || !b) { toast('先写下你们的名字'); return; }
    S.nameA = a; S.nameB = b;
    store.set('nameA', a); store.set('nameB', b);
    store.set('stage', S.stage); store.set('level', S.level);

    S.turn = 0;
    S.mode = 'mix';
    $$('#segs .seg').forEach(function (x) { x.classList.toggle('on', x.dataset.mode === 'mix'); });
    buildDeck();
    S.drawn = 0;
    S.current = null;
    $('#setup').classList.remove('on');
    $('#play').classList.add('on');
    setTimeout(function () { draw(); }, 120);
  };

  $('#btnBack').onclick = function () {
    $('#play').classList.remove('on');
    $('#setup').classList.add('on');
    $('#nameA').value = S.nameA;
    $('#nameB').value = S.nameB;
  };

  $('#btnNext').onclick = function () { next(); };
  $('#btnSkip').onclick = function () { next(); };
  $('#btnLike').onclick = toggleLike;
  $('#btnFav').onclick = function () { openOverlay('fav'); };
  $('#ovClose').onclick = function () { $('#overlay').classList.remove('on'); };

  $$('#segs .seg').forEach(function (el) {
    el.onclick = function () {
      $$('#segs .seg').forEach(function (x) { x.classList.remove('on'); });
      el.classList.add('on');
      S.mode = el.dataset.mode;
      buildDeck();
      S.drawn = 0;
      S.turn = 0;
      draw();
      toast(el.textContent + ' 模式');
    };
  });

  /* ---------------- 初始化 ---------------- */
  $('#nameA').value = S.nameA;
  $('#nameB').value = S.nameB;
  $$('#stages .chip').forEach(function (c) { c.classList.toggle('sel', c.dataset.stage === S.stage); });
  $$('#levels .level').forEach(function (c) {
    c.classList.toggle('sel', parseInt(c.dataset.lv, 10) === S.level);
  });

  document.addEventListener('touchmove', function (e) {
    if (!$('#overlay').classList.contains('on') && !e.target.closest('.list')) {
      e.preventDefault();
    }
  }, { passive: false });
})();
