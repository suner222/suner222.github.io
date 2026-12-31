// 判斷訪客的電腦系統，須在 ../js/lang.js 之前載入。
// 說明書裡的按鍵以 macOS 書寫，Windows 電腦上由 lang.js 在顯示時換成對應的按鍵。
(() => {
  const ua = navigator.userAgent, mac = /Macintosh/.test(ua);
  // iPad 會自稱 Mac，用觸控點數分辨。
  const phone = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || mac && navigator.maxTouchPoints > 1;
  const name = phone ? 'other' : mac ? 'mac' : /Windows/.test(ua) ? 'windows' : 'other';
  document.documentElement.dataset.system = name;
  if (name !== 'windows') return;
  const KEYS = { '⌘': 'Ctrl', '⌥': 'Alt', '⇧': 'Shift', '⌫': 'Backspace' };
  window.SUNER_ADAPT = text => text
    .replace(/<kbd>([⌘⌥⇧⌫])<\/kbd>/g, (_, key) => `<kbd>${KEYS[key]}</kbd>`)
    .replace(/([⌘⌥⇧])\s?(?=[⌘⌥⇧⌫A-Z0-9,])/g, (_, key) => KEYS[key] + '+')
    .replace(/[⌘⌥⇧⌫]/g, key => KEYS[key]);
})();
