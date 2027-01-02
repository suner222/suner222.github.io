/* 中英日韓切換。網頁本身是中文；js/lang/ 內的 en、ja、ko 以中文原文對應譯文。
   改了網頁上的中文後，要在三個語言檔同步更新同一句，否則該句會顯示中文。 */
(() => {
  const LANGS = [['zh', '中', '中文', 'zh-Hant'], ['en', 'EN', 'English', 'en'], ['ja', '日', '日本語', 'ja'], ['ko', '한', '한국어', 'ko']];
  // 語言檔的位置；KiyoVocal 的頁面用 data-dict 指向自己的語言檔。
  const dict = document.currentScript.dataset.dict, base = dict ? new URL(dict, location.href).href : document.currentScript.src.replace(/lang\.js.*$/, 'lang/');
  const version = new URL(document.currentScript.src).search;  // 字典沿用 lang.js 的版本碼（見 stamp.py）
  const data = window.SUNER_LANG = {}, root = document.documentElement;
  // 歌詞保留原文；data-own-text 的內容由頁面自己的程式依語言產生。
  const SKIP = 'script, style, noscript, .lang, .twitter-timeline, .lyrics-container, [data-own-text]', ATTRS = ['alt', 'aria-label', 'title'];
  const html = new WeakMap(), attrs = new WeakMap();
  const tidy = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim();
  let lang = 'zh', head;
  try { lang = localStorage.getItem('suner-lang') || 'zh'; } catch {}
  lang = new URLSearchParams(location.search).get('lang') || lang;
  if (!LANGS.some(l => l[0] === lang)) lang = 'zh';

  // KiyoVocal 說明書在 Windows 上把 macOS 的按鍵換成對應的按鍵（kiyovocal/js/system.js）。
  const adapt = window.SUNER_ADAPT ?? (text => text);
  const lookup = key => {
    const d = data[lang];
    if (!d) return null;
    if (Object.hasOwn(d.text, key)) return d.text[key];
    for (const [from, to] of d.pattern) if (from.test(key)) return key.replace(from, to);
    return null;
  };
  function translate(el) {
    if (el.matches(SKIP)) return;
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const own = attrs.get(el) ?? attrs.set(el, {}).get(el);
      own[a] ??= el.getAttribute(a);
      const value = lookup(own[a]) ?? own[a];
      if (value !== el.getAttribute(a)) el.setAttribute(a, value);
    }
    // 直接含有文字的最外層元素為一個翻譯單位。
    if ([...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) {
      if (!html.has(el)) html.set(el, el.innerHTML);
      const source = html.get(el), value = adapt(lookup(tidy(source)) ?? source);
      if (el.innerHTML !== value) el.innerHTML = value;
    } else for (const child of el.children) translate(child);
  }
  // 視窗內容與最新消息由其他程式放入，放入後再翻譯。
  const watch = new MutationObserver(list => {
    const touched = new Set(list.map(m => m.target.nodeType === 1 ? m.target : m.target.parentElement));
    quietly(() => { for (const el of touched) if (el?.isConnected && !el.closest('[data-own-text]')) { html.delete(el); translate(el); } });
  });
  function quietly(work) {
    // 還沒處理的變動先記下，切換語言時才不會放回舊文字。
    for (const { target } of watch.takeRecords()) html.delete(target.nodeType === 1 ? target : target.parentElement);
    watch.disconnect(); work();
    watch.observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  function show() {
    root.lang = LANGS.find(l => l[0] === lang)[3];
    head ??= { title: document.title, about: document.querySelector('meta[name="description"]')?.content };
    document.title = lookup(head.title) ?? head.title;
    if (head.about) document.querySelector('meta[name="description"]').content = lookup(head.about) ?? head.about;
    quietly(() => translate(document.body));
    for (const b of document.querySelectorAll('.lang button')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
    root.classList.remove('lang-wait');
  }
  const load = name => name === 'zh' || data[name] ? Promise.resolve() : new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = base + name + '.js' + version; s.onload = done; s.onerror = fail; document.head.append(s);
  });
  let wanted;
  async function choose(name) {
    wanted = name;
    try { await load(name); } catch { return; }
    if (wanted !== name) return; // 等待譯文時又選了別的語言
    lang = name;
    try { localStorage.setItem('suner-lang', name); } catch {}
    show();
  }
  function build() {
    for (const place of document.querySelectorAll('.lang-slot, .mobile-nav-links')) {
      const box = document.createElement('div');
      box.className = 'lang'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '語言 Language');
      for (const [name, short, full, code] of LANGS) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = short; b.dataset.lang = name; b.lang = code; b.title = full; b.setAttribute('aria-label', full);
        b.addEventListener('click', () => choose(name)); box.append(b);
      }
      place.append(box);
    }
  }
  // 非中文時等譯文就緒再顯示，避免先閃過中文；最多等 1.5 秒。
  const ready = load(lang).catch(() => { lang = 'zh'; });
  if (lang !== 'zh') { root.classList.add('lang-wait'); setTimeout(() => root.classList.remove('lang-wait'), 1500); }
  document.addEventListener('DOMContentLoaded', () => { build(); ready.then(show); });
})();
