// 伴奏專區的播放器。曲目（專輯的 .track 與單曲的 .solo）寫在 inst.html：data-src 音檔、data-title 曲名、data-length 秒數。
(() => {
  const tracks = [...document.querySelectorAll('.track, .solo')], bar = document.querySelector('.player');
  if (!tracks.length || !bar) return;
  const $ = s => bar.querySelector(s), seek = $('input'), track = $('.bar'), time = $('.time'), fail = $('.fail'), loop = $('.loop'), audio = new Audio();
  audio.preload = 'none';
  let at = -1, dragging = false, tabbed = false;
  // 曲目表裡的播放動畫只有一個，跟著目前的曲目移動；專輯收起時的「目前播放」另有一份。
  const eq = document.createElement('span');
  eq.className = 'eq'; eq.setAttribute('aria-hidden', 'true'); eq.innerHTML = '<i></i><i></i><i></i><i></i>';
  const albums = [...document.querySelectorAll('.album')];
  for (const a of albums) a.querySelector('.playing')?.append(eq.cloneNode(true));

  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  // 音檔載入前先用網頁上寫的長度。
  const length = () => Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : +tracks[at].dataset.length;
  function draw(now = audio.currentTime) {
    const total = length();
    seek.max = total; seek.value = now;
    track.style.setProperty('--at', Math.min(100, now / total * 100) + '%');
    seek.setAttribute('aria-valuetext', `${clock(now)} / ${clock(total)}`);
    time.textContent = `${clock(now)} / ${clock(total)}`;
  }
  function state() {
    const on = !audio.paused && fail.hidden;
    bar.classList.toggle('on', on);
    tracks.forEach((t, i) => { t.classList.toggle('now-on', i === at); t.setAttribute('aria-pressed', on && i === at); });
    for (const a of albums) {
      const mine = at >= 0 && a.contains(tracks[at]);
      a.classList.toggle('has-now', mine); a.classList.toggle('sounding', mine && on);
      const song = a.querySelector('.song');
      if (mine && song) song.textContent = tracks[at].dataset.title;
    }
  }
  const start = () => audio.play().catch(e => { if (e.name !== 'AbortError') { fail.hidden = false; state(); } });
  function choose(i) {
    at = (i + tracks.length) % tracks.length;
    const t = tracks[at];
    (t.querySelector('.name') || t.closest('.album').querySelector('.name')).append(eq);
    fail.hidden = true; bar.hidden = false; document.body.classList.add('playing-bar');
    audio.src = t.dataset.src; $('.title').textContent = t.dataset.title;
    draw(0); start(); state();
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
  // 跳到指定秒數，進度條像 KiyoVocal 輸出時一樣輕晃一下。
  function jump(to) {
    audio.currentTime = Math.min(Math.max(0, to), Math.max(0, length() - .1));
    draw();
    track.classList.remove('wobble'); void track.offsetWidth; track.classList.add('wobble');
  }
  const point = e => { const r = track.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * length(); };
  track.addEventListener('pointerdown', e => {
    if (e.button) return;
    dragging = true; track.setPointerCapture(e.pointerId); track.classList.add('drag'); draw(point(e));
  });
  track.addEventListener('pointermove', e => { if (dragging) draw(point(e)); });
  track.addEventListener('pointerup', e => { if (dragging) { dragging = false; track.classList.remove('drag'); jump(point(e)); } });
  track.addEventListener('pointercancel', () => { dragging = false; track.classList.remove('drag'); draw(); });
  seek.addEventListener('input', () => jump(+seek.value));

  // 歌詞與使用規範的視窗：音樂照常播放；按 Esc、✕ 或視窗外面關閉。
  const lyrics = document.querySelector('.lyrics-window'), words = lyrics.querySelector('.lyrics-container');
  for (const b of document.querySelectorAll('.words')) b.addEventListener('click', () => {
    lyrics.querySelector('h2').textContent = b.closest('li, .single').querySelector('[data-title]').dataset.title;
    words.textContent = b.nextElementSibling.content.textContent.trim();
    show(lyrics);
  });
  document.querySelector('.rules-btn').addEventListener('click', () => show(document.querySelector('.rules-window')));
  function show(box) { const text = box.querySelector('[tabindex]'); box.showModal(); text.scrollTop = 0; text.focus({ preventScroll: true }); }
  for (const box of document.querySelectorAll('.window')) box.addEventListener('click', e => {
    const r = box.getBoundingClientRect(), outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (e.target.closest('.close-modal') || (e.target === box && outside)) box.close();
  });

  // 鍵盤：空白鍵播放／暫停，左右鍵倒退與快轉 5 秒。用 Tab 移到按鈕上時，空白鍵仍然是按下那顆按鈕。
  const byTab = on => { tabbed = on; document.documentElement.classList.toggle('by-mouse', !on); };
  addEventListener('pointerdown', () => byTab(false), true);
  const typing = e => e.target.closest?.('input:not([type="range"]), textarea, select, [contenteditable]');
  const onButton = () => tabbed && document.activeElement?.matches('button, a');
  addEventListener('keydown', e => {
    if (e.key === 'Tab') byTab(true);
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || typing(e)) return;
    if (e.key === ' ' && !onButton()) {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (document.activeElement?.matches('button, a')) document.activeElement.blur();
      if (at < 0) choose(0); else toggle();
    } else if (at >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault(); jump(audio.currentTime + (e.key === 'ArrowLeft' ? -5 : 5));
    }
  }, true);
  for (const e of ['play', 'pause']) audio.addEventListener(e, state);
  for (const e of ['timeupdate', 'loadedmetadata']) audio.addEventListener(e, () => { if (!dragging && at >= 0) draw(); });
  audio.addEventListener('error', () => { if (at >= 0) { fail.hidden = false; state(); } });
  // 播完接下一首，最後一首播完停止。
  audio.addEventListener('ended', () => { if (at < tracks.length - 1) next(); else state(); });
  if ('mediaSession' in navigator) for (const [name, act] of [['play', start], ['pause', () => audio.pause()], ['previoustrack', previous], ['nexttrack', next]]) try { navigator.mediaSession.setActionHandler(name, act); } catch {}
})();
