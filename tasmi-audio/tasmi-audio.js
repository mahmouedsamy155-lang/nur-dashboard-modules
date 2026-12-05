/* موديول التسميع + الآيات MP3 — أكاديمية نور الدين
   window.createTasmiTool(root, { surahs }) */
(function () {
  'use strict';

  var CDN = 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function offsets(surahs) {
    var out = [], acc = 0;
    for (var i = 0; i < surahs.length; i++) { out.push(acc); acc += surahs[i].ayahs; }
    return out;
  }

  function createTasmiTool(root, opts) {
    opts = opts || {};
    var surahs = opts.surahs || window.QR_SURAHS || [];
    if (!root) throw new Error('createTasmiTool: root element required');
    if (!surahs.length) throw new Error('createTasmiTool: pass { surahs } or load surahs.js first');

    var OFF = offsets(surahs);
    root.innerHTML = '';
    root.classList.add('ts');

    var head = el('div', 'ts__head');
    var tabs = el('div', 'ts__tabs');
    var tabRec = el('button', 'ts__tab is-on', 'التسميع');
    var tabMp3 = el('button', 'ts__tab', 'الآيات MP3');
    tabs.appendChild(tabRec); tabs.appendChild(tabMp3);
    head.appendChild(tabs);
    root.appendChild(head);

    var paneRec = el('div', 'ts__pane');
    var paneMp3 = el('div', 'ts__pane is-off');
    root.appendChild(paneRec);
    root.appendChild(paneMp3);

    function surahSelect() {
      var s = el('select', 'ts__select');
      s.setAttribute('aria-label', 'اختيار السورة');
      surahs.forEach(function (x) {
        var o = el('option', null, x.n + '. ' + x.name);
        o.value = String(x.n);
        s.appendChild(o);
      });
      return s;
    }

    /* ================= pane 1: tasmi ================= */
    var recCard = el('div', 'ts__card');
    var rowA = el('div', 'ts__row');
    var nameIn = el('input', 'ts__input');
    nameIn.placeholder = 'اسم الطالب (اختياري)';
    nameIn.setAttribute('aria-label', 'اسم الطالب');
    rowA.appendChild(nameIn);
    recCard.appendChild(rowA);

    var rowB = el('div', 'ts__row');
    var selRec = surahSelect();
    rowB.appendChild(selRec);
    var fromIn = el('input', 'ts__input ts__num');
    fromIn.type = 'number'; fromIn.min = '1'; fromIn.value = '1';
    fromIn.setAttribute('aria-label', 'من آية');
    var toIn = el('input', 'ts__input ts__num');
    toIn.type = 'number'; toIn.min = '1';
    toIn.setAttribute('aria-label', 'إلى آية');
    rowB.appendChild(el('span', 'ts__lbl', 'من'));
    rowB.appendChild(fromIn);
    rowB.appendChild(el('span', 'ts__lbl', 'إلى'));
    rowB.appendChild(toIn);
    recCard.appendChild(rowB);

    var rangeInfo = el('div', 'ts__hint', '');
    recCard.appendChild(rangeInfo);

    var ctrl = el('div', 'ts__ctrl');
    var btnRec = el('button', 'ts__btn ts__btn--main', '● بدء التسميع');
    var btnPause = el('button', 'ts__btn', 'إيقاف مؤقت');
    var btnStop = el('button', 'ts__btn', 'إنهاء');
    var btnMark = el('button', 'ts__btn ts__btn--warn', '+ خطأ');
    var timer = el('span', 'ts__timer', '00:00');
    btnPause.disabled = true; btnStop.disabled = true; btnMark.disabled = true;
    ctrl.appendChild(btnRec); ctrl.appendChild(btnPause); ctrl.appendChild(btnStop);
    ctrl.appendChild(btnMark); ctrl.appendChild(timer);
    recCard.appendChild(ctrl);

    var meter = el('div', 'ts__meter');
    var meterBar = el('i');
    meter.appendChild(meterBar);
    recCard.appendChild(meter);

    recCard.appendChild(el('div', 'ts__sub', 'التسجيلات'));
    var takeList = el('div', 'ts__takes');
    recCard.appendChild(takeList);
    paneRec.appendChild(recCard);

    var takes = [];
    var rec = null, chunks = [], t0 = 0, elapsed = 0, tick = null, marks = [];

    function syncRange() {
      var s = surahs[parseInt(selRec.value, 10) - 1];
      var max = s.ayahs;
      fromIn.max = String(max); toIn.max = String(max);
      if (parseInt(fromIn.value, 10) > max) fromIn.value = String(max);
      if (!toIn.value || parseInt(toIn.value, 10) > max || parseInt(toIn.value, 10) < parseInt(fromIn.value, 10)) toIn.value = String(max);
      rangeInfo.textContent = s.name + ' · ' + max + ' آية · المقطع: ' + fromIn.value + ' – ' + toIn.value;
    }
    selRec.addEventListener('change', syncRange);
    fromIn.addEventListener('change', syncRange);
    syncRange();

    function render() {
      takeList.innerHTML = '';
      if (!takes.length) {
        takeList.appendChild(el('div', 'ts__empty', 'لا توجد تسجيلات بعد. اضغط «بدء التسميع».'));
        return;
      }
      takes.forEach(function (t, i) {
        var row = el('div', 'ts__take');
        var meta = el('div', 'ts__takemeta');
        meta.appendChild(el('strong', null, t.name || 'تسميع ' + (takes.length - i)));
        meta.appendChild(el('span', 'ts__dim', t.surah + ' · آية ' + t.from + '–' + t.to + ' · ' + fmt(t.dur)));
        if (t.marks.length) meta.appendChild(el('span', 'ts__badge', t.marks.length + ' خطأ'));
        row.appendChild(meta);

        var audio = el('audio');
        audio.controls = true;
        audio.src = t.url;
        audio.className = 'ts__audio';
        row.appendChild(audio);

        var acts = el('div', 'ts__acts');
        var dl = el('a', 'ts__btn ts__btn--sm', 'تحميل');
        dl.href = t.url;
        dl.download = (t.name ? t.name.replace(/\s+/g, '-') : 'tasmi') + '-' + t.surah + '.webm';
        acts.appendChild(dl);
        var del = el('button', 'ts__btn ts__btn--sm ts__btn--ghost', 'حذف');
        del.addEventListener('click', function () {
          URL.revokeObjectURL(t.url);
          takes.splice(i, 1); render();
        });
        acts.appendChild(del);
        row.appendChild(acts);

        if (t.marks.length) {
          var ml = el('div', 'ts__marks');
          t.marks.forEach(function (m) {
            var b = el('button', 'ts__mark', 'خطأ @ ' + fmt(m));
            b.addEventListener('click', function () { audio.currentTime = m; audio.play(); });
            ml.appendChild(b);
          });
          row.appendChild(ml);
        }
        takeList.appendChild(row);
      });
    }
    render();

    function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
    function setTimer() {
      timer.textContent = fmt(elapsed + (rec && rec.state === 'recording' ? (Date.now() - t0) / 1000 : 0));
    }

    btnRec.addEventListener('click', function () {
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        rangeInfo.textContent = 'المتصفح لا يدعم التسجيل. جرّب Chrome أو Safari حديث.';
        return;
      }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        chunks = []; marks = [];
        var mime = window.MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          var blob = new Blob(chunks, { type: 'audio/webm' });
          var s = surahs[parseInt(selRec.value, 10) - 1];
          takes.unshift({
            name: nameIn.value.trim(),
            surah: s.name.replace('سُورَةُ ', ''),
            from: fromIn.value, to: toIn.value,
            dur: elapsed, url: URL.createObjectURL(blob), marks: marks.slice()
          });
          render();
        };
        elapsed = 0; t0 = Date.now(); setTimer();
        rec.start();
        stopTick(); tick = setInterval(function () { setTimer(); animateMeter(); }, 200);
        btnRec.disabled = true; btnPause.disabled = false; btnStop.disabled = false; btnMark.disabled = false;
        btnPause.textContent = 'إيقاف مؤقت';
        recCard.classList.add('is-rec');
        rangeInfo.textContent = '● جاري التسجيل… اضغط «+ خطأ» عند أي غلطة';
      }).catch(function (err) {
        rangeInfo.textContent = 'محتاج إذن الميكروفون للتسجيل (' + (err && err.name ? err.name : 'مرفوض') + ')';
      });
    });

    btnPause.addEventListener('click', function () {
      if (!rec) return;
      if (rec.state === 'recording') {
        rec.pause(); elapsed += (Date.now() - t0) / 1000; stopTick(); setTimer();
        btnPause.textContent = 'استكمال';
      } else if (rec.state === 'paused') {
        rec.resume(); t0 = Date.now();
        stopTick(); tick = setInterval(function () { setTimer(); animateMeter(); }, 200);
        btnPause.textContent = 'إيقاف مؤقت';
      }
    });

    btnStop.addEventListener('click', function () {
      if (!rec) return;
      if (rec.state === 'recording') elapsed += (Date.now() - t0) / 1000;
      stopTick(); rec.stop(); rec = null;
      btnRec.disabled = false; btnPause.disabled = true; btnStop.disabled = true; btnMark.disabled = true;
      recCard.classList.remove('is-rec');
      meterBar.style.width = '0%';
      setTimer();
      syncRange();
    });

    btnMark.addEventListener('click', function () {
      var at = elapsed + (rec && rec.state === 'recording' ? (Date.now() - t0) / 1000 : 0);
      marks.push(at);
      btnMark.textContent = '+ خطأ (' + marks.length + ')';
      setTimeout(function () { btnMark.textContent = '+ خطأ'; }, 900);
    });

    function animateMeter() {
      meterBar.style.width = (18 + Math.random() * 70).toFixed(0) + '%';
    }

    /* ================= pane 2: ayat mp3 ================= */
    var mp3Card = el('div', 'ts__card');
    var mRow = el('div', 'ts__row');
    var selMp3 = surahSelect();
    mRow.appendChild(selMp3);
    var mFrom = el('input', 'ts__input ts__num'); mFrom.type = 'number'; mFrom.min = '1'; mFrom.value = '1';
    mFrom.setAttribute('aria-label', 'من آية');
    var mTo = el('input', 'ts__input ts__num'); mTo.type = 'number'; mTo.min = '1'; mTo.value = '7';
    mTo.setAttribute('aria-label', 'إلى آية');
    mRow.appendChild(el('span', 'ts__lbl', 'من'));
    mRow.appendChild(mFrom);
    mRow.appendChild(el('span', 'ts__lbl', 'إلى'));
    mRow.appendChild(mTo);
    mp3Card.appendChild(mRow);

    var mRow2 = el('div', 'ts__row');
    var rep = el('select', 'ts__select');
    rep.setAttribute('aria-label', 'تكرار كل آية');
    [1, 2, 3, 5, 10].forEach(function (v) {
      var o = el('option', null, 'تكرار ' + v + (v === 1 ? ' مرة' : ' مرات'));
      o.value = String(v); rep.appendChild(o);
    });
    var speed = el('select', 'ts__select');
    speed.setAttribute('aria-label', 'سرعة التلاوة');
    [0.75, 1, 1.25, 1.5].forEach(function (v) {
      var o = el('option', null, v === 1 ? 'سرعة عادية' : 'سرعة ' + v + '×');
      o.value = String(v); speed.appendChild(o);
    });
    speed.value = '1';
    mRow2.appendChild(rep); mRow2.appendChild(speed);
    mp3Card.appendChild(mRow2);

    var mCtrl = el('div', 'ts__ctrl');
    var btnPlay = el('button', 'ts__btn ts__btn--main', '▶ تشغيل');
    var btnPrev = el('button', 'ts__btn', 'السابقة');
    var btnNext = el('button', 'ts__btn', 'التالية');
    var nowLbl = el('span', 'ts__hint', '');
    mCtrl.appendChild(btnPlay); mCtrl.appendChild(btnPrev); mCtrl.appendChild(btnNext); mCtrl.appendChild(nowLbl);
    mp3Card.appendChild(mCtrl);

    var grid = el('div', 'ts__grid');
    mp3Card.appendChild(grid);
    paneMp3.appendChild(mp3Card);

    var audioEl = new Audio();
    audioEl.preload = 'none';
    var cur = 1, repLeft = 1, playing = false, mMax = 7;

    function globalAyah(sn, ay) { return OFF[sn - 1] + ay; }

    function buildGrid() {
      var sn = parseInt(selMp3.value, 10);
      var s = surahs[sn - 1];
      mMax = s.ayahs;
      mFrom.max = String(mMax); mTo.max = String(mMax);
      if (parseInt(mFrom.value, 10) > mMax) mFrom.value = '1';
      if (parseInt(mTo.value, 10) > mMax || parseInt(mTo.value, 10) < parseInt(mFrom.value, 10)) mTo.value = String(mMax);
      grid.innerHTML = '';
      for (var i = 1; i <= mMax; i++) {
        var b = el('button', 'ts__ay', String(i));
        b.dataset.ay = String(i);
        grid.appendChild(b);
      }
      highlight();
      nowLbl.textContent = s.name.replace('سُورَةُ ', '') + ' · ' + mMax + ' آية';
    }
    function highlight() {
      Array.prototype.forEach.call(grid.children, function (b) {
        b.classList.toggle('is-on', parseInt(b.dataset.ay, 10) === cur);
      });
    }
    function playAyah(ay) {
      cur = ay; highlight();
      audioEl.src = CDN + globalAyah(parseInt(selMp3.value, 10), ay) + '.mp3';
      audioEl.playbackRate = parseFloat(speed.value);
      audioEl.play().then(function () { playing = true; btnPlay.textContent = '❚❚ إيقاف'; }).catch(function () {
        playing = false; btnPlay.textContent = '▶ تشغيل';
        nowLbl.textContent = 'مش قادر يشغّل الآية ' + ay + ' — تأكد من الإنترنت';
      });
    }
    audioEl.addEventListener('ended', function () {
      repLeft--;
      if (repLeft > 0) { audioEl.currentTime = 0; audioEl.play(); return; }
      var to = parseInt(mTo.value, 10);
      if (cur < to) { repLeft = parseInt(rep.value, 10); playAyah(cur + 1); }
      else { playing = false; btnPlay.textContent = '▶ تشغيل'; cur = parseInt(mFrom.value, 10); highlight(); }
    });

    btnPlay.addEventListener('click', function () {
      if (playing) { audioEl.pause(); playing = false; btnPlay.textContent = '▶ تشغيل'; return; }
      if (audioEl.src && audioEl.currentTime > 0 && audioEl.paused) {
        audioEl.play(); playing = true; btnPlay.textContent = '❚❚ إيقاف'; return;
      }
      repLeft = parseInt(rep.value, 10);
      playAyah(parseInt(mFrom.value, 10));
    });
    btnPrev.addEventListener('click', function () {
      repLeft = parseInt(rep.value, 10);
      playAyah(Math.max(1, cur - 1));
    });
    btnNext.addEventListener('click', function () {
      repLeft = parseInt(rep.value, 10);
      playAyah(Math.min(mMax, cur + 1));
    });
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('.ts__ay');
      if (!b) return;
      repLeft = parseInt(rep.value, 10);
      playAyah(parseInt(b.dataset.ay, 10));
    });
    selMp3.addEventListener('change', function () {
      audioEl.pause(); playing = false; btnPlay.textContent = '▶ تشغيل'; buildGrid();
    });
    speed.addEventListener('change', function () { audioEl.playbackRate = parseFloat(speed.value); });
    buildGrid();

    function show(which) {
      var isRec = which === 'rec';
      paneRec.classList.toggle('is-off', !isRec);
      paneMp3.classList.toggle('is-off', isRec);
      tabRec.classList.toggle('is-on', isRec);
      tabMp3.classList.toggle('is-on', !isRec);
      if (!isRec) { audioEl.pause(); playing = false; btnPlay.textContent = '▶ تشغيل'; }
    }
    tabRec.addEventListener('click', function () { show('rec'); });
    tabMp3.addEventListener('click', function () { show('mp3'); });

    return {
      showRecitation: function () { show('rec'); },
      showAyatMp3: function () { show('mp3'); },
      playAyah: function (n) { show('mp3'); repLeft = parseInt(rep.value, 10); playAyah(n); },
      stop: function () { audioEl.pause(); playing = false; if (rec) btnStop.click(); }
    };
  }

  window.createTasmiTool = createTasmiTool;
})();
