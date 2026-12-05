/* موديول الألعاب — أكاديمية نور الدين
   window.createGames(root, { surahs }) */
(function () {
  'use strict';

  var API = 'https://api.alquran.cloud/v1/surah/';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function clean(t) { return String(t).replace(/[\u06DD\u06DE\u06E9]/g, '').trim(); }

  function createGames(root, opts) {
    opts = opts || {};
    var surahs = opts.surahs || window.QR_SURAHS || [];
    if (!root) throw new Error('createGames: root element required');
    root.innerHTML = '';
    root.classList.add('gm');

    var cache = {};
    function getSurah(n) {
      if (cache[n]) return Promise.resolve(cache[n]);
      return fetch(API + n + '/quran-uthmani').then(function (r) { return r.json(); }).then(function (j) {
        cache[n] = j.data; return j.data;
      });
    }

    var head = el('div', 'gm__head');
    var tabs = el('div', 'gm__tabs');
    var tabA = el('button', 'gm__tab is-on', 'وصّل الآية');
    var tabB = el('button', 'gm__tab', 'رتّب الآيات');
    tabs.appendChild(tabA); tabs.appendChild(tabB);
    head.appendChild(tabs);
    root.appendChild(head);

    var bar = el('div', 'gm__bar');
    var scoreLbl = el('span', 'gm__score', 'النقاط: 0');
    var timeLbl = el('span', 'gm__time', '00:00');
    var selSurah = el('select', 'gm__select');
    selSurah.setAttribute('aria-label', 'اختيار السورة');
    surahs.forEach(function (s) {
      var o = el('option', null, s.n + '. ' + s.name); o.value = String(s.n); selSurah.appendChild(o);
    });
    selSurah.value = '93';
    var btnNew = el('button', 'gm__btn gm__btn--main', 'لعبة جديدة');
    bar.appendChild(scoreLbl); bar.appendChild(timeLbl); bar.appendChild(selSurah); bar.appendChild(btnNew);
    root.appendChild(bar);

    var board = el('div', 'gm__board');
    root.appendChild(board);
    var msg = el('div', 'gm__msg', '');
    root.appendChild(msg);

    var state = { mode: 'match', score: 0, t0: 0, timer: null, locked: false };

    function startTimer() {
      stopTimer();
      state.t0 = Date.now();
      state.timer = setInterval(function () {
        var s = Math.floor((Date.now() - state.t0) / 1000);
        timeLbl.textContent = ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2);
      }, 250);
    }
    function stopTimer() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
    function addScore(n) { state.score += n; scoreLbl.textContent = 'النقاط: ' + state.score; }

    function newMatch() {
      stopTimer(); state.locked = false;
      board.innerHTML = '';
      board.className = 'gm__board gm__board--match';
      msg.textContent = 'اختار أول الآية من اليمين وتكمِلتها من الشمال.';
      var sn = parseInt(selSurah.value, 10);
      getSurah(sn).then(function (data) {
        var pool = data.ayahs.filter(function (a) { return clean(a.text).split(/\s+/).length >= 5; });
        var pick = shuffle(pool).slice(0, 4);
        var pairs = pick.map(function (a) {
          var w = clean(a.text).split(/\s+/);
          var half = Math.ceil(w.length / 2);
          return { a: w.slice(0, half).join(' '), b: w.slice(half).join(' ') };
        });
        var colA = el('div', 'gm__col');
        var colB = el('div', 'gm__col');
        var done = 0;
        shuffle(pairs).forEach(function (p, i) {
          var c = el('button', 'gm__card', p.a);
          c.dataset.key = 'k' + i;
          colA.appendChild(c);
        });
        shuffle(pairs).forEach(function (p, i) {
          var c = el('button', 'gm__card', p.b);
          c.dataset.key = 'k' + i;
          colB.appendChild(c);
        });
        board.appendChild(colA); board.appendChild(colB);

        var picked = null;
        function onClick(e) {
          var card = e.target.closest('.gm__card');
          if (!card || state.locked || card.classList.contains('is-done')) return;
          if (!picked) { picked = card; card.classList.add('is-pick'); return; }
          if (picked === card) { card.classList.remove('is-pick'); picked = null; return; }
          if (picked.dataset.key === card.dataset.key) {
            picked.classList.remove('is-pick');
            picked.classList.add('is-done'); card.classList.add('is-done');
            addScore(10); picked = null; done++;
            if (done === pairs.length) { stopTimer(); msg.textContent = 'ما شاء الله! خلّصت اللعبة · ' + state.score + ' نقطة'; }
          } else {
            state.locked = true;
            var a = picked, b = card;
            a.classList.remove('is-pick'); a.classList.add('is-bad'); b.classList.add('is-bad');
            addScore(-2);
            setTimeout(function () {
              a.classList.remove('is-bad'); b.classList.remove('is-bad');
              picked = null; state.locked = false;
            }, 520);
          }
        }
        colA.addEventListener('click', onClick);
        colB.addEventListener('click', onClick);
        startTimer();
      }).catch(function () { msg.textContent = 'مش قادر يجيب نص السورة — تأكد من الإنترنت'; });
    }

    function newOrder() {
      stopTimer(); state.locked = false;
      board.innerHTML = '';
      board.className = 'gm__board gm__board--order';
      msg.textContent = 'دوس على الآيات بالترتيب الصحيح من الأولى للأخيرة.';
      var sn = parseInt(selSurah.value, 10);
      getSurah(sn).then(function (data) {
        var pool = data.ayahs.filter(function (a) { return clean(a.text).split(/\s+/).length >= 3; }).slice(0, 4);
        if (pool.length < 2) { msg.textContent = 'السورة قصيرة جدًا لهذه اللعبة — اختار سورة تانية.'; return; }
        var order = pool.map(function (a, i) { return { i: i, text: clean(a.text) }; });
        var next = 0;
        shuffle(order).forEach(function (o) {
          var c = el('button', 'gm__card gm__card--full', o.text);
          c.dataset.i = String(o.i);
          c.addEventListener('click', function () {
            if (state.locked || c.classList.contains('is-done')) return;
            if (parseInt(c.dataset.i, 10) === next) {
              c.classList.add('is-done'); addScore(10); next++;
              if (next === order.length) { stopTimer(); msg.textContent = 'تمام! الترتيب صح · ' + state.score + ' نقطة'; }
            } else {
              c.classList.add('is-bad'); addScore(-2);
              state.locked = true;
              setTimeout(function () { c.classList.remove('is-bad'); state.locked = false; }, 500);
            }
          });
          board.appendChild(c);
        });
        startTimer();
      }).catch(function () { msg.textContent = 'مش قادر يجيب نص السورة — تأكد من الإنترنت'; });
    }

    function start() {
      if (state.mode === 'match') newMatch(); else newOrder();
    }

    tabA.addEventListener('click', function () {
      state.mode = 'match'; tabA.classList.add('is-on'); tabB.classList.remove('is-on'); start();
    });
    tabB.addEventListener('click', function () {
      state.mode = 'order'; tabB.classList.add('is-on'); tabA.classList.remove('is-on'); start();
    });
    selSurah.addEventListener('change', start);
    btnNew.addEventListener('click', function () { state.score = 0; scoreLbl.textContent = 'النقاط: 0'; start(); });

    start();

    return {
      newGame: function () { btnNew.click(); },
      setSurah: function (n) { selSurah.value = String(n); start(); },
      score: function () { return state.score; },
      stop: stopTimer
    };
  }

  window.createGames = createGames;
})();
