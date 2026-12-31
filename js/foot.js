/* 小歐與「回到頂部」按鈕平常固定在畫面右下角；捲到頁尾時停在頁尾上方，不進到頁尾裡。 */
(() => {
  const foot = document.querySelector('.site-foot');
  const floats = [...document.querySelectorAll('.mascot-container, .back-to-top, #backToTopBtn, #scrollToTopBtn')];
  if (!foot || !floats.length) return;
  const place = () => {
    const covered = innerHeight - foot.getBoundingClientRect().top;
    for (const el of floats) {
      const bottom = parseFloat(getComputedStyle(el).bottom) || 0;
      const lift = Math.max(0, covered + Math.min(bottom, 20) - bottom);
      el.style.translate = lift ? `0 ${-lift}px` : '';
      el.classList.toggle('at-foot', lift > 0);
    }
  };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  new ResizeObserver(place).observe(document.body);
  place();
})();
