/* موديول شهادة التقدير — أكاديمية نور الدين
   window.createCertificate(root, options)
   يرسم الشهادة على canvas واحد: المعاينة والطباعة والصورة كلهم نفس الرسم. */
(function () {
  'use strict';

  var W = 1600, H = 1131; // A4 landscape
  var GOLD = '#aa813c', GOLD_L = '#c9a15c', INK = '#2b2620', MUTED = '#8b8478';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function createCertificate(root, opts) {
    opts = opts || {};
    if (!root) throw new Error('createCertificate: root element required');
    var state = {
      academy: opts.academy || 'أكاديمية نور الدين',
      title: opts.title || 'شهادة تقدير',
      student: opts.student || '',
      body: opts.body || 'تقديرًا لاجتهاده وحسن أدائه في حفظ وتلاوة القرآن الكريم،\nونرجو له دوام التوفيق والسداد.',
      teacher: opts.teacher || '',
      date: opts.date || new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }),
      theme: opts.theme || 'gold'
    };

    root.innerHTML = '';
    root.classList.add('cert');

    /* ---------- controls ---------- */
    var form = el('div', 'cert__form');
    function field(label, key, placeholder, area) {
      var wrap = el('label', 'cert__field');
      wrap.appendChild(el('span', 'cert__lbl', label));
      var input = area ? el('textarea', 'cert__input') : el('input', 'cert__input');
      input.value = state[key];
      input.placeholder = placeholder || '';
      if (area) input.rows = 3;
      input.addEventListener('input', function () { state[key] = input.value; draw(); });
      wrap.appendChild(input);
      form.appendChild(wrap);
      return input;
    }
    field('اسم الأكاديمية', 'academy', 'أكاديمية نور الدين');
    field('عنوان الشهادة', 'title', 'شهادة تقدير');
    field('اسم الطالب', 'student', 'اسم الطالب');
    field('نص الشهادة', 'body', 'نص التقدير', true);
    var row = el('div', 'cert__row');
    form.appendChild(row);
    var tWrap = el('label', 'cert__field');
    tWrap.appendChild(el('span', 'cert__lbl', 'اسم المعلم'));
    var teacherIn = el('input', 'cert__input');
    teacherIn.value = state.teacher; teacherIn.placeholder = 'اسم المعلم';
    teacherIn.addEventListener('input', function () { state.teacher = teacherIn.value; draw(); });
    tWrap.appendChild(teacherIn);
    var dWrap = el('label', 'cert__field');
    dWrap.appendChild(el('span', 'cert__lbl', 'التاريخ'));
    var dateIn = el('input', 'cert__input');
    dateIn.value = state.date;
    dateIn.addEventListener('input', function () { state.date = dateIn.value; draw(); });
    dWrap.appendChild(dateIn);
    row.appendChild(tWrap); row.appendChild(dWrap);

    var themeWrap = el('div', 'cert__field');
    themeWrap.appendChild(el('span', 'cert__lbl', 'الإطار'));
    var themes = el('div', 'cert__themes');
    [['gold', 'ذهبي'], ['light', 'فاتح'], ['dark', 'داكن']].forEach(function (t) {
      var b = el('button', 'cert__chip' + (state.theme === t[0] ? ' is-on' : ''), t[1]);
      b.dataset.theme = t[0];
      b.addEventListener('click', function () {
        state.theme = t[0];
        Array.prototype.forEach.call(themes.children, function (x) { x.classList.toggle('is-on', x.dataset.theme === t[0]); });
        draw();
      });
      themes.appendChild(b);
    });
    themeWrap.appendChild(themes);
    form.appendChild(themeWrap);

    var actions = el('div', 'cert__actions');
    var btnPrint = el('button', 'cert__btn cert__btn--main', 'طباعة');
    var btnPng = el('button', 'cert__btn', 'حفظ كصورة');
    var hint = el('span', 'cert__hint', 'المعاينة هي نفس الملف المطبوع.');
    actions.appendChild(btnPrint); actions.appendChild(btnPng); actions.appendChild(hint);
    form.appendChild(actions);

    root.appendChild(form);

    /* ---------- canvas ---------- */
    var stage = el('div', 'cert__stage');
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    canvas.className = 'cert__canvas';
    stage.appendChild(canvas);
    root.appendChild(stage);
    var ctx = canvas.getContext('2d');

    function palette() {
      if (state.theme === 'dark') return { bg: '#241f18', ink: '#f4ecdc', gold: '#d7b06a', sub: '#c2b393', line: '#8a6f3f' };
      if (state.theme === 'light') return { bg: '#ffffff', ink: '#2b2620', gold: '#b99a5c', sub: '#8b8478', line: '#e3d8c2' };
      return { bg: '#faf8f2', ink: INK, gold: GOLD, sub: MUTED, line: '#e8e1d3' };
    }

    function arabicFont(size, weight) {
      return (weight || 400) + ' ' + size + 'px "Cairo","Tajawal","Segoe UI",Tahoma,sans-serif';
    }

    function wrap(text, maxW) {
      var words = text.split(/\s+/).filter(Boolean), lines = [], line = '';
      for (var i = 0; i < words.length; i++) {
        var test = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
        else line = test;
      }
      if (line) lines.push(line);
      return lines;
    }

    function corner(x, y, sx, sy, c) {
      ctx.save();
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + sx * 90, y);
      ctx.lineTo(x + sx * 22, y);
      ctx.quadraticCurveTo(x, y, x, y + sy * 22);
      ctx.lineTo(x, y + sy * 90);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + sx * 46, y + sy * 46, 7, 0, Math.PI * 2);
      ctx.fillStyle = c; ctx.fill();
      ctx.restore();
    }

    function draw() {
      var p = palette();
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      // borders
      ctx.strokeStyle = p.gold; ctx.lineWidth = 6;
      ctx.strokeRect(38, 38, W - 76, H - 76);
      ctx.strokeStyle = p.line; ctx.lineWidth = 2;
      ctx.strokeRect(58, 58, W - 116, H - 116);
      corner(58, 58, 1, 1, p.gold); corner(W - 58, 58, -1, 1, p.gold);
      corner(58, H - 58, 1, -1, p.gold); corner(W - 58, H - 58, -1, -1, p.gold);

      // academy
      ctx.fillStyle = p.sub;
      ctx.font = arabicFont(34, 600);
      ctx.fillText(state.academy || ' ', W / 2, 165);

      // title
      ctx.fillStyle = p.gold;
      ctx.font = arabicFont(88, 700);
      ctx.fillText(state.title || ' ', W / 2, 285);

      // rule + diamond
      ctx.strokeStyle = p.line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - 230, 322); ctx.lineTo(W / 2 + 230, 322); ctx.stroke();
      ctx.save();
      ctx.translate(W / 2, 322); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = p.gold; ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();

      // student
      ctx.fillStyle = p.ink;
      ctx.font = arabicFont(76, 700);
      var name = state.student || 'اسم الطالب';
      ctx.fillText(name, W / 2, 470);

      // underline under the name
      var nw = Math.min(680, Math.max(320, ctx.measureText(name).width + 80));
      ctx.strokeStyle = p.gold; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W / 2 - nw / 2, 500); ctx.lineTo(W / 2 + nw / 2, 500); ctx.stroke();

      // body
      ctx.fillStyle = p.ink;
      ctx.font = arabicFont(38, 400);
      var y = 590;
      state.body.split('\n').forEach(function (para) {
        wrap(para.trim(), 1080).forEach(function (ln) {
          ctx.fillText(ln, W / 2, y);
          y += 62;
        });
        y += 10;
      });

      // signatures
      var sy = H - 190;
      ctx.strokeStyle = p.line; ctx.lineWidth = 2;
      [W / 2 + 300, W / 2 - 300].forEach(function (cx) {
        ctx.beginPath(); ctx.moveTo(cx - 150, sy); ctx.lineTo(cx + 150, sy); ctx.stroke();
      });
      ctx.fillStyle = p.ink; ctx.font = arabicFont(30, 600);
      ctx.fillText(state.teacher || 'المعلم', W / 2 + 300, sy + 48);
      ctx.fillStyle = p.sub; ctx.font = arabicFont(24, 400);
      ctx.fillText('المعلم', W / 2 + 300, sy + 88);
      ctx.fillStyle = p.ink; ctx.font = arabicFont(30, 600);
      ctx.fillText(state.date || ' ', W / 2 - 300, sy + 48);
      ctx.fillStyle = p.sub; ctx.font = arabicFont(24, 400);
      ctx.fillText('التاريخ', W / 2 - 300, sy + 88);
    }

    /* ---------- actions ---------- */
    btnPrint.addEventListener('click', function () {
      root.classList.add('is-printing');
      setTimeout(function () { window.print(); }, 60);
    });
    window.addEventListener('afterprint', function () { root.classList.remove('is-printing'); });

    btnPng.addEventListener('click', function () {
      var name = (state.student || 'شهادة').trim().replace(/\s+/g, '-');
      try {
        canvas.toBlob(function (blob) {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'شهادة-' + name + '.png';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        }, 'image/png');
      } catch (e) {
        hint.textContent = 'المتصفح منع الحفظ. جرّب زر الطباعة واختار «حفظ كـ PDF».';
      }
    });

    // wait for webfonts so the first render uses Cairo
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    draw();

    return {
      set: function (patch) { Object.keys(patch).forEach(function (k) { if (k in state) state[k] = patch[k]; }); draw(); },
      toDataURL: function () { return canvas.toDataURL('image/png'); },
      redraw: draw,
      print: function () { btnPrint.click(); },
      save: function () { btnPng.click(); }
    };
  }

  window.createCertificate = createCertificate;
})();
