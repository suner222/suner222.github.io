// KiyoVocal 官網與使用說明書共用。沒有外部相依。
(() => {
  const root = document.documentElement;
  const $ = (s, from = document) => from.querySelector(s);
  const $$ = (s, from = document) => [...from.querySelectorAll(s)];

  // 從外部開啟章節連結時直接到位；平滑捲動只用在頁內跳轉。
  addEventListener('load', async () => {
    await document.fonts?.ready;
    if (location.hash && scrollY < 4) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    root.classList.add('loaded');
  });

  // 主題：與程式相同的石墨黑、香草白。首次依系統設定（見各頁 <head>）。
  const theme = $('.theme');
  if (theme) {
    theme.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('kv-theme', root.dataset.theme); } catch {}
    });
  }

  // 首屏旋律：音符、音高曲線、播放指針。
  const lane = $('.lane');
  if (lane) {
    const notes = $$('.n', lane), path = $('.curve path', lane), head = $('.playhead', lane), play = $('#play');
    const seconds = 6.4, still = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, started = 0, audio = null, voices = [], sounding = false;

    const draw = () => {
      let d = '';
      notes.forEach((n, i) => {
        const x = n.offsetLeft, w = n.offsetWidth, y = n.offsetTop + n.offsetHeight * .85;
        const before = notes[i - 1];
        const joined = before && Math.abs(before.offsetLeft + before.offsetWidth - x) < 3;
        if (joined) {
          const y0 = before.offsetTop + before.offsetHeight * .85, s = Math.min(w * .22, 20);
          d += ` C${x} ${y0} ${x} ${y} ${x + s} ${y}`;
        } else d += `M${x + 3} ${y}`;
        if (i < notes.length - 1) {
          const next = notes[i + 1], tail = Math.abs(x + w - next.offsetLeft) < 3 ? Math.min(w * .22, 20) : 3;
          d += ` L${x + w - tail} ${y}`;
        } else {
          // 句尾長音的顫音：緩入，回到音符音高。
          for (let k = 0; k <= 80; k++) {
            const t = k / 80, px = x + w * (.4 + .58 * t);
            const depth = Math.min(1, t * 3) * Math.min(1, (1 - t) * 6) * n.offsetHeight * .2;
            d += ` L${px.toFixed(1)} ${(y + Math.sin(t * Math.PI * 9) * depth).toFixed(1)}`;
          }
        }
      });
      path.setAttribute('d', d);
    };
    const sing = n => { n.classList.remove('sing'); void n.offsetWidth; n.classList.add('sing'); };
    const at = x => { head.style.transform = `translateX(${x}px)`; };
    const stop = () => {
      cancelAnimationFrame(frame); frame = 0;
      for (const v of voices) { try { v.stop(); } catch {} }
      voices = []; sounding = false;
      for (const n of notes) n.classList.remove('on');
      at(0);
      play.setAttribute('aria-pressed', 'false');
      play.lastElementChild.textContent = '播放';
      $('path', play).setAttribute('d', 'M3 1.5v11l9.5-5.5z');
    };
    const tone = (key, when, length) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((key - 69) / 12);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(.12, when + .02);
      g.gain.setValueAtTime(.12, when + Math.max(.03, length - .09)); g.gain.linearRampToValueAtTime(0, when + length);
      o.connect(g).connect(audio.destination); o.start(when); o.stop(when + length + .02); voices.push(o);
    };
    const start = sound => {
      stop();
      const width = lane.clientWidth, done = new Set();
      if (sound) {
        sounding = true;
        play.setAttribute('aria-pressed', 'true');
        play.lastElementChild.textContent = '停止';
        $('path', play).setAttribute('d', 'M2.5 2.5h9v9h-9z');
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        audio.resume();
        for (const n of notes) tone(+n.dataset.key, audio.currentTime + .05 + n.offsetLeft / width * seconds, n.offsetWidth / width * seconds);
      }
      started = performance.now();
      const step = now => {
        const x = (now - started) / 1000 / seconds * lane.clientWidth;
        if (x >= lane.clientWidth) return stop();
        if (!still.matches) at(x);
        for (const n of notes) {
          n.classList.toggle('on', x >= n.offsetLeft && x < n.offsetLeft + n.offsetWidth);
          if (!done.has(n) && x >= n.offsetLeft) { done.add(n); sing(n); }
        }
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    play.addEventListener('click', () => sounding ? stop() : start(true));
    for (const n of notes) n.addEventListener('pointerdown', () => sing(n));
    new ResizeObserver(draw).observe(lane);
    document.fonts?.ready.then(draw);
    draw();
    // 開頁時無聲走一次；此時按播放會從頭發聲。
    if (!still.matches) setTimeout(() => { if (!frame && !document.hidden) start(false); }, 700);
  }

  // 編輯功能分頁。聲態、唱法選取後展開成四個項目，並記住上次選的項目。
  const tabs = $('.tabs');
  if (tabs) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const leaves = $$('[aria-pressed]', tabs), groups = $$('.group', tabs);
    const place = g => {
      const on = $('.items [aria-pressed="true"]', g), fruit = $('.fruit', g);
      if (on) { fruit.style.setProperty('--fx', on.offsetLeft + 'px'); fruit.style.setProperty('--fw', on.offsetWidth + 'px'); g.last = on; }
    };
    const choose = leaf => {
      const widths = groups.map(g => g.offsetWidth);
      for (const b of leaves) {
        b.setAttribute('aria-pressed', b === leaf);
        document.getElementById(b.getAttribute('aria-controls')).hidden = b !== leaf;
      }
      groups.forEach((g, i) => {
        const open = g.contains(leaf), was = g.classList.contains('open'), face = $('.face', g), items = $('.items', g);
        g.classList.toggle('open', open);
        face.hidden = open; items.hidden = !open; face.setAttribute('aria-expanded', open);
        if (open) place(g);
        if (open !== was && !calm.matches) {
          const shell = open ? items : face;
          shell.animate([{ width: widths[i] + 'px' }, { width: g.offsetWidth + 'px' }], { duration: open ? 450 : 350, easing: open ? 'cubic-bezier(.3, 1.45, .5, 1)' : 'cubic-bezier(.3, 1.2, .5, 1)' });
        }
      });
    };
    // 接近這一區時先載入各分頁的圖，第一次切換才不會停頓。
    new IntersectionObserver((seen, watch) => {
      if (!seen.some(e => e.isIntersecting)) return;
      watch.disconnect();
      for (const img of $$('.pane img')) { img.loading = 'eager'; img.decode().catch(() => {}); }
    }, { rootMargin: '600px' }).observe(tabs);
    for (const b of leaves) b.addEventListener('click', () => choose(b));
    for (const g of groups) {
      $('.face', g).addEventListener('click', () => { const leaf = g.last ?? $('.items button', g); choose(leaf); leaf.focus({ preventScroll: true }); });
      const watch = new ResizeObserver(() => place(g)); // 切換語言後字寬改變時也要重新對位
      for (const e of [g, ...$$('.items button', g)]) watch.observe(e);
    }
  }

  // 說明書的操作動畫：可暫停；系統設定減少動態時先顯示靜止畫面。
  for (const clip of $$('.clip')) {
    const img = $('img', clip), button = $('button', clip), gif = img.getAttribute('src');
    const show = moving => { img.src = moving ? gif : img.dataset.still; button.firstElementChild.textContent = moving ? '暫停' : '播放'; };
    button.hidden = false;
    let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!moving) show(false);
    button.addEventListener('click', () => show(moving = !moving));
  }

  // 效果器視窗放大。
  const zoom = $('#zoom');
  if (zoom) {
    for (const b of $$('.win')) b.addEventListener('click', () => {
      const from = $('img', b), to = $('img', zoom);
      to.src = from.currentSrc || from.src; to.alt = from.alt;
      zoom.showModal();
    });
    zoom.addEventListener('click', e => { if (e.target === zoom) zoom.close(); });
  }

  // 說明書目錄：標出目前章節，窄螢幕預設收合。
  const toc = $('.toc');
  if (toc) {
    const narrow = matchMedia('(max-width: 1000px)');
    const fold = () => { toc.open = !narrow.matches; };
    fold(); narrow.addEventListener('change', fold);
    const links = new Map($$('a', toc).map(a => [a.hash.slice(1), a]));
    const sections = $$('.doc section');
    let queued = false;
    const mark = () => {
      queued = false;
      const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const current = end ? sections.at(-1) : sections.filter(s => s.getBoundingClientRect().top < 140).at(-1) ?? sections[0];
      for (const [id, a] of links) id === current.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    toc.addEventListener('click', e => { if (narrow.matches && e.target.closest('a')) toc.open = false; });
    mark();
  }
})();
