// 伴奏專區的播放器。曲目寫在 inst.html：data-src 音檔、data-title 曲名、data-length 秒數。
(() => {
  const tracks = [...document.querySelectorAll('.track')], bar = document.querySelector('.player');
  if (!tracks.length || !bar) return;
  const $ = s => bar.querySelector(s), seek = $('input'), time = $('.time'), fail = $('.fail'), loop = $('.loop'), audio = new Audio();
  audio.preload = 'none';
  let at = -1, dragging = false;

  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  // 音檔載入前先用網頁上寫的長度。
  const length = () => Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : +tracks[at].dataset.length;
  function draw(now = audio.currentTime) {
    const total = length();
    seek.max = total; seek.value = now;
    seek.style.setProperty('--at', Math.min(100, now / total * 100) + '%');
    seek.setAttribute('aria-valuetext', `${clock(now)} / ${clock(total)}`);
    time.textContent = `${clock(now)} / ${clock(total)}`;
  }
  function state() {
    const on = !audio.paused && fail.hidden;
    bar.classList.toggle('on', on);
    tracks.forEach((t, i) => { t.classList.toggle('now-on', i === at); t.setAttribute('aria-pressed', on && i === at); });
  }
  const start = () => audio.play().catch(e => { if (e.name !== 'AbortError') { fail.hidden = false; state(); } });
  function choose(i) {
    at = (i + tracks.length) % tracks.length;
    const t = tracks[at];
    fail.hidden = true; bar.hidden = false; document.body.classList.add('playing-bar');
    audio.src = t.dataset.src; $('.title').textContent = t.dataset.title;
    draw(0); start();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.dataset.title, artist: 'SUNER 森爾', album: t.closest('.album').querySelector('h2').textContent, artwork: [{ src: t.closest('.album').querySelector('.cover img').src, sizes: '1000x1000', type: 'image/jpeg' }] });
  }
  function toggle() {
    // 播放失敗後再按一次就重試。
    if (!fail.hidden) { const now = audio.currentTime; fail.hidden = true; audio.load(); audio.currentTime = now; }
    else if (!audio.paused) return audio.pause();
    start();
  }
  const previous = () => audio.currentTime > 3 ? (audio.currentTime = 0) : choose(at - 1), next = () => choose(at + 1);

  tracks.forEach((t, i) => t.addEventListener('click', () => i === at ? toggle() : choose(i)));
  for (const b of document.querySelectorAll('.play-all')) b.addEventListener('click', () => choose(tracks.indexOf(b.closest('.album').querySelector('.track'))));
  for (const b of document.querySelectorAll('.fold')) b.addEventListener('click', () => b.setAttribute('aria-expanded', !b.closest('.album').classList.toggle('folded')));
  $('.toggle').addEventListener('click', toggle);
  $('.prev').addEventListener('click', previous);
  $('.next').addEventListener('click', next);
  loop.addEventListener('click', () => { audio.loop = !audio.loop; loop.setAttribute('aria-pressed', audio.loop); });
  seek.addEventListener('input', () => { dragging = true; draw(+seek.value); });
  seek.addEventListener('change', () => { audio.currentTime = +seek.value; dragging = false; });
  for (const e of ['play', 'pause']) audio.addEventListener(e, state);
  for (const e of ['timeupdate', 'loadedmetadata']) audio.addEventListener(e, () => { if (!dragging && at >= 0) draw(); });
  audio.addEventListener('error', () => { if (at >= 0) { fail.hidden = false; state(); } });
  // 播完接下一首，最後一首播完停止。
  audio.addEventListener('ended', () => { if (at < tracks.length - 1) next(); else state(); });
  if ('mediaSession' in navigator) for (const [name, act] of [['play', start], ['pause', () => audio.pause()], ['previoustrack', previous], ['nexttrack', next]]) try { navigator.mediaSession.setActionHandler(name, act); } catch {}
})();
