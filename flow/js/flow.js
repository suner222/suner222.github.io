/* 工程轉換器：由 flow-core/ 建置，請勿直接修改。© 2027 森爾 SUNER */
(() => {
"use strict";
const modules = {
"src/ui/app.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
const messages_1 = require("src/ui/messages.ts");
require("src/ui/page.ts");
const NAMES = { kvp: 'KVP', ust: 'UST', ustx: 'USTX', mid: 'MIDI', musicxml: 'MusicXML', ufdata: 'UFDATA', svp: 'SVP', s5p: 'S5P', vsq: 'VSQ', vsqx: 'VSQX', vpr: 'VPR', dv: 'DV', ccs: 'CCS', tssln: 'TSSLN', ppsf: 'PPSF', acep: 'ACEP' };
const LIMIT = 32 * 1048576, VPR_LIMIT = 256 * 1048576, PATIENCE = 30_000;
const $ = (s) => document.querySelector(s);
const make = (tag, name = '', content = '') => { const e = document.createElement(tag); if (name)
    e.className = name; if (content)
    e.textContent = content; return e; };
const work = $('.work'), input = $('#flow-file'), fail = $('.fail'), status = $('.status'), opened = [...document.querySelectorAll('.opened')], facts = $('.facts'), tracks = $('.track-list'), readNotes = $('.read-notes');
const encoding = $('#flow-encoding'), encodingRow = $('.encoding'), go = $('.go'), result = $('.result'), pick = $('.pick'), sample = $('.sample');
const targets = [...document.querySelectorAll('input[name="target"]')];
let worker = null, serial = 0, file = null, info = null, notes = [], failure = null;
let output = null, outputUrl = '', busy = '', cancel = null;
let crowded = false;
function start() {
    const url = URL.createObjectURL(new Blob([`(${window.SUNER_FLOW_CORE})()`], { type: 'text/javascript' }));
    const w = new Worker(url);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return w;
}
function stop() { cancel?.(); cancel = null; worker?.terminate(); worker = null; }
function ask(message) {
    const id = ++serial;
    return new Promise((done, reject) => {
        let w;
        try {
            w = worker ??= start();
        }
        catch {
            reject({ code: 'browser.old', args: {} });
            return;
        }
        const timer = setTimeout(() => { stop(); reject({ code: 'time.out', args: {} }); }, PATIENCE), end = () => { clearTimeout(timer); cancel = null; };
        cancel = () => { end(); reject(null); };
        w.onmessage = e => { if (e.data.id !== id)
            return; end(); if (e.data.ok)
            done(e.data.result);
        else
            reject(e.data.error); };
        w.onerror = e => { e.preventDefault(); stop(); end(); reject({ code: 'file.broken', args: {} }); };
        w.postMessage(message instanceof Object ? { ...message, id } : message);
    });
}
async function choose(files) {
    if (!files?.length)
        return;
    if (files.length > 1)
        return show({ code: 'file.one', args: {} });
    const [chosen] = files;
    stop();
    reset();
    file = null;
    encoding.value = '';
    const limit = /\.vpr$/i.test(chosen.name) ? VPR_LIMIT : LIMIT;
    if (chosen.size > limit)
        return show({ code: 'file.tooLarge', args: { limit: limit / 1048576 } });
    let bytes;
    try {
        bytes = new Uint8Array(await chosen.arrayBuffer());
    }
    catch {
        return show({ code: 'file.broken', args: {} });
    }
    file = { name: chosen.name, bytes };
    await read();
}
function reset() { info = null; crowded = false; notes = []; failure = null; forget(); }
function forget() { if (outputUrl)
    URL.revokeObjectURL(outputUrl); output = null; outputUrl = ''; }
function show(problem) { failure = problem; busy = ''; draw(); }
async function read() {
    if (!file)
        return;
    stop();
    reset();
    busy = 'reading';
    draw();
    try {
        const project = await ask({ type: 'open', bytes: file.bytes, name: file.name, options: { encoding: encoding.value || undefined } });
        info = project.info;
        notes = project.messages;
        busy = '';
        drawTracks();
        if (targets.find(t => t.checked)?.value === info.format || !targets.some(t => t.checked))
            (targets.find(t => !t.disabled && t.value === (info.format === 'kvp' ? 'ust' : 'kvp')) ?? targets.find(t => !t.disabled && t.value !== info.format)).checked = true;
        draw();
        $('.project-name').focus({ preventScroll: true });
    }
    catch (e) {
        if (e)
            show(e);
    }
}
const target = () => targets.find(t => t.checked)?.value;
const picking = () => target() === 'ust' || crowded && target() === 'kvp';
const checked = () => [...tracks.querySelectorAll('input')].flatMap((c, i) => c.checked ? [i] : []);
const selected = () => picking() ? checked() : info.tracks.map((_, i) => i);
async function convert() {
    if (!info || busy)
        return;
    forget();
    failure = null;
    busy = 'converting';
    draw();
    try {
        output = await ask({ type: 'convert', target: target(), tracks: selected(), options: { ustEncoding: $('#flow-ust').value, midiBend: $('#flow-bend').checked } });
        outputUrl = URL.createObjectURL(new Blob([output.bytes], { type: output.mime }));
        busy = '';
        draw();
        result.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    catch (e) {
        if (!e)
            return;
        const problem = e, keep = checked(), full = problem.code === 'kvp.tracks' || crowded;
        if (!worker) {
            await read();
            tracks.querySelectorAll('input').forEach((c, i) => { c.checked = keep.includes(i); });
        }
        crowded = full;
        show(problem);
    }
}
const pitchName = (key) => ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][key % 12] + (Math.floor(key / 12) - 1);
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function list(title, messages, kind) {
    const box = make('div', `report ${kind}`), ul = make('ul');
    box.append(make('h4', '', title), ul);
    for (const m of messages)
        ul.append(make('li', '', (0, messages_1.text)(m.code, m.args)));
    return box;
}
function reports(place, messages, title = 'ui.lost') {
    const isLost = (m) => m.level === 'warn' || m.code.startsWith('lost.'), lost = messages.filter(isLost), other = messages.filter(m => !isLost(m));
    if (lost.length)
        place.append(list((0, messages_1.text)(title), lost, 'lost'));
    if (other.length)
        place.append(list((0, messages_1.text)('ui.notes'), other, 'other'));
}
function drawTracks() {
    tracks.replaceChildren(...info.tracks.map((t, i) => {
        const li = make('li'), label = make('label'), box = make('input'), words = make('span', 'words-preview', t.lyrics);
        box.type = 'checkbox';
        box.checked = true;
        box.value = String(i);
        label.append(box, make('strong', '', t.name), make('span', 'count'), words);
        li.append(label);
        return li;
    }));
}
function draw() {
    work.classList.toggle('has-project', !!info);
    work.setAttribute('aria-busy', String(!!busy));
    status.textContent = busy ? (0, messages_1.text)(`ui.${busy}`) : '';
    fail.hidden = !failure;
    fail.textContent = failure ? (0, messages_1.text)(failure.code, failure.args) : '';
    const textual = info ? ['ust', 'mid', 'vsq'].includes(info.format) : !!failure?.code.startsWith('text.');
    encodingRow.hidden = !textual;
    sample.textContent = info?.tracks.find(t => t.lyrics)?.lyrics ?? '';
    for (const part of opened) {
        part.hidden = !info;
        part.inert = !!busy;
    }
    readNotes.replaceChildren();
    result.hidden = !output;
    result.replaceChildren();
    if (!info)
        return;
    $('.project-name').textContent = info.name;
    const rows = [
        ['ui.format', `${NAMES[info.format]} ${info.version}`.trim()], ['ui.tempo', `${Math.round(info.bpm * 100) / 100} BPM`, info.tempos], ['ui.meter', info.meter, info.meters],
        ['ui.length', clock(info.seconds)], ['ui.noteCount', String(info.notes)],
    ];
    facts.replaceChildren(...rows.map(([name, value, count = 1]) => {
        const box = make('div'), dd = make('dd', '', value);
        if (count > 1)
            dd.append(make('small', '', (0, messages_1.text)('ui.changes', { count: count - 1 })));
        box.append(make('dt', '', (0, messages_1.text)(name)), dd);
        return box;
    }));
    $('.tracks-title').textContent = (0, messages_1.text)('ui.tracks');
    tracks.querySelectorAll('.count').forEach((e, i) => { const t = info.tracks[i]; e.textContent = `${(0, messages_1.text)('ui.trackNotes', { count: t.notes })}・${t.low === t.high ? pitchName(t.low) : `${pitchName(t.low)}–${pitchName(t.high)}`}`; });
    reports(readNotes, notes, 'ui.attention');
    const to = target();
    pick.hidden = !picking();
    for (const row of document.querySelectorAll('[data-for]'))
        row.hidden = row.dataset.for !== to;
    go.textContent = (0, messages_1.text)('ui.convert', { name: NAMES[to] });
    go.disabled = !!busy || !selected().length;
    if (!output)
        return;
    const save = make('a', 'contact-btn save', (0, messages_1.text)('ui.download', { name: output.name }));
    save.href = outputUrl;
    save.download = output.name;
    result.append(make('h3', '', (0, messages_1.text)('ui.done')), make('p', 'checked', (0, messages_1.text)('ui.checked')));
    if (!output.messages.some(m => m.level === 'warn') && !output.messages.some(m => m.code.startsWith('lost.')))
        result.append(make('p', 'checked', (0, messages_1.text)('ui.allKept')));
    reports(result, output.messages);
    result.append(save);
}
function changed() { forget(); failure = null; draw(); }
input.addEventListener('change', () => { void choose(input.files); input.value = ''; });
encoding.addEventListener('change', () => void read());
for (const part of opened)
    part.addEventListener('change', changed);
go.addEventListener('click', () => void convert());
$('.again').addEventListener('click', () => input.click());
$('.shut').addEventListener('click', () => { stop(); reset(); file = null; busy = ''; encoding.value = ''; draw(); input.focus({ preventScroll: true }); work.scrollIntoView({ block: 'nearest' }); });
let depth = 0;
const hasFile = (e) => !!e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (hasFile(e)) {
    depth++;
    work.classList.add('over');
} });
addEventListener('dragleave', e => { if (hasFile(e) && --depth <= 0) {
    depth = 0;
    work.classList.remove('over');
} });
addEventListener('dragover', e => { if (hasFile(e)) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
} });
addEventListener('drop', e => { if (!hasFile(e))
    return; e.preventDefault(); depth = 0; work.classList.remove('over'); work.scrollIntoView({ block: 'nearest' }); void choose(e.dataTransfer?.files); });
new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['lang'] });
draw();
},
"src/ui/messages.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.known = exports.TEXT = void 0;
exports.text = text;
const ORDER = ['zh-Hant', 'en', 'ja', 'ko'];
const BROKEN = { 'kvp.broken': 'KVP', 'ust.broken': 'UST', 'ustx.broken': 'USTX', 'yaml.broken': 'USTX', 'mid.broken': 'MIDI', 'musicxml.broken': 'MusicXML', 'xml.broken': 'MusicXML', 'ufdata.broken': 'UFDATA', 'svp.broken': 'SVP', 's5p.broken': 'S5P', 'vsq.broken': 'VSQ', 'vsqx.broken': 'VSQX', 'vpr.broken': 'VPR', 'dv.broken': 'DV', 'ccs.broken': 'CCS', 'tssln.broken': 'TSSLN', 'ppsf.broken': 'PPSF', 'acep.broken': 'ACEP', 'json.broken': 'JSON' };
exports.TEXT = {
    'ui.reading': ['正在讀取…', 'Reading…', '読み込み中…', '읽는 중…'],
    'ui.converting': ['正在轉換並檢查…', 'Converting and checking…', '変換して確認中…', '변환하고 확인하는 중…'],
    'ui.convert': ['轉換成 {name}', 'Convert to {name}', '{name} に変換', '{name}(으)로 변환'],
    'ui.download': ['下載 {name}', 'Download {name}', '{name} をダウンロード', '{name} 다운로드'],
    'ui.done': ['轉換完成', 'Conversion complete', '変換が完了しました', '변환 완료'],
    'ui.checked': ['已重新讀回這個檔案，音符與歌詞都和轉換內容一致。', 'The new file was read back, and its notes and lyrics match the converted content.', '作成したファイルを読み直し、音符と歌詞が変換内容と一致することを確認しました。', '만든 파일을 다시 읽어 음표와 가사가 변환 내용과 일치하는지 확인했습니다.'],
    'ui.lost': ['以下內容無法完整保留', 'Not fully kept', '完全には保持できない内容', '완전히 유지할 수 없는 내용'],
    'ui.attention': ['請留意', 'Please note', 'ご確認ください', '확인하세요'],
    'ui.notes': ['補充說明', 'Notes', '補足', '참고'],
    'ui.allKept': ['這次轉換沒有遺失任何內容。', 'Nothing was lost in this conversion.', 'この変換で失われた内容はありません。', '이번 변환에서 손실된 내용이 없습니다.'],
    'ui.format': ['格式', 'Format', '形式', '형식'],
    'ui.tempo': ['速度', 'Tempo', 'テンポ', '템포'],
    'ui.meter': ['拍號', 'Time signature', '拍子', '박자표'],
    'ui.length': ['長度', 'Length', '長さ', '길이'],
    'ui.noteCount': ['音符', 'Notes', '音符', '음표'],
    'ui.changes': ['另有 {count} 次變化', 'Changes: {count}', '変化 {count} 回', '변화 {count}회'],
    'ui.tracks': ['要轉換的音軌', 'Tracks to convert', '変換するトラック', '변환할 트랙'],
    'ui.trackNotes': ['{count} 個音符', 'Notes: {count}', '音符 {count} 個', '음표 {count}개'],
    'time.out': ['處理時間過長，已經停止。請確認檔案內容後再試一次。', 'This took too long and was stopped. Check the file and try again.', '時間がかかりすぎたため停止しました。ファイルを確認してもう一度お試しください。', '처리 시간이 너무 길어 중지했습니다. 파일을 확인한 뒤 다시 시도하세요.'],
    'file.one': ['一次請放一個檔案。', 'Please add one file at a time.', 'ファイルは 1 つずつ入れてください。', '파일은 한 번에 하나씩 넣어 주세요.'],
    'browser.old': ['這個瀏覽器無法使用工程轉換器，請更新瀏覽器。', 'The Project Converter does not work in this browser. Please update it.', 'このブラウザーではプロジェクト変換を使用できません。ブラウザーを更新してください。', '이 브라우저에서는 프로젝트 변환기를 사용할 수 없습니다. 브라우저를 업데이트하세요.'],
    'broken': ['這個 {name} 檔案不完整或已損壞，無法讀取。', 'This {name} file is incomplete or damaged and cannot be read.', 'この {name} ファイルは不完全か破損しているため、読み込めません。', '이 {name} 파일은 불완전하거나 손상되어 읽을 수 없습니다.'],
    'file.broken': ['檔案不完整或已損壞，無法讀取。', 'The file is incomplete or damaged and cannot be read.', 'ファイルが不完全か破損しているため、読み込めません。', '파일이 불완전하거나 손상되어 읽을 수 없습니다.'],
    'file.empty': ['這是空的檔案。', 'This file is empty.', 'このファイルは空です。', '빈 파일입니다.'],
    'file.tooLarge': ['檔案超過 {limit} MB，無法讀取。', 'The file is larger than {limit} MB and cannot be read.', 'ファイルが {limit} MB を超えているため、読み込めません。', '파일이 {limit}MB를 넘어 읽을 수 없습니다.'],
    'file.tooComplex': ['檔案的內容超出可以安全處理的範圍，已停止讀取。', 'The file contains more than can be processed safely, so reading was stopped.', 'ファイルの内容が安全に処理できる範囲を超えているため、読み込みを停止しました。', '파일 내용이 안전하게 처리할 수 있는 범위를 넘어 읽기를 중지했습니다.'],
    'file.zipped': ['UST 每個檔案只能放一軌，共 {count} 個檔案，已放進一個 ZIP。', 'A UST file holds one track, so {count} files were put in one ZIP.', 'UST は 1 ファイルに 1 トラックのため、{count} 個のファイルを 1 つの ZIP にまとめました。', 'UST는 파일 하나에 트랙 하나만 담으므로 파일 {count}개를 ZIP 하나로 묶었습니다.'],
    'format.planned': ['{name} 尚未開放，目前還不能轉換。', '{name} is not available yet.', '{name} はまだ対応していません。', '{name}은(는) 아직 지원하지 않습니다.'],
    'format.zip': ['請先解開 ZIP，再放入裡面的工程檔。', 'Unzip the file first, then add the project inside it.', 'ZIP を展開してから、中のプロジェクトファイルを入れてください。', 'ZIP 압축을 푼 다음 안에 있는 프로젝트 파일을 넣어 주세요.'],
    'format.mismatch': ['副檔名是 {name}，但內容不是 {name}，可能已損壞或改過檔名。', 'The file is named {name}, but its content is not {name}. It may be damaged or renamed.', '拡張子は {name} ですが、内容が {name} ではありません。破損しているか、名前が変更されている可能性があります。', '확장자는 {name}이지만 내용은 {name}이(가) 아닙니다. 손상되었거나 이름이 바뀌었을 수 있습니다.'],
    'format.unknown': ['無法辨識這個檔案。', 'This file was not recognised.', 'このファイルを認識できません。', '이 파일을 인식할 수 없습니다.'],
    'convert.failed': ['轉換失敗，沒有產生檔案。', 'The conversion failed and no file was made.', '変換に失敗しました。ファイルは作成されていません。', '변환에 실패하여 파일을 만들지 않았습니다.'],
    'check.failed': ['轉換後的檢查沒有通過，所以不提供下載。', 'The new file did not pass the check, so it is not offered for download.', '変換後の確認で一致しなかったため、ダウンロードできません。', '변환 후 확인을 통과하지 못해 다운로드를 제공하지 않습니다.'],
    'zip.broken': ['壓縮內容已損壞，無法讀取。', 'The compressed content is damaged and cannot be read.', '圧縮された内容が破損しているため、読み込めません。', '압축된 내용이 손상되어 읽을 수 없습니다.'],
    'zip.tooLarge': ['解壓縮後的內容過大，已停止讀取。', 'The unpacked content is too large, so reading was stopped.', '展開後のサイズが大きすぎるため、読み込みを停止しました。', '압축을 푼 내용이 너무 커서 읽기를 중지했습니다.'],
    'zip.encrypted': ['這個檔案有密碼保護，工程轉換器不會解除保護。', 'This file is password protected. The Project Converter does not remove protection.', 'このファイルはパスワードで保護されています。プロジェクト変換は保護を解除しません。', '이 파일은 암호로 보호되어 있습니다. 프로젝트 변환기는 보호를 해제하지 않습니다.'],
    'zip.method': ['不支援這個檔案的壓縮方式。', 'The compression method in this file is not supported.', 'このファイルの圧縮方式には対応していません。', '이 파일의 압축 방식은 지원하지 않습니다.'],
    'xml.dtd': ['檔案內含自訂的 XML 實體，為了安全不予讀取。', 'The file defines its own XML entities and was not read for safety.', 'ファイルに独自の XML 実体が含まれているため、安全のため読み込みません。', '파일에 사용자 정의 XML 엔터티가 있어 안전을 위해 읽지 않습니다.'],
    'yaml.unsupported': ['檔案使用了不支援的寫法（第 {line} 行）。', 'The file uses syntax that is not supported (line {line}).', 'ファイルに対応していない書き方があります（{line} 行目）。', '파일에 지원하지 않는 표기가 있습니다({line}번째 줄).'],
    'mxl.noScore': ['壓縮檔裡找不到樂譜。', 'No score was found in the compressed file.', '圧縮ファイルの中に楽譜が見つかりません。', '압축 파일 안에서 악보를 찾을 수 없습니다.'],
    'text.guessed': ['文字編碼判斷為 {name}。如果歌詞或音軌名稱是亂碼，請在下方改選。', 'The text encoding looks like {name}. If lyrics or track names are garbled, choose another one below.', '文字コードを {name} と判断しました。歌詞やトラック名が文字化けしている場合は、下で選び直してください。', '문자 인코딩을 {name}(으)로 판단했습니다. 가사나 트랙 이름이 깨져 보이면 아래에서 다시 선택하세요.'],
    'text.unknownEncoding': ['檔案標示的文字編碼「{name}」無法使用，請在下方選擇。', 'The file names a text encoding that cannot be used ({name}). Choose one below.', 'ファイルに指定された文字コード「{name}」は使用できません。下で選んでください。', '파일에 표시된 문자 인코딩 “{name}”을(를) 사용할 수 없습니다. 아래에서 선택하세요.'],
    'text.badEncoding': ['檔案的文字不是 {name}，請改選其他編碼。', 'The text in this file is not {name}. Choose another encoding.', 'ファイルの文字は {name} ではありません。別の文字コードを選んでください。', '파일의 문자가 {name}이(가) 아닙니다. 다른 인코딩을 선택하세요.'],
    'text.unknown': ['無法判斷文字編碼，請在下方選擇。', 'The text encoding could not be determined. Choose one below.', '文字コードを判断できません。下で選んでください。', '문자 인코딩을 판단할 수 없습니다. 아래에서 선택하세요.'],
    'limit.tracks': ['音軌超過 {limit} 軌，無法處理。', 'There are more than {limit} tracks, which is over the limit.', 'トラック数が上限の {limit} を超えています。', '트랙이 최대 {limit}개를 넘습니다.'],
    'limit.notes': ['一軌的音符超過 {limit} 個，無法處理。', 'A track has more than {limit} notes, which is over the limit.', '1 トラックの音符数が上限の {limit} 個を超えています。', '한 트랙의 음표가 최대 {limit}개를 넘습니다.'],
    'limit.length': ['工程長度超出可以處理的範圍。', 'The project is longer than can be processed.', 'プロジェクトが長すぎて処理できません。', '프로젝트가 너무 길어 처리할 수 없습니다.'],
    'note.invalid': ['音符的位置或長度異常，無法讀取。', 'A note has an invalid position or length.', '音符の位置または長さが正しくありません。', '음표의 위치나 길이가 올바르지 않습니다.'],
    'note.outOfRange': ['{count} 個音符超出可用的音高或位置，沒有讀入。', 'Notes outside the usable pitch or position range and not read: {count}.', '使用できる音高や位置の範囲を外れた音符 {count} 個は読み込みませんでした。', '사용할 수 있는 음높이나 위치를 벗어난 음표 {count}개는 읽지 않았습니다.'],
    'note.rounded': ['{count} 個音符的位置或長度調整到最接近的刻度，差距不到 1 tick。', 'Notes moved to the nearest tick, by less than 1 tick: {count}.', '音符 {count} 個の位置や長さを最も近い目盛りに合わせました（差は 1 tick 未満）。', '음표 {count}개의 위치나 길이를 가장 가까운 눈금에 맞췄습니다(차이 1틱 미만).'],
    'note.trimmed': ['{count} 個音符與下一個音符稍微重疊，已縮短到下一個音符之前。', 'Notes shortened because they slightly overlapped the next note: {count}.', '次の音符とわずかに重なる音符 {count} 個を短くしました。', '다음 음표와 조금 겹친 음표 {count}개를 짧게 줄였습니다.'],
    'pitch.invalid': ['音高資料異常，無法讀取。', 'The pitch data is invalid.', 'ピッチのデータが正しくありません。', '피치 데이터가 올바르지 않습니다.'],
    'tempo.invalid': ['速度資料異常，無法讀取。', 'The tempo data is invalid.', 'テンポのデータが正しくありません。', '템포 데이터가 올바르지 않습니다.'],
    'meter.invalid': ['拍號資料異常，無法讀取。', 'The time signature data is invalid.', '拍子のデータが正しくありません。', '박자표 데이터가 올바르지 않습니다.'],
    'meter.moved': ['{count} 次拍號變化不在小節開頭，已移到小節開頭。', 'Time signature changes moved to the start of a bar: {count}.', '小節の途中にある拍子の変化 {count} 回を小節の先頭に移しました。', '마디 중간에 있는 박자표 변화 {count}회를 마디 시작으로 옮겼습니다.'],
    'project.empty': ['這個工程沒有音符。', 'This project has no notes.', 'このプロジェクトには音符がありません。', '이 프로젝트에는 음표가 없습니다.'],
    'track.empty': ['{count} 條沒有音符的音軌已略過。', 'Tracks without notes and skipped: {count}.', '音符のないトラック {count} 本を省略しました。', '음표가 없는 트랙 {count}개를 건너뛰었습니다.'],
    'track.split': ['同時發聲的音符拆成另外 {count} 條音軌。', 'Extra tracks made for notes that sound at the same time: {count}.', '同時に鳴る音符を別の {count} トラックに分けました。', '동시에 울리는 음표를 다른 트랙 {count}개로 나눴습니다.'],
    'track.none': ['請至少選擇一條音軌。', 'Choose at least one track.', 'トラックを 1 つ以上選んでください。', '트랙을 하나 이상 선택하세요.'],
    'lyric.filled': ['{count} 個音符沒有可用的歌詞，已填入「a」。', 'Notes without a usable lyric and filled with “a”: {count}.', '使える歌詞のない音符 {count} 個に「a」を入れました。', '쓸 수 있는 가사가 없는 음표 {count}개에 “a”를 넣었습니다.'],
    'vibrato.baked': ['部分顫音改寫成一般的音高曲線，聽起來的起伏相同，但不能再用顫音參數調整。', 'Some vibrato was written as an ordinary pitch curve. It has the same shape but can no longer be edited as vibrato.', '一部のビブラートを通常のピッチ曲線に書き換えました。揺れ方は同じですが、ビブラートとしては編集できません。', '일부 비브라토를 일반 피치 곡선으로 바꿨습니다. 흔들림은 같지만 비브라토 값으로는 편집할 수 없습니다.'],
    'singer.nameOnly': ['只保留歌手名稱，不包含聲庫。請在目標軟體確認歌手。', 'Only the singer’s name is kept, not the voicebank. Check the singer in the target software.', '歌手の名前だけを保持し、音源は含みません。変換先のソフトで歌手を確認してください。', '가수 이름만 유지하며 음원은 포함하지 않습니다. 대상 소프트웨어에서 가수를 확인하세요.'],
    'audio.unread': ['{count} 個音訊片段沒有讀入，只轉換音符。', 'Audio clips not read, as only notes are converted: {count}.', 'オーディオクリップ {count} 個は読み込まず、音符だけを変換します。', '오디오 클립 {count}개는 읽지 않고 음표만 변환합니다.'],
    'lost.pitch': ['{count} 個音符的音高曲線無法保留。', 'Notes losing their pitch curve: {count}.', '音符 {count} 個のピッチ曲線は保持できません。', '음표 {count}개의 피치 곡선을 유지할 수 없습니다.'],
    'lost.vibrato': ['{count} 個音符的顫音無法保留。', 'Notes losing their vibrato: {count}.', '音符 {count} 個のビブラートは保持できません。', '음표 {count}개의 비브라토를 유지할 수 없습니다.'],
    'lost.phonemes': ['{count} 個音符自訂的音素無法保留。', 'Notes losing their custom phonemes: {count}.', '音符 {count} 個に指定した音素は保持できません。', '음표 {count}개에 지정한 음소를 유지할 수 없습니다.'],
    'lost.tempo': ['{count} 次速度變化無法保留。', 'Tempo changes lost: {count}.', 'テンポの変化 {count} 回は保持できません。', '템포 변화 {count}회를 유지할 수 없습니다.'],
    'lost.meter': ['這個格式不記錄拍號，音符的位置不受影響。', 'This format does not store time signatures. Note positions are not affected.', 'この形式は拍子を記録しません。音符の位置には影響しません。', '이 형식은 박자표를 저장하지 않습니다. 음표 위치에는 영향이 없습니다.'],
    'lost.language': ['歌詞的語言設定無法保留，請在目標軟體重新選擇。', 'The lyric language setting is not kept. Choose it again in the target software.', '歌詞の言語設定は保持できません。変換先のソフトで選び直してください。', '가사 언어 설정은 유지되지 않습니다. 대상 소프트웨어에서 다시 선택하세요.'],
    'lost.mix': ['音量、聲像、靜音與獨奏設定無法保留。', 'Volume, pan, mute and solo settings are not kept.', '音量、パン、ミュート、ソロの設定は保持できません。', '볼륨, 팬, 음소거, 솔로 설정은 유지되지 않습니다.'],
    'lost.singer': ['歌手設定無法保留，請在目標軟體重新選擇。', 'The singer is not kept. Choose one in the target software.', '歌手の設定は保持できません。変換先のソフトで選び直してください。', '가수 설정은 유지되지 않습니다. 대상 소프트웨어에서 다시 선택하세요.'],
    'kvp.version': ['這個 KVP 的版本（{version}）還不能讀取。', 'This KVP version ({version}) cannot be read yet.', 'この KVP のバージョン（{version}）はまだ読み込めません。', '이 KVP 버전({version})은 아직 읽을 수 없습니다.'],
    'kvp.tempoChanged': ['工程的速度在 KiyoVocal 裡改過，因此不採用匯入時的速度變化。', 'The tempo was changed in KiyoVocal, so the tempo changes from the original import are not used.', 'テンポが KiyoVocal で変更されているため、読み込み時のテンポ変化は使いません。', 'KiyoVocal에서 템포를 바꿨으므로 가져올 때의 템포 변화는 사용하지 않습니다.'],
    'kvp.sourceTempos': ['採用匯入 KiyoVocal 時記錄的速度變化；KiyoVocal 本身以單一速度播放。', 'Uses the tempo changes recorded when the song was imported. KiyoVocal itself plays at one tempo.', '読み込み時に記録されたテンポ変化を使います。KiyoVocal 自体は 1 つのテンポで再生します。', '가져올 때 기록된 템포 변화를 사용합니다. KiyoVocal 자체는 하나의 템포로 재생합니다.'],
    'kvp.phoneOffsets': ['{count} 個音符的音素時間微調沒有讀入。', 'Notes whose phoneme timing edits were not read: {count}.', '音符 {count} 個の音素タイミングの調整は読み込みませんでした。', '음표 {count}개의 음소 타이밍 조정은 읽지 않았습니다.'],
    'kvp.scope': ['只讀取音符、歌詞、音高、速度與混音設定；聲態、Flags 與效果器不會轉換。', 'Only notes, lyrics, pitch, tempo and mix settings are read. Voice states, Flags and effects are not converted.', '音符、歌詞、ピッチ、テンポ、ミックス設定だけを読み込みます。声の状態、Flags、エフェクトは変換しません。', '음표, 가사, 피치, 템포, 믹스 설정만 읽습니다. 보이스 상태, Flags, 이펙트는 변환하지 않습니다.'],
    'kvp.tracks': ['KiyoVocal 最多 {limit} 軌，這次需要 {count} 軌。請減少選擇的音軌。', 'KiyoVocal holds up to {limit} tracks, but {count} are needed. Choose fewer tracks.', 'KiyoVocal は最大 {limit} トラックですが、{count} トラック必要です。トラックを減らしてください。', 'KiyoVocal은 최대 {limit}트랙이지만 {count}트랙이 필요합니다. 트랙을 줄여 주세요.'],
    'kvp.tempo': ['KiyoVocal 的速度範圍是 20 到 400 BPM，無法存入 {bpm} BPM。', 'KiyoVocal supports 20 to 400 BPM, so {bpm} BPM cannot be stored.', 'KiyoVocal のテンポは 20～400 BPM のため、{bpm} BPM は保存できません。', 'KiyoVocal의 템포 범위는 20~400 BPM이므로 {bpm} BPM은 저장할 수 없습니다.'],
    'kvp.meter': ['KiyoVocal 無法使用 {meter} 拍。', 'KiyoVocal cannot use a {meter} time signature.', 'KiyoVocal では {meter} 拍子を使用できません。', 'KiyoVocal에서는 {meter} 박자를 사용할 수 없습니다.'],
    'kvp.singleTempo': ['KiyoVocal 以單一速度播放，會使用 {bpm} BPM。另外 {count} 次速度變化記錄在工程裡，但播放時不會改變速度。', 'KiyoVocal plays at one tempo and will use {bpm} BPM. The other tempo changes ({count}) are stored in the project but do not affect playback.', 'KiyoVocal は 1 つのテンポで再生し、{bpm} BPM を使います。ほかの {count} 回のテンポ変化はプロジェクトに記録されますが、再生には反映されません。', 'KiyoVocal은 하나의 템포로 재생하며 {bpm} BPM을 사용합니다. 나머지 템포 변화 {count}회는 프로젝트에 기록되지만 재생에는 반영되지 않습니다.'],
    'kvp.singleMeter': ['KiyoVocal 使用單一拍號，會使用 {meter}。音符的位置不受影響。', 'KiyoVocal uses one time signature and will use {meter}. Note positions are not affected.', 'KiyoVocal は 1 つの拍子だけを使い、{meter} になります。音符の位置には影響しません。', 'KiyoVocal은 하나의 박자표만 사용하며 {meter}이(가) 됩니다. 음표 위치에는 영향이 없습니다.'],
    'kvp.pitchLimited': ['{count} 個音符的音高超出 KiyoVocal 的範圍，已縮到範圍內。', 'Notes whose pitch curve was limited to KiyoVocal’s range: {count}.', '音符 {count} 個のピッチを KiyoVocal の範囲内に収めました。', '음표 {count}개의 피치를 KiyoVocal 범위 안으로 줄였습니다.'],
    'ust.section': ['UST 裡有無法辨識的區段「{name}」。', 'The UST has an unknown section: {name}.', 'UST に認識できないセクション「{name}」があります。', 'UST에 인식할 수 없는 구간 “{name}”이(가) 있습니다.'],
    'ust.note': ['UST 的音符 {name} 資料異常，無法讀取。', 'Note {name} in the UST is invalid.', 'UST の音符 {name} のデータが正しくありません。', 'UST의 음표 {name} 데이터가 올바르지 않습니다.'],
    'ust.tempoIgnored': ['檔案中有異常的速度，已略過。', 'An abnormal tempo in the file was ignored.', 'ファイル内の異常なテンポを無視しました。', '파일에 있는 비정상적인 템포를 무시했습니다.'],
    'ust.badPitch': ['{count} 個音符的音高資料異常，已略過音高，只保留音符。', 'Notes kept without their damaged pitch data: {count}.', 'ピッチのデータが正しくない音符 {count} 個は、音符だけを残しました。', '피치 데이터가 비정상인 음표 {count}개는 음표만 남겼습니다.'],
    'ust.unread': ['{count} 個音符的音量、Flags、先行發聲等設定沒有讀入。', 'Notes whose intensity, Flags, preutterance and similar settings were not read: {count}.', '音符 {count} 個の音量、Flags、先行発声などの設定は読み込みませんでした。', '음표 {count}개의 음량, Flags, 선행 발성 등의 설정은 읽지 않았습니다.'],
    'ust.tempoMoved': ['UST 的速度只能寫在音符開頭，{count} 次速度變化移到下一個音符。', 'UST tempo changes can only start at a note. Changes moved to the next note: {count}.', 'UST のテンポは音符の先頭にしか書けないため、{count} 回の変化を次の音符に移しました。', 'UST 템포는 음표 시작에만 쓸 수 있어 변화 {count}회를 다음 음표로 옮겼습니다.'],
    'ust.tempoDropped': ['最後一個音符開始之後的 {count} 次速度變化無法寫入。', 'Tempo changes after the start of the last note cannot be written: {count}.', '最後の音符が始まった後のテンポ変化 {count} 回は書き込めません。', '마지막 음표가 시작된 뒤의 템포 변화 {count}회는 쓸 수 없습니다.'],
    'ust.notShiftJis': ['「{char}」無法用 Shift_JIS 儲存，請改選 UTF-8。', '“{char}” cannot be stored in Shift_JIS. Choose UTF-8.', '「{char}」は Shift_JIS で保存できません。UTF-8 を選んでください。', '“{char}”은(는) Shift_JIS로 저장할 수 없습니다. UTF-8을 선택하세요.'],
    'svp.phonemes': ['{count} 個音符指定的音素沒有讀入，這些音素只適用於 Synthesizer V。', 'Notes whose phonemes were not read, as they only apply to Synthesizer V: {count}.', '音符 {count} 個の音素指定は Synthesizer V 専用のため、読み込みませんでした。', '음표 {count}개에 지정된 음소는 Synthesizer V 전용이라 읽지 않았습니다.'],
    'svp.vibrato': ['{count} 個音符的手動顫音沒有讀入。', 'Notes whose manual vibrato was not read: {count}.', '音符 {count} 個の手動ビブラートは読み込みませんでした。', '음표 {count}개의 수동 비브라토는 읽지 않았습니다.'],
    'svp.anchors': ['{count} 個音符的音高由控制點估算，和 Synthesizer V 的實際音高會有些不同。', 'Notes whose pitch was estimated from control points, so it differs slightly from Synthesizer V: {count}.', '音符 {count} 個のピッチは制御点から推定したため、Synthesizer V での実際のピッチとは少し異なります。', '음표 {count}개의 피치는 제어점으로 추정했으므로 Synthesizer V의 실제 피치와 조금 다릅니다.'],
    'svp.unread': ['響度、張力、氣息等參數曲線沒有讀入。', 'Parameter curves such as loudness, tension and breathiness were not read.', 'ラウドネス、テンション、ブレスなどのパラメーターカーブは読み込みませんでした。', '라우드니스, 텐션, 브레스 등의 파라미터 곡선은 읽지 않았습니다.'],
    'svp.automatic': ['Synthesizer V 自動產生的滑音與顫音沒有存在檔案裡，只能讀入你自己調整過的音高。', 'Slides and vibrato that Synthesizer V generates are not stored in the file. Only the pitch you edited can be read.', 'Synthesizer V が自動生成するピッチの動きやビブラートはファイルに保存されていないため、自分で調整したピッチだけを読み込みます。', 'Synthesizer V가 자동으로 만든 슬라이드와 비브라토는 파일에 저장되지 않으므로 직접 조정한 피치만 읽습니다.'],
    's5p.voice': ['開啟後請先選擇歌手。S5P 的音高曲線會疊加在 Synthesizer V 自動產生的音高上，聽起來可能和原本略有不同。', 'After opening the file, choose a voice. S5P pitch curves are added to the pitch Synthesizer V generates, so the result may sound slightly different.', '開いたあとに歌声を選んでください。S5P のピッチカーブは Synthesizer V が自動生成するピッチに加算されるため、元と少し違って聞こえることがあります。', '연 다음 보이스를 선택하세요. S5P의 피치 곡선은 Synthesizer V가 자동으로 만든 피치에 더해지므로 원래와 조금 다르게 들릴 수 있습니다.'],
    'svp.needs2': ['這個檔案需要 Synthesizer V Studio 2。開啟後請先選擇歌手，並確認歌詞語言，音高曲線才會生效。', 'This file needs Synthesizer V Studio 2. After opening it, choose a voice and check the lyric language so that the pitch curves take effect.', 'このファイルには Synthesizer V Studio 2 が必要です。開いたあとに歌声を選び、歌詞の言語を確認すると、ピッチカーブが反映されます。', '이 파일은 Synthesizer V Studio 2가 필요합니다. 연 다음 보이스를 선택하고 가사 언어를 확인해야 피치 곡선이 적용됩니다.'],
    'techno.lead': ['開頭保留的 {count} 個空白小節已移除，樂曲從第 1 小節開始。', 'The empty bars kept at the start were removed, so the song begins at bar 1: {count}.', '冒頭にある空の {count} 小節を取り除き、曲を 1 小節目から始めました。', '맨 앞의 빈 마디 {count}개를 제거해 곡이 1마디부터 시작합니다.'],
    'techno.apart': ['{count} 個音軌的速度或拍號和其他音軌不同，已改用第一個音軌的設定。', 'Tracks whose tempo or time signature differs from the others now use the settings of the first track: {count}.', 'テンポや拍子がほかと異なるトラック {count} 個は、最初のトラックの設定に合わせました。', '템포나 박자가 다른 트랙 {count}개는 첫 번째 트랙의 설정을 따릅니다.'],
    'techno.talk': ['{count} 句說話的台詞沒有讀入，只轉換歌聲。', 'Spoken lines not read, as only singing is converted: {count}.', 'トークのセリフ {count} 個は読み込まず、歌声だけを変換します。', '대사 {count}개는 읽지 않고 노래만 변환합니다.'],
    'techno.phonemes': ['{count} 個音符指定的音素沒有讀入，這些音素只適用於 {name}。', 'Notes whose phonemes were not read, as they only apply to {name}: {count}.', '音符 {count} 個の音素指定は {name} 専用のため、読み込みませんでした。', '음표 {count}개에 지정된 음소는 {name} 전용이라 읽지 않았습니다.'],
    'techno.symbols': ['{count} 個歌詞裡的 {name} 音色符號（例如 ※、＠、＾）已移除。', 'Lyrics from which {name} voice symbols such as ※, ＠ and ＾ were removed: {count}.', '歌詞 {count} 個から、{name} の声色記号（※、＠、＾ など）を取り除きました。', '가사 {count}개에서 {name} 음색 기호(※, ＠, ＾ 등)를 제거했습니다.'],
    'techno.pan': ['左右聲像沒有保留，請重新設定。', 'Panning is not kept. Set it again.', '左右の定位は保持できません。設定し直してください。', '좌우 패닝은 유지되지 않습니다. 다시 설정하세요.'],
    'techno.unread': ['音素時間、音量、聲質等調整沒有讀入。', 'Adjustments such as phoneme timing, volume and voice quality were not read.', 'タイミング、ボリューム、声質などの調整は読み込みませんでした。', '음소 타이밍, 볼륨, 음질 등의 조정은 읽지 않았습니다.'],
    'techno.automatic': ['{name} 自動產生的音高與顫音沒有存在檔案裡，只能讀入你自己調整過的音高。', 'Pitch and vibrato that {name} generates are not stored in the file. Only the pitch you edited can be read.', '{name} が自動生成するピッチやビブラートはファイルに保存されていないため、自分で調整したピッチだけを読み込みます。', '{name}가 자동으로 만든 피치와 비브라토는 파일에 저장되지 않으므로 직접 조정한 피치만 읽습니다.'],
    'ccs.voice': ['CeVIO 的第一個小節不能放音符，所以整首歌往後移一個小節。開啟後請先選擇歌手，並確認歌詞是該歌手支援的語言。', 'CeVIO does not allow notes in the first bar, so the song starts one bar later. After opening the file, choose a singer and check that the lyrics are in a language that singer supports.', 'CeVIO では最初の小節に音符を置けないため、曲全体を 1 小節後ろにずらしました。開いたあとに歌手を選び、歌詞がその歌手の対応言語か確認してください。', 'CeVIO는 첫 마디에 음표를 둘 수 없어 곡 전체를 한 마디 뒤로 옮겼습니다. 연 다음 가수를 선택하고 가사가 그 가수가 지원하는 언어인지 확인하세요.'],
    'tssln.mute': ['靜音與獨奏設定沒有保留，請在 VoiSona 重新設定。', 'Mute and solo settings are not kept. Set them again in VoiSona.', 'ミュートとソロの設定は保持できません。VoiSona で設定し直してください。', '음소거와 솔로 설정은 유지되지 않습니다. VoiSona에서 다시 설정하세요.'],
    'tssln.voice': ['開頭保留一個空白小節，讓第一個字有起音的時間。歌手先設定為 Chis-A，開啟後可以更換。', 'One empty bar is kept at the start to leave room for the first sound. The singer is set to Chis-A and can be changed after opening the file.', '最初の発音に余裕を持たせるため、冒頭に空の小節を 1 つ置きました。歌手は Chis-A に設定しています。開いたあとに変更できます。', '첫 발음에 여유를 두기 위해 맨 앞에 빈 마디 하나를 두었습니다. 가수는 Chis-A로 설정되며 연 다음 바꿀 수 있습니다.'],
    'ppsf.old': ['這是舊版 Piapro Studio 的 PPSF，格式沒有公開，無法讀取。請先用 Piapro Studio NT 開啟並另存新檔。', 'This PPSF comes from an older Piapro Studio. Its format is not published, so it cannot be read. Open it in Piapro Studio NT and save it as a new file first.', '旧バージョンの Piapro Studio で作られた PPSF です。形式が公開されていないため、読み込めません。Piapro Studio NT で開き、別名で保存し直してください。', '이전 버전의 Piapro Studio에서 만든 PPSF입니다. 형식이 공개되어 있지 않아 읽을 수 없습니다. 먼저 Piapro Studio NT에서 열고 새 파일로 저장하세요.'],
    'ppsf.pitch': ['畫出來的音高沒有讀入，只轉換音符與歌詞。', 'The pitch drawn in this project was not read. Only notes and lyrics are converted.', '描いたピッチは読み込まず、音符と歌詞だけを変換します。', '직접 그린 피치는 읽지 않고 음표와 가사만 변환합니다.'],
    'ppsf.unread': ['音量、聲像、顫音與聲音參數沒有讀入。', 'Volume, pan, vibrato and voice parameters were not read.', '音量、定位、ビブラート、声のパラメータは読み込みませんでした。', '볼륨, 패닝, 비브라토, 음성 파라미터는 읽지 않았습니다.'],
    'ppsf.vocaloid': ['{count} 個 VOCALOID 音軌沒有讀入。', 'VOCALOID tracks not read: {count}.', 'VOCALOID のトラック {count} 個は読み込みませんでした。', 'VOCALOID 트랙 {count}개는 읽지 않았습니다.'],
    'ppsf.vsqx': ['要保留音高與顫音，請改選 VSQX，Piapro Studio NT 也能匯入。', 'To keep pitch and vibrato, choose VSQX instead. Piapro Studio NT can import it too.', 'ピッチとビブラートを残すには VSQX を選んでください。Piapro Studio NT でも読み込めます。', '피치와 비브라토를 유지하려면 VSQX를 선택하세요. Piapro Studio NT에서도 가져올 수 있습니다.'],
    'ppsf.mix': ['音量與聲像沒有保留，請重新設定。', 'Volume and pan are not kept. Set them again.', '音量と定位は保持できません。設定し直してください。', '볼륨과 패닝은 유지되지 않습니다. 다시 설정하세요.'],
    'ppsf.lyric': ['{count} 個歌詞不是單一的日文假名，音素先填入「a」，請在 Piapro Studio NT 重新輸入。', 'Lyrics that are not a single Japanese kana are given the phoneme “a” for now: {count}. Enter them again in Piapro Studio NT.', 'かな 1 音ではない歌詞 {count} 個は、音素に仮の「a」を入れました。Piapro Studio NT で入力し直してください。', '일본어 가나 한 글자가 아닌 가사 {count}개는 음소를 임시로 “a”로 넣었습니다. Piapro Studio NT에서 다시 입력하세요.'],
    'ppsf.voice': ['歌手先設定為初音未來 NT Whisper，開啟後請選擇你擁有的歌手。', 'The singer is set to Hatsune Miku NT Whisper. After opening the file, choose a singer you own.', '歌手は初音ミク NT Whisper に設定しています。開いたあとに、お持ちの歌手を選んでください。', '가수는 하츠네 미쿠 NT Whisper로 설정됩니다. 연 다음 보유한 가수를 선택하세요.'],
    'acep.locked': ['這是早期 ACE Studio 的加密工程，無法讀取。請先用目前的 ACE Studio 開啟並另存新檔。', 'This is an encrypted project from an early version of ACE Studio and cannot be read. Open it in the current ACE Studio and save it as a new file first.', '初期の ACE Studio で作られた暗号化プロジェクトのため、読み込めません。現在の ACE Studio で開き、別名で保存し直してください。', '초기 ACE Studio에서 만든 암호화된 프로젝트라 읽을 수 없습니다. 먼저 현재 ACE Studio에서 열고 새 파일로 저장하세요.'],
    'acep.ramp': ['{count} 段漸快或漸慢已改成逐段的固定速度，經過的時間不變。', 'Gradual tempo changes written as short steps of fixed tempo, with the same total time: {count}.', 'テンポが徐々に変わる区間 {count} か所を、細かい一定テンポに置き換えました。経過時間は変わりません。', '템포가 서서히 변하는 구간 {count}곳을 짧은 고정 템포로 바꾸었습니다. 전체 시간은 같습니다.'],
    'acep.others': ['{count} 個樂器、音訊或和弦音軌沒有讀入，只轉換歌聲。', 'Instrument, audio and chord tracks not read, as only singing is converted: {count}.', '楽器、オーディオ、コードのトラック {count} 個は読み込まず、歌声だけを変換します。', '악기, 오디오, 코드 트랙 {count}개는 읽지 않고 노래만 변환합니다.'],
    'acep.disabled': ['{count} 個停用的片段沒有讀入。', 'Disabled clips not read: {count}.', '無効になっているクリップ {count} 個は読み込みませんでした。', '비활성화된 클립 {count}개는 읽지 않았습니다.'],
    'acep.vibrato': ['{count} 個顫音的強弱變化以最接近的設定表示。', 'Vibrato whose changes in strength are written with the closest available settings: {count}.', 'ビブラート {count} 個の強弱の変化は、最も近い設定で表しました。', '비브라토 {count}개의 세기 변화는 가장 가까운 설정으로 나타냈습니다.'],
    'acep.unread': ['力度、張力、氣聲、假聲與性別參數沒有讀入。', 'Energy, tension, breathiness, falsetto and gender parameters were not read.', 'エナジー、テンション、ブレス、ファルセット、ジェンダーのパラメータは読み込みませんでした。', '에너지, 텐션, 숨소리, 가성, 젠더 파라미터는 읽지 않았습니다.'],
    'vocaloid.lead': ['VOCALOID 在開頭保留的 {count} 個空白小節已移除，樂曲從第 1 小節開始。', 'The empty bars VOCALOID keeps at the start were removed, so the song begins at bar 1: {count}.', 'VOCALOID が冒頭に置く空の {count} 小節を取り除き、曲を 1 小節目から始めました。', 'VOCALOID가 앞에 두는 빈 마디 {count}개를 제거해 곡이 1마디에서 시작합니다.'],
    'vsq.lyrics': ['{count} 個歌詞含有 VSQ 不能儲存的文字（VSQ 只支援日文編碼），已改寫或改成「a」，請在 VOCALOID 重新輸入。', 'Lyrics with characters a VSQ file cannot store, as it only supports Japanese encoding. They were rewritten or replaced with “a”, so enter them again in VOCALOID: {count}.', 'VSQ は日本語の文字コードにしか対応していないため、保存できない文字を含む歌詞 {count} 個を書き換えるか「a」に置き換えました。VOCALOID で入力し直してください。', 'VSQ는 일본어 인코딩만 지원하므로 저장할 수 없는 문자가 든 가사 {count}개를 고쳐 쓰거나 “a”로 바꾸었습니다. VOCALOID에서 다시 입력하세요.'],
    'vocaloid.silent': ['{count} 個只表示換氣或靜音的音符沒有讀入。', 'Notes that only mark a breath or silence were not read: {count}.', 'ブレスや無音だけを表す音符 {count} 個は読み込みませんでした。', '숨소리나 무음만 나타내는 음표 {count}개는 읽지 않았습니다.'],
    'vocaloid.phonemes': ['{count} 個音符指定的音素沒有讀入，這些音素只適用於 VOCALOID。', 'Notes whose phonemes were not read, as they only apply to VOCALOID: {count}.', '音符 {count} 個の音素指定は VOCALOID 専用のため、読み込みませんでした。', '음표 {count}개에 지정된 음소는 VOCALOID 전용이라 읽지 않았습니다.'],
    'vocaloid.vibrato': ['{count} 個音符的顫音已換算成一般單位，深度與速度是估計值。', 'Notes whose vibrato was converted to common units, so its depth and speed are estimates: {count}.', '音符 {count} 個のビブラートを一般的な単位に換算しました。深さと速さは推定値です。', '음표 {count}개의 비브라토를 일반 단위로 바꿨습니다. 깊이와 속도는 추정값입니다.'],
    'vocaloid.singers': ['{count} 個音軌中途換過歌手，只保留第一位歌手的名稱。', 'Tracks that change singers partway, where only the first singer’s name is kept: {count}.', '途中で歌手が変わるトラック {count} 個は、最初の歌手の名前だけを保持します。', '중간에 가수가 바뀌는 트랙 {count}개는 첫 번째 가수의 이름만 유지합니다.'],
    'vocaloid.unread': ['力度、氣息、明亮度等參數曲線沒有讀入。', 'Parameter curves such as dynamics, breathiness and brightness were not read.', 'ダイナミクス、ブレシネス、ブライトネスなどのパラメーターカーブは読み込みませんでした。', '다이내믹스, 브레시니스, 브라이트니스 등의 파라미터 곡선은 읽지 않았습니다.'],
    'vocaloid.automatic': ['VOCALOID 自動產生的滑音沒有存在檔案裡，只能讀入畫出來的音高與顫音。', 'Slides that VOCALOID generates are not stored in the file. Only drawn pitch and vibrato can be read.', 'VOCALOID が自動生成する音のつながりはファイルに保存されていないため、描かれたピッチとビブラートだけを読み込みます。', 'VOCALOID가 자동으로 만든 슬라이드는 파일에 저장되지 않으므로 그려진 피치와 비브라토만 읽습니다.'],
    'vocaloid.voice': ['開啟後請先在 VOCALOID 選擇歌手，再選取全部音符重新轉換音素，歌詞才會正確發音。', 'After opening the file, choose a singer in VOCALOID, then select all notes and convert the phonemes again so the lyrics are sung correctly.', '開いたあと、VOCALOID で歌手を選び、すべての音符を選択して発音記号を変換し直してください。歌詞が正しく発音されます。', '파일을 연 뒤 VOCALOID에서 가수를 선택하고, 모든 음표를 선택해 발음 기호를 다시 변환해야 가사가 바르게 발음됩니다.'],
    'dv.version': ['這個 DV 的版本（{version}）不能讀取。', 'This DV version ({version}) cannot be read.', 'この DV のバージョン（{version}）は読み込めません。', '이 DV 버전({version})은 읽을 수 없습니다.'],
    'dv.automatic': ['DeepVocal 自動產生的滑音與顫音，以及音量、氣息等參數沒有讀入，只讀入畫出來的音高。', 'Slides and vibrato that DeepVocal generates, and parameters such as volume and breath, were not read. Only drawn pitch was read.', 'DeepVocal が自動で付けるポルタメントとビブラート、音量や息などのパラメーターは読み込んでいません。描いたピッチだけを読み込みました。', 'DeepVocal이 자동으로 만드는 포르타멘토와 비브라토, 음량과 숨소리 등의 파라미터는 읽지 않았습니다. 직접 그린 음높이만 읽었습니다.'],
    'dv.pinyin': ['{count} 個中文歌詞沒有拼音，請在 DeepVocal 補上發音。', 'Chinese lyrics without pinyin: {count}. Add the pronunciation in DeepVocal.', '拼音のない中国語の歌詞が {count} 個あります。DeepVocal で発音を入力してください。', '병음이 없는 중국어 가사가 {count}개 있습니다. DeepVocal에서 발음을 입력하세요.'],
    'dv.high': ['有音符高於 DeepVocal 的最高音（G8），無法轉換。', 'A note is above DeepVocal’s highest pitch (G8) and cannot be converted.', 'DeepVocal の最高音（G8）を超える音符があるため、変換できません。', 'DeepVocal의 최고음(G8)보다 높은 음표가 있어 변환할 수 없습니다.'],
    'ustx.version': ['這個 USTX 的版本（{version}）不能讀取。', 'This USTX version ({version}) cannot be read.', 'この USTX のバージョン（{version}）は読み込めません。', '이 USTX 버전({version})은 읽을 수 없습니다.'],
    'ustx.newer': ['這個 USTX 的版本（{version}）比較新，部分內容可能沒有讀入。', 'This USTX version ({version}) is newer than expected, so some content may not be read.', 'この USTX のバージョン（{version}）は新しいため、一部の内容を読み込めない可能性があります。', '이 USTX 버전({version})은 더 새로운 버전이라 일부 내용을 읽지 못했을 수 있습니다.'],
    'ustx.phonemes': ['{count} 個音符的音素調整沒有讀入。', 'Notes whose phoneme edits were not read: {count}.', '音符 {count} 個の音素の調整は読み込みませんでした。', '음표 {count}개의 음소 조정은 읽지 않았습니다.'],
    'ustx.unread': ['力度、張力等表情曲線沒有讀入。', 'Expression curves such as dynamics and tension were not read.', 'ダイナミクスやテンションなどの表情カーブは読み込みませんでした。', '다이내믹스, 텐션 등의 표현 곡선은 읽지 않았습니다.'],
    'ustx.deviation': ['手繪的音高偏移已合併到各音符的音高曲線。', 'The drawn pitch deviation was merged into each note’s pitch curve.', '手描きのピッチ偏差を各音符のピッチ曲線にまとめました。', '직접 그린 피치 편차를 각 음표의 피치 곡선에 합쳤습니다.'],
    'ustx.defaultSlide': ['來源沒有音高曲線，已寫入 OpenUtau 預設的滑音。', 'The source has no pitch curve, so OpenUtau’s default slide was written.', '元のファイルにピッチ曲線がないため、OpenUtau の標準のつながりを書き込みました。', '원본에 피치 곡선이 없어 OpenUtau 기본 슬라이드를 썼습니다.'],
    'ufdata.version': ['這個 UFDATA 的版本（{version}）還不能讀取。', 'This UFDATA version ({version}) cannot be read yet.', 'この UFDATA のバージョン（{version}）はまだ読み込めません。', '이 UFDATA 버전({version})은 아직 읽을 수 없습니다.'],
    'ufdata.outside': ['音符以外的音高資料沒有讀入。', 'Pitch data outside the notes was not read.', '音符の外にあるピッチのデータは読み込みませんでした。', '음표 밖의 피치 데이터는 읽지 않았습니다.'],
    'mid.format': ['不支援 MIDI 格式 {format}，只支援格式 0 與 1。', 'MIDI format {format} is not supported. Only formats 0 and 1 are.', 'MIDI フォーマット {format} には対応していません。0 と 1 だけに対応しています。', 'MIDI 포맷 {format}은(는) 지원하지 않습니다. 0과 1만 지원합니다.'],
    'mid.smpte': ['不支援以影格計時的 MIDI。', 'MIDI files timed in frames are not supported.', 'フレーム単位の MIDI には対応していません。', '프레임 단위 MIDI는 지원하지 않습니다.'],
    'mid.vocaloid': ['這個 MIDI 來自早期的 VOCALOID，只讀取音符，專用的歌詞與參數沒有讀入。', 'This MIDI comes from an early VOCALOID. Only notes are read, not its own lyrics and parameters.', 'この MIDI は初期の VOCALOID のものです。音符だけを読み込み、専用の歌詞とパラメーターは読み込みません。', '이 MIDI는 초기 VOCALOID 파일입니다. 음표만 읽고 전용 가사와 파라미터는 읽지 않습니다.'],
    'mid.pedal': ['延音踏板沒有讀入，音符維持原本的長度。', 'The sustain pedal was not read. Notes keep their own length.', 'サステインペダルは読み込まず、音符は元の長さのままです。', '서스테인 페달은 읽지 않으며 음표는 원래 길이를 유지합니다.'],
    'mid.controls': ['音量、聲像、調變等控制資料沒有讀入。', 'Volume, pan, modulation and similar controller data was not read.', '音量、パン、モジュレーションなどのコントロールデータは読み込みませんでした。', '볼륨, 팬, 모듈레이션 등의 컨트롤 데이터는 읽지 않았습니다.'],
    'mid.drums': ['檔案裡有鼓的音軌，會和其他音軌一起轉換。', 'The file has a drum track, which is converted along with the others.', 'ドラムのトラックがあり、ほかのトラックと一緒に変換します。', '드럼 트랙이 있으며 다른 트랙과 함께 변환합니다.'],
    'mid.unmatched': ['{count} 個音符的開始與結束不成對，已盡量修正。', 'Notes with a missing start or end, corrected where possible: {count}.', '開始と終了が対応しない音符 {count} 個を、可能な範囲で修正しました。', '시작과 끝이 맞지 않는 음표 {count}개를 가능한 만큼 고쳤습니다.'],
    'mid.looseLyrics': ['{count} 個歌詞對不上音符，沒有讀入。', 'Lyrics that do not match any note and were not read: {count}.', '音符と合わない歌詞 {count} 個は読み込みませんでした。', '음표와 맞지 않는 가사 {count}개는 읽지 않았습니다.'],
    'mid.bendRange': ['音高寫成彎音，請確認目標軟體的彎音範圍是 ±{range} 半音。', 'Pitch is written as pitch bend. Make sure the bend range in the target software is ±{range} semitones.', 'ピッチをピッチベンドで書き込みました。変換先のベンド幅が ±{range} 半音であることを確認してください。', '피치를 피치 벤드로 썼습니다. 대상 소프트웨어의 벤드 범위가 ±{range}반음인지 확인하세요.'],
    'mid.bendLimited': ['{count} 個音符的音高超出彎音範圍 ±{range} 半音，已縮到範圍內。', 'Notes limited to the ±{range} semitone bend range: {count}.', '音符 {count} 個のピッチを、ベンド幅 ±{range} 半音の範囲に収めました。', '음표 {count}개의 피치를 벤드 범위 ±{range}반음 안으로 줄였습니다.'],
    'musicxml.grace': ['{count} 個裝飾音沒有讀入。', 'Grace notes not read: {count}.', '装飾音 {count} 個は読み込みませんでした。', '꾸밈음 {count}개는 읽지 않았습니다.'],
    'musicxml.unpitched': ['{count} 個沒有音高的音符（例如打擊樂）沒有讀入。', 'Unpitched notes, such as percussion, not read: {count}.', '打楽器など音高のない音符 {count} 個は読み込みませんでした。', '타악기처럼 음높이가 없는 음표 {count}개는 읽지 않았습니다.'],
    'musicxml.repeat': ['樂譜有反覆記號，只讀取一次，不會展開。', 'The score has repeats. They are read once and not expanded.', '楽譜に反復記号がありますが、展開せず 1 回だけ読み込みます。', '악보에 도돌이표가 있지만 펼치지 않고 한 번만 읽습니다.'],
    'musicxml.verses': ['樂譜有多段歌詞，只讀取第一段。', 'The score has several verses. Only the first is read.', '楽譜に複数の歌詞がありますが、1 番だけを読み込みます。', '악보에 가사가 여러 절 있지만 첫 절만 읽습니다.'],
};
const known = (code) => code in exports.TEXT || code in BROKEN;
exports.known = known;
function text(code, args = {}) {
    const at = Math.max(0, ORDER.indexOf(document.documentElement.lang));
    if (code in BROKEN) {
        args = { ...args, name: BROKEN[code] };
        code = 'broken';
    }
    return (exports.TEXT[code] ?? exports.TEXT['file.broken'])[at].replace(/\{(\w+)\}/g, (_, k) => String(args[k] ?? ''));
}
},
"src/ui/page.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
const at = (s) => document.querySelector(s);
const menu = at('#mobileMenuBtn'), overlay = at('#mobileMenuOverlay'), top = at('#backToTopBtn');
const toggle = (open) => {
    overlay.classList.toggle('active', open);
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
};
menu.addEventListener('click', () => toggle(!overlay.classList.contains('active')));
overlay.addEventListener('click', e => { if (e.target.closest('a'))
    toggle(false); });
addEventListener('keydown', e => { if (e.key === 'Escape')
    toggle(false); });
addEventListener('scroll', () => top.classList.toggle('show', scrollY > 300), { passive: true });
top.addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
const notices = document.querySelector('.notices');
at('.notices-btn').addEventListener('click', () => notices.showModal());
notices.addEventListener('click', e => {
    const r = notices.getBoundingClientRect(), outside = e.target === notices && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('.close-modal'))
        notices.close();
});
}
};
const loaded = {};
const require = id => { if (!loaded[id]) { loaded[id] = {}; modules[id](loaded[id], require); } return loaded[id]; };
require("src/ui/app.ts");
})();
