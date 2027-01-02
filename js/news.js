const grid = document.querySelector('#news-grid');
const status = document.querySelector('#news-status');
// 新公告由小歐的後端（apps-script/xiaoou/Code.gs）翻譯；語言檔裡有同一句時優先使用。
const WORDS_URL = 'https://script.google.com/macros/s/AKfycbypRtFg70mKjAA8U-wERw1-3mZkAVRHRZqWe-CSTTXNeQTrL2XMKrN5dUtdQiQK0JCi/exec';
const words = {}; // 語言 → 公告 id → { title, text }
let labels = [];  // 畫面上的標題與內文，切換語言時更新
let items = [], filter = 'all', failures = 0;
const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text != null) e.textContent = text; return e; };
function safeURL(value) { try { const u = new URL(value, location.href); return ['https:', 'http:'].includes(u.protocol) ? u.href : null; } catch { return null; } }
const language = () => document.documentElement.lang.slice(0, 2);
function known(text, lang) { const d = window.SUNER_LANG?.[lang]?.text; return d && Object.hasOwn(d, text) ? d[text] : null; }
function wording(item, part, lang = language()) {
  const text = (item[part] || (part === 'title' ? '森爾官方動態' : '')).trim();
  return lang === 'zh' || !text ? text : known(text, lang) ?? words[lang]?.[item.id]?.[part] ?? text;
}
function label(tag, cls, item, part) {
  // 標題與內文由這裡依語言填入，不經過 lang.js。
  const e = make(tag, cls); e.dataset.ownText = '';
  const fill = () => { const text = wording(item, part); e.textContent = (part === 'title' && item.pinned ? '📌 ' : '') + text; };
  labels.push(fill); fill(); return e;
}
async function speak() {
  const lang = language();
  for (const fill of labels) fill();
  if (lang === 'zh' || words[lang] || !items.some(i => ['title', 'text'].some(p => i[p]?.trim() && known(i[p].trim(), lang) == null))) return;
  words[lang] = {};
  try {
    const out = await (await fetch(WORDS_URL, { method: 'POST', body: JSON.stringify({ mode: 'news', lang }), signal: AbortSignal.timeout(45000) })).json();
    if (out.code === 'ok' && out.items) words[lang] = out.items;
  } catch { /* 翻不到就顯示中文 */ }
  for (const fill of labels) fill();
}
function render() {
  grid.replaceChildren(); labels = [];
  document.querySelector("#x-timeline").hidden = filter === "official";
  grid.hidden = filter === "x";
  status.hidden = filter === "x";
  const visible = items.filter(i => filter === 'all' || i.source === filter);
  status.textContent = (visible.length ? `共 ${visible.length} 則消息` : '目前尚無情報') + (failures ? '（部分資料載入失敗）' : '');
  for (const i of visible) {
    const url = i.url && safeURL(i.url);
    const card = make(url ? 'a' : 'article', 'news-card');
    if (url) { card.href = url; if (i.source === 'x') { card.target = '_blank'; card.rel = 'noopener noreferrer'; } }
    if (i.image && safeURL(i.image)) { const box = make('div','news-img-box'); const img = make('img',''); img.src = safeURL(i.image); img.alt = ''; img.loading = 'lazy'; img.onerror = () => box.remove(); box.append(img); card.append(box); }
    const info = make('div','news-info');
    const date = new Date(i.date);
    info.append(make('div','news-date', (Number.isNaN(+date) ? '' : date.toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei'})) + ' · ' + (i.source === 'x' ? '𝕏 官方動態' : '官方公告')));
    info.append(label('h3','news-title', i, 'title'));
    info.append(label('p','news-desc', i, 'text'));
    if (url) info.append(make('span','news-source',i.source === 'x' ? '前往 𝕏 查看原文 ↗' : '閱讀完整公告 →'));
    card.append(info); grid.append(card);
  }
}
document.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.filter; document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); render(); }));
const API_URL = 'https://script.google.com/macros/s/AKfycbzuqUpyMZJDHezZHdefCrLYl3P_NeI8PvrZaEGFHTlKcxEMEOXNchDpHmxuF0o-z34XIw/exec';
function accept(data) {
  if (!Array.isArray(data)) throw Error('Invalid data');
  items = data.filter(i=>i.source === "official").sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||new Date(b.date)-new Date(a.date));
  failures=0; render(); speak();
}
function load() {
  if (!API_URL.startsWith('https://script.google.com/')) { status.textContent='尚未設定 Google Apps Script API 網址'; return; }
  // JSONP is intentionally restricted to public news; no credentials or private data.
  const script=document.createElement('script');
  let done=false;
  const finish=()=>{done=true; clearTimeout(timer); script.remove();};
  window.SMDNewsReceive=data=>{if(done)return; try{accept(data);finish();}catch{fail();}};
  function fail(){if(done)return;finish();status.textContent='情報暫時無法載入，請稍後重新整理。';}
  const timer=setTimeout(fail,15000);
  script.onerror=fail;
  script.src=API_URL+'?format=jsonp';
  document.head.append(script);
}
load();
new MutationObserver(speak).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
