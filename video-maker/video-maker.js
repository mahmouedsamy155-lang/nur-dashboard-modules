/* موديول إنشاء فيديو MP4 — أكاديمية نور الدين
   window.createVideoMaker(root, { surahs })
   يسجّل من canvas مباشرة: فيديو رأسي 1080x1920 جاهز للحالة/الريلز. */
(function () {
  'use strict';

  var W = 1080, H = 1920;
  var API = 'https://api.alquran.cloud/v1/surah/';
  var CDN = 'https://everyayah.com/data/Alafasy_128kbps/';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function offsets(surahs) {
    var out = [], acc = 0;
    for (var i = 0; i < surahs.length; i++) { out.push(acc); acc += surahs[i].ayahs; }
    return out;
  }
  function pad3(n) { n = String(n); while (n.length < 3) n = '0' + n; return n; }
  function pickMime() {
    var list = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    if (!window.MediaRecorder) return null;
    for (var i = 0; i < list.length; i++) {
      if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    }
    return null;
  }

  function createVideoMaker(root, opts) {
    opts = opts || {};
    var surahs = opts.surahs || window.QR_SURAHS || [];
    if (!root) throw new Error('createVideoMaker: root element required');
    root.innerHTML = '';
    root.classList.add('vm');

    var OFF = offsets(surahs);
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var cache = {};

    var state = {
      mode: 'ayah', surah: 1, from: 1, to: 3, theme: 'gold', secs: 4, withAudio: true,
      lessonTitle: '', lessonBody: '', academy: opts.academy || 'أكاديمية نور الدين'
    };

    /* ---------- form ---------- */
    var card = el('div', 'vm__card');
    var modeRow = el('div', 'vm__row');
    var modeAyah = el('button', 'vm__chip is-on', 'آية قرآنية');
    var modeLesson = el('button', 'vm__chip', 'درس / نص');
    modeRow.appendChild(modeAyah); modeRow.appendChild(modeLesson);
    card.appendChild(modeRow);

    var ayahBox = el('div', 'vm__box');
    var r1 = el('div', 'vm__row');
    var sel = el('select', 'vm__select');
    sel.setAttribute('aria-label', 'اختيار السورة');
    surahs.forEach(function (s) {
      var o = el('option', null, s.n + '. ' + s.name);
      o.value = String(s.n); sel.appendChild(o);
    });
    var fromIn = el('input', 'vm__input vm__num'); fromIn.type = 'number'; fromIn.min = '1'; fromIn.value = '1';
    var toIn = el('input', 'vm__input vm__num'); toIn.type = 'number'; toIn.min = '1'; toIn.value = '3';
    fromIn.setAttribute('aria-label', 'من آية'); toIn.setAttribute('aria-label', 'إلى آية');
    r1.appendChild(sel); r1.appendChild(el('span', 'vm__lbl', 'من')); r1.appendChild(fromIn);
    r1.appendChild(el('span', 'vm__lbl', 'إلى')); r1.appendChild(toIn);
    ayahBox.appendChild(r1);
    card.appendChild(ayahBox);

    var lessonBox = el('div', 'vm__box is-off');
    var lTitle = el('input', 'vm__input'); lTitle.placeholder = 'عنوان الدرس';
    var lBody = el('textarea', 'vm__input'); lBody.rows = 4; lBody.placeholder = 'نص الدرس — كل سطر يظهر لوحده';
    lessonBox.appendChild(lTitle); lessonBox.appendChild(lBody);
    card.appendChild(lessonBox);

    var r2 = el('div', 'vm__row');
    var themeSel = el('select', 'vm__select');
    themeSel.setAttribute('aria-label', 'شكل الفيديو');
    [['gold', 'ذهبي فاتح'], ['dark', 'داكن'], ['paper', 'ورقي']].forEach(function (t) {
      var o = el('option', null, t[1]); o.value = t[0]; themeSel.appendChild(o);
    });
    var secsSel = el('select', 'vm__select');
    secsSel.setAttribute('aria-label', 'مدة كل آية');
    [3, 4, 6, 8].forEach(function (s) {
      var o = el('option', null, s + ' ثانية لكل آية'); o.value = String(s); secsSel.appendChild(o);
    });
    secsSel.value = '4';
    r2.appendChild(themeSel); r2.appendChild(secsSel);
    card.appendChild(r2);

    var r3 = el('div', 'vm__row');
    var audioChk = el('input'); audioChk.type = 'checkbox'; audioChk.checked = true; audioChk.id = 'vm-audio';
    var audioLbl = el('label', 'vm__check', 'إضافة التلاوة');
    audioLbl.setAttribute('for', 'vm-audio');
    r3.appendChild(audioChk); r3.appendChild(audioLbl);
    var academyIn = el('input', 'vm__input');
    academyIn.value = state.academy; academyIn.placeholder = 'اسم الأكاديمية (يظهر أعلى الفيديو)';
    academyIn.setAttribute('aria-label', 'اسم الأكاديمية');
    r3.appendChild(academyIn);
    card.appendChild(r3);

    var ctrl = el('div', 'vm__row');
    var btnMake = el('button', 'vm__btn vm__btn--main', 'إنشاء الفيديو');
    var btnStop = el('button', 'vm__btn', 'إيقاف');
    var status = el('span', 'vm__hint', '');
    btnStop.disabled = true;
    ctrl.appendChild(btnMake); ctrl.appendChild(btnStop); ctrl.appendChild(status);
    card.appendChild(ctrl);
    var prog = el('div', 'vm__bar'); var progI = el('i'); prog.appendChild(progI);
    card.appendChild(prog);
    root.appendChild(card);

    /* ---------- preview ---------- */
    var stage = el('div', 'vm__stage');
    canvas.className = 'vm__canvas';
    stage.appendChild(canvas);
    root.appendChild(stage);

    var result = el('div', 'vm__result is-off');
    root.appendChild(result);

    /* ---------- drawing ---------- */
    function pal() {
      if (state.theme === 'dark') return { bg1: '#1f1a14', bg2: '#2c2419', ink: '#f6efe0', gold: '#d7b06a', sub: '#c0ae8c' };
      if (state.theme === 'paper') return { bg1: '#ffffff', bg2: '#f6f1e6', ink: '#2b2620', gold: '#a9803c', sub: '#8b8478' };
      return { bg1: '#faf8f2', bg2: '#f3ead8', ink: '#2b2620', gold: '#aa813c', sub: '#8b8478' };
    }
    function font(size, weight) { return (weight || 400) + ' ' + size + 'px "Cairo","Tajawal","Segoe UI",Tahoma,sans-serif'; }

    function wrapLines(text, maxW, size, weight) {
      ctx.font = font(size, weight);
      var words = text.split(/\s+/).filter(Boolean), lines = [], line = '';
      for (var i = 0; i < words.length; i++) {
        var test = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
        else line = test;
      }
      if (line) lines.push(line);
      return lines;
    }

    function frame(slide, t, total) {
      var p = pal();
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, p.bg1); g.addColorStop(1, p.bg2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

      // frame lines
      ctx.strokeStyle = p.gold; ctx.lineWidth = 5; ctx.strokeRect(46, 46, W - 92, H - 92);
      ctx.strokeStyle = p.gold; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.strokeRect(66, 66, W - 132, H - 132); ctx.globalAlpha = 1;

      // academy
      ctx.fillStyle = p.sub; ctx.font = font(36, 600);
      ctx.fillText(state.academy || '', W / 2, 160);

      // title
      ctx.fillStyle = p.gold; ctx.font = font(54, 700);
      ctx.fillText(slide.title || '', W / 2, 250);

      // fade + slight rise
      var a = Math.min(1, Math.max(0, t < 0.45 ? t / 0.45 : (total - t) < 0.45 ? (total - t) / 0.45 : 1));
      ctx.globalAlpha = a;
      var rise = (1 - a) * 26;

      if (slide.kind === 'ayah') {
        var lines = wrapLines(slide.text, 820, 58, 500);
        var lh = 104;
        var startY = H / 2 - ((lines.length - 1) * lh) / 2 + rise;
        ctx.fillStyle = p.ink; ctx.font = font(58, 500);
        lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2, startY + i * lh); });
        // ayah number badge
        ctx.globalAlpha = a * 0.95;
        ctx.beginPath(); ctx.arc(W / 2, startY + (lines.length - 1) * lh + 130, 46, 0, Math.PI * 2);
        ctx.strokeStyle = p.gold; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = p.gold; ctx.font = font(40, 700);
        ctx.fillText(String(slide.num), W / 2, startY + (lines.length - 1) * lh + 145);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.sub; ctx.font = font(30, 400);
        ctx.fillText(slide.surahName, W / 2, startY + (lines.length - 1) * lh + 235);
      } else {
        var tl = wrapLines(slide.text, 800, 52, 500);
        var lh2 = 92;
        var sy = H / 2 - ((tl.length - 1) * lh2) / 2 + rise;
        ctx.fillStyle = p.ink; ctx.font = font(52, 500);
        tl.forEach(function (ln, i) { ctx.fillText(ln, W / 2, sy + i * lh2); });
      }
      ctx.globalAlpha = 1;

      // progress dots
      var n = slides.length, dotY = H - 210;
      for (var i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.arc(W / 2 - ((n - 1) * 34) / 2 + i * 34, dotY, i === slide.i ? 9 : 5, 0, Math.PI * 2);
        ctx.fillStyle = i === slide.i ? p.gold : p.sub; ctx.globalAlpha = i === slide.i ? 1 : 0.45;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // footer
      ctx.fillStyle = p.sub; ctx.font = font(28, 400); ctx.globalAlpha = 0.8;
      ctx.fillText(slide.footer || '', W / 2, H - 130);
      ctx.globalAlpha = 1;
    }

    /* ---------- data ---------- */
    function getSurah(n) {
      if (cache[n]) return Promise.resolve(cache[n]);
      return fetch(API + n + '/quran-uthmani').then(function (r) { return r.json(); }).then(function (j) {
        cache[n] = j.data; return j.data;
      });
    }

    var slides = [];
    function buildSlides() {
      if (state.mode === 'lesson') {
        var parts = state.lessonBody.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (!parts.length) return Promise.reject(new Error('اكتب نص الدرس الأول'));
        slides = parts.map(function (t, i) {
          return { kind: 'lesson', i: i, text: t, title: state.lessonTitle || '', footer: state.academy, secs: Math.max(3, Math.min(10, state.secs)) };
        });
        return Promise.resolve(slides);
      }
      return getSurah(state.surah).then(function (data) {
        var from = Math.max(1, Math.min(state.from, data.ayahs.length));
        var to = Math.max(from, Math.min(state.to, data.ayahs.length));
        var out = [];
        for (var ay = from; ay <= to; ay++) {
          out.push({
            kind: 'ayah', i: out.length, num: ay, global: OFF[state.surah - 1] + ay,
            text: data.ayahs[ay - 1].text,
            surahName: data.name.replace('سُورَةُ ', ''),
            title: data.name,
            footer: state.withAudio ? 'تلاوة: مشاري راشد العفاسي' : state.academy,
            secs: state.secs
          });
        }
        slides = out;
        return slides;
      });
    }

    /* ---------- record ---------- */
    var recording = null;
    function record() {
      var mime = pickMime();
      if (!mime) { status.textContent = 'المتصفح لا يدعم تسجيل الفيديو. جرّب Chrome حديث.'; return; }
      var stream = canvas.captureStream(30);
      var audioCtx = null, audioEl = null, audioDest = null;

      if (state.withAudio && state.mode === 'ayah' && (window.AudioContext || window.webkitAudioContext)) {
        try {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          audioDest = audioCtx.createMediaStreamDestination();
          audioEl = new Audio();
          audioEl.crossOrigin = 'anonymous';
          var src = audioCtx.createMediaElementSource(audioEl);
          src.connect(audioDest);
          src.connect(audioCtx.destination);
          audioDest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
        } catch (e) { audioCtx = null; }
      }

      var chunks = [];
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4000000 });
      recording = rec;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (audioCtx) audioCtx.close();
        var type = mime.indexOf('mp4') === 0 ? 'video/mp4' : 'video/webm';
        var blob = new Blob(chunks, { type: type });
        var url = URL.createObjectURL(blob);
        result.innerHTML = '';
        result.classList.remove('is-off');
        var v = document.createElement('video');
        v.src = url; v.controls = true; v.playsInline = true; v.className = 'vm__video';
        result.appendChild(v);
        var a = el('a', 'vm__btn vm__btn--main', 'تحميل الفيديو');
        a.href = url;
        a.download = 'فيديو-' + (state.mode === 'ayah' ? 'آية-' + state.surah : 'درس') + (type === 'video/mp4' ? '.mp4' : '.webm');
        result.appendChild(a);
        if (type !== 'video/mp4') {
          result.appendChild(el('div', 'vm__hint', 'المتصفح ده بيسجّل WebM. لو عايز MP4 حمّل الملف وحوّله، أو افتح الصفحة على Chrome حديث.'));
        }
        status.textContent = 'خلص · ' + (blob.size / 1048576).toFixed(1) + ' ميجا';
        btnMake.disabled = false; btnStop.disabled = true;
      };

      rec.start(250);
      btnMake.disabled = true; btnStop.disabled = false;
      status.textContent = 'جاري التسجيل…';

      var idx = 0;
      function next() {
        if (idx >= slides.length) { rec.stop(); return; }
        var s = slides[idx];
        var start = performance.now();
        var dur = s.secs * 1000;
        if (audioEl && s.num) {
          audioEl.src = CDN + pad3(state.surah) + pad3(s.num) + '.mp3';
          audioEl.play().catch(function () {});
        }
        (function loop() {
          if (!recording || recording.state !== 'recording') return;
          var t = (performance.now() - start) / 1000;
          if (t >= s.secs) { idx++; progI.style.width = Math.round((idx / slides.length) * 100) + '%'; next(); return; }
          frame(s, t, s.secs);
          requestAnimationFrame(loop);
        })();
      }
      next();
    }

    /* ---------- wiring ---------- */
    function syncMode() {
      var isAyah = state.mode === 'ayah';
      ayahBox.classList.toggle('is-off', !isAyah);
      lessonBox.classList.toggle('is-off', isAyah);
      modeAyah.classList.toggle('is-on', isAyah);
      modeLesson.classList.toggle('is-on', !isAyah);
    }
    modeAyah.addEventListener('click', function () { state.mode = 'ayah'; syncMode(); });
    modeLesson.addEventListener('click', function () { state.mode = 'lesson'; syncMode(); });

    function syncRange() {
      var s = surahs[parseInt(sel.value, 10) - 1];
      fromIn.max = String(s.ayahs); toIn.max = String(s.ayahs);
      if (parseInt(fromIn.value, 10) > s.ayahs) fromIn.value = '1';
      if (parseInt(toIn.value, 10) > s.ayahs || parseInt(toIn.value, 10) < parseInt(fromIn.value, 10)) toIn.value = String(Math.min(s.ayahs, parseInt(fromIn.value, 10) + 2));
    }
    sel.addEventListener('change', function () { state.surah = parseInt(sel.value, 10); syncRange(); preview(); });
    fromIn.addEventListener('change', function () { state.from = parseInt(fromIn.value, 10); preview(); });
    toIn.addEventListener('change', function () { state.to = parseInt(toIn.value, 10); preview(); });
    themeSel.addEventListener('change', function () { state.theme = themeSel.value; preview(); });
    secsSel.addEventListener('change', function () { state.secs = parseInt(secsSel.value, 10); });
    audioChk.addEventListener('change', function () { state.withAudio = audioChk.checked; preview(); });
    academyIn.addEventListener('input', function () { state.academy = academyIn.value; preview(); });
    lTitle.addEventListener('input', function () { state.lessonTitle = lTitle.value; });
    lBody.addEventListener('input', function () { state.lessonBody = lBody.value; });

    var previewTimer = null;
    function preview() {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(function () {
        buildSlides().then(function (sl) {
          if (!sl.length) return;
          var first = sl[0];
          first.footer = state.academy;
          frame(first, 1.2, first.secs);
        }).catch(function () { /* keep last frame */ });
      }, 260);
    }

    btnMake.addEventListener('click', function () {
      buildSlides().then(function (sl) {
        if (!sl.length) { status.textContent = 'مفيش محتوى للفيديو'; return; }
        progI.style.width = '0%';
        record();
      }).catch(function (e) { status.textContent = e.message || 'مش قادر يجيب نص السورة — تأكد من الإنترنت'; });
    });
    btnStop.addEventListener('click', function () {
      if (recording && recording.state === 'recording') recording.stop();
      recording = null;
      btnMake.disabled = false; btnStop.disabled = true;
    });

    syncMode(); syncRange(); preview();

    return {
      preview: preview,
      render: function (i, t) { if (slides[i]) frame(slides[i], t == null ? 1 : t, slides[i].secs); },
      build: function () { return buildSlides(); },
      start: function () { btnMake.click(); },
      stop: function () { btnStop.click(); }
    };
  }

  window.createVideoMaker = createVideoMaker;
})();
