// 依電腦系統選出安裝檔。檔案放在 GitHub Releases（單檔超過 100 MB，不能放進網站的資料夾）。
// 開放日期與 Release 標籤寫在各頁的 #get，依訪客所在時區的 0 點開放（日本比台灣早一小時）；時間到之前只顯示日期，不提供連結。
(() => {
  const get = document.querySelector('#get'), pick = document.querySelector('.pick');
  // 下拉選單：點外面、選好或按 Esc 就收起。
  document.addEventListener('click', e => { if (pick?.open && (!pick.contains(e.target) || e.target.closest('a[href]'))) pick.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pick?.open) { pick.open = false; pick.firstElementChild.focus(); } });
  if (!get) return;
  const FROM = `https://github.com/suner222/suner222.github.io/releases/download/${get.dataset.release}/SUNER_KiyoVocal_0.5.2_`;
  const FILES = {
    mac: ['下載 macOS 版', 'macOS_ARM64.pkg'],
    x64: ['下載 Windows 版', 'Windows_x64_Setup.exe'],
    arm: ['下載 Windows 版', 'Windows_ARM64_Setup.exe'],
    intel: ['只支援 Apple 晶片的 Mac'],
    other: ['請用 Mac 或 Windows 電腦下載'],
  };
  async function system() {
    const name = document.documentElement.dataset.system;  // 由 system.js 判斷
    if (name === 'other') return name;
    // 處理器種類只有 Chrome、Edge 等瀏覽器會提供；問不到時 Mac 當作 Apple 晶片、Windows 當作 x64。
    let chip = '';
    try { chip = (await navigator.userAgentData.getHighEntropyValues(['architecture'])).architecture; } catch {}
    if (name === 'mac') return chip === 'x86' ? 'intel' : 'mac';
    return chip === 'arm' || /ARM64/i.test(navigator.userAgent) ? 'arm' : 'x64';
  }
  const open = () => system().then(name => {
    for (const a of document.querySelectorAll('.pick a')) a.href = FROM + FILES[a.dataset.file][1];
    const [label, file] = FILES[name];
    get.firstElementChild.textContent = label;
    if (!file) return;
    get.href = FROM + file; get.removeAttribute('role'); get.removeAttribute('aria-disabled');
  });
  // 時間到就開放；頁面一直開著也會自己變成下載。
  const due = () => Date.now() >= Date.parse(get.dataset.open + 'T00:00:00');
  if (due()) open();
  else { const timer = setInterval(() => { if (due()) { clearInterval(timer); open(); } }, 1000); }
})();
