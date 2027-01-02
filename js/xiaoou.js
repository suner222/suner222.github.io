/* 吉祥物的對話視窗：首頁是小歐（個性取自 Discord 的小歐），KiyoVocal 使用說明書是森斯。兩位共用同一個後端。
   文字用中文寫在這裡，英日韓譯文在 js/lang/，改了中文要同步更新。 */
(() => {
  const opener = document.querySelector('.mascot-open');
  if (!opener) return;
  // 不在網站根目錄的頁面用 data-root 指出根目錄；說明書頁（data-mode="manual"）由森斯負責，只解惑與引導。
  const root = opener.dataset.root || '', manual = opener.dataset.mode === 'manual';

  const NAME = manual ? '森斯' : '小歐';

  // 章節標題先記下中文，連結文字才對得到譯文。
  const chapters = new Map([...document.querySelectorAll('.toc a')].map(a => [a.getAttribute('href'), a.textContent]));

  // 小歐 GPT 後端（apps-script/xiaoou/Code.gs）部署後的 /exec 網址。留空就不顯示輸入框。
  const AI_URL = 'https://script.google.com/macros/s/AKfycbypRtFg70mKjAA8U-wERw1-3mZkAVRHRZqWe-CSTTXNeQTrL2XMKrN5dUtdQiQK0JCi/exec';
  // GPT 只能選頁面代號，連結固定寫在這裡。
  const LINKS = {
    about: '<a href="about.html">認識森爾</a>', history: '<a href="history.html">看歷史概要</a>',
    singers: '<a href="vsinger.html">看看所有歌手</a>', news: '<a href="news.html">看最新公告</a>',
    contact: '<a href="mailto:sunerofficial.222@gmail.com">寄信給森爾</a>',
    kiyovocal: '<a href="kiyovocal/suner-kiyovocal.html">看 KiyoVocal 介紹</a>', manual: '<a href="kiyovocal/KVmanual.html">看使用說明書</a>',
    rules: '<a href="vsinger.html#rules">看完整使用規範</a>', flow: '<a href="flow.html">打開工程轉換器</a>', inst: '<a href="inst.html">去伴奏專區</a>', stories: '<a href="original.html">看故事記載</a>',
    home: '<a href="index.html">去首頁找小歐</a>',
    making: '<a href="https://youtu.be/_RaKnxQegEY" target="_blank" rel="noopener">看歌手製作影片</a>'
  };
  // 問到虛擬歌手怎麼製作時附上影片；KiyoVocal 的用法、歌曲和製作人不算。
  const asksMaking = q => /製作|制作|做出[來来]|怎[麼么]做|如何做|自己做|想做|打造|誕生(的|過程)|(made|make|create|built|build)\b|作り方|作[っらりる]|만들|만드|제작/i.test(q)
    && (/歌手|聲庫|声库|singer|シンガー|가수/i.test(q) || singersIn(q).length > 0) && !/kiyovocal|歌曲|的歌|作品|製作人|誰|\bsongs?\b/i.test(q);
  // 歌手名字與個人頁（英文名就是檔名）。聊到誰就附上誰的頁面。
  const SINGERS = [['柊赫', 'Jonghyeog'], ['懿姍', 'YiShan'], ['程都', 'Chengdu'], ['悠珊', 'Youshan'], ['岳嵐', 'Yuelan'], ['穗蓉', 'Suirong'], ['湛嶠', 'Zhanqiao'], ['雉瑜', 'Zhiyu'], ['星希羽', 'HoshiKiha'], ['星彗羽', 'HoshiHuiha'], ['星丞軒', 'HoshiJoken'], ['星卉芯', 'HoshiHuishin']];
  const singersIn = text => SINGERS.filter(([name, file]) => text.includes(name.replace('星', '')) || text.toLowerCase().includes(file.toLowerCase()));
  // 說明書頁的按鈕：問題、GPT 沒回應時的回答、章節。譯文在 kiyovocal/js/lang/。
  const MANUAL = [
    ['不知道從哪裡開始', '先匯入聲庫，再選歌手 → 按 B 畫音符 → 框選音符按 ⌘E 填歌詞 → 等「合成完成」後按空白鍵播放。一步一步來，森斯會帶你完成。', '#first'],
    ['怎麼匯入聲庫？', '把聲庫的 ZIP 直接拖進視窗，KiyoVocal 會自動辨識引擎。匯入後，從音軌標題列的歌手選單選歌手就可以了。', '#voice'],
    ['怎麼填歌詞？', '框選音符，按 ⌘E 輸入整句再按 Enter，歌詞會逐字填入。想延長前一個音，就在後面的音符填 - 或 +。', '#notes'],
    ['音高和顫音怎麼調？', '按 1 可以直接在音符上畫音高，按 4 在音符內拖曳出顫音的範圍，再拉控制點調整振幅與頻率。', '#pitch'],
    ['聲態和唱法怎麼用？', '點鋼琴捲簾下方的「聲態」或「唱法」，選一個項目後在面板畫曲線。聲態調聲音的質感，唱法決定用什麼心情唱。', '#express'],
    ['沒有歌聲怎麼辦？', '先確認音軌有選歌手、沒有按到靜音（M），再看合成狀態。顯示「合成失敗」時點一下看原因，也可以選「歌手 → 重新合成」。', '#help'],
    ['怎麼匯出歌曲？', '選「檔案 → 匯出音訊…」，可以匯出整個工程或只有人聲，格式有 WAV 和 MP3。', '#io'],
    ['在 DAW 裡怎麼用？', '在 DAW 的樂器軌載入 MINI KiyoVocal。播放位置和速度會跟著 DAW 走；找不到時，請先重新掃描 VST3 外掛。', '#mini']
  ];
  // 以下是 GPT 沒有回答時才用的備用回答。
  const MANUAL_OTHER = '逼逼！森斯只負責 KiyoVocal 的使用問題。森爾和歌手的事，請到<a href="index.html">首頁</a>問小歐！';
  const REPLIES = manual ? {
    private: '逼逼！先停一下。為了保護你，請不要把電話、Email 這類個人資料告訴森斯。',
    care: '謝謝你告訴森斯，但這件事森斯幫不上忙。請馬上找你信任的大人或朋友說。在台灣可以撥 1925 安心專線，24 小時都有人接聽。有立即危險時，請撥打當地的緊急電話。',
    day: '逼逼！今天的回答次數用完了。明天再來找森斯，或點下面的按鈕！',
    you: '逼逼！你今天的提問次數用完了。晚點再來，或點下面的按鈕！',
    busy: '逼逼！現在太多人同時提問，請過一分鐘再問一次！',
    error: '逼逼…森斯連不上線。請稍後再試，或點下面的按鈕。'
  } : {
    other: [
      '咕嚕？這個小歐不會耶 <span>(；ω；)</span> 小歐的腦袋只裝得下森爾和 KiyoVocal！',
      '咕嚕咕嚕…八隻手一起翻資料，還是找不到 <span>(；ω；)</span> 問我森爾或 KiyoVocal 的事吧！',
      '這題超出小歐的星球了 <span>(・∀・)</span> 換個森爾或 KiyoVocal 的問題，小歐馬上回答！'
    ],
    private: '咕、咕嚕？！等一下！為了保護你，請不要把電話、Email 這類個人資料告訴小歐 <span>(；ω；)</span>',
    unsafe: '咕嚕，這個小歐不能聊。換個森爾或 KiyoVocal 的問題吧 🐙',
    care: '謝謝你告訴小歐，但這件事小歐幫不上忙。請馬上找你信任的大人或朋友說。在台灣可以撥 1925 安心專線，24 小時都有人接聽。有立即危險時，請撥打當地的緊急電話。',
    day: '小歐今天回答太多問題，累到軟趴趴了 <span>(；ω；)</span> 明天再來找我，或點下面的按鈕！',
    you: '你今天問了好多問題！小歐要泡一下水休息，晚點再聊 <span>(・∀・)</span>',
    busy: '好多人同時找小歐，八隻手都不夠用了 <span>(；ω；)</span> 請過一分鐘再問一次！',
    making: '虛擬歌手是怎麼做出來的？看這支影片就知道囉 <span>(≧▽≦)</span> <a href="https://youtu.be/_RaKnxQegEY" target="_blank" rel="noopener">看歌手製作影片</a>',
    error: '咕嚕…小歐跟外太空的訊號斷了 <span>(；ω；)</span> 請稍後再試，或點下面的按鈕。'
  };
  const ANSWERS = [
    ['你是誰？', '咕嚕咕嚕！我是小歐，從外太空掉下來的章魚，現在是森爾的助理 <span>(≧▽≦)</span> 小歐沒爸爸喔！還有最重要的一件事：我、不、是、海、鮮！🐙'],
    ['森爾介紹', '小歐來帶路，跟好我的觸手！<span>(≧▽≦)</span> 森爾想讓每位虛擬歌手都有自己的聲音、個性和故事。2023 年從「自由之光音樂社」出發，後來叫「星樂之夢」，2027 年 2 月 22 日起正式叫森爾 🌟 <a href="about.html">認識森爾</a> <a href="history.html">看歷史概要</a>', 'about', 'history'],
    ['有哪些歌手？', '一共 12 位！小歐只有八隻手，數到一半就不夠用了 <span>(；ω；)</span><br><strong>StreetEchoes</strong>：柊赫、懿姍、程都、悠珊<br><strong>森嶼之聲</strong>：岳嵐、穗蓉、湛嶠、雉瑜<br><strong>星幻之城 × StarLeo</strong>：星希羽、星彗羽、星丞軒、星卉芯<br><a href="vsinger.html">看看所有歌手</a>', 'singers'],
    ['KiyoVocal 介紹', '寫旋律、調聲、伴奏、混音，一個視窗全部搞定，小歐八隻手終於可以休息了 <span>(≧▽≦)</span> 支援 DiffSinger、UTAU、DeepVocal 聲庫，有 KV AI 幫忙安排唱法，還有 12 款 KiyoFX 效果器。2027 年 4 月 9 日開放下載！ <a href="kiyovocal/suner-kiyovocal.html">看 KiyoVocal 介紹</a> <a href="kiyovocal/KVmanual.html">看使用說明書</a>', 'kiyovocal', 'manual'],
    ['可以二創嗎？', '可以可以！小歐舉八隻手歡迎 <span>(≧▽≦)</span> 記得寫上角色名字。但是不能用 AI 生成角色圖片，也不能拿歌手的聲音訓練 AI，不然小歐會噴墨喔！發表前先看<a href="vsinger.html">歌手資訊頁裡的使用規範</a> 🐙', 'rules'],
    ['怎麼聯絡森爾？', '寫信過來就可以了，小歐用八隻手幫你接住 <span>(≧▽≦)</span> 想加入我們也可以寫信喔！ <a href="mailto:sunerofficial.222@gmail.com">寄信給森爾</a>', 'contact']
  ];
  const FACE = /([(（][^()（）\w\u4e00-\u9fff]{2,9}[)）])/; // 顏文字不斷行
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pick = n => Math.random() * n | 0;
  // 不重複地輪流抽，全部抽過才重新洗牌。
  const deck = list => { let left = []; return () => { if (!left.length) left = [...list]; return left.splice(pick(left.length), 1)[0]; }; };
  const nextOther = deck(REPLIES.other);
  const make = (tag, cls, content) => { const e = document.createElement(tag); if (cls) e.className = cls; if (content != null) e.innerHTML = content; if (root) for (const a of e.querySelectorAll('a[href]')) if (!/^(\w+:|#)/.test(a.getAttribute('href'))) a.setAttribute('href', root + a.getAttribute('href')); return e; };
  const button = (cls, content, act) => { const b = make('button', cls, content); b.type = 'button'; b.addEventListener('click', act); return b; };

  let panel, log, chips, form, turns = [], invited = false, busy = false;

  // 捲到最新訊息；訊息比視窗高時，停在它的開頭。
  function scroll(line = log.lastElementChild) { log.scrollTo({ top: Math.min(log.scrollHeight, line.offsetTop - log.offsetTop - 12), behavior: calm.matches ? 'auto' : 'smooth' }); }
  function say(content, who = 'ou') {
    const line = make('div', 'ou-line ou-from-' + who); line.append(make('p', '', content));
    log.append(line); scroll(); return line;
  }
  // 訪客與 GPT 的文字一律當純文字放入。
  // 文字另外包一層，後面的連結才會各自翻譯。
  function sayText(text, who) { const line = say('<span class="ou-text"></span>', who); line.querySelector('.ou-text').append(...text.split(FACE).map((part, i) => { if (i % 2 === 0) return part; const face = make('span'); face.textContent = part; return face; })); scroll(); return line; }
  function visitor() {
    const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    try { const id = localStorage.getItem('suner-ou-id') || fresh(); localStorage.setItem('suner-ou-id', id); return id; } catch { return fresh(); }
  }
  // 說明書頁連到章節，標題取自目錄；其他頁連到說明書的那一章。
  function pageLink(page, section) {
    const hash = page[0] === '#' ? page : page === 'manual' && /^(?!none$)[a-z]+$/.test(section || '') ? '#' + section : '';
    if (!manual) return hash ? `<a href="kiyovocal/KVmanual.html${hash}">去說明書找森斯</a>` : LINKS[page];
    const title = chapters.get(hash);
    return title ? `<a href="${hash}">帶我去「${title}」</a>` : ['contact', 'kiyovocal', 'flow', 'inst', 'rules', 'home'].includes(page) ? LINKS[page] : '';
  }
  // 最近幾輪對話一起送給 GPT，才接得上話，也不會重複說過的句子。只留在這個分頁，重新整理就消失。
  const remember = (q, a) => { turns = [...turns, { q, a: a.slice(0, 300) }].slice(-4); };
  // backup：按鈕事先寫好的回答，GPT 沒有回答時使用。pages：按鈕固定附上的連結。
  async function ask(q, backup, pages) {
    if (busy) return;
    sayText(q, 'me');
    const making = !backup && !manual && asksMaking(q);
    busy = true; panel.classList.add('ou-busy');
    const wait = say(`<span class="ou-dots" role="img" aria-label="${NAME}正在想…"><i></i><i></i><i></i></span>`), stop = new AbortController(), timer = setTimeout(() => stop.abort(), backup ? 20000 : 40000);
    let out = { code: 'error' };
    try {
      // 用純文字送出，Apps Script 才不會被瀏覽器的預檢擋下。
      const res = await fetch(AI_URL, { method: 'POST', body: JSON.stringify({ q, before: turns.slice(-2).map(t => t.q), turns, id: visitor(), lang: document.documentElement.lang.slice(0, 2), mode: manual ? 'manual' : 'home' }), signal: stop.signal });
      out = await res.json();
    } catch { /* 改用寫好的回答，或顯示連不上線 */ }
    clearTimeout(timer); wait.remove(); busy = false; panel.classList.remove('ou-busy');
    if (out.code === 'ok' && out.answer) {
      remember(q, out.answer);
      const line = sayText(out.answer, 'ou');
      // 先看問題問到誰，問題沒提到名字再看回答；一次提到太多位就只給歌手總頁。
      let who = pages || manual ? [] : singersIn(q);
      if (making && !['rules', 'inst', 'contact'].includes(out.page)) out.page = 'making';
      if (!pages && !manual && !who.length) who = singersIn(out.answer);
      // 一次提到太多位，或在談規範時，不附個人頁。
      if (who.length > 4 || ['rules', 'inst'].includes(out.page)) who = [];
      const links = who.map(([name, file]) => `<a href="${file}.html">認識${name}</a>`);
      for (const page of pages || [out.page]) { const link = pageLink(page || 'none', out.section); if (link && !(who.length && page === 'singers')) links.push(link); }
      for (const link of links) line.firstChild.append(' ', make('span', '', link));
      if (who.length && !invited) { invited = true; say(`要不要也去看看其他歌手？大家都在等你喔 <span>(・∀・)</span> ${LINKS.singers}`); }
      scroll(line);
    } else if (backup) { const line = say(manual ? `<span class="ou-text">${backup}</span>` : backup); if (manual) line.firstChild.append(' ', make('span', '', pageLink(pages[0]))); scroll(line); }
    else if (making && !/^(private|unsafe|care)$/.test(out.code)) say(REPLIES.making);
    else if (out.code === 'other' && out.answer) {
      // 範圍外的問題也由 GPT 用自己的話婉拒。
      remember(q, out.answer);
      const line = sayText(out.answer, 'ou'), link = pageLink(out.page || 'none');
      if (link) line.firstChild.append(' ', make('span', '', link));
      scroll(line);
    } else { say(manual && /^(other|unsafe)$/.test(out.code) ? MANUAL_OTHER : out.code === 'other' ? nextOther() : REPLIES[out.code] || REPLIES.error); if (out.code === 'error' || out.code === 'busy') form.q.value ||= q; }
  }

  function build() {
    panel = make('section', 'ou-panel', `
      <div class="ou-head"><img src="${root}kiyovocal/img/${manual ? 'sensi' : 'xiaoou'}.webp" alt="" width="46" height="46"><div><h2 id="ouName">${NAME}</h2><p>${manual ? 'KiyoVocal 說明書小幫手' : '森爾的外星章魚助理'}</p></div></div>
      <div class="ou-log" role="log" tabindex="0" aria-labelledby="ouName"></div>
      <div class="ou-chips"></div>
      <form class="ou-ask"${AI_URL ? '' : ' hidden'}><input name="q" type="text" maxlength="200" autocomplete="off" enterkeyhint="send" aria-label="輸入問題" aria-describedby="ouNote"><button type="submit" aria-label="送出"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/></svg></button><p id="ouNote">由 GPT 回答，可能會說錯。請不要輸入個人資料。</p></form>`);
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'ouName'); panel.hidden = true;
    log = panel.querySelector('.ou-log'); chips = panel.querySelector('.ou-chips');
    form = panel.querySelector('.ou-ask'); form.addEventListener('submit', e => { e.preventDefault(); const q = form.q.value.trim(); if (q && !busy) { form.q.value = ''; ask(q); } });
    const close = button('ou-close', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', shut);
    close.setAttribute('aria-label', '關閉' + NAME); panel.querySelector('.ou-head').append(close);
    for (const [q, a, ...pages] of manual ? MANUAL : ANSWERS) chips.append(button('ou-chip', q, e => ask(e.currentTarget.textContent, a, pages)));
    panel.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    // 手機上視窗會蓋住內容，跳到章節時先關閉。
    panel.addEventListener('click', e => { if (e.target.closest('a[href^="#"]') && innerWidth <= 560) shut(); });
    document.body.append(panel);
    // 訊息只彈一次，重新打開視窗時不再重播；第一則等視窗打開後才出現。
    log.addEventListener('animationend', e => { if (e.animationName === 'ou-pop') e.target.style.animation = 'none'; });
    const hello = say(manual ? '逼逼！我是森斯，負責 KiyoVocal 的使用問題。哪裡卡住了？問我，我會幫你解答，再帶你去說明書的那一章。' : AI_URL ? '嗨嗨！我是小歐 🐙 森爾的事都可以問我 <span>(・∀・)</span> 點按鈕或自己打字都可以！KiyoVocal 的操作問題，請找說明書裡的森斯！' : '嗨嗨！我是小歐 🐙 想問什麼？點下面的按鈕，我來回答你 <span>(・∀・)</span>');
    hello.firstChild.style.animationDelay = '.24s';
  }
  // 視窗從吉祥物身上彈出，關閉時縮回去。動畫中途改變主意，會從當下的形狀接著走。
  let motion, hop;
  function move(showing, done) {
    const midway = motion?.playState === 'running', now = getComputedStyle(panel), from = { transform: now.transform, opacity: now.opacity };
    const fill = showing ? 'none' : 'forwards'; // 關閉後停在縮小的樣子，隱藏前不會閃一下
    motion?.cancel(); hop?.cancel();
    if (!midway) {
      const ou = opener.querySelector('img').getBoundingClientRect(), box = panel.getBoundingClientRect();
      panel.style.transformOrigin = `${ou.left + ou.width / 2 - box.left}px ${ou.top + ou.height / 2 - box.top}px`;
    }
    if (calm.matches) motion = panel.animate([{ opacity: midway ? from.opacity : showing ? 0 : 1 }, { opacity: showing ? 1 : 0 }], { duration: 120, fill });
    else if (showing) {
      motion = panel.animate([
        { ...(midway ? from : { transform: 'scale(.1, .06)', opacity: 0 }), easing: 'cubic-bezier(.2, .7, .3, 1)' },
        { opacity: 1, offset: .24 },
        { transform: 'scale(1.015, 1.025)', offset: .52, easing: 'ease-in-out' },
        { transform: 'scale(.996, .99)', offset: .76, easing: 'ease-in-out' },
        { transform: 'none', opacity: 1 }
      ], 480);
      hop = opener.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.12, .8)', opacity: 0 }], { duration: 140, easing: 'ease-in' });
    } else {
      motion = panel.animate([
        { ...(midway ? from : { transform: 'none', opacity: 1 }), easing: 'ease-out' },
        ...(midway ? [] : [{ transform: 'scale(1.012, .985)', offset: .22, easing: 'cubic-bezier(.5, 0, .8, .5)' }]),
        { opacity: 1, offset: .7 },
        { transform: 'scale(.1, .06)', opacity: 0 }
      ], { duration: 300, fill });
      hop = opener.animate([
        { transform: 'scale(.5, .4)', opacity: 0, easing: 'cubic-bezier(.2, .7, .3, 1)' },
        { transform: 'scale(.95, 1.1)', opacity: 1, offset: .45, easing: 'ease-in-out' },
        { transform: 'scale(1.05, .95)', offset: .72, easing: 'ease-in-out' },
        { transform: 'none', opacity: 1 }
      ], { duration: 460, delay: 190, fill: 'backwards' });
    }
    motion.onfinish = done;
  }
  function open() {
    if (!panel) build();
    panel.hidden = panel.inert = false; move(true);
    document.documentElement.classList.add('ou-open'); opener.setAttribute('aria-expanded', 'true');
    chips.querySelector('button').focus({ preventScroll: true });
  }
  function shut() {
    if (panel.inert) return;
    panel.inert = true; move(false, () => { panel.hidden = true; });
    document.documentElement.classList.remove('ou-open'); opener.setAttribute('aria-expanded', 'false'); opener.focus({ preventScroll: true });
  }
  opener.addEventListener('click', open);
})();
