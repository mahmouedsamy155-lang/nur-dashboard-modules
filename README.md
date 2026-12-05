# nur-dashboard-modules

Standalone tool modules for **لوحة تحكم أكاديمية نور الدين**. Each folder is self-contained:
copy the folder into the dashboard and mount it. Identity matches the app: off-white `#faf8f2`,
gold `#aa813c`, Arabic RTL, no build step.

| Module | Folder | Status |
| --- | --- | --- |
| قارئ القرآن (Quran reader) | `quran-reader/` | ready |
| التسميع + الآيات MP3 | `tasmi-audio/` | ready |
| مصمم شهادة التقدير | `certificate/` | ready |
| صانع فيديو MP4 | `video-maker/` | ready |
| الألعاب | `games/` | ready |

## How to mount a module

Every module exposes one global factory and one CSS file, and touches nothing outside the element
you hand it.

```html
<link rel="stylesheet" href="./quran-reader/quran-reader.css" />
<script src="./quran-reader/surahs.js"></script>
<script src="./quran-reader/quran-reader.js"></script>
<div id="quran"></div>
<script>
  const reader = createQuranReader(document.getElementById('quran'))
</script>
```

In a React/Vue app, call the factory inside `useEffect`/`onMounted` on a ref, and let the framework
own the wrapper div. No npm install, no bundler config, no Tailwind changes.

## quran-reader

Uthmani text (Hafs, Tanzil via the AlQuran Cloud API), cached on the device after the first open.
Full-surah recitation (Mishary Alafasy) from the Islamic Network CDN.

Files:

```
quran-reader/index.html          standalone demo page, opens with no build step
quran-reader/quran-reader.js     window.createQuranReader(root, options)
quran-reader/quran-reader.css    all styles, scoped under .qr
quran-reader/surahs.js           static index of the 114 surahs: window.QR_SURAHS
quran-reader/surahs.json         the same index as JSON
```

Features: surah picker for all 114 surahs, previous/next surah, gold ayah-number badges, bismillah
where it belongs, jump to mushaf page (1–604), full-surah recitation, font zoom 18–52px remembered
on the device, and a pen layer for writing over the page while reciting.

Public methods: `goToSurah(n)`, `goToPage(p)`, `togglePen()`, `clearPen()`.

Offline: each surah's text is cached in `localStorage` as `qr:surah:<n>` after the first load, and the
surah index ships in `surahs.js`, so the picker and every surah already opened work with no network.

Fonts: the demo loads Amiri Quran from Google Fonts. If the dashboard already ships an Arabic font,
drop that link and set `.qr__text { font-family: ... }`.

## tasmi-audio

Recitation test recording plus per-ayah playback.

```
tasmi-audio/index.html          standalone demo page
tasmi-audio/tasmi-audio.js      window.createTasmiTool(root, { surahs })
tasmi-audio/tasmi-audio.css     all styles, scoped under .ts
tasmi-audio/surahs.js           the 114-surah index (same file as the Quran reader's)
```

Tab 1, التسميع: pick surah and ayah range, type the student's name, record with the microphone
(start / pause / end), tap «+ خطأ» at any mistake to drop a timestamped mark, then each take appears
with its own player, its mistake chips (tap a chip to jump to that second) and a download button.

Tab 2, الآيات MP3: pick surah and range, choose repeat per ayah (1-10) and speed (0.75-1.5×), then play.
Each ayah plays from the Islamic Network CDN (Alafasy, 128kbps) and the grid highlights the ayah that
is playing. Tapping any ayah number plays it.

Notes: takes live in memory as Blob URLs, so download the ones you want to keep before reloading the
page. Recording needs microphone permission and a secure context (https or localhost).

Public methods: `showRecitation()`, `showAyatMp3()`, `playAyah(n)`, `stop()`.

## certificate

Certificate designer that prints and saves as an image from the same pixels.

```
certificate/index.html        standalone demo page
certificate/certificate.js    window.createCertificate(root, options)
certificate/certificate.css   styles + print rules, scoped under .cert
```

Fields: academy name, certificate title, student name, body text, teacher, date, and three frame themes
(gold / light / dark). Everything redraws on the same 1600x1131 canvas (A4 landscape), so what you see
is exactly what prints. «طباعة» opens the browser print dialog with a print stylesheet that puts only
the certificate on the page, landscape, full bleed. «حفظ كصورة» downloads a PNG named after the student.

Options: `academy`, `title`, `student`, `body`, `teacher`, `date`, `theme`.
Public methods: `set({...})`, `toDataURL()`, `redraw()`, `print()`, `save()`.

## video-maker

Records a vertical 1080x1920 video from a canvas, straight in the browser: no server, no ffmpeg.

```
video-maker/index.html        standalone demo page
video-maker/video-maker.js    window.createVideoMaker(root, { surahs })
video-maker/video-maker.css   styles, scoped under .vm
video-maker/surahs.js         the 114-surah index
```

Two sources: an ayah range (text from AlQuran Cloud, cached) or a lesson text where each line becomes
a slide. Pick the frame theme (gold / dark / paper) and seconds per slide, then «إنشاء الفيديو». The
canvas is captured with MediaRecorder at 30fps, and when «إضافة التلاوة» is on the ayah's recitation
is mixed in through WebAudio (Alafasy, everyayah.com, which sends CORS headers).

Output: Chrome records `video/mp4` when it supports it, otherwise `video/webm`; the download button is
named after the source and the module says which format it produced. Vertical 1080x1920 suits WhatsApp
status and Reels.

Options: `academy`. Methods: `preview()`, `render(i, t)`, `build()`, `start()`, `stop()`.

## games

Two games built from any surah's own text, fetched at runtime.

```
games/index.html        standalone demo page
games/games.js          window.createGames(root, { surahs })
games/games.css         styles, scoped under .gm
games/surahs.js         the 114-surah index
```

- وصّل الآية: four ayahs are split in half; tap the first half on the right and its continuation on the
  left. +10 for a match, -2 for a miss, with a timer and a score.
- رتّب الآيات: four ayahs of the chosen surah are shuffled; tap them in the right order.

Surah picker + «لعبة جديدة» reset. Defaults to سورة الضحى because its ayahs are long enough to split.
Methods: `newGame()`, `setSurah(n)`, `score()`, `stop()`.
