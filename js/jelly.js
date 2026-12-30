// SUNER Jelly 按壓：按下 85 ms、回彈 255 ms，外觀在 css/jelly.css。
// 用類別而不只靠 :active，快速點擊與鍵盤操作才會完整回彈。
(() => {
  const gummy = '.info-btn-small, .lyrics-btn, .contact-btn, .rules-btn, .group-info-btn, .news-toolbar button, .news-toolbar a, .yt-btn, .back-to-top, #backToTopBtn, #scrollToTopBtn, .close-modal, .modal-close, .jelly';
  let held = null;

  const press = target => {
    const button = target instanceof Element && target.closest(gummy);
    if (!button) return;
    release();
    held = button;
    button.classList.remove('jelly-release');
    button.classList.add('jelly-press');
  };
  const release = () => {
    if (!held) return;
    held.classList.replace('jelly-press', 'jelly-release');
    held = null;
  };

  document.addEventListener('pointerdown', e => { if (e.button === 0) press(e.target); });
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, release);
  document.addEventListener('keydown', e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) press(e.target); });
  document.addEventListener('keyup', release);
  window.addEventListener('blur', release);
  document.addEventListener('animationend', e => { if (e.animationName === 'jelly-release') e.target.classList.remove('jelly-release'); });
})();

/* 樣式就緒、畫出第一個畫面後才開放過場動畫（見 css/jelly.css 開頭）。 */
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.setAttribute('data-jelly-ready', '')));
