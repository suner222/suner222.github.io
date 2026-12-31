// 官網與說明書上的 KiyoVocal 連結：平常連到 suner-kiyovocal.html（封測下載），2027 年 2 月 22 日（台灣時間）起改連 suner-kiyovocal1.html（4 月 9 日開放下載）。
if (Date.now() >= Date.parse('2027-02-22T00:00:00+08:00')) {
  const swap = a => a.setAttribute('href', a.getAttribute('href').replace('suner-kiyovocal.html', 'suner-kiyovocal1.html'));
  document.querySelectorAll('a[href$="suner-kiyovocal.html"]').forEach(swap);
  // 小歐的回答與切換語言後的文字是後來才放入的，點下去時再換。
  for (const type of ['click', 'auxclick', 'contextmenu'])
    document.addEventListener(type, e => { const a = e.target.closest?.('a[href$="suner-kiyovocal.html"]'); if (a) swap(a); }, true);
}
