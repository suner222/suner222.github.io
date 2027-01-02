/* 工程轉換器：由 flow-core/ 建置，請勿直接修改。© 2027 森爾 SUNER */
window.SUNER_FLOW_CORE = function () {
"use strict";
const modules = {
"src/worker.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
const convert_1 = require("src/core/convert.ts");
const report_1 = require("src/core/report.ts");
let project = null;
const post = (message, transfer = []) => self.postMessage(message, transfer);
self.onmessage = async (e) => {
    const q = e.data;
    try {
        if (q.type === 'open') {
            project = null;
            const opened = await (0, convert_1.open)(q.bytes, q.name, q.options);
            project = opened.project;
            post({ id: q.id, ok: true, result: { info: opened.info, messages: opened.messages } });
        }
        else {
            if (!project)
                throw new report_1.FlowError('file.broken');
            const result = await (0, convert_1.convert)(project, q.target, q.tracks, q.options);
            post({ id: q.id, ok: true, result }, [result.bytes.buffer]);
        }
    }
    catch (error) {
        const f = error instanceof report_1.FlowError ? error : new report_1.FlowError('file.broken');
        post({ id: q.id, ok: false, error: { level: 'error', code: f.code, args: f.args } });
    }
};
},
"src/core/convert.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.convert = exports.open = exports.fileName = exports.baseName = exports.PLANNED = exports.FORMATS = void 0;
exports.detect = detect;
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const project_1 = require("src/core/project.ts");
const timing_1 = require("src/core/timing.ts");
const zip_1 = require("src/core/zip.ts");
const kvp_1 = require("src/formats/kvp.ts");
const ust_1 = require("src/formats/ust.ts");
const ustx_1 = require("src/formats/ustx.ts");
const ufdata_1 = require("src/formats/ufdata.ts");
const mid_1 = require("src/formats/mid.ts");
const musicxml_1 = require("src/formats/musicxml.ts");
const svp_1 = require("src/formats/svp.ts");
const s5p_1 = require("src/formats/s5p.ts");
const vsq_1 = require("src/formats/vsq.ts");
const vsqx_1 = require("src/formats/vsqx.ts");
const vpr_1 = require("src/formats/vpr.ts");
const dv_1 = require("src/formats/dv.ts");
const ccs_1 = require("src/formats/ccs.ts");
const tssln_1 = require("src/formats/tssln.ts");
const ppsf_1 = require("src/formats/ppsf.ts");
const acep_1 = require("src/formats/acep.ts");
exports.FORMATS = [kvp_1.kvp, ust_1.ust, ustx_1.ustx, vsq_1.vsq, mid_1.mid, musicxml_1.musicxml, ufdata_1.ufdata, svp_1.svp, s5p_1.s5p, vsqx_1.vsqx, vpr_1.vpr, dv_1.dv, ccs_1.ccs, tssln_1.tssln, ppsf_1.ppsf, acep_1.acep];
const ZIPPED = ['musicxml', 'vpr', 'ppsf'];
exports.PLANNED = [
    { name: 'YMP', test: (_, _h, e) => e === 'ymp' },
];
const extension = (name) => /\.([^.]+)$/.exec(name)?.[1].toLowerCase() ?? '';
const baseName = (name) => (0, text_1.clean)(name.replace(/\.[^.]+$/, ''), 120);
exports.baseName = baseName;
const fileName = (name) => (0, text_1.clean)(name, 120).replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+|[. ]+$/g, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '_$1') || 'SUNER';
exports.fileName = fileName;
function detect(bytes, name) {
    if (!bytes.length)
        throw new report_1.FlowError('file.empty');
    const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    const limit = (0, zip_1.isZip)(bytes) && extension(name) === 'vpr' ? limits_1.LIMITS.vprBytes : limits_1.LIMITS.fileBytes;
    if (bytes.length > limit)
        throw new report_1.FlowError('file.tooLarge', { limit: limit / 1048576 });
    const head = new TextDecoder(utf16).decode(bytes.subarray(0, 4096)), ext = extension(name), zip = (0, zip_1.isZip)(bytes), found = exports.FORMATS.find(f => (!zip || ZIPPED.includes(f.id)) && f.importer.detect(bytes, head));
    if (found)
        return found;
    const planned = exports.PLANNED.find(p => p.test(bytes, head, ext));
    if (planned)
        throw new report_1.FlowError('format.planned', { name: planned.name });
    if (zip)
        throw new report_1.FlowError('format.zip');
    const named = exports.FORMATS.find(f => f.extensions.includes(ext));
    throw named ? new report_1.FlowError('format.mismatch', { name: ext.toUpperCase() }) : new report_1.FlowError('format.unknown');
}
async function guarded(work, code) {
    try {
        return await work();
    }
    catch (e) {
        if (e instanceof report_1.FlowError)
            throw e;
        const failure = new report_1.FlowError(code);
        failure.cause = e;
        throw failure;
    }
}
const open = (bytes, name, options = {}) => guarded(async () => {
    const format = detect(bytes, name), report = new report_1.Report(), project = (0, project_1.normalize)(await format.importer.read(bytes, report, options), report);
    project.name ||= (0, exports.baseName)(name);
    project.tracks.forEach((t, i) => { t.name ||= project.tracks.length === 1 ? project.name : `Track ${i + 1}`; });
    const [m] = project.meters;
    return {
        project, messages: report.messages,
        info: {
            format: format.id, version: format.importer.version?.(bytes) ?? '', name: project.name, bpm: project.tempos[0].bpm, tempos: project.tempos.length,
            meter: `${m.numerator}/${m.denominator}`, meters: project.meters.length, seconds: (0, timing_1.msBetween)(project.tempos, 0, (0, timing_1.endTick)(project)) / 1000, notes: project.tracks.reduce((n, t) => n + t.notes.length, 0),
            tracks: project.tracks.map(t => ({ name: t.name, notes: t.notes.length, low: t.notes.reduce((k, n) => Math.min(k, n.key), 127), high: t.notes.reduce((k, n) => Math.max(k, n.key), 0),
                lyrics: t.notes.slice(0, 40).map(n => n.lyric).filter(l => l && !/^[-+]/.test(l)).join(' ').slice(0, 80), hasPitch: t.notes.some(n => n.pitch || n.vibrato) })),
        },
    };
}, 'file.broken');
exports.open = open;
const convert = (source, target, selected, options = {}) => guarded(async () => {
    const format = exports.FORMATS.find(f => f.id === target), { exporter, validator } = format, report = new report_1.Report(), tracks = source.tracks.filter((_, i) => selected.includes(i));
    if (!exporter || !validator)
        throw new report_1.FlowError('convert.failed');
    if (!tracks.length)
        throw new report_1.FlowError('track.none');
    const clone = structuredClone({ ...source, tracks }), files = [], names = new Set();
    const parts = format.single ? (0, project_1.monophonic)((0, project_1.quantize)(clone, report), report).tracks.map(t => ({ ...clone, tempos: clone.tempos.map(x => ({ ...x })), tracks: [t] })) : [clone];
    for (const part of parts) {
        const prepared = exporter.prepare(part, report, options), bytes = exporter.write(prepared, options), problems = await validator.check(bytes);
        if (problems.length)
            throw new report_1.FlowError('check.failed', { detail: problems[0] });
        const again = (0, project_1.normalize)(await format.importer.read(bytes, new report_1.Report(), {}), new report_1.Report()), wrong = (0, project_1.difference)(prepared, again, format.keeps);
        if (wrong)
            throw new report_1.FlowError('check.failed', { detail: wrong });
        const stem = (0, exports.fileName)(parts.length > 1 ? `${source.name} - ${part.tracks[0].name}` : source.name);
        let name = stem;
        for (let k = 2; names.has(name.toLowerCase()); k++)
            name = `${stem} (${k})`;
        names.add(name.toLowerCase());
        files.push({ name: `${name}.${format.extensions[0]}`, bytes });
    }
    if (files.length === 1)
        return { ...files[0], mime: format.mime, files: 1, messages: report.messages };
    report.info('file.zipped', { count: files.length });
    return { name: `${(0, exports.fileName)(source.name)} (UST).zip`, bytes: (0, zip_1.writeZip)(files), mime: 'application/zip', files: files.length, messages: report.messages };
}, 'convert.failed');
exports.convert = convert;
},
"src/core/report.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.Report = exports.FlowError = void 0;
class FlowError extends Error {
    code;
    args;
    constructor(code, args = {}) {
        super(code);
        this.code = code;
        this.args = args;
        this.name = 'FlowError';
    }
}
exports.FlowError = FlowError;
class Report {
    messages = [];
    add(level, code, args = {}) {
        const same = this.messages.find(m => m.code === code);
        if (!same) {
            this.messages.push({ level, code, args: { ...args } });
            return;
        }
        if (typeof args.count === 'number')
            same.args.count = Number(same.args.count ?? 0) + args.count;
    }
    info(code, args) { this.add('info', code, args); }
    warn(code, args) { this.add('warn', code, args); }
}
exports.Report = Report;
},
"src/core/limits.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIMITS = void 0;
exports.LIMITS = {
    fileBytes: 32 * 1024 * 1024,
    vprBytes: 256 * 1024 * 1024,
    unzippedBytes: 64 * 1024 * 1024,
    zipEntries: 4096,
    zipRatio: 200,
    depth: 64,
    xmlNodes: 2_000_000,
    tracks: 256,
    notes: 200_000,
    notesPerTrack: 65_536,
    points: 1_000_000,
    events: 2_000_000,
    tempos: 20_000,
    tick: 65_536 * 480,
    text: 256,
    name: 200,
};
},
"src/core/text.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.utf8 = exports.encodingNamed = void 0;
exports.tryDecode = tryDecode;
exports.decodeText = decodeText;
exports.clean = clean;
exports.singerName = singerName;
exports.encodeShiftJis = encodeShiftJis;
exports.num = num;
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const ENCODINGS = {
    UTF8: 'utf-8', SHIFTJIS: 'shift_jis', SJIS: 'shift_jis', CP932: 'shift_jis', MS932: 'shift_jis', WINDOWS31J: 'shift_jis',
    GBK: 'gb18030', GB2312: 'gb18030', GB18030: 'gb18030', CP936: 'gb18030', BIG5: 'big5', CP950: 'big5',
    EUCKR: 'euc-kr', CP949: 'euc-kr', UTF16: 'utf-16le', UTF16LE: 'utf-16le', UTF16BE: 'utf-16be', ISO88591: 'windows-1252', USASCII: 'utf-8', ASCII: 'utf-8',
};
const encodingNamed = (name) => ENCODINGS[name.toUpperCase().replace(/[-_ ]/g, '')];
exports.encodingNamed = encodingNamed;
function tryDecode(bytes, encoding) {
    try {
        return new TextDecoder(encoding, { fatal: true }).decode(bytes);
    }
    catch {
        return null;
    }
}
function bom(bytes) {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
        return 'utf-8';
    if (bytes[0] === 0xff && bytes[1] === 0xfe)
        return 'utf-16le';
    if (bytes[0] === 0xfe && bytes[1] === 0xff)
        return 'utf-16be';
    return null;
}
function decodeText(bytes, report, chosen, declared) {
    const certain = bom(bytes) ?? chosen ?? (declared ? (0, exports.encodingNamed)(declared) : undefined);
    if (declared && !certain)
        throw new report_1.FlowError('text.unknownEncoding', { name: declared.slice(0, 40) });
    if (certain) {
        const text = tryDecode(bytes, certain);
        if (text === null)
            throw new report_1.FlowError('text.badEncoding', { name: certain });
        return text;
    }
    const utf8 = tryDecode(bytes, 'utf-8');
    if (utf8 !== null)
        return utf8;
    const sjis = tryDecode(bytes, 'shift_jis');
    if (sjis === null)
        throw new report_1.FlowError('text.unknown');
    report.warn('text.guessed', { name: 'Shift_JIS' });
    return sjis;
}
function clean(value, limit = limits_1.LIMITS.text) {
    if (value === null || value === undefined)
        return '';
    const text = String(value).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').trim();
    return text.length > limit ? [...text.slice(0, limit)].join('').trim() : text;
}
function singerName(value) {
    const text = clean(value, 1024).replace(/^%[^%]*%/, '').replace(/[\\/]+$/, '');
    return clean(text.split(/[\\/]/).pop() ?? '', limits_1.LIMITS.name);
}
const utf8 = (text) => new TextEncoder().encode(text);
exports.utf8 = utf8;
let table = null;
function shiftJisTable() {
    if (table)
        return table;
    table = new Map();
    const decoder = new TextDecoder('shift_jis', { fatal: true });
    const put = (code, bytes) => {
        try {
            const c = decoder.decode(new Uint8Array(bytes));
            if ([...c].length === 1 && !table.has(c))
                table.set(c, code);
        }
        catch { }
    };
    for (let b = 0; b < 256; b++)
        put(b, [b]);
    for (let a = 0x81; a <= 0xfc; a++) {
        if (a >= 0xa0 && a < 0xe0)
            continue;
        for (let b = 0x40; b <= 0xfc; b++)
            if (b !== 0x7f)
                put(a << 8 | b, [a, b]);
    }
    for (const [from, to] of [['〜', '～'], ['−', '－'], ['—', '―']])
        if (!table.has(from) && table.has(to))
            table.set(from, table.get(to));
    return table;
}
function encodeShiftJis(text) {
    const codes = shiftJisTable(), out = [];
    for (const c of text) {
        const code = codes.get(c);
        if (code === undefined)
            throw new report_1.FlowError('ust.notShiftJis', { char: c });
        if (code > 255)
            out.push(code >> 8);
        out.push(code & 255);
    }
    return new Uint8Array(out);
}
function num(value, digits = 3) {
    const text = value.toFixed(digits);
    return (text.includes('.') ? text.replace(/\.?0+$/, '') : text).replace(/^-0$/, '0');
}
},
"src/core/project.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.cloneNote = void 0;
exports.normalize = normalize;
exports.quantize = quantize;
exports.monophonic = monophonic;
exports.difference = difference;
const types_1 = require("src/core/types.ts");
const limits_1 = require("src/core/limits.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const finite = (...values) => values.every(Number.isFinite);
function normalize(project, report) {
    if (project.tracks.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let total = 0, points = 0, odd = 0;
    const tracks = [];
    for (const track of project.tracks) {
        if ((total += track.notes.length) > limits_1.LIMITS.notes || track.notes.length > limits_1.LIMITS.notesPerTrack)
            throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
        const notes = [];
        for (const n of track.notes) {
            if (!finite(n.tick, n.duration, n.key))
                throw new report_1.FlowError('note.invalid');
            if (n.tick < 0 || n.duration <= 0 || n.tick + n.duration > limits_1.LIMITS.tick || n.key < 0 || n.key > 127 || !Number.isInteger(n.key)) {
                odd++;
                continue;
            }
            n.lyric = (0, text_1.clean)(n.lyric);
            n.phonemes = n.phonemes ? (0, text_1.clean)(n.phonemes, 1024) || undefined : undefined;
            if (n.pitch) {
                if ((points += n.pitch.length) > limits_1.LIMITS.points)
                    throw new report_1.FlowError('file.tooComplex');
                for (let i = 0; i < n.pitch.length; i++) {
                    const p = n.pitch[i];
                    if (!finite(p.tick, p.value))
                        throw new report_1.FlowError('pitch.invalid');
                    p.value = Math.max(-127, Math.min(127, p.value));
                    if (i && p.tick < n.pitch[i - 1].tick)
                        throw new report_1.FlowError('pitch.invalid');
                }
                if (!n.pitch.length)
                    n.pitch = undefined;
            }
            if (n.vibrato) {
                const v = n.vibrato;
                if (!finite(v.from, v.to, v.periodMs, v.depth, v.fadeIn, v.fadeOut, v.phase, v.drift) || v.depth <= 0 || v.periodMs < 5 || v.to <= v.from)
                    n.vibrato = undefined;
            }
            notes.push(n);
        }
        notes.sort((a, b) => a.tick - b.tick || b.key - a.key);
        if (notes.length)
            tracks.push({ ...track, name: (0, text_1.clean)(track.name, limits_1.LIMITS.name), notes });
    }
    if (odd)
        report.warn('note.outOfRange', { count: odd });
    const empty = project.tracks.length - tracks.length;
    if (!tracks.length)
        throw new report_1.FlowError('project.empty');
    if (empty)
        report.info('track.empty', { count: empty });
    if (project.tempos.length > limits_1.LIMITS.tempos || project.meters.length > limits_1.LIMITS.tempos)
        throw new report_1.FlowError('file.tooComplex');
    for (const t of project.tempos)
        if (!finite(t.tick, t.bpm) || t.tick < 0 || t.bpm < 1 || t.bpm > 10000)
            throw new report_1.FlowError('tempo.invalid');
    for (const m of project.meters)
        if (!Number.isInteger(m.bar) || m.bar < 0 || !Number.isInteger(m.numerator) || m.numerator < 1 || m.numerator > 255 || ![1, 2, 4, 8, 16, 32, 64, 128].includes(m.denominator))
            throw new report_1.FlowError('meter.invalid');
    const tempos = [...project.tempos].sort((a, b) => a.tick - b.tick).filter((t, i, all) => all[i + 1]?.tick !== t.tick).filter((t, i, all) => !i || t.bpm !== all[i - 1].bpm);
    const meters = [...project.meters].sort((a, b) => a.bar - b.bar).filter((m, i, all) => all[i + 1]?.bar !== m.bar).filter((m, i, all) => !i || m.numerator !== all[i - 1].numerator || m.denominator !== all[i - 1].denominator);
    if (!tempos.length || tempos[0].tick > 0)
        tempos.unshift({ tick: 0, bpm: 120 });
    if (!meters.length || meters[0].bar > 0)
        meters.unshift({ bar: 0, numerator: 4, denominator: 4 });
    return { name: (0, text_1.clean)(project.name, limits_1.LIMITS.name), tempos, meters, tracks };
}
const cloneNote = (n) => ({ ...n, pitch: n.pitch?.map(p => ({ ...p })), vibrato: n.vibrato && { ...n.vibrato } });
exports.cloneNote = cloneNote;
function quantize(project, report, scale = 1) {
    let moved = 0;
    const round = (v) => Math.round(v * scale) / scale;
    const tracks = project.tracks.map(track => ({ ...track, notes: track.notes.map(source => {
            const n = (0, exports.cloneNote)(source), from = round(n.tick), to = Math.max(from + 1 / scale, round(n.tick + n.duration));
            if (Math.abs(from - n.tick) > 1e-6 || Math.abs(to - n.tick - n.duration) > 1e-6)
                moved++;
            n.tick = from;
            n.duration = to - from;
            return n;
        }) }));
    if (moved)
        report.info('note.rounded', { count: moved });
    const tempos = project.tempos.map(t => ({ ...t, tick: round(t.tick) })).filter((t, i, all) => all[i + 1]?.tick !== t.tick).filter((t, i, all) => !i || t.bpm !== all[i - 1].bpm);
    return { ...project, tempos, tracks };
}
function monophonic(project, report) {
    const tracks = [];
    let trimmed = 0;
    for (const track of project.tracks) {
        const lanes = [];
        for (const source of track.notes) {
            const n = (0, exports.cloneNote)(source);
            const lane = lanes.find(l => {
                const last = l[l.length - 1], over = last.tick + last.duration - n.tick;
                return over <= 0 || (over <= Math.min(30, last.duration / 2) && n.tick > last.tick);
            });
            if (!lane) {
                lanes.push([n]);
                continue;
            }
            const last = lane[lane.length - 1];
            if (last.tick + last.duration > n.tick) {
                last.duration = n.tick - last.tick;
                trimmed++;
            }
            lane.push(n);
        }
        if (lanes.length > 1)
            report.warn('track.split', { count: lanes.length - 1 });
        lanes.forEach((notes, i) => tracks.push({ ...track, name: i ? `${track.name || 'Track'} (${i + 1})` : track.name, notes }));
    }
    if (trimmed)
        report.info('note.trimmed', { count: trimmed });
    return { ...project, tracks };
}
function sameTempos(a, b) {
    let i = 0, j = 0;
    for (const tick of [...a, ...b].map(t => t.tick).sort((x, y) => x - y)) {
        while (a[i + 1]?.tick <= tick + 0.01)
            i++;
        while (b[j + 1]?.tick <= tick + 0.01)
            j++;
        if (Math.abs(a[i].bpm - b[j].bpm) > 0.01)
            return false;
    }
    return true;
}
function difference(a, b, has) {
    if (a.tracks.length !== b.tracks.length)
        return `tracks ${a.tracks.length}/${b.tracks.length}`;
    for (let t = 0; t < a.tracks.length; t++) {
        const x = a.tracks[t].notes, y = b.tracks[t].notes;
        if (x.length !== y.length)
            return `track ${t + 1} notes ${x.length}/${y.length}`;
        for (let i = 0; i < x.length; i++) {
            const p = x[i], q = y[i];
            if (Math.abs(p.tick - q.tick) > 0.01 || Math.abs(p.duration - q.duration) > 0.01 || p.key !== q.key || !(0, types_1.sameLyric)(p.lyric, q.lyric))
                return `track ${t + 1} note ${i + 1}: ${p.tick},${p.duration},${p.key},${p.lyric} / ${q.tick},${q.duration},${q.key},${q.lyric}`;
        }
    }
    if (has.tempo) {
        if (!sameTempos(a.tempos, b.tempos))
            return 'tempo';
    }
    else if (Math.abs(a.tempos[0].bpm - b.tempos[0].bpm) > 0.01)
        return 'tempo';
    if (has.meter && JSON.stringify(a.meters) !== JSON.stringify(b.meters))
        return 'meter';
    return null;
}
},
"src/core/types.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.isExtend = exports.sameLyric = exports.EXTEND = exports.PPQ = void 0;
exports.PPQ = 480;
exports.EXTEND = '+~';
const sameLyric = (a, b) => a === b || ((0, exports.isExtend)(a) && (0, exports.isExtend)(b));
exports.sameLyric = sameLyric;
const isExtend = (lyric) => lyric === exports.EXTEND || lyric === '-' || lyric === '+*';
exports.isExtend = isExtend;
},
"src/core/timing.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.barLength = void 0;
exports.msBetween = msBetween;
exports.tickAfter = tickAfter;
exports.meterTicks = meterTicks;
exports.metersFromTicks = metersFromTicks;
exports.endTick = endTick;
const types_1 = require("src/core/types.ts");
function msBetween(tempos, a, b) {
    if (b < a)
        return -msBetween(tempos, b, a);
    let ms = 0, at = a, i = indexAt(tempos, a);
    for (; i + 1 < tempos.length && tempos[i + 1].tick < b; i++) {
        ms += (tempos[i + 1].tick - at) * 60000 / (tempos[i].bpm * types_1.PPQ);
        at = tempos[i + 1].tick;
    }
    return ms + (b - at) * 60000 / (tempos[i].bpm * types_1.PPQ);
}
function tickAfter(tempos, start, ms) {
    let i = indexAt(tempos, start), at = start, left = ms;
    if (left >= 0) {
        for (; i + 1 < tempos.length; i++) {
            const span = (tempos[i + 1].tick - at) * 60000 / (tempos[i].bpm * types_1.PPQ);
            if (left <= span)
                break;
            left -= span;
            at = tempos[i + 1].tick;
        }
    }
    else {
        for (; i > 0; i--) {
            const span = (at - tempos[i].tick) * 60000 / (tempos[i].bpm * types_1.PPQ);
            if (-left <= span)
                break;
            left += span;
            at = tempos[i].tick;
        }
    }
    return at + left * tempos[i].bpm * types_1.PPQ / 60000;
}
function indexAt(tempos, tick) {
    let low = 0, high = tempos.length - 1;
    while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (tempos[mid].tick <= tick)
            low = mid;
        else
            high = mid - 1;
    }
    return low;
}
const barLength = (m) => m.numerator * 4 * types_1.PPQ / m.denominator;
exports.barLength = barLength;
function meterTicks(meters) {
    const ticks = [0];
    for (let i = 1; i < meters.length; i++)
        ticks.push(ticks[i - 1] + (meters[i].bar - meters[i - 1].bar) * (0, exports.barLength)(meters[i - 1]));
    return ticks;
}
function metersFromTicks(list) {
    const sorted = [...list].sort((a, b) => a.tick - b.tick), meters = [];
    let moved = 0, start = 0;
    if (!sorted.length || sorted[0].tick > 0)
        sorted.unshift({ tick: 0, numerator: 4, denominator: 4 });
    for (const m of sorted) {
        const last = meters.at(-1);
        if (!last) {
            meters.push({ bar: 0, numerator: m.numerator, denominator: m.denominator });
            continue;
        }
        const bars = (m.tick - start) / (0, exports.barLength)(last), whole = Math.round(bars);
        if (Math.abs(bars - whole) > 1e-6)
            moved++;
        start += whole * (0, exports.barLength)(last);
        meters.push({ bar: last.bar + whole, numerator: m.numerator, denominator: m.denominator });
    }
    return { meters, moved };
}
function endTick(project) {
    let end = 0;
    for (const t of project.tracks)
        for (const n of t.notes)
            end = Math.max(end, n.tick + n.duration);
    return end;
}
},
"src/core/zip.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZipReader = exports.isZip = void 0;
exports.crc32 = crc32;
exports.writeZip = writeZip;
const limits_1 = require("src/core/limits.ts");
const report_1 = require("src/core/report.ts");
const isZip = (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;
exports.isZip = isZip;
class ZipReader {
    bytes;
    entries = [];
    spent = 0;
    constructor(bytes) {
        this.bytes = bytes;
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        let end = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
            if (view.getUint32(i, true) === 0x06054b50) {
                end = i;
                break;
            }
        if (end < 0)
            throw new report_1.FlowError('zip.broken');
        const count = view.getUint16(end + 10, true);
        let at = view.getUint32(end + 16, true);
        if (count > limits_1.LIMITS.zipEntries)
            throw new report_1.FlowError('zip.tooLarge');
        for (let i = 0; i < count; i++) {
            if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50)
                throw new report_1.FlowError('zip.broken');
            const nameLength = view.getUint16(at + 28, true);
            this.entries.push({
                flags: view.getUint16(at + 8, true), method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true),
                packed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), offset: view.getUint32(at + 42, true),
                name: new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)),
            });
            at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
        }
    }
    async read(name) {
        const e = this.entries.find(x => x.name === name);
        if (!e)
            return null;
        const { bytes } = this, view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        if (e.flags & 1)
            throw new report_1.FlowError('zip.encrypted');
        if (e.size > limits_1.LIMITS.unzippedBytes || e.size > Math.max(e.packed, 1) * limits_1.LIMITS.zipRatio + 65536)
            throw new report_1.FlowError('zip.tooLarge');
        if (e.offset + 30 > bytes.length || view.getUint32(e.offset, true) !== 0x04034b50)
            throw new report_1.FlowError('zip.broken');
        const from = e.offset + 30 + view.getUint16(e.offset + 26, true) + view.getUint16(e.offset + 28, true);
        if (from + e.packed > bytes.length)
            throw new report_1.FlowError('zip.broken');
        const packed = bytes.slice(from, from + e.packed);
        let data;
        if (e.method === 0)
            data = packed;
        else if (e.method === 8)
            data = await this.inflate(packed, e.packed);
        else
            throw new report_1.FlowError('zip.method');
        this.spend(e.method === 0 ? data.length : 0);
        if (data.length !== e.size || crc32(data) !== e.crc)
            throw new report_1.FlowError('zip.broken');
        return data;
    }
    spend(n) { if ((this.spent += n) > limits_1.LIMITS.unzippedBytes)
        throw new report_1.FlowError('zip.tooLarge'); }
    async inflate(packed, packedSize) {
        const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const parts = [];
        let total = 0;
        try {
            for (;;) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                total += value.length;
                this.spend(value.length);
                if (total > packedSize * limits_1.LIMITS.zipRatio + 65536)
                    throw new report_1.FlowError('zip.tooLarge');
                parts.push(value);
            }
        }
        catch (e) {
            reader.cancel().catch(() => { });
            throw e instanceof report_1.FlowError ? e : new report_1.FlowError('zip.broken');
        }
        const out = new Uint8Array(total);
        let at = 0;
        for (const p of parts) {
            out.set(p, at);
            at += p.length;
        }
        return out;
    }
}
exports.ZipReader = ZipReader;
let crcTable = null;
function crc32(data) {
    crcTable ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++)
        n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
    let c = 0xffffffff;
    for (const b of data)
        c = crcTable[(c ^ b) & 255] ^ c >>> 8;
    return (c ^ 0xffffffff) >>> 0;
}
function writeZip(files) {
    const parts = [], directory = [];
    let at = 0;
    const head = (size, fill) => { const b = new Uint8Array(size); fill(new DataView(b.buffer)); return b; };
    for (const f of files) {
        const name = new TextEncoder().encode(f.name), crc = crc32(f.bytes), offset = at;
        const common = (v, p) => {
            v.setUint16(p, 20, true);
            v.setUint16(p + 2, 0x0800, true);
            v.setUint16(p + 8, 0x0021, true);
            v.setUint32(p + 10, crc, true);
            v.setUint32(p + 14, f.bytes.length, true);
            v.setUint32(p + 18, f.bytes.length, true);
            v.setUint16(p + 22, name.length, true);
        };
        for (const p of [head(30, v => { v.setUint32(0, 0x04034b50, true); common(v, 4); }), name, f.bytes]) {
            parts.push(p);
            at += p.length;
        }
        directory.push(head(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, offset, true); }), name);
    }
    const size = directory.reduce((n, d) => n + d.length, 0);
    const all = [...parts, ...directory, head(22, v => {
            v.setUint32(0, 0x06054b50, true);
            v.setUint16(8, files.length, true);
            v.setUint16(10, files.length, true);
            v.setUint32(12, size, true);
            v.setUint32(16, at, true);
        })];
    const out = new Uint8Array(at + size + 22);
    let p = 0;
    for (const a of all) {
        out.set(a, p);
        p += a.length;
    }
    return out;
}
},
"src/formats/kvp.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.kvp = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const json_1 = require("src/core/json.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const pitch_1 = require("src/core/pitch.ts");
const ust_1 = require("src/formats/ust.ts");
const losses_1 = require("src/core/losses.ts");
const BAD = 'kvp.broken';
const LANGUAGES = [['繁體中文', 'zh-Hant'], ['日本語', 'ja'], ['English', 'en'], ['한국어', 'ko']];
const ENGINES = ['utau', 'diffsinger', 'deepvocal'];
const MAX = { tracks: 16, notes: 16384, points: 8192 };
const text = (v) => typeof v === 'string' ? v : '';
const n = (v, fallback, low, high) => Math.min(high, Math.max(low, (0, json_1.optionalNumber)(v, BAD) ?? fallback));
const ticks = (beat) => { const t = beat * types_1.PPQ, r = Math.round(t); return Math.abs(t - r) < 1e-6 ? r : t; };
function curve(v) {
    if (!Array.isArray(v))
        return [];
    const points = v.slice(0, MAX.points).filter(p => Array.isArray(p) && p.length === 2).map(p => ({ time: n(p[0], 0, 0, 1), value: n(p[1], 0, -12, 12) }));
    return points.sort((a, b) => a.time - b.time).filter((p, i, all) => !i || p.time !== all[i - 1].time);
}
const sections = (v) => (Array.isArray(v) ? v : []).map(curve).filter(c => c.length >= 2);
const smooth = (v) => { const u = Math.min(1, Math.max(0, v)); return u * u * (3 - 2 * u); };
const valueAt = (c, t) => (0, pitch_1.curveAt)(c.map(p => ({ tick: p.time, value: p.value, shape: 'l' })), t);
function pitchOf(note, j, bpm) {
    const base = curve(j.sourcePitch), control = curve(j.pitch), drawn = sections(j.drawnPitch), fixed = sections(j.fixedPitch);
    if (!control.length && !drawn.length && !fixed.length)
        return base.length ? base.map(p => ({ tick: p.time * note.duration, value: p.value, shape: 'l' })) : undefined;
    const edge = 0.030 * bpm / 60 * types_1.PPQ / note.duration;
    const over = (under, c, t) => {
        const from = c[0].time, to = c[c.length - 1].time;
        if (c.length === 1)
            return under + (c[0].value - under) * (1 - smooth(Math.abs(t - from) / edge));
        if (t < from || t > to)
            return under;
        const taper = Math.min(edge, (to - from) / 3), left = from <= 1e-7 ? 1 : smooth((t - from) / taper), right = to >= 1 - 1e-7 ? 1 : smooth((to - t) / taper);
        return under + (valueAt(c, t) - under) * Math.min(left, right);
    };
    const at = new Set([0, 1]);
    for (const c of [base, control, ...drawn, ...fixed])
        for (const p of c)
            at.add(p.time);
    for (const c of fixed) {
        at.add(Math.max(0, c[0].time - 1e-4));
        at.add(Math.min(1, c[c.length - 1].time + 1e-4));
    }
    for (let t = 0; t < note.duration; t += 5)
        at.add(t / note.duration);
    const points = [...at].sort((a, b) => a - b).map(t => {
        const hold = fixed.find(c => t >= c[0].time && t <= c[c.length - 1].time);
        let value = valueAt(base, t);
        if (hold)
            value = valueAt(hold, t);
        else {
            if (control.length)
                value = over(value, control, t);
            const d = drawn.find(c => t >= c[0].time && t <= c[c.length - 1].time);
            if (d)
                value = over(value, d, t);
        }
        return { tick: t * note.duration, value, shape: 'l' };
    });
    return (0, pitch_1.simplify)(points, 0.002);
}
function read(bytes, report) {
    const root = (0, json_1.object)((0, json_1.parseJson)(bytes), BAD);
    if (root.format !== 'KiyoVocal' && root.format !== '12Nova')
        throw new report_1.FlowError(BAD);
    if (root.version !== 1 && root.version !== 2)
        throw new report_1.FlowError('kvp.version', { version: (0, text_1.clean)(root.version, 20) });
    const bpm = n(root.tempo, 120, 20, 400), numerator = Math.trunc(n(root.numerator, 4, 1, 32)), d = Math.trunc(n(root.denominator, 4, 1, 32));
    const meter = { numerator, denominator: [1, 2, 4, 8, 16, 32].includes(d) ? d : 4 };
    let tempos = (0, json_1.list)(root.sourceTempos ?? [], BAD).map(x => { const t = (0, json_1.object)(x, BAD); return { tick: ticks(n(t.beat, 0, 0, 65536)), bpm: n(t.bpm, 120, 1e-8, 6e7) }; }).sort((a, b) => a.tick - b.tick);
    if (!tempos.length || tempos[0].tick > 0 || Math.abs(tempos[0].bpm - bpm) > 1e-6) {
        if (tempos.length > 1)
            report.info('kvp.tempoChanged');
        tempos = [{ tick: 0, bpm }];
    }
    else if (tempos.length > 1)
        report.info('kvp.sourceTempos');
    const source = (0, json_1.list)(root.sourceMeters ?? [], BAD).map(x => { const m = (0, json_1.object)(x, BAD); return { at: n(m.at, 0, 0, 65536), numerator: Math.trunc(n(m.numerator, 4, 1, 255)), denominator: Math.trunc(n(m.denominator, 4, 1, 128)), byBar: m.byBar === true }; }).sort((a, b) => a.at - b.at);
    let meters = [{ bar: 0, ...meter }];
    if (source.length && source[0].at === 0 && source[0].numerator === meter.numerator && source[0].denominator === meter.denominator)
        meters = source.every(m => m.byBar) ? source.map(m => ({ bar: Math.round(m.at), numerator: m.numerator, denominator: m.denominator })) : (0, timing_1.metersFromTicks)(source.map(m => ({ tick: ticks(m.at), numerator: m.numerator, denominator: m.denominator }))).meters;
    const bad = { count: 0 };
    let offsets = 0;
    const projectEngine = ENGINES.find(e => e === root.engine);
    const track = (j) => {
        const language = LANGUAGES.find(l => l[0] === j.language)?.[1], mix = j.mix ? (0, json_1.object)(j.mix, BAD) : {};
        const engine = j.trackEngine ? ENGINES.find(e => e === j.trackEngine) : projectEngine, notes = [];
        const items = (0, json_1.list)(j.notes, BAD).map(x => (0, json_1.object)(x, BAD)).sort((a, b) => n(a.start, 0, 0, 65536) - n(b.start, 0, 0, 65536));
        if (items.length > MAX.notes)
            throw new report_1.FlowError('limit.notes', { limit: MAX.notes });
        for (const x of items) {
            const start = n(x.start, 0, 0, 65536), duration = Math.min(n(x.duration, 1, 1e-12, 65536), 65536 - start), lyric = (0, text_1.clean)(x.lyric), phonemes = (0, text_1.clean)(x.phonemes, 1024);
            const note = { tick: ticks(start), duration: ticks(start + duration) - ticks(start), key: Math.trunc(n(x.key, 60, 0, 127)), lyric: lyric === '-' && !phonemes && engine !== 'utau' ? types_1.EXTEND : lyric === '+*' ? types_1.EXTEND : lyric,
                language: LANGUAGES.find(l => l[0] === x.language)?.[1], phonemes: phonemes || undefined };
            const v = x.vibrato ? (0, json_1.object)(x.vibrato, BAD) : {}, from = n(v.onset, .55, 0, 1), to = Math.max(from, n(v.end, 1, 0, 1)), depth = n(v.depth, 0, 0, 3), rate = n(v.rate, 5.5, 1, 12);
            const edited = [x.pitch, x.drawnPitch, x.fixedPitch].some(c => Array.isArray(c) && c.length) || depth > 0;
            const raw = x.ustPitch ? (0, json_1.object)(x.ustPitch, BAD) : null, fields = raw ? new Map(Object.entries(raw).map(([k, s]) => [k, text(s)])) : null;
            if (fields && !edited && (fields.get('PBS') || (fields.get('VBR') && !['PitchBend', 'Pitches', 'Piches'].some(k => fields.get(k)))))
                (0, ust_1.readUstPitch)(fields, note, notes.at(-1), tempos, bad);
            else
                note.pitch = pitchOf(note, x, bpm);
            if (depth > 0 && to > from) {
                const ms = (0, timing_1.msBetween)([{ tick: 0, bpm }], 0, (to - from) * note.duration), share = (s) => ms > 0 ? Math.min(1, s * 1000 / ms) : 0;
                const elapsed = n(v.elapsedBeats, 0, 0, 65536) * 60 / bpm;
                note.vibrato = { from, to, depth, periodMs: 1000 / rate, fadeIn: share(n(v.fadeIn, .1, 0, 10)), fadeOut: share(n(v.fadeOut, 0, 0, 10)), phase: (n(v.phase, 0, 0, 1) + rate * elapsed) % 1, drift: 0 };
            }
            if (Array.isArray(x.phoneOffsets) && x.phoneOffsets.length)
                offsets++;
            notes.push(note);
        }
        return { name: (0, text_1.clean)(j.name) || (0, text_1.clean)(j.sourceTrack), notes, engine, language, singer: (0, text_1.singerName)(j.sourceSinger) || undefined,
            mix: { volumeDb: n(mix.volumeDb, 0, -60, 6), pan: n(mix.pan, 0, -1, 1), solo: mix.solo === true, mute: mix.mute === true } };
    };
    const extra = (0, json_1.list)(root.extraMidiTracks ?? [], BAD);
    if (extra.length >= MAX.tracks)
        throw new report_1.FlowError(BAD);
    const tracks = [root, ...extra.map(x => (0, json_1.object)(x, BAD))].map(track);
    if (bad.count)
        report.warn('ust.badPitch', { count: bad.count });
    if (offsets)
        report.info('kvp.phoneOffsets', { count: offsets });
    const audio = (0, json_1.list)(root.backingTracks ?? [], BAD).filter(x => x?.clip).length;
    if (audio)
        report.info('audio.unread', { count: audio });
    report.info('kvp.scope');
    return { name: '', tempos, meters, tracks };
}
const unfit = (v) => v.depth > 3 || v.periodMs < 1000 / 12 || v.periodMs > 1000 || v.drift !== 0;
function prepare(source, report) {
    const project = (0, project_1.monophonic)(source, report);
    if (project.tracks.length > MAX.tracks)
        throw new report_1.FlowError('kvp.tracks', { limit: MAX.tracks, count: project.tracks.length });
    if (project.tracks.some(t => t.notes.length > MAX.notes))
        throw new report_1.FlowError('limit.notes', { limit: MAX.notes });
    const [first] = project.tempos, [m] = project.meters;
    if (first.bpm < 20 || first.bpm > 400)
        throw new report_1.FlowError('kvp.tempo', { bpm: first.bpm });
    if (m.numerator > 32 || m.denominator > 32)
        throw new report_1.FlowError('kvp.meter', { meter: `${m.numerator}/${m.denominator}` });
    if (project.tempos.length > 1)
        report.warn('kvp.singleTempo', { bpm: Math.round(first.bpm * 1000) / 1000, count: project.tempos.length - 1 });
    if (project.meters.length > 1)
        report.info('kvp.singleMeter', { meter: `${m.numerator}/${m.denominator}` });
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, phonemes: true, mix: true, language: true, tempo: true, meter: true, singer: true });
    (0, ust_1.bakeVibrato)(project, report, unfit);
    let limited = 0;
    for (const t of project.tracks) {
        const flat = t.notes.map((_, i) => (0, pitch_1.flatPitch)(t.notes, i, project.tempos, false));
        flat.forEach((points, i) => {
            if (points?.some(p => Math.abs(p.value) > 12)) {
                limited++;
                for (const p of points)
                    p.value = Math.max(-12, Math.min(12, p.value));
            }
            t.notes[i].pitch = points && points.length > MAX.points ? points.filter((_, k) => k % Math.ceil(points.length / MAX.points) === 0) : points;
        });
    }
    if (limited)
        report.warn('kvp.pitchLimited', { count: limited });
    return project;
}
function write(project) {
    const bar = (0, timing_1.barLength)(project.meters[0]), { bpm } = project.tempos[0], name = (l) => LANGUAGES.find(x => x[1] === l)?.[0];
    const track = (t) => {
        const first = t.notes[0], last = t.notes[t.notes.length - 1];
        return {
            name: t.name, sourceTrack: t.name, language: name(t.language) ?? '未指定', sourceSinger: t.singer ?? '', sourcePhonemizer: '', voicebankPath: '', voicebankVersion: '',
            ...(t.engine ? { trackEngine: t.engine } : {}),
            mix: { volumeDb: Math.max(-60, Math.min(6, t.mix?.volumeDb ?? 0)), pan: t.mix?.pan ?? 0, solo: !!t.mix?.solo, mute: !!t.mix?.mute },
            nextNoteId: t.notes.length + 1,
            midiClips: [[Math.floor(first.tick / bar) * bar / types_1.PPQ, Math.min(65536, Math.ceil((last.tick + last.duration) / bar) * bar / types_1.PPQ)]],
            notes: t.notes.map((x, i) => {
                const v = x.vibrato, seconds = v ? (0, timing_1.msBetween)([{ tick: 0, bpm }], 0, (v.to - v.from) * x.duration) / 1000 : 0;
                return {
                    id: i + 1, start: x.tick / types_1.PPQ, duration: x.duration / types_1.PPQ, key: x.key, lyric: x.lyric, phonemes: x.phonemes ?? '', sourcePhonemes: '', language: name(x.language) ?? '', pitch: [],
                    sourcePitch: (x.pitch ?? []).map(p => [Math.min(1, Math.max(0, p.tick / x.duration)), Math.round(p.value * 1e5) / 1e5]), drawnPitch: [], fixedPitch: [],
                    vibrato: v ? { depth: v.depth, rate: 1000 / v.periodMs, onset: v.from, elapsedBeats: 0, phase: v.phase, end: v.to, fadeIn: Math.min(10, v.fadeIn * seconds), fadeOut: Math.min(10, v.fadeOut * seconds) }
                        : { depth: 0, rate: 5.5, onset: .55, elapsedBeats: 0, phase: 0, end: 1, fadeIn: .1, fadeOut: 0 },
                };
            }),
        };
    };
    const [main, ...extra] = project.tracks, engine = project.tracks.find(t => t.engine)?.engine;
    return (0, text_1.utf8)(JSON.stringify({
        format: 'KiyoVocal', version: 1, ...track(main), extraMidiTracks: extra.map(track), ...(engine ? { engine } : {}),
        tempo: bpm, numerator: project.meters[0].numerator, denominator: project.meters[0].denominator,
        sourceTempos: project.tempos.map(t => ({ beat: t.tick / types_1.PPQ, bpm: t.bpm })),
        sourceMeters: project.meters.map(m => ({ at: m.bar, numerator: m.numerator, denominator: m.denominator, byBar: true })),
    }));
}
function check(bytes) {
    const bad = [], root = (0, json_1.object)((0, json_1.parseJson)(bytes), BAD), within = (v, low, high) => typeof v === 'number' && v >= low && v <= high;
    if (bytes.length > 64 * 1024 * 1024)
        bad.push('size');
    if (root.format !== 'KiyoVocal' || root.version !== 1)
        bad.push('header');
    if (!within(root.tempo, 20, 400) || !within(root.numerator, 1, 32) || ![1, 2, 4, 8, 16, 32].includes(root.denominator))
        bad.push('timing');
    const all = [root, ...(0, json_1.list)(root.extraMidiTracks, BAD).map(x => (0, json_1.object)(x, BAD))];
    if (all.length > MAX.tracks)
        bad.push('tracks');
    all.forEach((t, k) => {
        const notes = (0, json_1.list)(t.notes, BAD).map(x => (0, json_1.object)(x, BAD)), ids = new Set(), clips = (0, json_1.list)(t.midiClips, BAD);
        if (notes.length > MAX.notes)
            bad.push(`track ${k} size`);
        let end = 0;
        for (const x of notes) {
            const start = x.start, stop = start + x.duration, id = (0, json_1.int)(x.id, BAD), points = x.sourcePitch;
            if (id <= 0 || ids.has(id) || !within(start, 0, 65536) || !(stop > start) || stop > 65536 || start + 1e-9 < end || !Number.isInteger(x.key) || !within(x.key, 0, 127) || !clips.some(c => start >= c[0] - 1e-9 && stop <= c[1] + 1e-9)) {
                bad.push(`track ${k} note ${id}`);
                break;
            }
            if (points.length > MAX.points || points.some((p, i) => !within(p[0], 0, 1) || !within(p[1], -12, 12) || (i > 0 && p[0] < points[i - 1][0]))) {
                bad.push(`track ${k} pitch ${id}`);
                break;
            }
            ids.add(id);
            end = stop;
        }
    });
    return bad;
}
exports.kvp = {
    id: 'kvp', extensions: ['kvp'], mime: 'application/json', keeps: { tempo: true, meter: true },
    importer: {
        detect: (b, head) => /^\s*\{/.test(head) && /"format"\s*:\s*"(KiyoVocal|12Nova)"/.test(b.length <= 4096 ? head : new TextDecoder().decode(b)),
        read, version: b => { const m = /"version"\s*:\s*(\d+)\s*[,}]/.exec(new TextDecoder().decode(b)); return m?.[1] ?? ''; },
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/json.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.reader = void 0;
exports.parseJson = parseJson;
exports.object = object;
exports.list = list;
exports.optionalNumber = optionalNumber;
exports.int = int;
const limits_1 = require("src/core/limits.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
function parseJson(bytes) {
    let depth = 0, quoted = false;
    for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if (quoted) {
            if (b === 0x5c)
                i++;
            else if (b === 0x22)
                quoted = false;
        }
        else if (b === 0x22)
            quoted = true;
        else if (b === 0x7b || b === 0x5b) {
            if (++depth > limits_1.LIMITS.depth)
                throw new report_1.FlowError('file.tooComplex');
        }
        else if (b === 0x7d || b === 0x5d)
            depth--;
    }
    const text = (0, text_1.tryDecode)(bytes, 'utf-8');
    if (text === null)
        throw new report_1.FlowError('text.badEncoding', { name: 'UTF-8' });
    try {
        return JSON.parse(text);
    }
    catch {
        throw new report_1.FlowError('json.broken');
    }
}
function object(value, code) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        throw new report_1.FlowError(code);
    return value;
}
function list(value, code) {
    if (!Array.isArray(value))
        throw new report_1.FlowError(code);
    if (value.length > limits_1.LIMITS.points)
        throw new report_1.FlowError('file.tooComplex');
    return value;
}
function optionalNumber(value, code) {
    if (value === null || value === undefined)
        return null;
    if (typeof value !== 'number' || !Number.isFinite(value))
        throw new report_1.FlowError(code);
    return value;
}
function int(value, code) {
    if (typeof value !== 'number' || !Number.isSafeInteger(value))
        throw new report_1.FlowError(code);
    return value;
}
const reader = (code) => ({
    some: (v, fallback) => optionalNumber(v, code) ?? fallback,
    maybe: (v) => v === undefined || v === null ? [] : list(v, code),
    inner: (v) => v === undefined || v === null ? {} : object(v, code),
});
exports.reader = reader;
},
"src/core/pitch.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.endsEarly = exports.touches = void 0;
exports.curveAt = curveAt;
exports.vibratoAt = vibratoAt;
exports.fromSamples = fromSamples;
exports.simplify = simplify;
exports.flatPitch = flatPitch;
const timing_1 = require("src/core/timing.ts");
const shaped = (shape, u) => shape === 'io' ? (1 - Math.cos(Math.PI * u)) / 2 : shape === 'i' ? 1 - Math.cos(Math.PI * u / 2) : shape === 'o' ? Math.sin(Math.PI * u / 2) : u;
function curveAt(points, tick) {
    if (!points.length)
        return 0;
    if (tick <= points[0].tick)
        return points[0].value;
    let low = 0, high = points.length - 1;
    if (tick >= points[high].tick)
        return points[high].value;
    while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (points[mid].tick <= tick)
            low = mid;
        else
            high = mid;
    }
    const a = points[low], b = points[high];
    return b.tick > a.tick ? a.value + (b.value - a.value) * shaped(a.shape, (tick - a.tick) / (b.tick - a.tick)) : b.value;
}
function vibratoAt(v, note, tempos, tick) {
    const at = tick / note.duration, length = v.to - v.from;
    if (at < v.from || at > v.to || length <= 0)
        return 0;
    const ms = (0, timing_1.msBetween)(tempos, note.tick + v.from * note.duration, note.tick + tick), part = (at - v.from) / length;
    const fade = (v.fadeIn > 0 ? Math.min(1, part / v.fadeIn) : 1) * (v.fadeOut > 0 ? Math.min(1, (1 - part) / v.fadeOut) : 1);
    return fade * v.depth * (Math.sin(2 * Math.PI * (ms / v.periodMs + v.phase)) + v.drift);
}
function fromSamples(samples, dense = 10) {
    const points = [];
    for (const s of samples) {
        const last = points.at(-1);
        if (last && s.tick <= last.tick) {
            last.value = s.value;
            continue;
        }
        if (last && s.tick - last.tick > dense && last.value !== s.value)
            points.push({ tick: s.tick - 1, value: last.value, shape: 'l' });
        points.push({ tick: s.tick, value: s.value, shape: 'l' });
    }
    return points;
}
function simplify(points, tolerance = 0.005) {
    if (points.length < 3)
        return points;
    const keep = new Uint8Array(points.length), todo = [[0, points.length - 1]];
    keep[0] = keep[points.length - 1] = 1;
    while (todo.length) {
        const [a, b] = todo.pop(), p = points[a], q = points[b];
        let worst = tolerance, at = -1;
        for (let i = a + 1; i < b; i++) {
            const line = q.tick > p.tick ? p.value + (q.value - p.value) * (points[i].tick - p.tick) / (q.tick - p.tick) : p.value;
            const off = Math.abs(points[i].value - line);
            if (off > worst) {
                worst = off;
                at = i;
            }
        }
        if (at > 0) {
            keep[at] = 1;
            todo.push([a, at], [at, b]);
        }
    }
    return points.filter((_, i) => keep[i]);
}
const touches = (a, b) => !!a && !!b && Math.abs(a.tick + a.duration - b.tick) < 0.5;
exports.touches = touches;
function flatPitch(notes, index, tempos, withVibrato) {
    const note = notes[index], next = notes[index + 1], vibrato = withVibrato ? note.vibrato : undefined;
    const lead = (0, exports.touches)(note, next) && next.pitch?.length && next.pitch[0].tick < 0 ? next.pitch : undefined;
    if (!note.pitch?.length && !vibrato && !lead)
        return undefined;
    const knots = [0, note.duration];
    const addCurve = (points, shift) => points.forEach((p, i) => {
        knots.push(p.tick + shift);
        const q = points[i + 1];
        if (q && p.shape !== 'l')
            for (let k = 1; k < 12; k++)
                knots.push(p.tick + shift + (q.tick - p.tick) * k / 12);
    });
    if (note.pitch)
        addCurve(note.pitch, 0);
    const leadFrom = lead ? Math.max(0, note.duration + lead[0].tick) : Infinity;
    if (lead) {
        addCurve(lead, note.duration);
        knots.push(leadFrom - 1);
    }
    if (vibrato) {
        const from = vibrato.from * note.duration, span = (vibrato.to - vibrato.from) * note.duration;
        const ms = (0, timing_1.msBetween)(tempos, note.tick + from, note.tick + from + span);
        const count = Math.min(4096, Math.max(2, Math.ceil(ms / vibrato.periodMs * 16)));
        for (let k = 0; k <= count; k++)
            knots.push(from + span * k / count);
    }
    const at = (t) => (t >= leadFrom ? next.key + curveAt(lead, t - note.duration) - note.key : curveAt(note.pitch ?? [], t))
        + (vibrato ? vibratoAt(vibrato, note, tempos, t) : 0);
    const points = [];
    for (const t of knots.filter(t => t >= 0 && t <= note.duration).sort((a, b) => a - b))
        if (!points.length || t - points[points.length - 1].tick > 1e-4)
            points.push({ tick: t, value: at(t), shape: 'l' });
    return simplify(points);
}
const endsEarly = (v) => !!v && v.to < 0.995;
exports.endsEarly = endsEarly;
},
"src/formats/ust.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.ust = void 0;
exports.readUstPitch = readUstPitch;
exports.fillLyrics = fillLyrics;
exports.bakeVibrato = bakeVibrato;
exports.pitchAnchors = pitchAnchors;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const pitch_1 = require("src/core/pitch.ts");
const losses_1 = require("src/core/losses.ts");
const limits_1 = require("src/core/limits.ts");
const SHAPES = { s: 'l', r: 'o', j: 'i' };
const LETTERS = { l: 's', o: 'r', i: 'j', io: '' };
const number = (text) => {
    const t = (text ?? '').trim();
    return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t) ? Number(t) : NaN;
};
function values(text, separator, bad) {
    if (!text?.trim())
        return [];
    return text.split(separator).map(x => {
        if (!x.trim() || x.trim().toLowerCase() === 'null')
            return 0;
        const v = number(x);
        if (Number.isFinite(v))
            return v;
        bad.count++;
        return 0;
    });
}
function readUstPitch(fields, note, previous, tempos, bad) {
    const pbs = fields.get('PBS')?.trim();
    if (pbs) {
        const start = values(pbs, pbs.includes(';') ? ';' : ',', bad), widths = values(fields.get('PBW'), ',', bad), heights = values(fields.get('PBY'), ',', bad);
        const letters = (fields.get('PBM') ?? '').split(',').map(x => x.trim().toLowerCase());
        const at = (ms) => (0, timing_1.tickAfter)(tempos, note.tick, ms) - note.tick;
        let ms = start[0] ?? 0;
        const points = [{ tick: at(ms), value: (0, pitch_1.touches)(previous, note) ? previous.key - note.key : (start[1] ?? 0) / 10, shape: SHAPES[letters[0]] ?? 'io' }];
        widths.forEach((w, i) => {
            if (w < 0) {
                bad.count++;
                return;
            }
            ms += w;
            points.push({ tick: at(ms), value: (heights[i] ?? 0) / 10, shape: SHAPES[letters[i + 1]] ?? 'io' });
        });
        if (points.length > 1)
            note.pitch = points;
    }
    else {
        const raw = fields.get('PitchBend') || fields.get('Pitches') || fields.get('Piches'), type = fields.get('PBType')?.trim();
        if (raw && (!type || type === '5')) {
            const cents = values(raw, ',', bad);
            if (cents.some(c => c))
                note.pitch = (0, pitch_1.fromSamples)(cents.map((c, i) => ({ tick: i * 5, value: c / 100 })));
        }
    }
    const v = values(fields.get('VBR'), ',', bad);
    if (v[0] > 0 && v[1] > 0 && v[2] > 0) {
        const share = (x = 0) => Math.max(0, Math.min(100, x)) / 100;
        note.vibrato = { from: 1 - share(v[0]), to: 1, periodMs: v[1], depth: v[2] / 100, fadeIn: share(v[3]), fadeOut: share(v[4]), phase: share(v[5]), drift: Math.max(-1, Math.min(1, (v[6] ?? 0) / 100)) };
    }
}
function read(bytes, report, options) {
    const head = new TextDecoder('windows-1252').decode(bytes.subarray(0, 2048));
    const declared = /^\s*Charset=(.+)$/m.exec(head.split(/\[#\d+\]/)[0])?.[1].trim();
    const text = (0, text_1.decodeText)(bytes, report, options.encoding, declared);
    const sections = [];
    for (const raw of text.split(/\r\n|\n|\r/)) {
        const line = raw.trim();
        if (!line || line.startsWith(';'))
            continue;
        const m = /^\[#(\w+)\]$/.exec(line);
        if (m) {
            if (!/^(VERSION|SETTING|TRACKEND|\d+)$/.test(m[1]))
                throw new report_1.FlowError('ust.section', { name: m[1].slice(0, 20) });
            if (sections.at(-1)?.name === 'TRACKEND' || sections.length > limits_1.LIMITS.notes)
                throw new report_1.FlowError('ust.broken');
            sections.push({ name: m[1], fields: new Map() });
            continue;
        }
        const last = sections.at(-1);
        if (!last)
            throw new report_1.FlowError('ust.broken');
        if (last.name === 'VERSION')
            continue;
        const split = line.indexOf('=');
        if (split < 0)
            throw new report_1.FlowError('ust.broken');
        last.fields.set(line.slice(0, split).trim(), line.slice(split + 1).trim());
    }
    const setting = sections.find(s => s.name === 'SETTING');
    if (!setting)
        throw new report_1.FlowError('ust.broken');
    const tempos = [], notes = [], sources = [];
    const addTempo = (tick, text) => {
        if (!text)
            return;
        const bpm = number(text.replace(',', '.'));
        if (!(bpm >= 1 && bpm <= 1000)) {
            report.info('ust.tempoIgnored');
            return;
        }
        if (tempos.at(-1)?.tick === tick)
            tempos[tempos.length - 1].bpm = bpm;
        else
            tempos.push({ tick, bpm });
    };
    addTempo(0, setting.fields.get('Tempo'));
    let start = 0, end = 0, unread = 0;
    for (const { name, fields } of sections) {
        if (!/^\d+$/.test(name))
            continue;
        const length = number(fields.get('Length'));
        if (!(length > 0))
            throw new report_1.FlowError('ust.note', { name });
        let from = end, duration = length;
        if (fields.has('Delta') && fields.has('Duration')) {
            from = start + number(fields.get('Delta'));
            duration = number(fields.get('Duration'));
            if (!(from >= 0 && duration > 0))
                throw new report_1.FlowError('ust.note', { name });
        }
        start = from;
        end = from + duration;
        addTempo(from, fields.get('Tempo'));
        const lyric = (0, text_1.clean)(fields.get('Lyric')).replace(/^\?/, '');
        if (!fields.has('Lyric'))
            throw new report_1.FlowError('ust.note', { name });
        if (lyric === 'R' || lyric === 'r')
            continue;
        const note = { tick: from, duration, key: number(fields.get('NoteNum')), lyric: lyric === '+*' ? types_1.EXTEND : lyric };
        if (!Number.isInteger(note.key))
            throw new report_1.FlowError('ust.note', { name });
        sources.push({ note, previous: notes.at(-1), fields });
        notes.push(note);
        if (['Intensity', 'Modulation', 'Velocity', 'Flags', 'Envelope', 'PreUtterance', 'VoiceOverlap', 'StartPoint'].some(k => fields.get(k)))
            unread++;
    }
    if (!tempos.length)
        tempos.push({ tick: 0, bpm: 120 });
    if (tempos[0].tick > 0)
        tempos.unshift({ tick: 0, bpm: 120 });
    const bad = { count: 0 };
    for (const s of sources)
        readUstPitch(s.fields, s.note, s.previous, tempos, bad);
    if (bad.count)
        report.warn('ust.badPitch', { count: bad.count });
    if (unread)
        report.info('ust.unread', { count: unread });
    const title = (0, text_1.clean)(setting.fields.get('ProjectName'));
    return { name: title, tempos, meters: [], tracks: [{ name: title, notes, engine: 'utau', singer: (0, text_1.singerName)(setting.fields.get('VoiceDir')) || undefined }] };
}
function fillLyrics(project, report, reserved) {
    let filled = 0;
    for (const t of project.tracks)
        for (const n of t.notes)
            if (!n.lyric || reserved.test(n.lyric)) {
                n.lyric = 'a';
                filled++;
            }
    if (filled)
        report.warn('lyric.filled', { count: filled });
    return project;
}
function bakeVibrato(project, report, unfit) {
    let baked = 0;
    for (const t of project.tracks) {
        const flat = t.notes.map((n, i) => n.vibrato && unfit(n.vibrato) ? (0, pitch_1.flatPitch)(t.notes, i, project.tempos, true) : undefined);
        flat.forEach((points, i) => { if (points) {
            t.notes[i].pitch = points;
            t.notes[i].vibrato = undefined;
            baked++;
        } });
    }
    if (baked)
        report.info('vibrato.baked', { count: baked });
    return project;
}
function prepare(source, report) {
    const project = fillLyrics((0, project_1.monophonic)((0, project_1.quantize)(source, report), report), report, /^r$/i);
    const notes = project.tracks[0].notes, tempos = [], last = notes[notes.length - 1];
    let moved = 0, dropped = 0, cut = false;
    for (const t of project.tempos) {
        const inside = notes.find(n => t.tick > n.tick && t.tick < n.tick + n.duration), tick = inside ? inside.tick + inside.duration : t.tick;
        if (tick >= last.tick + last.duration) {
            if (tick > 0) {
                dropped++;
                cut ||= !!inside;
                continue;
            }
        }
        if (inside)
            moved++;
        if (tempos.at(-1)?.tick === tick)
            tempos[tempos.length - 1].bpm = t.bpm;
        else
            tempos.push({ tick, bpm: t.bpm });
    }
    if (moved)
        report.warn('ust.tempoMoved', { count: moved });
    if (dropped)
        report.add(cut ? 'warn' : 'info', 'ust.tempoDropped', { count: dropped });
    project.tempos = tempos.filter((t, i) => !i || t.bpm !== tempos[i - 1].bpm);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true });
    return bakeVibrato(project, report, pitch_1.endsEarly);
}
function pitchAnchors(note, previous, tempos) {
    if (!note.pitch)
        return null;
    const points = note.pitch.map(p => ({ x: (0, timing_1.msBetween)(tempos, note.tick, note.tick + p.tick), y: p.value * 10, shape: p.shape }));
    if (points.length === 1)
        points.push({ ...points[0], x: points[0].x + 1 });
    const joined = (0, pitch_1.touches)(previous, note), from = joined ? (previous.key - note.key) * 10 : 0;
    if (joined && Math.abs(points[0].y - from) > 0.01)
        points.unshift({ x: points[0].x - 1, y: from, shape: 'l' });
    return { points, snap: Math.abs(points[0].y - from) <= 0.01 };
}
function write(project, options) {
    const sjis = options.ustEncoding === 'shift_jis', { notes } = project.tracks[0], { tempos } = project;
    const lines = ['[#VERSION]', 'UST Version1.2', ...(sjis ? [] : ['Charset=UTF-8']), '[#SETTING]', `Tempo=${(0, text_1.num)(tempos[0].bpm)}`, 'Tracks=1', `ProjectName=${project.name}`, 'Mode2=True'];
    let index = 0, tempo = 1;
    const block = (tick, length, lyric, key, extra = []) => {
        lines.push(`[#${String(index++).padStart(4, '0')}]`, `Length=${length}`, `Lyric=${lyric}`, `NoteNum=${key}`);
        if (tempos[tempo]?.tick === tick)
            lines.push(`Tempo=${(0, text_1.num)(tempos[tempo++].bpm)}`);
        lines.push(...extra);
    };
    let end = 0;
    const rest = (to) => {
        while (end < to) {
            const until = tempos.find(t => t.tick > end && t.tick < to)?.tick ?? to;
            block(end, until - end, 'R', 60);
            end = until;
        }
    };
    notes.forEach((n, i) => {
        rest(n.tick);
        const extra = [], anchors = pitchAnchors(n, notes[i - 1], tempos), v = n.vibrato;
        if (anchors) {
            const x = anchors.points.map(p => Math.round(p.x * 1000) / 1000), p = anchors.points;
            extra.push(`PBS=${(0, text_1.num)(x[0])};${(0, text_1.num)(p[0].y)}`, `PBW=${x.slice(1).map((a, k) => (0, text_1.num)(a - x[k])).join(',')}`, `PBY=${p.slice(1).map(a => (0, text_1.num)(a.y)).join(',')}`, `PBM=${p.map(a => LETTERS[a.shape]).join(',')}`);
        }
        if (v)
            extra.push(`VBR=${[(1 - v.from) * 100, v.periodMs, v.depth * 100, v.fadeIn * 100, v.fadeOut * 100, v.phase * 100, v.drift * 100].map(a => (0, text_1.num)(a, 2)).join(',')}`);
        block(n.tick, n.duration, (0, types_1.isExtend)(n.lyric) ? types_1.EXTEND : n.lyric, n.key, extra);
        end = n.tick + n.duration;
    });
    lines.push('[#TRACKEND]', '');
    const text = lines.join('\r\n');
    return sjis ? (0, text_1.encodeShiftJis)(text) : (0, text_1.utf8)(text);
}
function check(bytes) {
    const bad = [], declared = new TextDecoder('windows-1252').decode(bytes.subarray(0, 200)).includes('Charset=UTF-8');
    const text = new TextDecoder(declared ? 'utf-8' : 'shift_jis', { fatal: true }).decode(bytes), blocks = text.split(/^(?=\[#)/m);
    if (!/^\[#VERSION\]/.test(blocks[0]) || !/^\[#SETTING\]\r\nTempo=[\d.]+\r\n/.test(blocks[1]) || !/^\[#TRACKEND\]/.test(blocks[blocks.length - 1]))
        bad.push('structure');
    blocks.slice(2, -1).forEach((b, i) => {
        if (!b.startsWith(`[#${String(i).padStart(4, '0')}]`) || !/^Length=[1-9]\d*\r$/m.test(b) || !/^Lyric=.+\r$/m.test(b) || !/^NoteNum=\d{1,3}\r$/m.test(b))
            bad.push(`block ${i}`);
        const size = (k) => new RegExp(`^${k}=(.*)\r$`, 'm').exec(b)?.[1].split(',').length;
        if (/^PBS=/m.test(b) && (size('PBW') !== size('PBY') || size('PBM') !== size('PBW') + 1))
            bad.push(`pitch ${i}`);
    });
    return bad.slice(0, 5);
}
exports.ust = {
    id: 'ust', extensions: ['ust'], mime: 'text/plain', single: true, keeps: { tempo: true, meter: false },
    importer: { detect: (_, head) => /^\s*\[#(VERSION|SETTING)\]/m.test(head), read, version: b => /UST Version\s*([\d.]+)/i.exec(new TextDecoder('windows-1252').decode(b.subarray(0, 300)))?.[1] ?? '' },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/losses.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportLosses = reportLosses;
function reportLosses(project, report, keeps) {
    const notes = project.tracks.flatMap(t => t.notes), count = (test) => notes.reduce((n, x) => n + (test(x) ? 1 : 0), 0);
    const put = (kept, code, n) => { if (!kept && n)
        report.warn(code, { count: n }); };
    put(keeps.pitch, 'lost.pitch', count(n => n.pitch?.some(p => Math.abs(p.value) > 1e-6)));
    put(keeps.vibrato, 'lost.vibrato', count(n => n.vibrato));
    put(keeps.phonemes, 'lost.phonemes', count(n => n.phonemes));
    put(keeps.tempo, 'lost.tempo', project.tempos.length - 1);
    put(keeps.meter, 'lost.meter', project.meters.length > 1 || project.meters[0].numerator !== 4 || project.meters[0].denominator !== 4 ? project.meters.length : 0);
    if (!keeps.language && project.tracks.some(t => t.language || t.notes.some(n => n.language)))
        report.info('lost.language');
    if (!keeps.mix && project.tracks.some(t => t.mix && (t.mix.volumeDb || t.mix.pan || t.mix.mute || t.mix.solo)))
        report.info('lost.mix');
    if (project.tracks.some(t => t.singer))
        report.info(keeps.singer ? 'singer.nameOnly' : 'lost.singer');
}
},
"src/formats/ustx.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.ustx = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const yaml_1 = require("src/core/yaml.ts");
const pitch_1 = require("src/core/pitch.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const ust_1 = require("src/formats/ust.ts");
const losses_1 = require("src/core/losses.ts");
const BAD = 'ustx.broken';
const NEWEST = 10, WRITTEN = '0.6';
const map = (v) => { if (typeof v !== 'object' || v === null || Array.isArray(v))
    throw new report_1.FlowError(BAD); return v; };
const list = (v) => { if (v === null || v === undefined)
    return []; if (!Array.isArray(v))
    throw new report_1.FlowError(BAD); return v; };
const text = (v) => typeof v === 'string' ? v : '';
function number(v, fallback) {
    if ((v === null || v === undefined) && fallback !== undefined)
        return fallback;
    const n = typeof v === 'string' && /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(v) ? Number(v) : NaN;
    if (!Number.isFinite(n))
        throw new report_1.FlowError(BAD);
    return n;
}
const no = (v) => /^false$/i.test(text(v));
const yes = (v) => /^true$/i.test(text(v));
function engineOf(t) {
    const settings = t.renderer_settings ? text(map(t.renderer_settings).renderer) : '', type = text(t.singer_type), phonemizer = text(t.phonemizer);
    if (type === 'DiffSinger' || settings === 'DIFFSINGER' || phonemizer.includes('DiffSinger'))
        return 'diffsinger';
    if (type === 'Classic' || type === 'UTAU' || settings === 'CLASSIC' || settings === 'WORLDLINE-R')
        return 'utau';
    return undefined;
}
function read(bytes, report) {
    const root = map((0, yaml_1.parseYaml)((0, text_1.decodeText)(bytes, report, 'utf-8')));
    const version = /^(\d+)\.(\d+)/.exec(text(root.ustx_version));
    if (!version)
        throw new report_1.FlowError('ustx.version', { version: text(root.ustx_version).slice(0, 20) });
    if (Number(version[1]) > 0)
        throw new report_1.FlowError('ustx.version', { version: version[0] });
    if (Number(version[2]) > NEWEST)
        report.warn('ustx.newer', { version: version[0] });
    if (number(root.resolution, types_1.PPQ) !== types_1.PPQ)
        throw new report_1.FlowError(BAD);
    let tempos = list(root.tempos).map(x => { const t = map(x); return { tick: number(t.position), bpm: number(t.bpm) }; });
    let meters = list(root.time_signatures).map(x => { const m = map(x); return { bar: number(m.bar_position), numerator: number(m.beat_per_bar), denominator: number(m.beat_unit) }; });
    if (!tempos.length)
        tempos = [{ tick: 0, bpm: number(root.bpm, 120) }];
    if (!meters.length)
        meters = [{ bar: 0, numerator: number(root.beat_per_bar, 4), denominator: number(root.beat_unit, 4) }];
    tempos.sort((a, b) => a.tick - b.tick);
    if (tempos.some(t => !(t.bpm > 0)))
        throw new report_1.FlowError('tempo.invalid');
    const tracks = list(root.tracks).map(x => {
        const t = map(x);
        return {
            name: (0, text_1.clean)(text(t.track_name)), notes: [], singer: (0, text_1.singerName)(text(t.singer)) || undefined, engine: engineOf(t),
            mix: { volumeDb: number(t.volume, 0), pan: Math.max(-1, Math.min(1, number(t.pan, 0) / 100)), mute: yes(t.mute), solo: yes(t.solo) },
        };
    });
    let phonemes = 0, curves = 0;
    for (const x of list(root.voice_parts)) {
        const part = map(x), track = tracks[number(part.track_no, 0)], offset = number(part.position, 0);
        if (!track)
            throw new report_1.FlowError(BAD);
        const notes = list(part.notes).map(y => {
            const n = map(y);
            let lyric = (0, text_1.clean)(text(n.lyric));
            if (Number(version[2]) < 5 && lyric.startsWith('...'))
                lyric = '+' + lyric.slice(3);
            const note = { tick: offset + number(n.position), duration: number(n.duration), key: number(n.tone), lyric: lyric === '+*' ? types_1.EXTEND : lyric };
            return { note, source: n };
        }).sort((a, b) => a.note.tick - b.note.tick);
        notes.forEach(({ note, source }, i) => {
            const previous = notes[i - 1]?.note, tuning = number(source.tuning, 0) / 100;
            const pitch = source.pitch ? map(source.pitch) : null, data = pitch ? list(pitch.data) : [];
            if (data.length) {
                const points = data.map(p => {
                    const q = map(p), shape = text(q.shape);
                    return { tick: (0, timing_1.tickAfter)(tempos, note.tick, number(q.x)) - note.tick, value: number(q.y) / 10, shape: (['l', 'i', 'o'].includes(shape) ? shape : 'io') };
                }).sort((a, b) => a.tick - b.tick);
                if (!no(pitch.snap_first))
                    points[0].value = (0, pitch_1.touches)(previous, note) ? previous.key - note.key : 0;
                if (tuning)
                    for (const p of points)
                        p.value += tuning;
                note.pitch = points;
            }
            else if (tuning)
                note.pitch = [{ tick: 0, value: tuning, shape: 'l' }];
            if (source.vibrato) {
                const v = map(source.vibrato), share = (k, d) => Math.max(0, Math.min(100, number(v[k], d))) / 100;
                if (share('length', 0) > 0)
                    note.vibrato = { from: 1 - share('length', 0), to: 1, periodMs: number(v.period, 175), depth: number(v.depth, 25) / 100, fadeIn: share('in', 10), fadeOut: share('out', 10), phase: share('shift', 0), drift: Math.max(-1, Math.min(1, number(v.drift, 0) / 100)) };
            }
            if (list(source.phoneme_overrides).length)
                phonemes++;
            if (list(source.phoneme_expressions).length)
                curves++;
        });
        for (const c of list(part.curves)) {
            const curve = map(c), xs = list(curve.xs).map(v => number(v)), ys = list(curve.ys).map(v => number(v));
            if (xs.length !== ys.length)
                throw new report_1.FlowError(BAD);
            if (!ys.some(v => v))
                continue;
            if (text(curve.abbr) === 'pitd')
                addDeviation(notes.map(n => n.note), xs.map((v, i) => ({ tick: offset + v, value: ys[i] / 100, shape: 'l' })), report);
            else
                curves++;
        }
        if (list(part.masked_curves).length)
            curves++;
        track.notes.push(...notes.map(n => n.note));
    }
    if (phonemes)
        report.info('ustx.phonemes', { count: phonemes });
    if (curves)
        report.info('ustx.unread');
    if (list(root.wave_parts).length)
        report.info('audio.unread', { count: list(root.wave_parts).length });
    return { name: (0, text_1.clean)(text(root.name)), tempos, meters, tracks };
}
function addDeviation(notes, curve, report) {
    for (let i = 1; i < curve.length; i++)
        if (curve[i].tick <= curve[i - 1].tick)
            throw new report_1.FlowError(BAD);
    const first = curve[0].tick, last = curve[curve.length - 1].tick, at = (tick) => tick < first || tick > last ? 0 : (0, pitch_1.curveAt)(curve, tick);
    let used = false;
    for (const n of notes) {
        const own = n.pitch ?? [], from = Math.min(0, own[0]?.tick ?? 0), to = Math.max(n.duration, own.at(-1)?.tick ?? 0);
        if (n.tick + to < first || n.tick + from > last)
            continue;
        const ticks = new Set([from, to, ...own.map(p => p.tick)]);
        for (let t = Math.ceil(from / 5) * 5; t < to; t += 5)
            ticks.add(t);
        const samples = [...ticks].sort((a, b) => a - b).map(t => ({ tick: t, value: (0, pitch_1.curveAt)(own, t) + (t >= 0 && t <= n.duration ? at(n.tick + t) : 0) }));
        n.pitch = (0, pitch_1.simplify)((0, pitch_1.fromSamples)(samples, Infinity));
        used = true;
    }
    if (used)
        report.info('ustx.deviation');
}
function prepare(source, report) {
    const project = (0, ust_1.fillLyrics)((0, project_1.monophonic)((0, project_1.quantize)(source, report), report), report, /^$/);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true, meter: true, mix: true, singer: true });
    if (project.tracks.every(t => t.notes.every(n => !n.pitch)))
        report.info('ustx.defaultSlide');
    return (0, ust_1.bakeVibrato)(project, report, v => (0, pitch_1.endsEarly)(v) || v.periodMs > 500 || v.depth > 2 || v.depth < 0.05);
}
function write(project) {
    const o = [`name: ${(0, yaml_1.quoteYaml)(project.name || 'SUNER')}`, 'comment: ""', 'output_dir: Vocal', 'cache_dir: UCache', `ustx_version: "${WRITTEN}"`, 'resolution: 480'];
    const m = project.meters[0];
    o.push(`bpm: ${(0, text_1.num)(project.tempos[0].bpm, 4)}`, `beat_per_bar: ${m.numerator}`, `beat_unit: ${m.denominator}`, 'time_signatures:');
    for (const x of project.meters)
        o.push(`- bar_position: ${x.bar}`, `  beat_per_bar: ${x.numerator}`, `  beat_unit: ${x.denominator}`);
    o.push('tempos:');
    for (const t of project.tempos)
        o.push(`- position: ${t.tick}`, `  bpm: ${(0, text_1.num)(t.bpm, 4)}`);
    o.push('tracks:');
    project.tracks.forEach((t, i) => {
        if (t.singer)
            o.push(`- singer: ${(0, yaml_1.quoteYaml)(t.singer)}`, `  track_name: ${(0, yaml_1.quoteYaml)(t.name || `Track ${i + 1}`)}`);
        else
            o.push(`- track_name: ${(0, yaml_1.quoteYaml)(t.name || `Track ${i + 1}`)}`);
        o.push('  track_color: Blue', `  mute: ${!!t.mix?.mute}`, `  solo: ${!!t.mix?.solo}`, `  volume: ${(0, text_1.num)(t.mix?.volumeDb ?? 0, 2)}`, `  pan: ${(0, text_1.num)((t.mix?.pan ?? 0) * 100, 1)}`);
    });
    o.push('voice_parts:');
    const bare = project.tracks.every(t => t.notes.every(n => !n.pitch));
    project.tracks.forEach((t, i) => {
        const last = t.notes[t.notes.length - 1];
        o.push(`- name: ${(0, yaml_1.quoteYaml)(t.name || `Track ${i + 1}`)}`, '  comment: ""', `  track_no: ${i}`, '  position: 0', `  duration: ${last.tick + last.duration}`, '  notes:');
        t.notes.forEach((n, k) => {
            const previous = t.notes[k - 1], v = n.vibrato;
            const flat = [{ tick: 0, value: 0, shape: 'l' }, { tick: 1, value: 0, shape: 'l' }];
            const a = bare ? { points: [{ x: -40, y: (0, pitch_1.touches)(previous, n) ? (previous.key - n.key) * 10 : 0, shape: 'io' }, { x: 40, y: 0, shape: 'io' }], snap: true }
                : (0, ust_1.pitchAnchors)(n.pitch ? n : { ...n, pitch: flat }, previous, project.tempos);
            o.push(`  - position: ${n.tick}`, `    duration: ${n.duration}`, `    tone: ${n.key}`, `    lyric: ${(0, yaml_1.quoteYaml)((0, types_1.isExtend)(n.lyric) ? types_1.EXTEND : n.lyric)}`, '    pitch:', '      data:');
            for (const p of a.points)
                o.push(`      - {x: ${(0, text_1.num)(p.x)}, y: ${(0, text_1.num)(p.y)}, shape: ${p.shape}}`);
            o.push(`      snap_first: ${a.snap}`);
            o.push(v ? `    vibrato: {length: ${(0, text_1.num)((1 - v.from) * 100)}, period: ${(0, text_1.num)(v.periodMs)}, depth: ${(0, text_1.num)(v.depth * 100)}, in: ${(0, text_1.num)(v.fadeIn * 100)}, out: ${(0, text_1.num)(v.fadeOut * 100)}, shift: ${(0, text_1.num)(v.phase * 100)}, drift: ${(0, text_1.num)(v.drift * 100)}}`
                : '    vibrato: {length: 0, period: 175, depth: 25, in: 10, out: 10, shift: 0, drift: 0}');
            o.push('    phoneme_expressions: []', '    phoneme_overrides: []');
        });
        o.push('  curves: []');
    });
    o.push('wave_parts: []', '');
    return (0, text_1.utf8)(o.join('\n'));
}
function check(bytes) {
    const bad = [], root = map((0, yaml_1.parseYaml)(new TextDecoder().decode(bytes)));
    for (const k of ['name', 'ustx_version', 'time_signatures', 'tempos', 'tracks', 'voice_parts'])
        if (root[k] === null || root[k] === undefined)
            bad.push(k);
    const count = list(root.tracks).length;
    for (const p of list(root.voice_parts)) {
        const part = map(p), whole = (v) => /^\d+$/.test(text(v));
        if (!(number(part.track_no) < count))
            bad.push('track_no');
        let end = 0;
        for (const y of list(part.notes)) {
            const n = map(y), data = list(map(n.pitch).data);
            if (!whole(n.position) || !whole(n.duration) || !whole(n.tone) || number(n.position) < end || number(n.duration) < 1 || !text(n.lyric) || data.length < 2) {
                bad.push('note');
                break;
            }
            end = number(n.position) + number(n.duration);
        }
    }
    return bad;
}
exports.ustx = {
    id: 'ustx', extensions: ['ustx'], mime: 'application/yaml', keeps: { tempo: true, meter: true },
    importer: { detect: (_, head) => /^\s*ustx_version\s*:/m.test(head), read, version: b => /^ustx_version\s*:\s*["']?([\d.]+)/m.exec(new TextDecoder().decode(b))?.[1] ?? '' },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/yaml.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.quoteYaml = void 0;
exports.parseYaml = parseYaml;
const limits_1 = require("src/core/limits.ts");
const report_1 = require("src/core/report.ts");
const KEY = /^(?:"((?:[^"\\]|\\.)*)"|'((?:[^']|'')*)'|([^\s"'\[\]{},&*!|>%@`#?-][^#]*?|-[^\s#][^#]*?|\?[^\s#][^#]*?))\s*:(?:\s+|$)/;
const ESCAPES = { '0': '\0', a: '\x07', b: '\b', t: '\t', n: '\n', v: '\v', f: '\f', r: '\r', e: '\x1b', ' ': ' ', '"': '"', '/': '/', '\\': '\\', N: '\x85', _: '\xa0', L: '\u2028', P: '\u2029' };
function parseYaml(source) { return new Parser(source).document(); }
class Parser {
    lines;
    at = 0;
    depth = 0;
    constructor(source) {
        this.lines = source.replace(/^\ufeff/, '').split(/\r\n|\n|\r/).map((raw, i) => {
            const indent = raw.length - raw.trimStart().length;
            return { indent, text: raw.slice(indent), no: i + 1 };
        });
    }
    fail(code = 'yaml.broken') { throw new report_1.FlowError(code, { line: this.lines[Math.min(this.at, this.lines.length - 1)]?.no ?? 0 }); }
    peek() {
        while (this.at < this.lines.length) {
            const { text } = this.lines[this.at];
            if (text && !text.startsWith('#'))
                return this.lines[this.at];
            this.at++;
        }
        return null;
    }
    document() {
        let line = this.peek();
        if (line?.text.startsWith('%'))
            this.fail('yaml.unsupported');
        if (line && line.indent === 0 && /^---(\s|$)/.test(line.text)) {
            line.text = line.text.slice(3).trim();
            line = this.peek();
        }
        if (!line)
            return null;
        const value = this.block(-1);
        line = this.peek();
        if (line && line.text.trim() === '...') {
            this.at++;
            line = this.peek();
        }
        if (line)
            this.fail();
        return value;
    }
    block(parent) {
        const line = this.peek();
        if (!line || line.indent <= parent)
            return null;
        if (++this.depth > limits_1.LIMITS.depth)
            throw new report_1.FlowError('file.tooComplex');
        let value;
        if (isItem(line.text))
            value = this.sequence(line.indent);
        else if (KEY.test(line.text))
            value = this.mapping(line.indent);
        else {
            this.at++;
            value = this.inline(line.text, parent);
        }
        this.depth--;
        return value;
    }
    sequence(indent) {
        const items = [];
        for (let line = this.peek(); line && line.indent === indent && isItem(line.text); line = this.peek()) {
            const rest = line.text.slice(1), inner = rest.trimStart();
            if (!inner || inner.startsWith('#')) {
                this.at++;
                items.push(this.block(indent));
                continue;
            }
            line.indent += 1 + rest.length - inner.length;
            line.text = inner;
            items.push(this.block(indent));
            if (items.length > limits_1.LIMITS.points)
                throw new report_1.FlowError('file.tooComplex');
        }
        const next = this.peek();
        if (next && next.indent > indent)
            this.fail();
        return items;
    }
    mapping(indent) {
        const map = Object.create(null);
        for (let line = this.peek(); line && line.indent === indent; line = this.peek()) {
            const m = KEY.exec(line.text);
            if (!m)
                break;
            const key = m[1] !== undefined ? this.unescape(m[1]) : m[2] !== undefined ? m[2].replaceAll("''", "'") : m[3];
            const rest = line.text.slice(m[0].length);
            this.at++;
            let value;
            if (!rest || rest.startsWith('#')) {
                const next = this.peek();
                value = next && next.indent === indent && isItem(next.text) ? this.sequence(indent) : this.block(indent);
            }
            else
                value = this.inline(rest, indent);
            if (!Object.hasOwn(map, key))
                map[key] = value;
        }
        const next = this.peek();
        if (next && next.indent > indent)
            this.fail();
        return map;
    }
    inline(text, parent) {
        const first = text[0];
        if (first === '&' || first === '*' || first === '!') {
            this.at--;
            this.fail('yaml.unsupported');
        }
        if (first === '|' || first === '>')
            return this.literal(text, parent);
        if (first === '{' || first === '[') {
            let all = text;
            while (!closed(all)) {
                if (this.at >= this.lines.length)
                    this.fail();
                all += ' ' + this.lines[this.at++].text;
            }
            return this.flow(all);
        }
        if (first === '"' || first === "'") {
            let all = text, end;
            while ((end = quoteEnd(all, 0)) < 0) {
                if (this.at >= this.lines.length)
                    this.fail();
                let blanks = 0;
                while (this.at < this.lines.length && !this.lines[this.at].text) {
                    blanks++;
                    this.at++;
                }
                if (this.at >= this.lines.length)
                    this.fail();
                const next = this.lines[this.at++].text;
                all = first === '"' && /(^|[^\\])(\\\\)*\\$/.test(all) ? all.slice(0, -1) + next : all.trimEnd() + (blanks ? '\n'.repeat(blanks) : ' ') + next;
            }
            if (!/^\s*(#.*)?$/.test(all.slice(end + 1)))
                this.fail();
            return this.quoted(all.slice(0, end + 1));
        }
        let all = uncomment(text);
        if (/:(\s|$)/.test(all)) {
            this.at--;
            this.fail();
        }
        for (let line = this.peek(); line && line.indent > parent; line = this.peek()) {
            all += ' ' + uncomment(line.text);
            this.at++;
        }
        return plain(all.trim());
    }
    literal(header, parent) {
        const keep = header.includes('+'), strip = header.includes('-'), folded = header[0] === '>';
        const own = /[1-9]/.exec(header);
        let indent = own ? Math.max(parent, 0) + Number(own[0]) : -1;
        const rows = [];
        while (this.at < this.lines.length) {
            const line = this.lines[this.at];
            if (!line.text) {
                rows.push('');
                this.at++;
                continue;
            }
            if (line.indent <= parent)
                break;
            if (indent < 0)
                indent = line.indent;
            rows.push(' '.repeat(Math.max(0, line.indent - indent)) + line.text);
            this.at++;
        }
        let text = rows.join('\n');
        if (folded)
            text = text.replace(/([^\n])\n(?!\n)/g, '$1 ');
        return keep ? text + '\n' : text.replace(/\n+$/, '') + (strip ? '' : '\n');
    }
    quoted(text) {
        return text[0] === '"' ? this.unescape(text.slice(1, -1)) : text.slice(1, -1).replaceAll("''", "'");
    }
    unescape(text) {
        return text.replace(/\\(?:x([0-9a-fA-F]{2})|u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8})|([\s\S]))/g, (_, x, u, U, c) => {
            if (c !== undefined)
                return Object.hasOwn(ESCAPES, c) ? ESCAPES[c] : this.fail();
            const code = parseInt(x ?? u ?? U, 16);
            return code <= 0x10ffff ? String.fromCodePoint(code) : this.fail();
        });
    }
    flow(text) {
        let p = 0;
        const space = () => { while (p < text.length && /\s/.test(text[p]))
            p++; };
        const value = (level) => {
            if (level > limits_1.LIMITS.depth)
                throw new report_1.FlowError('file.tooComplex');
            space();
            const c = text[p];
            if (c === '[') {
                const items = [];
                for (p++;;) {
                    space();
                    if (text[p] === ']') {
                        p++;
                        return items;
                    }
                    items.push(value(level + 1));
                    space();
                    if (text[p] === ',')
                        p++;
                    else if (text[p] !== ']')
                        this.fail();
                }
            }
            if (c === '{') {
                const map = Object.create(null);
                for (p++;;) {
                    space();
                    if (text[p] === '}') {
                        p++;
                        return map;
                    }
                    const key = value(level + 1);
                    space();
                    let item = null;
                    if (text[p] === ':') {
                        p++;
                        space();
                        item = text[p] === ',' || text[p] === '}' ? null : value(level + 1);
                        space();
                    }
                    if (typeof key !== 'string')
                        this.fail();
                    if (!Object.hasOwn(map, key))
                        map[key] = item;
                    if (text[p] === ',')
                        p++;
                    else if (text[p] !== '}')
                        this.fail();
                }
            }
            if (c === '"' || c === "'") {
                const end = quoteEnd(text, p);
                if (end < 0)
                    this.fail();
                const result = this.quoted(text.slice(p, end + 1));
                p = end + 1;
                return result;
            }
            if (c === '&' || c === '*' || c === '!')
                this.fail('yaml.unsupported');
            const from = p;
            while (p < text.length && !/[,\[\]{}]/.test(text[p]) && !(text[p] === ':' && /[\s,\]}]|^$/.test(text[p + 1] ?? '')))
                p++;
            if (p === from)
                this.fail();
            return plain(text.slice(from, p).trim());
        };
        const result = value(0);
        if (!/^\s*(#.*)?$/.test(text.slice(p)))
            this.fail();
        return result;
    }
}
const isItem = (text) => text === '-' || text.startsWith('- ');
const plain = (text) => text === '' || text === '~' || text === 'null' ? null : text;
const uncomment = (text) => text.replace(/(^|\s)#.*$/, '').trimEnd();
function quoteEnd(text, from) {
    const q = text[from];
    for (let i = from + 1; i < text.length; i++) {
        if (q === '"' && text[i] === '\\')
            i++;
        else if (text[i] === q) {
            if (q === "'" && text[i + 1] === "'")
                i++;
            else
                return i;
        }
    }
    return -1;
}
function closed(text) {
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if ((c === '"' || c === "'") && /[\s,:\[{]/.test(text[i - 1] ?? ' ')) {
            const end = quoteEnd(text, i);
            if (end < 0)
                return false;
            i = end;
        }
        else if (c === '[' || c === '{')
            depth++;
        else if (c === ']' || c === '}') {
            if (--depth === 0)
                return true;
        }
    }
    return false;
}
const quoteYaml = (text) => '"' + text.replace(/[\\"]/g, '\\$&').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
exports.quoteYaml = quoteYaml;
},
"src/formats/ufdata.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.ufdata = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const json_1 = require("src/core/json.ts");
const pitch_1 = require("src/core/pitch.ts");
const project_1 = require("src/core/project.ts");
const losses_1 = require("src/core/losses.ts");
const BAD = 'ufdata.broken';
function read(bytes, report) {
    const root = (0, json_1.object)((0, json_1.parseJson)(bytes), BAD);
    if (root.formatVersion !== 1)
        throw new report_1.FlowError('ufdata.version', { version: (0, text_1.clean)(root.formatVersion, 20) });
    const p = (0, json_1.object)(root.project, BAD);
    let outside = 0;
    const tracks = (0, json_1.list)(p.tracks ?? [], BAD).map(item => {
        const t = (0, json_1.object)(item, BAD);
        const notes = (0, json_1.list)(t.notes ?? [], BAD).map(x => {
            const n = (0, json_1.object)(x, BAD), tick = (0, json_1.int)(n.tickOn, BAD);
            const lyric = (0, text_1.clean)(n.lyric);
            return { tick, duration: (0, json_1.int)(n.tickOff, BAD) - tick, key: (0, json_1.int)(n.key, BAD), lyric: lyric === '-' ? types_1.EXTEND : lyric, phonemes: (0, text_1.clean)(n.phoneme, 1024) || undefined };
        });
        notes.sort((a, b) => a.tick - b.tick);
        if (t.pitch) {
            const c = (0, json_1.object)(t.pitch, BAD), ticks = (0, json_1.list)(c.ticks ?? [], BAD), values = (0, json_1.list)(c.values ?? [], BAD), absolute = c.isAbsolute === true;
            if (ticks.length !== values.length)
                throw new report_1.FlowError(BAD);
            const samples = ticks.map((k, i) => ({ tick: (0, json_1.int)(k, BAD), value: (0, json_1.optionalNumber)(values[i], BAD) }));
            for (let i = 1; i < samples.length; i++)
                if (samples[i].tick <= samples[i - 1].tick)
                    throw new report_1.FlowError(BAD);
            let i = 0, used = 0;
            for (const n of notes) {
                while (i < samples.length && samples[i].tick <= n.tick)
                    i++;
                const own = [], offset = (v) => v === null ? 0 : v - (absolute ? n.key : 0);
                const before = i > 0 ? samples[i - 1] : null;
                let j = i;
                while (j < samples.length && samples[j].tick < n.tick + n.duration)
                    j++;
                used += j - i + (before?.tick === n.tick ? 1 : 0);
                if (j === i && (before === null || before.value === null))
                    continue;
                own.push({ tick: 0, value: before ? offset(before.value) : 0 });
                for (let k = i; k < j; k++)
                    own.push({ tick: samples[k].tick - n.tick, value: offset(samples[k].value) });
                n.pitch = (0, pitch_1.fromSamples)(own);
            }
            outside += samples.filter(s => s.value !== null).length > used ? 1 : 0;
        }
        return { name: (0, text_1.clean)(t.name), notes };
    });
    if (outside)
        report.info('ufdata.outside');
    return {
        name: (0, text_1.clean)(p.name), tracks,
        tempos: (0, json_1.list)(p.tempos ?? [], BAD).map(x => { const t = (0, json_1.object)(x, BAD); return { tick: (0, json_1.int)(t.tickPosition, BAD), bpm: (0, json_1.optionalNumber)(t.bpm, BAD) ?? NaN }; }),
        meters: (0, json_1.list)(p.timeSignatures ?? [], BAD).map(x => { const m = (0, json_1.object)(x, BAD); return { bar: (0, json_1.int)(m.measurePosition, BAD), numerator: (0, json_1.int)(m.numerator, BAD), denominator: (0, json_1.int)(m.denominator, BAD) }; }),
    };
}
function prepare(source, report) {
    const project = (0, project_1.monophonic)((0, project_1.quantize)(source, report), report);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, phonemes: true, tempo: true, meter: true });
    if (project.tracks.some(t => t.notes.some(n => n.vibrato)))
        report.info('vibrato.baked');
    return project;
}
function samplePitch(project, notes) {
    const ticks = [], values = [];
    const put = (tick, value) => {
        if (ticks[ticks.length - 1] === tick)
            values[values.length - 1] = value;
        else if (!values.length ? value !== null : values[values.length - 1] !== value) {
            ticks.push(tick);
            values.push(value);
        }
    };
    notes.forEach((n, i) => {
        const curve = (0, pitch_1.flatPitch)(notes, i, project.tempos, true);
        if (!curve)
            return;
        for (let t = 0; t < n.duration; t += 5)
            put(n.tick + t, Math.round((n.key + (0, pitch_1.curveAt)(curve, t)) * 1e4) / 1e4);
        put(n.tick + n.duration, null);
    });
    return { ticks, values, isAbsolute: true };
}
function write(project) {
    const body = {
        formatVersion: 1,
        project: {
            name: project.name || 'SUNER', measurePrefix: 0,
            tempos: project.tempos.map(t => ({ tickPosition: t.tick, bpm: t.bpm })),
            timeSignatures: project.meters.map(m => ({ measurePosition: m.bar, numerator: m.numerator, denominator: m.denominator })),
            tracks: project.tracks.map((t, i) => ({
                name: t.name || `Track ${i + 1}`,
                notes: t.notes.map(n => ({ key: n.key, tickOn: n.tick, tickOff: n.tick + n.duration, lyric: (0, types_1.isExtend)(n.lyric) ? '-' : n.lyric, phoneme: n.phonemes ?? null })),
                pitch: samplePitch(project, t.notes),
            })),
        },
    };
    return (0, text_1.utf8)(JSON.stringify(body));
}
function check(bytes) {
    const bad = [], root = JSON.parse(new TextDecoder().decode(bytes)), p = root.project;
    const whole = (...v) => v.every(Number.isInteger);
    if (root.formatVersion !== 1)
        bad.push('formatVersion');
    if (typeof p?.name !== 'string' || !whole(p.measurePrefix))
        bad.push('project');
    if (!p.tempos.length || p.tempos[0].tickPosition !== 0 || !p.tempos.every((t) => whole(t.tickPosition) && t.bpm > 0))
        bad.push('tempos');
    if (!p.timeSignatures.length || p.timeSignatures[0].measurePosition !== 0)
        bad.push('timeSignatures');
    for (const t of p.tracks) {
        let end = 0;
        for (const n of t.notes) {
            if (!whole(n.key, n.tickOn, n.tickOff) || n.tickOn < end || n.tickOff <= n.tickOn || n.key < 0 || n.key > 127 || typeof n.lyric !== 'string') {
                bad.push('note');
                break;
            }
            end = n.tickOff;
        }
        if (!t.pitch || (t.pitch.ticks.length !== t.pitch.values.length || t.pitch.ticks.some((k, i, a) => !whole(k) || (i > 0 && k <= a[i - 1]))))
            bad.push('pitch');
    }
    return bad;
}
exports.ufdata = {
    id: 'ufdata', extensions: ['ufdata'], mime: 'application/json', keeps: { tempo: true, meter: true },
    importer: { detect: (_, head) => /^\s*\{/.test(head) && /"formatVersion"\s*:/.test(head) || (/^\s*\{/.test(head) && /"tickOn"\s*:/.test(head)), read, version: () => '1' },
    exporter: { prepare, write }, validator: { check },
};
},
"src/formats/mid.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.mid = exports.Reader = void 0;
exports.bpmOf = bpmOf;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const limits_1 = require("src/core/limits.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const pitch_1 = require("src/core/pitch.ts");
const losses_1 = require("src/core/losses.ts");
const BAD = 'mid.broken', BEND_RANGE = 12;
class Reader {
    bytes;
    code;
    at = 0;
    constructor(bytes, code = BAD) {
        this.bytes = bytes;
        this.code = code;
    }
    get done() { return this.at >= this.bytes.length; }
    byte() { if (this.done)
        throw new report_1.FlowError(this.code); return this.bytes[this.at++]; }
    take(n) { if (this.at + n > this.bytes.length)
        throw new report_1.FlowError(this.code); return this.bytes.subarray(this.at, this.at += n); }
    uint(n) { let v = 0; while (n--)
        v = v * 256 + this.byte(); return v; }
    variable() { let v = 0; for (let i = 0; i < 4; i++) {
        const b = this.byte();
        v = v * 128 + (b & 127);
        if (b < 128)
            return v;
    } throw new report_1.FlowError(this.code); }
    tag() { return String.fromCharCode(...this.take(4)); }
}
exports.Reader = Reader;
function bpmOf(us) {
    const exact = 6e7 / us;
    for (let d = 0; d <= 4; d++) {
        const r = Number(exact.toFixed(d));
        if (r > 0 && Math.round(6e7 / r) === us)
            return r;
    }
    return exact;
}
function read(bytes, report, options) {
    const file = new Reader(bytes);
    if (file.tag() === 'RIFF')
        file.take(16);
    else
        file.at = 0;
    if (file.tag() !== 'MThd')
        throw new report_1.FlowError(BAD);
    const header = new Reader(file.take(file.uint(4))), format = header.uint(2), count = header.uint(2), division = header.uint(2);
    if (format > 1)
        throw new report_1.FlowError('mid.format', { format });
    if (division === 0 || division & 0x8000)
        throw new report_1.FlowError('mid.smpte');
    if (count > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    const scale = types_1.PPQ / division, tempos = [], meters = [], raws = [];
    let events = 0, vocaloid = false, pedal = false, controls = false, unmatched = 0, unended = 0, drums = false;
    while (raws.length < count && !file.done) {
        const tag = file.tag(), s = new Reader(file.take(file.uint(4)));
        if (tag !== 'MTrk')
            continue;
        const raw = { name: null, notes: [], lyrics: new Map(), bends: new Map() }, held = new Map();
        const wheel = Array.from({ length: 16 }, () => ({ value: 0, msb: 127, lsb: 127, range: 2, cents: 0 }));
        raws.push(raw);
        let tick = 0, running = 0;
        while (!s.done) {
            if (++events > limits_1.LIMITS.events)
                throw new report_1.FlowError('file.tooComplex');
            tick += s.variable();
            if (tick * scale > limits_1.LIMITS.tick)
                throw new report_1.FlowError('limit.length');
            let status = s.byte(), first = -1;
            if (status < 0x80) {
                if (!running)
                    throw new report_1.FlowError(BAD);
                first = status;
                status = running;
            }
            if (status === 0xff) {
                running = 0;
                const type = s.byte(), data = s.take(s.variable());
                if (type === 0x2f)
                    break;
                if (type === 0x01 && data[0] === 0x44 && data[1] === 0x4d && data[2] === 0x3a)
                    vocaloid = true;
                else if (type === 0x03)
                    raw.name ??= data;
                else if (type === 0x05 && data.length)
                    raw.lyrics.set(tick, raw.lyrics.get(tick) ?? data);
                else if (type === 0x51 && data.length === 3) {
                    const us = data[0] << 16 | data[1] << 8 | data[2];
                    if (us)
                        tempos.push({ tick: tick * scale, bpm: bpmOf(us) });
                }
                else if (type === 0x58 && data.length >= 2 && data[0] > 0 && data[1] <= 7)
                    meters.push({ tick: tick * scale, numerator: data[0], denominator: 1 << data[1] });
                continue;
            }
            if (status === 0xf0 || status === 0xf7) {
                running = 0;
                s.take(s.variable());
                continue;
            }
            if (status > 0xf0)
                throw new report_1.FlowError(BAD);
            running = status;
            const kind = status & 0xf0, channel = status & 15, a = first >= 0 ? first : s.byte(), b = kind === 0xc0 || kind === 0xd0 ? 0 : s.byte();
            if (a > 127 || b > 127)
                throw new report_1.FlowError(BAD);
            const w = wheel[channel], id = channel * 128 + a;
            const bend = () => { const l = raw.bends.get(channel) ?? raw.bends.set(channel, []).get(channel); l.push({ tick, value: w.value / 8192 * (w.range + w.cents / 100) }); };
            if (kind === 0x90 && b > 0) {
                (held.get(id) ?? held.set(id, []).get(id)).push({ tick });
                if (channel === 9)
                    drums = true;
            }
            else if (kind === 0x80 || kind === 0x90) {
                const on = held.get(id)?.shift();
                if (!on) {
                    unmatched++;
                    continue;
                }
                if (tick > on.tick)
                    raw.notes.push({ tick: on.tick, duration: tick - on.tick, key: a, lyric: '', channel });
                if (raw.notes.length > limits_1.LIMITS.notesPerTrack)
                    throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
            }
            else if (kind === 0xe0) {
                w.value = a + b * 128 - 8192;
                bend();
            }
            else if (kind === 0xb0) {
                if (a === 101)
                    w.msb = b;
                else if (a === 100)
                    w.lsb = b;
                else if (a === 98 || a === 99)
                    w.msb = w.lsb = 127;
                else if (a === 6 && !w.msb && !w.lsb) {
                    w.range = b;
                    if (w.value)
                        bend();
                }
                else if (a === 38 && !w.msb && !w.lsb) {
                    w.cents = Math.min(99, b);
                    if (w.value)
                        bend();
                }
                else if (a === 64 && b >= 64)
                    pedal = true;
                else if (a === 1 || a === 7 || a === 10 || a === 11)
                    controls = true;
            }
        }
        for (const [id, starts] of held)
            for (const on of starts)
                if (tick > on.tick) {
                    raw.notes.push({ tick: on.tick, duration: tick - on.tick, key: id & 127, lyric: '', channel: id >> 7 });
                    unended++;
                }
    }
    if (raws.length < count)
        throw new report_1.FlowError(BAD);
    if (vocaloid)
        report.warn('mid.vocaloid');
    if (pedal)
        report.info('mid.pedal');
    if (controls)
        report.info('mid.controls');
    if (drums)
        report.info('mid.drums');
    if (unmatched + unended)
        report.warn('mid.unmatched', { count: unmatched + unended });
    const pieces = raws.flatMap(r => [...(r.name ? [r.name] : []), ...r.lyrics.values()]), total = new Uint8Array(pieces.reduce((k, p) => k + p.length + 1, 0));
    let at = 0;
    for (const p of pieces) {
        total.set(p, at);
        total[at + p.length] = 10;
        at += p.length + 1;
    }
    const tagged = /\{@(\w+)\}/.exec(new TextDecoder('windows-1252').decode(total))?.[1];
    const hint = tagged === 'JP' ? 'shift_jis' : tagged === 'LATIN' ? 'windows-1252' : undefined;
    let encoding = options.encoding ?? hint;
    if (!encoding) {
        const probe = new report_1.Report();
        try {
            (0, text_1.decodeText)(total, probe);
        }
        catch {
            encoding = 'windows-1252';
        }
        encoding ??= probe.messages.length ? 'shift_jis' : 'utf-8';
        if (encoding !== 'utf-8')
            report.warn('text.guessed', { name: encoding === 'shift_jis' ? 'Shift_JIS' : 'Latin-1' });
    }
    const decode = (b) => { const t = (0, text_1.tryDecode)(b, (0, text_1.encodingNamed)(encoding) ?? encoding); if (t === null)
        throw new report_1.FlowError('text.badEncoding', { name: encoding }); return (0, text_1.clean)(t.replace(/\{[@#][^}]*\}/g, '')); };
    for (const r of raws)
        if (r.lyrics.size && !r.notes.length) {
            const hits = (t) => new Set(t.notes.filter(x => r.lyrics.has(x.tick)).map(x => x.tick)).size;
            const best = raws.filter(t => t.notes.length && !t.lyrics.size).sort((a, b) => hits(b) - hits(a))[0];
            if (best && hits(best) * 2 >= r.lyrics.size) {
                best.lyrics = r.lyrics;
                r.lyrics = new Map();
            }
        }
    let loose = 0;
    const tracks = [];
    for (const r of raws) {
        r.notes.sort((a, b) => a.tick - b.tick || b.key - a.key);
        const used = new Set();
        for (const x of r.notes) {
            const lyric = r.lyrics.get(x.tick);
            if (lyric && !used.has(x.tick)) {
                used.add(x.tick);
                const t = decode(lyric);
                x.lyric = t === '-' ? types_1.EXTEND : t;
            }
        }
        loose += r.lyrics.size - used.size;
        const channels = format === 0 ? [...new Set(r.notes.map(x => x.channel))].sort((a, b) => a - b) : [-1], name = r.name ? decode(r.name) : '';
        for (const c of channels) {
            const notes = r.notes.filter(x => c < 0 || x.channel === c).map(x => {
                const bends = r.bends.get(x.channel), note = { tick: x.tick * scale, duration: x.duration * scale, key: x.key, lyric: x.lyric };
                if (bends?.length) {
                    let before = 0, i = upper(bends, x.tick);
                    if (i > 0)
                        before = bends[i - 1].value;
                    const own = [{ tick: 0, value: before }];
                    for (; i < bends.length && bends[i].tick < x.tick + x.duration; i++)
                        own.push({ tick: (bends[i].tick - x.tick) * scale, value: bends[i].value });
                    if (own.some(p => p.value))
                        note.pitch = (0, pitch_1.fromSamples)(own);
                }
                return note;
            });
            tracks.push({ name: channels.length > 1 ? `${name || 'Channel'} ${c + 1}` : name, notes });
        }
    }
    if (loose)
        report.warn('mid.looseLyrics', { count: loose });
    const { meters: bars, moved } = (0, timing_1.metersFromTicks)(meters);
    if (moved)
        report.warn('meter.moved', { count: moved });
    return { name: format === 1 && raws[0]?.name && !raws[0].notes.length ? decode(raws[0].name) : '', tempos, meters: bars, tracks };
}
function upper(list, tick) { let a = 0, b = list.length; while (a < b) {
    const m = (a + b) >> 1;
    if (list[m].tick <= tick)
        a = m + 1;
    else
        b = m;
} return a; }
function prepare(source, report, options) {
    const project = (0, project_1.monophonic)((0, project_1.quantize)(source, report), report), bend = !!options.midiBend;
    if (project.tempos.some(t => t.bpm < 3.58))
        throw new report_1.FlowError('tempo.invalid');
    (0, losses_1.reportLosses)(project, report, { pitch: bend, vibrato: bend, tempo: true, meter: true });
    if (bend)
        report.info('mid.bendRange', { range: BEND_RANGE });
    let limited = 0;
    for (const t of project.tracks) {
        const flat = bend ? t.notes.map((_, i) => (0, pitch_1.flatPitch)(t.notes, i, project.tempos, true)) : [];
        t.notes.forEach((n, i) => { n.vibrato = undefined; n.pitch = flat[i]; if (n.pitch?.some(p => Math.abs(p.value) > BEND_RANGE))
            limited++; });
    }
    if (limited)
        report.warn('mid.bendLimited', { count: limited, range: BEND_RANGE });
    return project;
}
function write(project, options) {
    const variable = (v) => { const out = [v & 127]; while (v >>= 7)
        out.unshift(v & 127 | 128); return out; };
    const meta = (type, data) => [0xff, type, ...variable(data.length), ...data];
    const chunk = (events) => {
        const body = [];
        let at = 0;
        for (const e of events.sort((a, b) => a.tick - b.tick || a.order - b.order)) {
            for (const x of variable(e.tick - at))
                body.push(x);
            for (const x of e.data)
                body.push(x);
            at = e.tick;
        }
        body.push(0, 0xff, 0x2f, 0);
        return [0x4d, 0x54, 0x72, 0x6b, body.length >>> 24, body.length >> 16 & 255, body.length >> 8 & 255, body.length & 255].concat(body);
    };
    const starts = (0, timing_1.meterTicks)(project.meters), conductor = [{ tick: 0, order: 0, data: meta(3, (0, text_1.utf8)(project.name || 'SUNER')) }];
    project.meters.forEach((m, i) => conductor.push({ tick: Math.round(starts[i]), order: 1, data: meta(0x58, [m.numerator, Math.log2(m.denominator), 24, 8]) }));
    for (const t of project.tempos) {
        const us = Math.round(6e7 / t.bpm);
        conductor.push({ tick: t.tick, order: 2, data: meta(0x51, [us >> 16, us >> 8 & 255, us & 255]) });
    }
    const chunks = [chunk(conductor)];
    project.tracks.forEach((t, k) => {
        const c = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15][k % 15], events = [{ tick: 0, order: 0, data: meta(3, (0, text_1.utf8)(t.name || `Track ${k + 1}`)) }];
        const bends = options.midiBend && t.notes.some(n => n.pitch);
        if (bends)
            for (const [a, b] of [[101, 0], [100, 0], [6, BEND_RANGE], [38, 0], [101, 127], [100, 127]])
                events.push({ tick: 0, order: 0, data: [0xb0 | c, a, b] });
        let wheel = 8192;
        for (const n of t.notes) {
            const lyric = (0, types_1.isExtend)(n.lyric) ? '-' : n.lyric;
            if (lyric)
                events.push({ tick: n.tick, order: 2, data: meta(5, (0, text_1.utf8)(lyric)) });
            if (bends) {
                const set = (tick, semitones) => { const v = Math.max(0, Math.min(16383, Math.round(8192 + semitones / BEND_RANGE * 8192))); if (v !== wheel) {
                    events.push({ tick, order: 3, data: [0xe0 | c, v & 127, v >> 7] });
                    wheel = v;
                } };
                if (!n.pitch)
                    set(n.tick, 0);
                else
                    for (let p = 0; p < n.duration; p += 5)
                        set(n.tick + p, (0, pitch_1.curveAt)(n.pitch, p));
            }
            events.push({ tick: n.tick, order: 4, data: [0x90 | c, n.key, 100] }, { tick: n.tick + n.duration, order: 1, data: [0x80 | c, n.key, 64] });
        }
        chunks.push(chunk(events));
    });
    const out = new Uint8Array(14 + chunks.reduce((k, x) => k + x.length, 0));
    out.set([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, chunks.length >> 8, chunks.length & 255, types_1.PPQ >> 8, types_1.PPQ & 255]);
    let at = 14;
    for (const x of chunks) {
        out.set(x, at);
        at += x.length;
    }
    return out;
}
function check(bytes) {
    const bad = [], s = new Reader(bytes);
    if (s.tag() !== 'MThd' || s.uint(4) !== 6 || s.uint(2) !== 1)
        return ['header'];
    const count = s.uint(2);
    if (s.uint(2) !== types_1.PPQ)
        bad.push('division');
    for (let k = 0; k < count; k++) {
        if (s.tag() !== 'MTrk')
            return [...bad, 'chunk'];
        const t = new Reader(s.take(s.uint(4))), on = new Set();
        let ended = false;
        while (!t.done) {
            t.variable();
            const status = t.byte();
            if (ended || status < 0x80) {
                bad.push(`track ${k}`);
                break;
            }
            if (status === 0xff) {
                const type = t.byte();
                t.take(t.variable());
                ended = type === 0x2f;
                continue;
            }
            const a = t.byte(), b = t.byte();
            if (a > 127 || b > 127)
                bad.push(`data ${k}`);
            if (status >> 4 === 9) {
                if (on.has(a))
                    bad.push(`overlap ${k}`);
                on.add(a);
            }
            else if (status >> 4 === 8 && !on.delete(a))
                bad.push(`note off ${k}`);
        }
        if (!ended || on.size)
            bad.push(`end ${k}`);
    }
    if (!s.done)
        bad.push('trailing');
    return bad.slice(0, 5);
}
exports.mid = {
    id: 'mid', extensions: ['mid', 'midi'], mime: 'audio/midi', keeps: { tempo: true, meter: true },
    importer: { detect: b => { const t = String.fromCharCode(...b.subarray(0, 4)); return t === 'MThd' || (t === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'RMID'); }, read, version: b => `SMF ${b[9]}` },
    exporter: { prepare, write }, validator: { check },
};
},
"src/formats/musicxml.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.musicxml = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const text_1 = require("src/core/text.ts");
const xml_1 = require("src/core/xml.ts");
const zip_1 = require("src/core/zip.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const pitch_1 = require("src/core/pitch.ts");
const losses_1 = require("src/core/losses.ts");
const limits_1 = require("src/core/limits.ts");
const BAD = 'musicxml.broken';
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const UNITS = { whole: 4, half: 2, quarter: 1, eighth: .5, '16th': .25, '32nd': .125 };
const TAGS = [[/^zh-(hans|cn|sg)/i, 'zh-Hans'], [/^zh/i, 'zh-Hant'], [/^ja/i, 'ja'], [/^ko/i, 'ko'], [/^en/i, 'en']];
const number = (text, fallback) => {
    const v = text !== undefined && /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
    if (Number.isFinite(v))
        return v;
    if (fallback === undefined || text)
        throw new report_1.FlowError(BAD);
    return fallback;
};
async function load(bytes, report, options) {
    if ((0, zip_1.isZip)(bytes)) {
        const zip = new zip_1.ZipReader(bytes), container = await zip.read('META-INF/container.xml');
        if (!container)
            throw new report_1.FlowError('mxl.noScore');
        const path = (0, xml_1.parseXml)((0, text_1.decodeText)(container, report, 'utf-8')).child('rootfiles')?.child('rootfile')?.attrs.get('full-path'), score = path ? await zip.read(path) : null;
        if (!score)
            throw new report_1.FlowError('mxl.noScore');
        bytes = score;
    }
    const head = new TextDecoder('windows-1252').decode(bytes.subarray(0, 200));
    const declared = /^\s*(?:\u00ef\u00bb\u00bf)?<\?xml[^>]*encoding=["']([\w-]+)["']/.exec(head)?.[1];
    return (0, xml_1.parseXml)((0, text_1.decodeText)(bytes, report, options.encoding, declared ?? 'utf-8'));
}
async function read(bytes, report, options) {
    const root = await load(bytes, report, options);
    let parts;
    if (root.name === 'score-partwise')
        parts = root.all('part').map(p => ({ id: p.attrs.get('id') ?? '', measures: p.all('measure') }));
    else if (root.name === 'score-timewise') {
        const byId = new Map();
        for (const m of root.all('measure'))
            for (const p of m.all('part')) {
                const id = p.attrs.get('id') ?? '';
                (byId.get(id) ?? byId.set(id, []).get(id)).push(p);
            }
        parts = [...byId].map(([id, measures]) => ({ id, measures }));
    }
    else
        throw new report_1.FlowError(BAD);
    const names = new Map((root.child('part-list')?.all('score-part') ?? []).map(p => [p.attrs.get('id') ?? '', (0, text_1.clean)(p.value('part-name'))]));
    const tempos = [], meters = [], tracks = [];
    let grace = 0, unpitched = 0, repeats = false, verses = false;
    parts.forEach((part, index) => {
        const voices = new Map(), open = [];
        let divisions = 1, transpose = 0, start = 0, meter = { numerator: 4, denominator: 4 };
        part.measures.forEach((measure, bar) => {
            let at = start, furthest = start, previous = start;
            const tempo = (bpm, tick) => { if (bpm > 0)
                tempos.push({ tick: Math.max(0, tick), bpm }); };
            const sound = (node, tick) => {
                if (node.attrs.has('tempo'))
                    tempo(number(node.attrs.get('tempo')), tick);
                if (['dacapo', 'dalsegno', 'coda', 'tocoda', 'fine'].some(k => node.attrs.has(k)))
                    repeats = true;
            };
            for (const e of measure.children) {
                const duration = () => number(e.value('duration')) * types_1.PPQ / divisions;
                switch (e.name) {
                    case 'attributes': {
                        const d = e.value('divisions');
                        if (d !== undefined) {
                            divisions = number(d);
                            if (!(divisions > 0))
                                throw new report_1.FlowError(BAD);
                        }
                        const time = e.child('time'), beats = time?.value('beats'), type = time?.value('beat-type');
                        if (beats && type) {
                            meter = { numerator: beats.split('+').reduce((k, x) => k + number(x.trim()), 0), denominator: number(type) };
                            if (index === 0)
                                meters.push({ tick: start, ...meter });
                        }
                        const t = e.child('transpose');
                        if (t)
                            transpose = number(t.value('chromatic'), 0) + 12 * number(t.value('octave-change'), 0);
                        break;
                    }
                    case 'backup':
                        at = Math.max(start, at - duration());
                        break;
                    case 'forward':
                        at += duration();
                        break;
                    case 'sound':
                        sound(e, at);
                        break;
                    case 'direction': {
                        const s = e.child('sound'), tick = at + number(e.value('offset'), 0) * types_1.PPQ / divisions;
                        if (s)
                            sound(s, tick);
                        if (!s?.attrs.has('tempo'))
                            for (const t of e.all('direction-type')) {
                                const m = t.child('metronome'), unit = UNITS[m?.value('beat-unit') ?? ''], per = /[\d.]+/.exec(m?.value('per-minute') ?? '')?.[0];
                                if (unit && per)
                                    tempo(number(per) * unit * (m.child('beat-unit-dot') ? 1.5 : 1), tick);
                            }
                        break;
                    }
                    case 'barline':
                        if (e.child('repeat') || e.child('ending'))
                            repeats = true;
                        break;
                    case 'note': {
                        if (e.child('grace')) {
                            grace++;
                            break;
                        }
                        const length = duration(), chord = !!e.child('chord'), from = chord ? previous : at, name = e.value('voice') ?? '1';
                        if (length < 0)
                            throw new report_1.FlowError(BAD);
                        if (!chord) {
                            previous = at;
                            at += length;
                        }
                        if (e.child('cue')) {
                            grace++;
                            break;
                        }
                        const voice = voices.get(name) ?? voices.set(name, { notes: [], extend: false, slurred: false, slurs: new Set() }).get(name);
                        if (e.child('rest')) {
                            voice.extend = false;
                            break;
                        }
                        const p = e.child('pitch');
                        if (!p) {
                            unpitched++;
                            break;
                        }
                        const step = STEPS[p.value('step') ?? ''];
                        if (step === undefined)
                            throw new report_1.FlowError(BAD);
                        const exact = (number(p.value('octave')) + 1) * 12 + step + number(p.value('alter'), 0) + transpose, key = Math.round(exact);
                        const ties = new Set(e.all('tie').map(t => t.attrs.get('type')));
                        if (!ties.size)
                            for (const t of e.all('notations').flatMap(x => x.all('tied')))
                                ties.add(t.attrs.get('type'));
                        const slurs = e.all('notations').flatMap(x => x.all('slur')), inside = voice.slurs.size > 0;
                        const held = ties.has('stop') ? open.findIndex(o => o.voice === name && o.note.key === key && Math.abs(o.note.tick + o.note.duration - from) < 0.01) : -1;
                        let note;
                        if (held >= 0) {
                            note = open[held].note;
                            note.duration = from + length - note.tick;
                            if (!ties.has('start'))
                                open.splice(held, 1);
                        }
                        else {
                            const lyrics = e.all('lyric').filter(l => l.child('text')), first = lyrics.find(l => (l.attrs.get('number') ?? '1') === '1') ?? lyrics[0];
                            if (lyrics.length > 1)
                                verses = true;
                            note = { tick: from, duration: length, key, lyric: '' };
                            if (first) {
                                const text = first.children.filter(c => c.name === 'text' || c.name === 'elision').map(c => c.text).join('');
                                note.lyric = (0, text_1.clean)(text) === '-' ? types_1.EXTEND : (0, text_1.clean)(text);
                                const tag = first.child('text').attrs.get('xml:lang');
                                note.language = tag ? TAGS.find(t => t[0].test(tag))?.[1] : undefined;
                                voice.extend = !!first.child('extend');
                                voice.slurred = voice.extend && slurs.some(s => s.attrs.get('type') === 'start');
                            }
                            else if (!chord && (voice.extend || inside) && voice.notes.length && (0, pitch_1.touches)(voice.notes[voice.notes.length - 1], note))
                                note.lyric = types_1.EXTEND;
                            if (exact !== key)
                                note.pitch = [{ tick: 0, value: exact - key, shape: 'l' }];
                            voice.notes.push(note);
                            if (voices.size > 64 || voice.notes.length > limits_1.LIMITS.notesPerTrack)
                                throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
                            if (ties.has('start'))
                                open.push({ note, voice: name });
                        }
                        for (const s of slurs) {
                            const id = s.attrs.get('number') ?? '1';
                            if (s.attrs.get('type') === 'start')
                                voice.slurs.add(id);
                            else if (s.attrs.get('type') === 'stop') {
                                voice.slurs.delete(id);
                                if (voice.slurred)
                                    voice.extend = voice.slurred = false;
                            }
                        }
                    }
                }
                furthest = Math.max(furthest, at);
            }
            const nominal = (0, timing_1.barLength)(meter);
            if (index === 0 && bar === 0 && furthest > start && furthest < nominal - 0.01 && part.measures.length > 1) {
                const beats = (furthest - start) * meter.denominator / (4 * types_1.PPQ);
                if (Number.isInteger(beats)) {
                    meters.length = 0;
                    meters.push({ tick: 0, numerator: beats, denominator: meter.denominator }, { tick: furthest, ...meter });
                }
            }
            start = furthest > start ? furthest : start + nominal;
            if (start > limits_1.LIMITS.tick * 2)
                throw new report_1.FlowError('limit.length');
        });
        for (const [voice, v] of voices)
            if (v.notes.length) {
                const name = names.get(part.id) || part.id || `Part ${index + 1}`;
                tracks.push({ name: [...voices.values()].filter(x => x.notes.length).length > 1 ? `${name} (${voice})` : name, notes: v.notes });
            }
    });
    if (grace)
        report.info('musicxml.grace', { count: grace });
    if (unpitched)
        report.info('musicxml.unpitched', { count: unpitched });
    if (repeats)
        report.warn('musicxml.repeat');
    if (verses)
        report.warn('musicxml.verses');
    const { meters: bars, moved } = (0, timing_1.metersFromTicks)(meters);
    if (moved)
        report.warn('meter.moved', { count: moved });
    return { name: (0, text_1.clean)(root.child('work')?.value('work-title') || root.value('movement-title')), tempos, meters: bars, tracks };
}
function prepare(source, report) {
    const project = (0, project_1.monophonic)((0, project_1.quantize)(source, report), report);
    (0, losses_1.reportLosses)(project, report, { tempo: true, meter: true, language: true });
    const end = (0, timing_1.endTick)(project);
    project.tempos = project.tempos.filter((t, i) => !i || t.tick < end);
    const starts = (0, timing_1.meterTicks)(project.meters);
    project.meters = project.meters.filter((_, i) => !i || starts[i] < end);
    for (const t of project.tracks)
        for (const n of t.notes)
            n.pitch = n.vibrato = undefined;
    return project;
}
const PLAIN = [[1920, 'whole', 0], [1440, 'half', 1], [960, 'half', 0], [720, 'quarter', 1], [480, 'quarter', 0], [360, 'eighth', 1], [240, 'eighth', 0], [180, '16th', 1], [120, '16th', 0], [90, '32nd', 1], [60, '32nd', 0], [45, '64th', 1], [30, '64th', 0], [15, '128th', 0]];
const TRIPLET = [[640, 'half'], [320, 'quarter'], [160, 'eighth'], [80, '16th'], [40, '32nd'], [20, '64th']];
function pieces(length) {
    const out = [];
    while (length > 0) {
        const triplet = length % 15 ? TRIPLET.find(t => t[0] === length) : undefined, plain = PLAIN.find(p => p[0] <= length);
        if (triplet)
            out.push({ length, type: triplet[1], dot: 0, triplet: true });
        else if (plain) {
            out.push({ length: plain[0], type: plain[1], dot: plain[2], triplet: false });
            length -= plain[0];
            continue;
        }
        else
            out.push({ length, type: '', dot: 0, triplet: false });
        break;
    }
    return out;
}
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function write(project) {
    const o = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="4.0">'];
    o.push(`<work><work-title>${(0, xml_1.escapeXml)(project.name || 'SUNER')}</work-title></work>`, '<identification><encoding><software>SUNER</software></encoding></identification>', '<part-list>');
    project.tracks.forEach((t, i) => o.push(`<score-part id="P${i + 1}"><part-name>${(0, xml_1.escapeXml)(t.name || `Track ${i + 1}`)}</part-name></score-part>`));
    o.push('</part-list>');
    const end = (0, timing_1.endTick)(project), bars = [], starts = (0, timing_1.meterTicks)(project.meters);
    for (let i = 0, at = 0; i < project.meters.length; i++) {
        const length = (0, timing_1.barLength)(project.meters[i]), to = starts[i + 1] ?? Math.max(end, at + length);
        for (let first = true; at < to - 1e-6; at += length, first = false)
            bars.push({ start: at, length, meter: first ? project.meters[i] : undefined });
    }
    project.tracks.forEach((t, index) => {
        o.push(`<part id="P${index + 1}">`);
        const average = t.notes.reduce((k, n) => k + n.key, 0) / t.notes.length, { notes } = t;
        let i = 0, tempo = 0;
        bars.forEach((bar, number) => {
            const close = bar.start + bar.length;
            o.push(`<measure number="${number + 1}">`);
            if (!number || bar.meter)
                o.push('<attributes>' + (number ? '' : `<divisions>${types_1.PPQ}</divisions><key><fifths>0</fifths></key>`) + (bar.meter ? `<time><beats>${bar.meter.numerator}</beats><beat-type>${bar.meter.denominator}</beat-type></time>` : '')
                    + (number ? '' : average < 55 ? '<clef><sign>F</sign><line>4</line></clef>' : '<clef><sign>G</sign><line>2</line></clef>') + '</attributes>');
            if (index === 0)
                for (; project.tempos[tempo] && project.tempos[tempo].tick < close; tempo++) {
                    const { tick, bpm } = project.tempos[tempo], offset = tick - bar.start, value = (0, text_1.num)(bpm, 4);
                    if (offset)
                        o.push(`<forward><duration>${offset}</duration></forward>`);
                    o.push(`<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${value}</per-minute></metronome></direction-type><sound tempo="${value}"/></direction>`);
                    if (offset)
                        o.push(`<backup><duration>${offset}</duration></backup>`);
                }
            const shape = (p) => (p.type ? `<type>${p.type}</type>` : '') + '<dot/>'.repeat(p.dot) + (p.triplet ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '');
            const rest = (length) => { if (length === bar.length)
                o.push(`<note><rest measure="yes"/><duration>${length}</duration><voice>1</voice></note>`);
            else
                for (const p of pieces(length).reverse())
                    o.push(`<note><rest/><duration>${p.length}</duration><voice>1</voice>${shape(p)}</note>`); };
            let at = bar.start;
            while (i < notes.length && notes[i].tick < close) {
                const n = notes[i], stop = n.tick + n.duration, to = Math.min(close, stop);
                if (n.tick > at) {
                    rest(n.tick - at);
                    at = n.tick;
                }
                const list = pieces(to - at), sharp = NAMES[n.key % 12];
                const joined = (k) => k > 0 && k < notes.length && (0, types_1.isExtend)(notes[k].lyric) && (0, pitch_1.touches)(notes[k - 1], notes[k]) && !!notes[k - 1].lyric;
                for (const p of list) {
                    const first = at === n.tick, last = at + p.length === stop, opens = first && !joined(i) && joined(i + 1), closes = last && joined(i) && !joined(i + 1);
                    const marks = (first ? '' : '<tied type="stop"/>') + (last ? '' : '<tied type="start"/>') + (opens ? '<slur type="start" number="1"/>' : '') + (closes ? '<slur type="stop" number="1"/>' : '');
                    const lyric = first && n.lyric && !joined(i) ? `<lyric number="1"><syllabic>single</syllabic><text${n.language || t.language ? ` xml:lang="${n.language ?? t.language}"` : ''}>${(0, xml_1.escapeXml)((0, types_1.isExtend)(n.lyric) ? '-' : n.lyric)}</text>${opens ? '<extend/>' : ''}</lyric>` : '';
                    o.push(`<note><pitch><step>${sharp[0]}</step>${sharp[1] ? '<alter>1</alter>' : ''}<octave>${Math.floor(n.key / 12) - 1}</octave></pitch><duration>${p.length}</duration>${first ? '' : '<tie type="stop"/>'}${last ? '' : '<tie type="start"/>'}<voice>1</voice>${shape(p)}${marks ? `<notations>${marks}</notations>` : ''}${lyric}</note>`);
                    at += p.length;
                }
                if (stop > close)
                    break;
                i++;
            }
            if (at < close)
                rest(close - at);
            o.push('</measure>');
        });
        o.push('</part>');
    });
    o.push('</score-partwise>', '');
    return (0, text_1.utf8)(o.join('\n'));
}
const ORDER = ['chord', 'pitch', 'rest', 'duration', 'tie', 'voice', 'type', 'dot', 'time-modification', 'notations', 'lyric'];
function check(bytes) {
    const bad = [], root = (0, xml_1.parseXml)(new TextDecoder().decode(bytes)), ids = root.child('part-list').all('score-part').map(p => p.attrs.get('id')), parts = root.all('part');
    if (root.name !== 'score-partwise' || root.attrs.get('version') !== '4.0')
        bad.push('root');
    if (ids.length !== parts.length || parts.some((p, i) => p.attrs.get('id') !== ids[i]) || new Set(parts.map(p => p.all('measure').length)).size !== 1)
        bad.push('parts');
    for (const p of parts) {
        let length = 0;
        for (const m of p.all('measure')) {
            const time = m.child('attributes')?.child('time');
            if (time)
                length = Number(time.value('beats')) * 4 * types_1.PPQ / Number(time.value('beat-type'));
            let total = 0;
            for (const e of m.all('note')) {
                total += Number(e.value('duration'));
                const order = e.children.map(c => ORDER.indexOf(c.name));
                if (order.includes(-1) || order.some((v, i) => i > 0 && v < order[i - 1]) || !(Number(e.value('duration')) > 0)) {
                    bad.push(`note order ${m.attrs.get('number')}`);
                    break;
                }
            }
            if (Math.abs(total - length) > 1e-6)
                bad.push(`measure ${m.attrs.get('number')}`);
        }
    }
    return bad.slice(0, 5);
}
exports.musicxml = {
    id: 'musicxml', extensions: ['musicxml', 'xml', 'mxl'], mime: 'application/vnd.recordare.musicxml+xml', keeps: { tempo: true, meter: true },
    importer: { detect: (b, head) => /<score-(partwise|timewise)[\s>]/.test(head) || ((0, zip_1.isZip)(b) && head.includes('META-INF/container.xml')) || ((0, zip_1.isZip)(b) && new TextDecoder('windows-1252').decode(b.subarray(-65536)).includes('META-INF/container.xml')), read, version: b => /<score-(?:partwise|timewise)[^>]*version="([\d.]+)"/.exec(new TextDecoder().decode(b.subarray(0, 8192)))?.[1] ?? '' },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/xml.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeXml = exports.XmlNode = void 0;
exports.parseXml = parseXml;
const limits_1 = require("src/core/limits.ts");
const report_1 = require("src/core/report.ts");
class XmlNode {
    name;
    attrs;
    children = [];
    text = '';
    constructor(name, attrs) {
        this.name = name;
        this.attrs = attrs;
    }
    child(name) { return this.children.find(c => c.name === name); }
    all(name) { return this.children.filter(c => c.name === name); }
    value(name) { return this.child(name)?.text.trim(); }
}
exports.XmlNode = XmlNode;
const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const broken = () => { throw new report_1.FlowError('xml.broken'); };
function unescape(text) {
    if (!text.includes('&'))
        return text;
    return text.replace(/&([^;&]{0,12});?/g, (all, name) => {
        if (!all.endsWith(';'))
            return broken();
        if (Object.hasOwn(ENTITIES, name))
            return ENTITIES[name];
        const m = /^#(?:x([0-9a-f]+)|([0-9]+))$/i.exec(name);
        const code = m ? parseInt(m[1] ?? m[2], m[1] ? 16 : 10) : NaN;
        if (!(code > 0 && code <= 0x10ffff) || (code >= 0xd800 && code < 0xe000))
            return broken();
        return String.fromCodePoint(code);
    });
}
function parseXml(source) {
    const s = source.replace(/^\ufeff/, '');
    const root = new XmlNode('', new Map()), stack = [root];
    const tag = /([^\s\/>=]+)((?:\s+[^\s\/>=]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y;
    const attr = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let at = 0, nodes = 0;
    const skip = (end) => { const i = s.indexOf(end, at); if (i < 0)
        broken(); at = i + end.length; };
    while (at < s.length) {
        const open = s.indexOf('<', at), top = stack[stack.length - 1];
        const text = s.slice(at, open < 0 ? s.length : open);
        if (text.trim()) {
            if (stack.length === 1)
                broken();
            top.text += unescape(text);
        }
        else if (stack.length > 1)
            top.text += text;
        if (open < 0)
            break;
        at = open;
        if (s.startsWith('<?', at))
            skip('?>');
        else if (s.startsWith('<!--', at))
            skip('-->');
        else if (s.startsWith('<![CDATA[', at)) {
            const from = at + 9;
            skip(']]>');
            if (stack.length === 1)
                broken();
            top.text += s.slice(from, at - 3);
        }
        else if (s.startsWith('<!DOCTYPE', at)) {
            const close = s.indexOf('>', at), inner = s.indexOf('[', at);
            if (close < 0 || root.children.length)
                broken();
            if (inner >= 0 && inner < close)
                throw new report_1.FlowError('xml.dtd');
            at = close + 1;
        }
        else if (s[at + 1] === '/') {
            const close = s.indexOf('>', at);
            if (close < 0 || stack.length === 1 || s.slice(at + 2, close).trim() !== top.name)
                broken();
            stack.pop();
            at = close + 1;
        }
        else {
            tag.lastIndex = at + 1;
            const m = tag.exec(s);
            if (!m || m[1].startsWith('!') || (stack.length === 1 && root.children.length))
                return broken();
            if (++nodes > limits_1.LIMITS.xmlNodes)
                throw new report_1.FlowError('file.tooComplex');
            const attrs = new Map();
            if (m[2])
                for (const a of m[2].matchAll(attr)) {
                    if (attrs.has(a[1]))
                        broken();
                    attrs.set(a[1], unescape(a[2] ?? a[3]));
                }
            const node = new XmlNode(m[1], attrs);
            top.children.push(node);
            if (!m[3]) {
                if (stack.length > limits_1.LIMITS.depth)
                    throw new report_1.FlowError('file.tooComplex');
                stack.push(node);
            }
            at = tag.lastIndex;
        }
    }
    if (stack.length !== 1 || root.children.length !== 1)
        broken();
    return root.children[0];
}
const escapeXml = (text) => text.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
exports.escapeXml = escapeXml;
},
"src/formats/svp.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.svp = exports.BLICK = void 0;
exports.newest = newest;
exports.pairs = pairs;
exports.addPitch = addPitch;
exports.uuid = uuid;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const json_1 = require("src/core/json.ts");
const pitch_1 = require("src/core/pitch.ts");
const project_1 = require("src/core/project.ts");
const losses_1 = require("src/core/losses.ts");
const ust_1 = require("src/formats/ust.ts");
const BAD = 'svp.broken', { some, maybe, inner } = (0, json_1.reader)(BAD);
exports.BLICK = 1_470_000;
const WRITTEN = 186;
const STEP = 10;
const LANGUAGES = [['zh-Hant', 'mandarin', 'xsampa'], ['zh-Hans', 'mandarin', 'xsampa'], ['ja', 'japanese', 'romaji'], ['en', 'english', 'arpabet'], ['ko', 'korean', 'xsampa']];
const PARAMETERS = ['pitchDelta', 'vibratoEnv', 'loudness', 'tension', 'breathiness', 'voicing', 'gender', 'toneShift'];
const language = (v) => LANGUAGES.find(l => l[1] === v)?.[0];
function newest(bytes, code = BAD, loose = false) {
    const parts = [];
    let depth = 0, quoted = false, start = 0, comma = -1;
    if (loose)
        bytes = bytes.slice();
    for (let i = 0; i < bytes.length && parts.length < 8; i++) {
        const b = bytes[i];
        if (quoted) {
            if (b === 0x5c)
                i++;
            else if (b === 0x22)
                quoted = false;
            continue;
        }
        if (loose && b > 0x20) {
            if (comma >= 0 && (b === 0x5d || b === 0x7d))
                bytes[comma] = 0x20;
            comma = b === 0x2c ? i : -1;
        }
        if (b === 0x22)
            quoted = true;
        else if (b === 0x7b) {
            if (!depth++)
                start = i;
        }
        else if (b === 0x7d && depth && !--depth)
            parts.push(bytes.subarray(start, i + 1));
    }
    const all = (parts.length ? parts : [bytes]).map(p => (0, json_1.object)((0, json_1.parseJson)(p), code)), { some } = (0, json_1.reader)(code);
    return all.reduce((a, b) => some(b.version, 0) > some(a.version, 0) ? b : a);
}
function readPart(ref, group, track, count) {
    const offset = some(ref.blickOffset, 0) / exports.BLICK, begin = some(ref.blickAbsoluteBegin, 0), end = some(ref.blickAbsoluteEnd, -1), clip = ref.blickAbsoluteBegin !== undefined;
    const pitch = some(ref.pitchOffset, 0), whole = Math.round(pitch), db = inner(ref.database), own = language(db.languageOverride) ?? language(db.language);
    const notes = [], tune = [];
    const rows = maybe(group.notes).map(x => (0, json_1.object)(x, BAD)).sort((a, b) => (0, json_1.int)(a.onset, BAD) - (0, json_1.int)(b.onset, BAD));
    for (const n of rows) {
        const a = inner(n.attributes), tick = (0, json_1.int)(n.onset, BAD) / exports.BLICK + offset, duration = (0, json_1.int)(n.duration, BAD) / exports.BLICK;
        if (clip && (tick + duration <= begin / exports.BLICK || (end >= 0 && tick >= end / exports.BLICK)))
            continue;
        const lyric = (0, text_1.clean)(n.lyrics), spoken = language(a.languageOverride) ?? own;
        if (n.phonemes)
            count.phonemes++;
        if (some(a.dF0Vbr, 0) > 0)
            count.vibrato++;
        notes.push({ tick, duration, key: (0, json_1.int)(n.pitch, BAD) + whole, lyric: lyric === '-' ? types_1.EXTEND : lyric, language: spoken !== track ? spoken : undefined });
        tune.push(some(n.detune, 0) / 100 + pitch - whole);
    }
    const parameters = inner(group.parameters);
    let delta = [], smooth = 'linear';
    for (const [name, value] of Object.entries(parameters)) {
        const p = inner(value), points = maybe(p.points);
        if (name !== 'pitchDelta') {
            if (points.length)
                count.params = true;
            continue;
        }
        smooth = (0, text_1.clean)(p.mode, 20);
        delta = pairs(points, offset, 100);
    }
    const curves = [], anchors = [];
    for (const x of maybe(group.pitchControls)) {
        const c = (0, json_1.object)(x, BAD), at = some(c.pos, 0) / exports.BLICK + offset, value = some(c.pitch, 0);
        if (c.type === 'point') {
            anchors.push({ tick: at, value, shape: 'io' });
            continue;
        }
        const points = pairs(maybe(c.points), at, 1).map(p => ({ ...p, value: p.value + value }));
        if (points.length)
            curves.push({ from: points[0].tick, to: points[points.length - 1].tick, points });
    }
    return { notes, delta, smooth, curves: curves.sort((a, b) => a.from - b.from), anchors: anchors.sort((a, b) => a.tick - b.tick), shift: pitch, tune };
}
function pairs(values, offset, scale, code = BAD) {
    if (values.length % 2)
        throw new report_1.FlowError(code);
    const points = [];
    for (let i = 0; i < values.length; i += 2)
        points.push({ tick: some(values[i], NaN) / exports.BLICK + offset, value: some(values[i + 1], NaN) / scale, shape: 'l' });
    if (points.some(p => !Number.isFinite(p.tick) || !Number.isFinite(p.value)))
        throw new report_1.FlowError(code);
    return points.sort((a, b) => a.tick - b.tick);
}
function lower(points, tick) {
    let low = 0, high = points.length;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (points[mid].tick < tick)
            low = mid + 1;
        else
            high = mid;
    }
    return low;
}
function valueAt(points, tick, mode) {
    if (!points.length)
        return 0;
    const k = lower(points, tick);
    if (k === 0)
        return points[0].value;
    if (k === points.length)
        return points[k - 1].value;
    const a = points[k - 1], b = points[k], width = b.tick - a.tick, u = width > 0 ? (tick - a.tick) / width : 1, rise = b.value - a.value;
    if (mode === 'linear')
        return a.value + rise * u;
    if (mode === 'cosine')
        return a.value + rise * (1 - Math.cos(Math.PI * u)) / 2;
    const before = points[k - 2] ?? { tick: a.tick - 1 / exports.BLICK, value: a.value }, after = points[k + 1] ?? { tick: b.tick + 1 / exports.BLICK, value: b.value };
    const m0 = (b.value - before.value) * width / (b.tick - before.tick), m1 = (after.value - a.value) * width / (after.tick - a.tick);
    return ((m0 + m1 - 2 * rise) * u + 3 * rise - 2 * m0 - m1) * u * u + m0 * u + a.value;
}
function addPitch(part, count, budget) {
    const { notes, delta, curves, anchors, tune } = part, mode = part.smooth === 'sigmoid' ? 'cosine' : ['linear', 'cosine'].includes(part.smooth) ? part.smooth : 'cubic';
    const active = [];
    let next = 0;
    notes.forEach((n, i) => {
        const end = n.tick + n.duration, base = n.key - part.shift;
        while (next < curves.length && curves[next].from < end)
            active.push(curves[next++]);
        for (let k = active.length - 1; k >= 0; k--)
            if (active[k].to <= n.tick)
                active.splice(k, 1);
        const mine = active.filter(c => c.from < end && c.to > n.tick);
        const own = anchors.slice(lower(anchors, n.tick), lower(anchors, end)).map(p => ({ tick: p.tick - n.tick, value: p.value - base, shape: 'io' }));
        const from = lower(delta, n.tick), to = lower(delta, end), bent = delta.length > 0 && (from < to || Math.abs(valueAt(delta, n.tick, mode)) > 1e-6 || Math.abs(valueAt(delta, end, mode)) > 1e-6);
        if (!mine.length && !own.length && !bent) {
            if (tune[i])
                n.pitch = [{ tick: 0, value: tune[i], shape: 'l' }];
            return;
        }
        if (own.length) {
            if (!mine.length)
                count.anchors++;
            if (own[0].tick > 60)
                own.unshift({ tick: 0, value: 0, shape: 'io' });
            if (n.duration - own[own.length - 1].tick > 60)
                own.push({ tick: n.duration, value: 0, shape: 'io' });
        }
        const ticks = new Set([0, n.duration]);
        for (let t = 5; t < n.duration; t += 5)
            ticks.add(t);
        if (bent && mode === 'linear')
            for (let k = from; k < to; k++)
                ticks.add(delta[k].tick - n.tick);
        for (const c of mine)
            for (const t of [c.from - n.tick, c.to - n.tick])
                if (t > 0 && t < n.duration)
                    ticks.add(t);
        if ((budget.left -= ticks.size) < 0)
            throw new report_1.FlowError('file.tooComplex');
        const at = (t) => {
            const position = n.tick + t;
            let value = own.length ? (0, pitch_1.curveAt)(own, t) : 0, near = STEP + 1;
            for (const c of mine) {
                const gap = position < c.from ? c.from - position : position > c.to ? position - c.to : 0;
                if (gap <= near) {
                    near = gap;
                    value = (0, pitch_1.curveAt)(c.points, position) - base;
                }
            }
            return value + (bent ? valueAt(delta, position, mode) : 0) + tune[i];
        };
        n.pitch = (0, pitch_1.simplify)([...ticks].sort((a, b) => a - b).map(t => ({ tick: t, value: at(t), shape: 'l' })));
    });
}
function read(bytes, report) {
    const root = newest(bytes), time = (0, json_1.object)(root.time, BAD), count = { anchors: 0, vibrato: 0, phonemes: 0, params: false }, budget = { left: limits_1.LIMITS.events * 4 };
    const library = new Map(maybe(root.library).map(x => { const g = (0, json_1.object)(x, BAD); return [g.uuid, g]; }));
    let audio = 0;
    const sources = (0, json_1.list)(root.tracks, BAD).map(x => (0, json_1.object)(x, BAD)).sort((a, b) => some(a.dispOrder, 0) - some(b.dispOrder, 0));
    if (sources.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let total = 0;
    const tracks = [];
    for (const t of sources) {
        const main = inner(t.mainRef), db = inner(main.database), mixer = inner(t.mixer), spoken = language(db.languageOverride) ?? language(db.language), notes = [];
        const parts = t.mainGroup ? [[main, (0, json_1.object)(t.mainGroup, BAD)]] : [];
        for (const x of maybe(t.groups)) {
            const ref = (0, json_1.object)(x, BAD);
            if (ref.isInstrumental === true) {
                audio++;
                continue;
            }
            const group = library.get(ref.groupID);
            if (!group)
                throw new report_1.FlowError(BAD);
            parts.push([ref, group]);
        }
        if (main.isInstrumental === true)
            audio++;
        for (const [ref, group] of parts) {
            const part = readPart(ref, group, spoken, count);
            if ((total += part.notes.length) > limits_1.LIMITS.notes)
                throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
            addPitch(part, count, budget);
            for (const n of part.notes)
                notes.push(n);
        }
        if (!notes.length && main.isInstrumental === true)
            continue;
        tracks.push({
            name: (0, text_1.clean)(t.name), notes, language: spoken, singer: (0, text_1.clean)(db.name, limits_1.LIMITS.name) || undefined,
            mix: { volumeDb: some(mixer.gainDecibel, 0), pan: Math.max(-1, Math.min(1, some(mixer.pan, 0))), mute: mixer.mute === true, solo: mixer.solo === true },
        });
    }
    if (audio)
        report.info('audio.unread', { count: audio });
    if (count.phonemes)
        report.info('svp.phonemes', { count: count.phonemes });
    if (count.vibrato)
        report.warn('svp.vibrato', { count: count.vibrato });
    if (count.anchors)
        report.info('svp.anchors', { count: count.anchors });
    if (count.params)
        report.info('svp.unread');
    report.info('svp.automatic');
    return {
        name: '', tracks,
        tempos: (0, json_1.list)(time.tempo, BAD).map(x => { const t = (0, json_1.object)(x, BAD); return { tick: some(t.position, NaN) / exports.BLICK, bpm: some(t.bpm, NaN) }; }),
        meters: (0, json_1.list)(time.meter, BAD).map(x => { const m = (0, json_1.object)(x, BAD); return { bar: (0, json_1.int)(m.index, BAD), numerator: (0, json_1.int)(m.numerator, BAD), denominator: (0, json_1.int)(m.denominator, BAD) }; }),
    };
}
function prepare(source, report) {
    const project = (0, ust_1.fillLyrics)((0, project_1.monophonic)((0, project_1.quantize)(source, report, 1000), report), report, /^$/);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true, meter: true, mix: true, language: true });
    if (project.tracks.some(t => t.notes.some(n => n.vibrato)))
        report.info('vibrato.baked');
    report.info('svp.needs2');
    return project;
}
function uuid() {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = b[6] & 15 | 64;
    b[8] = b[8] & 63 | 128;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const blick = (tick) => Math.round(tick * exports.BLICK);
function controls(project, notes) {
    const out = [];
    notes.forEach((n, i) => {
        const curve = (0, pitch_1.flatPitch)(notes, i, project.tempos, true);
        if (!curve)
            return;
        const points = [], last = n.duration - Math.min(1, n.duration / 2);
        let previous = -1;
        const put = (t) => { if (t <= previous || t > last)
            return; previous = t; points.push(blick(t), Math.round((0, pitch_1.curveAt)(curve, t) * 1e5) / 1e5); };
        curve.forEach((p, k) => {
            put(p.tick);
            const q = curve[k + 1];
            if (!q)
                return;
            if (Math.abs(q.value - p.value) > 1e-6)
                for (let t = p.tick + STEP; t < q.tick - 1; t += STEP)
                    put(t);
            else if (q.tick - p.tick > 2 * STEP) {
                put(p.tick + STEP);
                put(q.tick - STEP);
            }
        });
        put(last);
        out.push({ pos: blick(n.tick), pitch: n.key, id: String(out.length), type: 'curve', points });
    });
    return out;
}
function write(project) {
    const spoken = (l) => LANGUAGES.find(x => x[0] === l);
    const body = {
        version: WRITTEN,
        time: {
            meter: project.meters.map(m => ({ index: m.bar, numerator: m.numerator, denominator: m.denominator })),
            tempo: project.tempos.map(t => ({ position: blick(t.tick), bpm: t.bpm })),
        },
        library: [],
        tracks: project.tracks.map((t, i) => {
            const id = uuid(), l = spoken(t.language), take = () => ({ activeTakeId: 0, takes: [{ id: 0, seedDuration: 0, seedPitch: 0, seedTimbre: 0, liked: false }] });
            return {
                name: t.name || `Track ${i + 1}`, dispColor: 'ff7db235', dispOrder: i, renderEnabled: false,
                mixer: { gainDecibel: t.mix?.volumeDb ?? 0, pan: t.mix?.pan ?? 0, mute: !!t.mix?.mute, solo: !!t.mix?.solo, display: true },
                mainGroup: {
                    name: 'main', uuid: id,
                    parameters: Object.fromEntries(PARAMETERS.map(k => [k, { mode: 'cubic', points: [] }])),
                    pitchControls: controls(project, t.notes),
                    notes: t.notes.map(n => {
                        const own = n.language !== t.language ? spoken(n.language) : undefined;
                        return {
                            musicalType: 'singing', onset: blick(n.tick), duration: blick(n.tick + n.duration) - blick(n.tick), lyrics: (0, types_1.isExtend)(n.lyric) ? '-' : n.lyric, phonemes: '', accent: '', pitch: n.key, detune: 0,
                            attributes: own ? { languageOverride: own[1], phonesetOverride: own[2] } : {}, takes: take(),
                        };
                    }),
                },
                mainRef: {
                    groupID: id, blickAbsoluteBegin: 0, blickAbsoluteEnd: -1, blickOffset: 0, pitchOffset: 0, isInstrumental: false,
                    database: { name: '', language: '', phoneset: '', languageOverride: l?.[1] ?? '', phonesetOverride: l?.[2] ?? '', backendType: '', version: '-2' },
                    dictionary: '', voice: { vocalModeInherited: true, vocalModePreset: '', vocalModeParams: {} }, takes: take(),
                },
                groups: [],
            };
        }),
        renderConfig: { destination: './', filename: 'Untitled', numChannels: 1, aspirationFormat: 'noAspiration', bitDepth: 16, sampleRate: 44100, exportMixDown: true },
    };
    return (0, text_1.utf8)(JSON.stringify(body));
}
function check(bytes) {
    const bad = [], root = JSON.parse(new TextDecoder().decode(bytes)), whole = (...v) => v.every(Number.isSafeInteger);
    if (root.version !== WRITTEN)
        bad.push('version');
    if (!root.time.tempo.length || root.time.tempo[0].position !== 0 || !root.time.tempo.every((t) => whole(t.position) && t.bpm > 0))
        bad.push('tempo');
    if (!root.time.meter.length || root.time.meter[0].index !== 0)
        bad.push('meter');
    const ids = new Set();
    for (const t of root.tracks) {
        if (t.mainRef.groupID !== t.mainGroup.uuid || ids.has(t.mainGroup.uuid))
            bad.push('group');
        ids.add(t.mainGroup.uuid);
        let end = 0;
        for (const n of t.mainGroup.notes) {
            if (!whole(n.onset, n.duration, n.pitch) || n.onset < end || n.duration <= 0 || n.pitch < 0 || n.pitch > 127 || !n.lyrics) {
                bad.push('note');
                break;
            }
            end = n.onset + n.duration;
        }
        for (const c of t.mainGroup.pitchControls) {
            const p = c.points;
            if (!whole(c.pos, c.pitch) || p.length < 2 || p.length % 2 || p.some((v, i) => !Number.isFinite(v) || (i % 2 === 0 && (!whole(v) || (i > 0 && v <= p[i - 2]))))) {
                bad.push('pitch');
                break;
            }
        }
    }
    return bad;
}
exports.svp = {
    id: 'svp', extensions: ['svp'], mime: 'application/json', keeps: { tempo: true, meter: true },
    importer: {
        detect: (_, head) => /^\s*\{/.test(head) && (/^\s*\{\s*"version"\s*:\s*\d+\s*,\s*"(time|uuid|library|tracks|renderConfig)"/.test(head) || /"renderConfig"\s*:\s*\{/.test(head)),
        read, version: b => String(newest(b).version ?? ''),
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/formats/s5p.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.s5p = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const json_1 = require("src/core/json.ts");
const pitch_1 = require("src/core/pitch.ts");
const project_1 = require("src/core/project.ts");
const losses_1 = require("src/core/losses.ts");
const svp_1 = require("src/formats/svp.ts");
const ust_1 = require("src/formats/ust.ts");
const BAD = 's5p.broken', { some, maybe, inner } = (0, json_1.reader)(BAD);
const INTERVAL = 5_512_500, STEP = INTERVAL / svp_1.BLICK;
const CURVES = ['pitchDelta', 'vibratoEnv', 'loudness', 'tension', 'breathiness', 'voicing', 'gender'];
const VIBRATO = ['tF0VbrStart', 'tF0VbrLeft', 'tF0VbrRight', 'fF0Vbr', 'pF0Vbr'];
function read(bytes, report) {
    const root = (0, svp_1.newest)(bytes, BAD, true), count = { anchors: 0, vibrato: 0, phonemes: 0, params: false }, budget = { left: limits_1.LIMITS.events * 4 };
    const sources = (0, json_1.list)(root.tracks, BAD).map(x => (0, json_1.object)(x, BAD)).sort((a, b) => some(a.displayOrder, 0) - some(b.displayOrder, 0));
    if (sources.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let total = 0;
    const tracks = sources.map((t) => {
        const mixer = inner(t.mixer), parameters = inner(t.parameters), interval = some(parameters.interval, INTERVAL);
        if (interval <= 0)
            throw new report_1.FlowError(BAD);
        const notes = maybe(t.notes).filter(n => n !== null).map((x) => {
            const n = (0, json_1.object)(x, BAD), lyric = (0, text_1.clean)(n.lyric), depth = n.dF0Vbr ?? null;
            if (/^\s*\./.test((0, text_1.clean)(n.comment)))
                count.phonemes++;
            if (depth !== null ? some(depth, 0) > 0 : VIBRATO.some(k => n[k] !== undefined && n[k] !== null))
                count.vibrato++;
            return { tick: (0, json_1.int)(n.onset, BAD) / svp_1.BLICK, duration: (0, json_1.int)(n.duration, BAD) / svp_1.BLICK, key: (0, json_1.int)(n.pitch, BAD), lyric: lyric === '-' ? types_1.EXTEND : lyric };
        }).sort((a, b) => a.tick - b.tick);
        if ((total += notes.length) > limits_1.LIMITS.notes)
            throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
        for (const k of CURVES)
            if (k !== 'pitchDelta' && maybe(parameters[k]).some((v, i) => i % 2 && v !== 0))
                count.params = true;
        const delta = (0, svp_1.pairs)(maybe(parameters.pitchDelta).map((v, i) => i % 2 ? v : some(v, NaN) * interval), 0, 100, BAD);
        (0, svp_1.addPitch)({ notes, delta, smooth: 'linear', curves: [], anchors: [], shift: 0, tune: notes.map(() => 0) }, count, budget);
        return {
            name: (0, text_1.clean)(t.name), notes, singer: (0, text_1.clean)(t.dbName, limits_1.LIMITS.name) || undefined,
            mix: { volumeDb: some(mixer.gainDecibel, 0), pan: Math.max(-1, Math.min(1, some(mixer.pan, 0))), mute: mixer.muted === true, solo: mixer.solo === true },
        };
    });
    if ((0, text_1.clean)(inner(root.instrumental).filename))
        report.info('audio.unread', { count: 1 });
    if (count.phonemes)
        report.info('svp.phonemes', { count: count.phonemes });
    if (count.vibrato)
        report.warn('svp.vibrato', { count: count.vibrato });
    if (count.params)
        report.info('svp.unread');
    report.info('svp.automatic');
    return {
        name: '', tracks,
        tempos: (0, json_1.list)(root.tempo, BAD).map(x => { const t = (0, json_1.object)(x, BAD); return { tick: some(t.position, NaN) / svp_1.BLICK, bpm: some(t.beatPerMinute, NaN) }; }),
        meters: (0, json_1.list)(root.meter, BAD).map(x => { const m = (0, json_1.object)(x, BAD); return { bar: (0, json_1.int)(m.measure, BAD), numerator: (0, json_1.int)(m.beatPerMeasure, BAD), denominator: (0, json_1.int)(m.beatGranularity, BAD) }; }),
    };
}
function prepare(source, report) {
    const project = (0, ust_1.fillLyrics)((0, project_1.monophonic)((0, project_1.quantize)(source, report, 1000), report), report, /^$/);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true, meter: true, mix: true });
    if (project.tracks.some(t => t.notes.some(n => n.vibrato)))
        report.info('vibrato.baked');
    report.info('s5p.voice');
    return project;
}
const blick = (tick) => Math.round(tick * svp_1.BLICK);
function bends(project, notes) {
    const points = [0, 0], bent = new Set();
    const put = (cell, value) => {
        const last = points.length - 2;
        if (cell === points[last])
            points[last + 1] = value;
        else if (cell > points[last])
            points.push(cell, value);
    };
    const rest = (before) => { const last = points.length - 2; if (points[last + 1] !== 0 && points[last] + 1 < before)
        put(points[last] + 1, 0); };
    notes.forEach((n, i) => {
        const curve = (0, pitch_1.flatPitch)(notes, i, project.tempos, true);
        if (!curve)
            return;
        bent.add(n);
        const from = Math.ceil(n.tick / STEP - 1e-9), to = Math.ceil((n.tick + n.duration) / STEP - 1e-9), values = [];
        for (let cell = from; cell < to; cell++)
            values.push(Math.round((0, pitch_1.curveAt)(curve, cell * STEP - n.tick) * 1e5) / 1e3 || 0);
        if (!values.length)
            return;
        rest(from);
        if (values[0] !== 0 && from)
            put(from - 1, points[points.length - 2] === from - 1 ? points[points.length - 1] : 0);
        values.forEach((v, k) => { if (!k || k === values.length - 1 || v !== values[k - 1] || v !== values[k + 1])
            put(from + k, v); });
    });
    rest(Infinity);
    return { points, bent };
}
function write(project) {
    return (0, text_1.utf8)(JSON.stringify({
        version: 7,
        meter: project.meters.map(m => ({ measure: m.bar, beatPerMeasure: m.numerator, beatGranularity: m.denominator })),
        tempo: project.tempos.map(t => ({ position: blick(t.tick), beatPerMinute: t.bpm })),
        tracks: project.tracks.map((t, i) => {
            const { points, bent } = bends(project, t.notes);
            return {
                name: t.name || `Track ${i + 1}`, dbName: '', color: '15e879', displayOrder: i, dbDefaults: {},
                notes: t.notes.map(n => ({
                    onset: blick(n.tick), duration: blick(n.tick + n.duration) - blick(n.tick), lyric: (0, types_1.isExtend)(n.lyric) ? '-' : n.lyric, comment: '', pitch: n.key,
                    ...(bent.has(n) ? { dF0Vbr: 0, dF0Jitter: 0 } : {}),
                })),
                gsEvents: null,
                mixer: { gainDecibel: t.mix?.volumeDb ?? 0, pan: t.mix?.pan ?? 0, muted: !!t.mix?.mute, solo: !!t.mix?.solo, engineOn: true, display: true },
                parameters: { interval: INTERVAL, ...Object.fromEntries(CURVES.map(k => [k, k === 'pitchDelta' ? points : [0, 0]])) },
            };
        }),
        instrumental: { filename: '', offset: 0 },
        mixer: { gainInstrumentalDecibel: 0, gainVocalMasterDecibel: 0, instrumentalMuted: false, vocalMasterMuted: false },
    }));
}
function check(bytes) {
    const bad = [], root = JSON.parse(new TextDecoder().decode(bytes)), whole = (...v) => v.every(Number.isSafeInteger);
    if (root.version !== 7)
        bad.push('version');
    if (!root.tempo.length || root.tempo[0].position !== 0 || !root.tempo.every((t) => whole(t.position) && t.beatPerMinute > 0))
        bad.push('tempo');
    if (!root.meter.length || root.meter[0].measure !== 0)
        bad.push('meter');
    for (const t of root.tracks) {
        let end = 0;
        for (const n of t.notes) {
            if (!whole(n.onset, n.duration, n.pitch) || n.onset < end || n.duration <= 0 || n.pitch < 0 || n.pitch > 127 || !n.lyric) {
                bad.push('note');
                break;
            }
            end = n.onset + n.duration;
        }
        const p = t.parameters.pitchDelta;
        if (p.length % 2 || p.some((v, i) => !Number.isFinite(v) || (i % 2 === 0 && (!whole(v) || v < 0 || (i > 0 && v <= p[i - 2])))))
            bad.push('pitch');
    }
    return bad;
}
exports.s5p = {
    id: 's5p', extensions: ['s5p'], mime: 'application/json', keeps: { tempo: true, meter: true },
    importer: {
        detect: (_, head) => /^\s*\{/.test(head) && /"(beatGranularity|dbDefaults|gainVocalMasterDecibel)"\s*:/.test(head),
        read, version: b => String((0, svp_1.newest)(b, BAD, true).version ?? ''),
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/formats/vsq.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.vsq = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const timing_1 = require("src/core/timing.ts");
const vocaloid_1 = require("src/core/vocaloid.ts");
const mid_1 = require("src/formats/mid.ts");
const BAD = 'vsq.broken';
function int(text, fallback) {
    const t = text?.trim();
    if (t && /^[+-]?\d{1,15}$/.test(t))
        return Number(t);
    if (fallback === undefined || t)
        throw new report_1.FlowError(BAD);
    return fallback;
}
const real = (text) => { const v = Number(text); if (!text.trim() || !Number.isFinite(v))
    throw new report_1.FlowError(BAD); return v; };
function textStart(b) {
    if (b[0] !== 0x4d || b[1] !== 0x54 || b[2] !== 0x68 || b[3] !== 0x64)
        return -1;
    for (let i = b.indexOf(0x44, 14); i >= 0; i = b.indexOf(0x44, i + 1)) {
        if (b[i + 1] !== 0x4d || b[i + 2] !== 0x3a)
            continue;
        let k = i + 3;
        while (b[k] >= 0x30 && b[k] <= 0x39)
            k++;
        if (k >= i + 7 && b[k] === 0x3a && b[k + 1] === 0x5b)
            return k + 1;
    }
    return -1;
}
function unpack(bytes) {
    const file = new mid_1.Reader(bytes, BAD), tempos = [], meters = [], texts = [];
    file.take(4);
    const header = new mid_1.Reader(file.take(file.uint(4)), BAD), format = header.uint(2), count = header.uint(2), division = header.uint(2);
    if (format > 1 || !division || division & 0x8000)
        throw new report_1.FlowError(BAD);
    if (count > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let events = 0, seen = 0;
    while (seen < count && !file.done) {
        const tag = file.tag(), s = new mid_1.Reader(file.take(file.uint(4)), BAD), parts = [];
        if (tag !== 'MTrk')
            continue;
        seen++;
        let tick = 0, running = 0;
        while (!s.done) {
            if (++events > limits_1.LIMITS.events * 4)
                throw new report_1.FlowError('file.tooComplex');
            tick += s.variable();
            let status = s.byte();
            if (status === 0xff) {
                const type = s.byte(), data = s.take(s.variable());
                running = 0;
                if (type === 0x2f)
                    break;
                if (type === 0x01 && data[0] === 0x44 && data[1] === 0x4d && data[2] === 0x3a) {
                    const from = data.indexOf(0x3a, 3);
                    if (from < 0)
                        throw new report_1.FlowError(BAD);
                    parts.push(data.subarray(from + 1));
                }
                else if (type === 0x51 && data.length === 3) {
                    const us = data[0] << 16 | data[1] << 8 | data[2];
                    if (us)
                        tempos.push({ tick, bpm: (0, mid_1.bpmOf)(us) });
                }
                else if (type === 0x58 && data.length >= 2 && data[0] > 0 && data[1] <= 7)
                    meters.push({ tick, numerator: data[0], denominator: 1 << data[1] });
            }
            else if (status >= 0xf0) {
                if (status !== 0xf0 && status !== 0xf7)
                    throw new report_1.FlowError(BAD);
                running = 0;
                s.take(s.variable());
            }
            else {
                let given = 0;
                if (status < 0x80) {
                    if (!running)
                        throw new report_1.FlowError(BAD);
                    status = running;
                    given = 1;
                }
                running = status;
                s.take((status >> 5 === 6 ? 1 : 2) - given);
            }
        }
        if (parts.length) {
            const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
            let at = 0;
            for (const p of parts) {
                all.set(p, at);
                at += p.length;
            }
            texts.push(all);
        }
    }
    if (seen < count || !texts.length)
        throw new report_1.FlowError(BAD);
    return { tempos, meters, texts, division };
}
function decode(texts, report, options) {
    const all = new Uint8Array(texts.reduce((n, t) => n + t.length + 2, 0));
    let at = 0;
    for (const t of texts) {
        all.set(t, at);
        all[at + t.length] = 10;
        at += t.length + 2;
    }
    return (0, text_1.decodeText)(all, report, options.encoding).split('\0').slice(0, texts.length);
}
function parse(text) {
    const out = { sections: new Map(), events: [], bend: [], range: [], params: false };
    let name = '', section = new Map(), rows = 0, lines = 0;
    for (let from = 0; from < text.length;) {
        let to = text.indexOf('\n', from);
        if (to < 0)
            to = text.length;
        const line = text.slice(from, to).replace(/\r$/, '');
        from = to + 1;
        if (++lines > limits_1.LIMITS.events * 4)
            throw new report_1.FlowError('file.tooComplex');
        if (!line)
            continue;
        if (/^\[[^\[\]=]+\]$/.test(line)) {
            name = line.slice(1, -1);
            rows = 0;
            out.sections.set(name, section = new Map());
            continue;
        }
        const cut = line.indexOf('=');
        if (cut < 1 && name && from >= text.length)
            break;
        if (cut < 1 || !name)
            throw new report_1.FlowError(BAD);
        const key = line.slice(0, cut), value = line.slice(cut + 1);
        if (name === 'EventList') {
            const tick = int(key);
            for (const id of value.split(','))
                if (id !== 'EOS')
                    out.events.push({ tick, id: id.trim() });
        }
        else if (name === 'PitchBendBPList')
            out.bend.push({ tick: int(key), value: int(value) });
        else if (name === 'PitchBendSensBPList')
            out.range.push({ tick: int(key), value: int(value) });
        else if (name.endsWith('BPList')) {
            if (++rows > 1)
                out.params = true;
        }
        else
            section.set(key, value);
    }
    return out;
}
function series(handle, kind, from) {
    const list = [{ tick: from, value: int(handle.get(`Start${kind}`), 0) }], n = int(handle.get(`${kind}BPNum`), 0);
    if (n <= 0)
        return list;
    const x = (handle.get(`${kind}BPX`) ?? '').split(','), y = (handle.get(`${kind}BPY`) ?? '').split(',');
    if (x.length !== y.length)
        throw new report_1.FlowError(BAD);
    x.slice(0, n).forEach((v, i) => list.push({ tick: from + (0, vocaloid_1.clamp)(real(v), 0, 1) * (1 - from), value: int(y[i]) }));
    return list;
}
function read(bytes, report, options) {
    const file = unpack(bytes), texts = decode(file.texts, report, options).map(parse), unit = types_1.PPQ / file.division, count = new vocaloid_1.Count();
    const { meters, moved } = (0, timing_1.metersFromTicks)(file.meters.map(m => ({ ...m, tick: m.tick * unit })));
    if (moved)
        report.warn('meter.moved', { count: moved });
    const section = (t, name) => t.sections.get(name ?? '');
    const notes = texts.map(t => t.events.flatMap(e => { const s = section(t, e.id); if (!s)
        throw new report_1.FlowError(BAD); return [{ tick: e.tick, section: s, type: s.get('Type') }]; }).sort(vocaloid_1.byTick));
    const first = notes.reduce((k, t) => { const n = t.find(e => e.type === 'Anote'); return n ? Math.min(k, n.tick * unit) : k; }, Infinity);
    const { lead, skip } = (0, vocaloid_1.leadOf)(meters, int(section(texts[0], 'Master')?.get('PreMeasure'), 0), from => first < from, report);
    const tempos = (0, vocaloid_1.since)(file.tempos.map(t => ({ tick: t.tick * unit - skip, bpm: t.bpm })).sort(vocaloid_1.byTick), t => t.tick).map(t => ({ ...t, tick: Math.max(0, t.tick) }));
    if (!tempos.length || tempos[0].tick > 0)
        tempos.unshift({ tick: 0, bpm: 120 });
    const mixer = section(texts[0], 'Mixer');
    let total = 0;
    const tracks = texts.map((t, k) => {
        const samples = (0, vocaloid_1.bends)(t.bend, t.range), list = [], singers = new Set();
        let language, singer, now;
        count.params ||= t.params;
        for (const e of notes[k])
            if (e.type === 'Singer') {
                const h = section(t, e.section.get('IconHandle'));
                if (h) {
                    now = { name: (0, text_1.clean)(h.get('IDS'), limits_1.LIMITS.name), language: vocaloid_1.BANKS[int(h.get('Language'), 0)] };
                }
            }
            else if (e.type === 'Anote') {
                if (++total > limits_1.LIMITS.notes)
                    throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
                const length = int(e.section.get('Length')), lyrics = section(t, e.section.get('LyricHandle'))?.get('L0');
                const row = lyrics === undefined ? null : /^"(.*)","([^"]*)",(.*)$/.exec(lyrics);
                if (lyrics !== undefined && !row)
                    throw new report_1.FlowError(BAD);
                const sound = row?.[2].trim() ?? '', spoken = now?.language;
                if (vocaloid_1.SILENT.has(sound) || /^br\d$/.test(sound)) {
                    count.silent++;
                    continue;
                }
                if (!list.length) {
                    language = spoken;
                    singer = now?.name || undefined;
                }
                if (now)
                    singers.add(now.name);
                if (row && /,1\s*$/.test(row[3]) && sound !== '-')
                    count.phonemes++;
                const note = { tick: e.tick * unit - skip, duration: length * unit, key: int(e.section.get('Note#')), lyric: (0, vocaloid_1.lyricOf)((0, text_1.clean)(row?.[1]), sound), language: spoken !== language ? spoken : undefined };
                note.pitch = (0, vocaloid_1.heldPitch)(samples, e.tick, length)?.map(p => ({ ...p, tick: p.tick * unit }));
                const vibrato = section(t, e.section.get('VibratoHandle'));
                if (vibrato && length > 0) {
                    const from = (0, vocaloid_1.clamp)(int(e.section.get('VibratoDelay'), 0) / length, 0, 1);
                    if (from < 1)
                        (0, vocaloid_1.addVibrato)(note, series(vibrato, 'Depth', from), series(vibrato, 'Rate', from), tempos, count);
                }
                list.push(note);
            }
            else if (e.type === 'Aicon')
                count.params = true;
        if (singers.size > 1)
            count.singers++;
        (0, vocaloid_1.joinSyllables)(list);
        const pan = int(mixer?.get(`Panpot${k}`), 0);
        return { name: (0, text_1.clean)(section(t, 'Common')?.get('Name'), limits_1.LIMITS.name), notes: list, language, singer, mix: mixer && { volumeDb: int(mixer.get(`Feder${k}`), 0) / 10, pan: (0, vocaloid_1.clamp)(pan / (pan > 0 ? 63 : 64), -1, 1), mute: mixer.get(`Mute${k}`)?.trim() === '1', solo: mixer.get(`Solo${k}`)?.trim() === '1' } };
    });
    (0, vocaloid_1.reportRead)(count, report);
    return { name: '', tracks, tempos, meters: (0, vocaloid_1.since)(meters.map(m => ({ ...m, bar: m.bar - lead })), m => m.bar).map(m => ({ ...m, bar: Math.max(0, m.bar) })) };
}
function stored(text) {
    const wide = text.replace(/[\uff61-\uff9f]+/g, s => s.normalize('NFKC'));
    try {
        return (0, text_1.tryDecode)((0, text_1.encodeShiftJis)(wide), 'shift_jis');
    }
    catch {
        return null;
    }
}
function prepare(source, report) {
    const project = (0, vocaloid_1.prepareVocaloid)(source, report);
    if (project.tempos.some(t => t.bpm < 3.58))
        throw new report_1.FlowError('tempo.invalid');
    let changed = 0;
    project.tracks.forEach((t, i) => {
        t.name = stored(t.name) || `Track ${i + 1}`;
        for (const n of t.notes) {
            const text = stored(n.lyric.replace(/"/g, '”'));
            if (text === null || n.lyric.includes('"'))
                changed++;
            n.lyric = text || 'a';
        }
    });
    if (changed)
        report.warn('vsq.lyrics', { count: changed });
    return project;
}
const LEAD = 4;
const singerOf = (language) => language === 'en' ? { icon: '$07010100', name: 'Sonika', language: 1 } : { icon: '$07010000', name: 'Miku', language: 0 };
function bytesOf(text) {
    const out = new Uint8Array(text.length * 2);
    let at = 0;
    for (const c of text) {
        const code = c.codePointAt(0);
        if (code < 128)
            out[at++] = code;
        else
            for (const b of (0, text_1.encodeShiftJis)(c))
                out[at++] = b;
    }
    return out.subarray(0, at);
}
const variable = (v) => { const out = [v & 127]; while (v >>= 7)
    out.unshift(v & 127 | 128); return out; };
const meta = (type, data) => [0xff, type, ...variable(data.length), ...Array.from(data)];
function chunk(parts) {
    const size = parts.reduce((n, p) => n + p.length, 4), out = new Uint8Array(size + 8);
    out.set([0x4d, 0x54, 0x72, 0x6b, size >>> 24, size >> 16 & 255, size >> 8 & 255, size & 255]);
    let at = 8;
    for (const p of parts) {
        out.set(p, at);
        at += p.length;
    }
    out.set([0, 0xff, 0x2f, 0], at);
    return out;
}
function trackText(project, k, shift, step) {
    const t = project.tracks[k], o = ['[Common]', 'Version=DSB301', `Name=${t.name}`, 'Color=181,162,123', 'DynamicsMode=1', 'PlayMode=1'], id = (i) => String(i).padStart(4, '0'), singer = singerOf(t.language);
    if (!k) {
        o.push('[Master]', `PreMeasure=${LEAD}`, '[Mixer]', 'MasterFeder=0', 'MasterPanpot=0', 'MasterMute=0', 'OutputMode=0', `Tracks=${project.tracks.length}`);
        project.tracks.forEach(({ mix }, i) => { const pan = mix?.pan ?? 0; o.push(`Feder${i}=${(0, vocaloid_1.volumeOf)(mix?.volumeDb)}`, `Panpot${i}=${Math.round(pan * (pan > 0 ? 63 : 64))}`, `Mute${i}=${mix?.mute ? 1 : 0}`, `Solo${i}=${mix?.solo ? 1 : 0}`); });
    }
    const last = t.notes[t.notes.length - 1], { range, events } = (0, vocaloid_1.bendEvents)(t.notes, project.tempos, step);
    o.push('[EventList]', '0=ID#0000');
    t.notes.forEach((n, i) => o.push(`${n.tick + shift}=ID#${id(i + 1)}`));
    o.push(`${last.tick + last.duration + shift}=EOS`, '[ID#0000]', 'Type=Singer', 'IconHandle=h#0000');
    t.notes.forEach((n, i) => o.push(`[ID#${id(i + 1)}]`, 'Type=Anote', `Length=${n.duration}`, `Note#=${n.key}`, 'Dynamics=64', 'PMBendDepth=0', 'PMBendLength=0', 'PMbPortamentoUse=0', 'DEMdecGainRate=50', 'DEMaccent=50', `LyricHandle=h#${id(i + 1)}`));
    o.push('[h#0000]', `IconID=${singer.icon}`, `IDS=${singer.name}`, 'Original=0', 'Caption=', 'Length=1', `Language=${singer.language}`, 'Program=0');
    t.notes.forEach((n, i) => { const w = (0, vocaloid_1.written)(n); o.push(`[h#${id(i + 1)}]`, `L0="${w.lyric}","${w.phoneme}",1.000000,0,${w.locked ? 1 : 0}`); });
    if (events.length) {
        o.push('[PitchBendBPList]');
        for (const e of events)
            o.push(`${e.tick + shift}=${e.value}`);
        o.push('[PitchBendSensBPList]', `0=${range}`);
    }
    return o.join('\n') + '\n';
}
function write(project) {
    const shift = LEAD * (0, timing_1.barLength)(project.meters[0]), step = (0, vocaloid_1.stepFor)(project), starts = (0, timing_1.meterTicks)(project.meters);
    const master = [...project.meters.map((m, i) => ({ tick: starts[i], data: meta(0x58, [m.numerator, Math.log2(m.denominator), 24, 8]) })),
        ...project.tempos.map(t => { const us = Math.round(6e7 / t.bpm); return { tick: t.tick, data: meta(0x51, [us >> 16, us >> 8 & 255, us & 255]) }; })]
        .map(e => ({ ...e, tick: e.tick ? Math.round(e.tick) + shift : 0 })).sort(vocaloid_1.byTick);
    const chunks = [chunk([[0], meta(3, bytesOf('Master Track')), ...master.flatMap((e, i) => [variable(e.tick - (master[i - 1]?.tick ?? 0)), e.data])])];
    project.tracks.forEach((t, k) => {
        const text = bytesOf(trackText(project, k, shift, step)), parts = [[0], meta(3, bytesOf(t.name))];
        for (let at = 0, i = 0; at < text.length; i++) {
            const digits = String(i), head = `DM:${digits.padStart(Math.ceil(digits.length / 4) * 4, '0')}:`, size = Math.min(127 - head.length, text.length - at), event = new Uint8Array(4 + head.length + size);
            event.set([0, 0xff, 1, head.length + size]);
            for (let c = 0; c < head.length; c++)
                event[4 + c] = head.charCodeAt(c);
            event.set(text.subarray(at, at += size), 4 + head.length);
            parts.push(event);
        }
        chunks.push(chunk(parts));
    });
    const out = new Uint8Array(14 + chunks.reduce((n, c) => n + c.length, 0));
    out.set([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, chunks.length >> 8, chunks.length & 255, types_1.PPQ >> 8, types_1.PPQ & 255]);
    let at = 14;
    for (const c of chunks) {
        out.set(c, at);
        at += c.length;
    }
    return out;
}
function check(bytes) {
    const bad = [], file = unpack(bytes), texts = file.texts.map(t => parse((0, text_1.tryDecode)(t, 'shift_jis') ?? '[x]'));
    if (file.division !== types_1.PPQ || bytes[9] !== 1 || (bytes[10] << 8 | bytes[11]) !== texts.length + 1)
        bad.push('header');
    if (int(texts[0].sections.get('Mixer')?.get('Tracks')) !== texts.length)
        bad.push('mixer');
    for (const t of texts) {
        if (t.sections.get('Common')?.get('Version') !== 'DSB301' || t.sections.get(t.events[0]?.id)?.get('Type') !== 'Singer')
            bad.push('singer');
        let end = 0;
        for (const e of t.events.slice(1)) {
            const s = t.sections.get(e.id), long = int(s?.get('Length')), key = int(s?.get('Note#'));
            if (e.tick < end || long < 1 || key < 0 || key > 127 || !t.sections.get(s.get('LyricHandle'))?.get('L0')) {
                bad.push('note');
                break;
            }
            end = e.tick + long;
        }
        if (t.bend.some((b, i) => b.value < -8192 || b.value > 8191 || (i > 0 && b.tick <= t.bend[i - 1].tick)) || t.range.some(r => r.value < 0 || r.value > 24))
            bad.push('pitch');
    }
    return bad;
}
exports.vsq = {
    id: 'vsq', extensions: ['vsq'], mime: 'audio/midi', keeps: { tempo: true, meter: true },
    importer: {
        detect: bytes => textStart(bytes) >= 0, read,
        version: bytes => { const from = textStart(bytes); return /Version=(DSB\w{1,9})/.exec(new TextDecoder('windows-1252').decode(bytes.subarray(from, from + 110)))?.[1] ?? ''; },
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/vocaloid.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.volumeOf = exports.written = exports.voiceFor = exports.stepFor = exports.lyricOf = exports.held = exports.clamp = exports.byTick = exports.Count = exports.SILENT = exports.BANKS = void 0;
exports.before = before;
exports.leadOf = leadOf;
exports.since = since;
exports.bends = bends;
exports.heldPitch = heldPitch;
exports.addVibrato = addVibrato;
exports.joinSyllables = joinSyllables;
exports.reportRead = reportRead;
exports.prepareVocaloid = prepareVocaloid;
exports.bendEvents = bendEvents;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const pitch_1 = require("src/core/pitch.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const ust_1 = require("src/formats/ust.ts");
const losses_1 = require("src/core/losses.ts");
exports.BANKS = ['ja', 'en', 'ko', undefined, 'zh-Hans'];
exports.SILENT = new Set(['Asp', 'Sil', '?']);
class Count {
    phonemes = 0;
    vibrato = 0;
    silent = 0;
    singers = 0;
    params = false;
    points = limits_1.LIMITS.events * 4;
}
exports.Count = Count;
const byTick = (a, b) => a.tick - b.tick;
exports.byTick = byTick;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
exports.clamp = clamp;
function before(samples, tick) {
    let low = 0, high = samples.length;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (samples[mid].tick <= tick)
            low = mid + 1;
        else
            high = mid;
    }
    return low - 1;
}
const held = (samples, tick, initial) => samples[before(samples, tick)]?.value ?? initial;
exports.held = held;
function leadOf(meters, bars, early, report, code = 'vocaloid.lead') {
    const lead = (0, exports.clamp)(bars, 0, 64);
    let skip = 0;
    meters.forEach((m, i) => { const end = Math.min(lead, meters[i + 1]?.bar ?? lead); if (end > m.bar)
        skip += (end - m.bar) * (0, timing_1.barLength)(m); });
    if (!lead || early(skip))
        return { lead: 0, skip: 0 };
    report.info(code, { count: lead });
    return { lead, skip };
}
function since(list, at) { const first = list.findLastIndex(x => at(x) <= 0); return first > 0 ? list.slice(first) : list; }
function bends(bend, range) {
    if (!bend.length)
        return [];
    bend.sort(exports.byTick);
    range.sort(exports.byTick);
    let i = 0, j = 0, value = 0, width = 2;
    return [...new Set([...bend, ...range].map(s => s.tick))].sort((a, b) => a - b).map(tick => {
        while (i < bend.length && bend[i].tick <= tick)
            value = bend[i++].value;
        while (j < range.length && range[j].tick <= tick)
            width = (0, exports.clamp)(range[j++].value, 0, 24);
        return { tick, value: (0, exports.clamp)(value, -8192, 8191) * width / 8192 };
    });
}
function heldPitch(samples, from, length, initial = (0, exports.held)(samples, from, 0)) {
    const inside = [{ tick: 0, value: initial }];
    for (let i = before(samples, from) + 1; i < samples.length && samples[i].tick < from + length; i++)
        inside.push({ tick: samples[i].tick - from, value: samples[i].value });
    if (inside.every(s => Math.abs(s.value) < 1e-6))
        return undefined;
    const points = (0, pitch_1.fromSamples)(inside), last = points[points.length - 1];
    if (last.tick < length)
        points.push({ tick: length, value: last.value, shape: 'l' });
    return (0, pitch_1.simplify)(points);
}
const depthOf = (v) => (0, exports.clamp)(v, 0, 127) * 2.5 / 127 / 2;
const periodOf = (v) => Math.exp(5.24 - 0.0107 * (0, exports.clamp)(v, 0, 127)) * 2;
function addVibrato(note, depth, rate, tempos, count) {
    depth.sort(exports.byTick);
    rate.sort(exports.byTick);
    if (!depth.some(d => d.value > 0) || !rate.length)
        return;
    count.vibrato++;
    const from = Math.max(depth[0].tick, rate[0].tick);
    if (depth.length === 1 && rate.length === 1) {
        if (from < 1)
            note.vibrato = { from, to: 1, periodMs: periodOf(rate[0].value), depth: depthOf(depth[0].value), fadeIn: 0, fadeOut: 0, phase: 0, drift: 0 };
        return;
    }
    const base = note.pitch ?? [], ticks = new Set([0, note.duration, ...base.map(p => p.tick)]), start = Math.min(depth[0].tick, rate[0].tick) * note.duration;
    for (let t = start; t < note.duration; t += 5)
        ticks.add(t);
    if ((count.points -= ticks.size) < 0)
        throw new report_1.FlowError('file.tooComplex');
    let phase = 0, previous = start;
    note.pitch = (0, pitch_1.simplify)([...ticks].sort((a, b) => a - b).map(t => {
        if (t > previous) {
            phase += (0, timing_1.msBetween)(tempos, note.tick + previous, note.tick + t) / periodOf((0, exports.held)(rate, previous / note.duration, rate[0].value));
            previous = t;
        }
        return { tick: t, value: (0, pitch_1.curveAt)(base, t) + depthOf((0, exports.held)(depth, t / note.duration, 0)) * Math.sin(2 * Math.PI * phase), shape: 'l' };
    }));
}
const lyricOf = (lyric, sound) => sound === '-' || lyric === '-' || lyric.startsWith('EVEC(') ? types_1.EXTEND : lyric;
exports.lyricOf = lyricOf;
function joinSyllables(notes) {
    notes.forEach((n, i) => { if (/^[a-z'’]+-$/i.test(n.lyric) && (0, pitch_1.touches)(n, notes[i + 1]))
        n.lyric = n.lyric.slice(0, -1); });
}
function reportRead(count, report) {
    if (count.silent)
        report.info('vocaloid.silent', { count: count.silent });
    if (count.phonemes)
        report.info('vocaloid.phonemes', { count: count.phonemes });
    if (count.vibrato)
        report.info('vocaloid.vibrato', { count: count.vibrato });
    if (count.singers)
        report.info('vocaloid.singers', { count: count.singers });
    if (count.params)
        report.info('vocaloid.unread');
    report.info('vocaloid.automatic');
}
const WIDEST = 24;
const stepFor = (project) => project.tracks.reduce((n, t) => n + t.notes.reduce((m, x) => m + x.duration, 0), 0) > 2_000_000 ? 10 : 5;
exports.stepFor = stepFor;
function prepareVocaloid(source, report) {
    const project = (0, ust_1.fillLyrics)((0, project_1.monophonic)((0, project_1.quantize)(source, report), report), report, /^$/);
    project.tempos = project.tempos.map(t => ({ ...t, bpm: Math.round(t.bpm * 100) / 100 }));
    const plain = (l) => !l || l === 'ja' || l === 'en';
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true, meter: true, mix: true, language: project.tracks.every(t => plain(t.language) && t.notes.every(n => !n.language || n.language === t.language)) });
    if (project.tracks.some(t => t.notes.some(n => n.vibrato)))
        report.info('vibrato.baked');
    let limited = 0;
    for (const t of project.tracks) {
        for (const n of t.notes)
            n.lyric = (0, exports.lyricOf)(n.lyric, '');
        joinSyllables(t.notes);
        t.notes.forEach((_, i) => { if ((0, pitch_1.flatPitch)(t.notes, i, project.tempos, true)?.some(p => Math.abs(p.value) > WIDEST))
            limited++; });
    }
    if (limited)
        report.warn('mid.bendLimited', { count: limited, range: WIDEST });
    report.info('vocaloid.voice');
    return project;
}
function bendEvents(notes, tempos, step) {
    const curves = notes.map((_, i) => (0, pitch_1.flatPitch)(notes, i, tempos, true)), range = (0, exports.clamp)(Math.ceil(curves.reduce((m, c) => (c ?? []).reduce((k, p) => Math.max(k, Math.abs(p.value)), m), 0)), 2, WIDEST), events = [];
    const put = (tick, semitones) => {
        const at = Math.round(tick), value = (0, exports.clamp)(Math.round(semitones * 8192 / range), -8192, 8191), last = events.at(-1);
        if (last && last.tick >= at)
            last.value = value;
        else if ((last?.value ?? 0) !== value)
            events.push({ tick: at, value });
    };
    notes.forEach((n, i) => {
        const curve = curves[i], end = n.duration;
        if (!curve)
            put(n.tick, 0);
        else
            curve.forEach((p, k) => {
                if (p.tick < end)
                    put(n.tick + p.tick, p.value);
                const q = curve[k + 1];
                if (q && Math.abs(q.value - p.value) > 1e-6)
                    for (let t = p.tick + step; t < q.tick && t < end; t += step)
                        put(n.tick + t, (0, pitch_1.curveAt)(curve, t));
            });
        if (!(0, pitch_1.touches)(n, notes[i + 1]))
            put(n.tick + end, 0);
    });
    return { range, events };
}
const voiceFor = (language) => language === 'en' ? { bank: 1, v4: ['BMLTD846MLYP2MEK', 'MIKU_V4_English'], v5: ['BMPTDNX6M5YP2MEK', 'Amy'] } : { bank: 0, v4: ['BCXDC6CZLSZHZCB4', 'VY2V3'], v5: ['BCXDC6CZLSZHZCB4', 'VY2V3'] };
exports.voiceFor = voiceFor;
const written = (n) => (0, types_1.isExtend)(n.lyric) ? { lyric: '-', phoneme: '-', locked: true } : { lyric: n.lyric, phoneme: 'a', locked: false };
exports.written = written;
const volumeOf = (db) => (0, exports.clamp)(Math.round((db ?? 0) * 10), -898, 60);
exports.volumeOf = volumeOf;
},
"src/formats/vsqx.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.vsqx = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const xml_1 = require("src/core/xml.ts");
const timing_1 = require("src/core/timing.ts");
const vocaloid_1 = require("src/core/vocaloid.ts");
const BAD = 'vsqx.broken';
const TAGS = {
    vsq3: { bank: 'vBS', program: 'vPC', voice: 'vVoiceName', number: 'vsTrackNo', mute: 'mute', solo: 'solo', bar: 'posMes', beats: 'nume', unit: 'denomi', tick: 'posTick', bpm: 'bpm', name: 'trackName', part: 'musicalPart', control: 'mCtrl', attr: 'attr',
        length: 'durTick', key: 'noteNum', lyric: 'lyric', phonemes: 'phnms', style: 'noteStyle', series: 'seqAttr', item: 'elem', at: 'posNrm', value: 'elv', bend: 'PIT', range: 'PBS' },
    vsq4: { bank: 'bs', program: 'pc', voice: 'name', number: 'tNo', mute: 'm', solo: 's', bar: 'm', beats: 'nu', unit: 'de', tick: 't', bpm: 'v', name: 'name', part: 'vsPart', control: 'cc', attr: 'v',
        length: 'dur', key: 'n', lyric: 'y', phonemes: 'p', style: 'nStyle', series: 'seq', item: 'cc', at: 'p', value: 'v', bend: 'P', range: 'S' },
};
const WHOLE = 65536;
function int(text, fallback) {
    if (text !== undefined && /^[+-]?\d{1,15}$/.test(text))
        return Number(text);
    if (fallback === undefined || text)
        throw new report_1.FlowError(BAD);
    return fallback;
}
const need = (node) => { if (!node)
    throw new report_1.FlowError(BAD); return node; };
function load(bytes, report, options) {
    const head = new TextDecoder('windows-1252').decode(bytes.subarray(0, 200)), declared = /<\?xml[^>]*encoding=["']([\w-]+)["']/.exec(head)?.[1];
    return (0, xml_1.parseXml)((0, text_1.decodeText)(bytes, report, options.encoding, declared ?? 'utf-8'));
}
function control(part, tags, count) {
    const bend = [], range = [];
    for (const c of part.all(tags.control)) {
        const a = need(c.child(tags.attr)), id = a.attrs.get('id'), sample = { tick: int(c.value(tags.tick)), value: int(a.text.trim()) };
        if (id === tags.bend)
            bend.push(sample);
        else if (id === tags.range)
            range.push(sample);
        else
            count.params = true;
    }
    return (0, vocaloid_1.bends)(bend, range);
}
function series(style, tags, id) {
    const node = style?.all(tags.series).find(s => s.attrs.get('id') === id);
    return (node?.all(tags.item) ?? []).map(e => ({ tick: Math.max(0, Math.min(1, int(e.value(tags.at)) / WHOLE)), value: int(e.value(tags.value)) }));
}
function read(bytes, report, options) {
    const root = load(bytes, report, options), tags = root.name === 'vsq3' ? TAGS.vsq3 : root.name === 'vsq4' ? TAGS.vsq4 : undefined;
    if (!tags)
        throw new report_1.FlowError(BAD);
    const master = need(root.child('masterTrack')), resolution = int(master.value('resolution'), types_1.PPQ), count = new vocaloid_1.Count();
    if (resolution < 1)
        throw new report_1.FlowError(BAD);
    const unit = types_1.PPQ / resolution;
    const meters = master.all('timeSig').map(m => ({ bar: int(m.value(tags.bar)), numerator: int(m.value(tags.beats)), denominator: int(m.value(tags.unit)) })).sort((a, b) => a.bar - b.bar);
    if (!meters.length || meters[0].bar > 0)
        meters.unshift({ bar: 0, numerator: 4, denominator: 4 });
    if (meters.some(m => m.bar < 0 || m.numerator < 1 || m.denominator < 1))
        throw new report_1.FlowError(BAD);
    const sources = root.all('vsTrack');
    if (sources.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    const { lead, skip } = (0, vocaloid_1.leadOf)(meters, int(master.value('preMeasure'), 0), from => sources.some(t => t.all(tags.part).some(p => { const start = int(p.value(tags.tick)); return p.all('note').some(n => (start + int(n.value(tags.tick))) * unit < from); })), report);
    const tempos = (0, vocaloid_1.since)(master.all('tempo').map(t => ({ tick: int(t.value(tags.tick)) * unit - skip, bpm: int(t.value(tags.bpm)) / 100 })).sort((a, b) => a.tick - b.tick), t => t.tick).map(t => ({ ...t, tick: Math.max(0, t.tick) }));
    if (!tempos.length || tempos.some(t => !(t.bpm > 0)))
        throw new report_1.FlowError(BAD);
    if (tempos[0].tick > 0)
        tempos.unshift({ tick: 0, bpm: 120 });
    const voices = new Map((root.child('vVoiceTable')?.all('vVoice') ?? []).map(v => [`${v.value(tags.bank)}/${v.value(tags.program)}`, (0, text_1.clean)(v.value(tags.voice), limits_1.LIMITS.name)]));
    const units = new Map((root.child('mixer')?.all('vsUnit') ?? []).map(u => [u.value(tags.number), u]));
    let total = 0;
    const tracks = sources.map((source) => {
        const notes = [], singers = new Set();
        let language, singer, first = true;
        for (const part of source.all(tags.part).sort((a, b) => int(a.value(tags.tick)) - int(b.value(tags.tick)))) {
            const start = int(part.value(tags.tick)), samples = control(part, tags, count);
            const changes = part.all('singer').map(s => ({ tick: int(s.value(tags.tick)), value: int(s.value(tags.bank)), voice: `${s.value(tags.bank)}/${s.value(tags.program)}` })).sort((a, b) => a.tick - b.tick);
            const rows = part.all('note');
            if ((total += rows.length) > limits_1.LIMITS.notes)
                throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
            for (const n of rows) {
                const tick = int(n.value(tags.tick)), length = int(n.value(tags.length)), phonemes = n.child(tags.phonemes), sound = phonemes?.text.trim() ?? '', lyric = (0, text_1.clean)(n.value(tags.lyric));
                if (vocaloid_1.SILENT.has(sound)) {
                    count.silent++;
                    continue;
                }
                const now = changes[(0, vocaloid_1.before)(changes, tick)] ?? changes[0], spoken = vocaloid_1.BANKS[now?.value ?? -1];
                if (now)
                    singers.add(now.voice);
                if (first) {
                    first = false;
                    language = spoken;
                    singer = voices.get(now?.voice ?? '') || undefined;
                }
                if (phonemes?.attrs.get('lock') === '1')
                    count.phonemes++;
                const note = { tick: (start + tick) * unit - skip, duration: length * unit, key: int(n.value(tags.key)), lyric: (0, vocaloid_1.lyricOf)(lyric, sound), language: spoken !== language ? spoken : undefined };
                note.pitch = (0, vocaloid_1.heldPitch)(samples, tick, length)?.map(p => ({ ...p, tick: p.tick * unit }));
                const style = n.child(tags.style), vibrato = style?.all(tags.attr).find(a => a.attrs.get('id') === 'vibLen');
                if (vibrato && int(vibrato.text.trim()) > 0)
                    (0, vocaloid_1.addVibrato)(note, series(style, tags, 'vibDep'), series(style, tags, 'vibRate'), tempos, count);
                notes.push(note);
            }
        }
        if (singers.size > 1)
            count.singers++;
        notes.sort(vocaloid_1.byTick);
        (0, vocaloid_1.joinSyllables)(notes);
        const mixer = units.get(source.value(tags.number)), pan = int(mixer?.value('pan'), 64) - 64;
        return {
            name: (0, text_1.clean)(source.value(tags.name)), notes, language, singer,
            mix: mixer && { volumeDb: int(mixer.value('vol'), 0) / 10, pan: Math.max(-1, Math.min(1, pan / (pan > 0 ? 63 : 64))), mute: mixer.value(tags.mute) === '1', solo: mixer.value(tags.solo) === '1' },
        };
    });
    const audio = ['monoTrack', 'stTrack', 'seTrack', 'karaokeTrack'].reduce((n, k) => n + root.all(k).reduce((m, t) => m + t.all('wavPart').length, 0), 0);
    if (audio)
        report.info('audio.unread', { count: audio });
    (0, vocaloid_1.reportRead)(count, report);
    return { name: '', tracks, tempos, meters: (0, vocaloid_1.since)(meters.map(m => ({ ...m, bar: m.bar - lead })), m => m.bar).map(m => ({ ...m, bar: Math.max(0, m.bar) })) };
}
const LEAD = 4;
const cdata = (text) => `<![CDATA[${text.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
function write(project) {
    const shift = LEAD * (0, timing_1.barLength)(project.meters[0]), step = (0, vocaloid_1.stepFor)(project), o = [], put = (...lines) => { for (const l of lines)
        o.push(l); };
    const named = (tag, text) => `<${tag}>${cdata(text)}</${tag}>`, attrs = (list) => list.map(([id, v]) => `<v id="${id}">${v}</v>`).join('');
    const voices = project.tracks.map(t => (0, vocaloid_1.voiceFor)(t.language)), banks = [...new Map(voices.map(v => [v.bank, v])).values()].sort((a, b) => a.bank - b.bank);
    put('<?xml version="1.0" encoding="UTF-8" standalone="no"?>', '<vsq4 xmlns="http://www.yamaha.co.jp/vocaloid/schema/vsq4/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.yamaha.co.jp/vocaloid/schema/vsq4/ vsq4.xsd">', named('vender', 'Yamaha corporation'), named('version', '4.0.0.3'), '<vVoiceTable>');
    for (const v of banks)
        put(`<vVoice><bs>${v.bank}</bs><pc>0</pc>${named('id', v.v4[0])}${named('name', v.v4[1])}<vPrm><bre>0</bre><bri>0</bri><cle>0</cle><gen>0</gen><ope>0</ope></vPrm></vVoice>`);
    put('</vVoiceTable>', '<mixer>', '<masterUnit><oDev>0</oDev><rLvl>0</rLvl><vol>0</vol></masterUnit>');
    project.tracks.forEach((t, i) => { const pan = t.mix?.pan ?? 0; put(`<vsUnit><tNo>${i}</tNo><iGin>0</iGin><sLvl>-898</sLvl><sEnable>0</sEnable><m>${t.mix?.mute ? 1 : 0}</m><s>${t.mix?.solo ? 1 : 0}</s><pan>${64 + Math.round(pan * (pan > 0 ? 63 : 64))}</pan><vol>${(0, vocaloid_1.volumeOf)(t.mix?.volumeDb)}</vol></vsUnit>`); });
    put('<monoUnit><iGin>0</iGin><sLvl>-898</sLvl><sEnable>0</sEnable><m>0</m><s>0</s><pan>64</pan><vol>0</vol></monoUnit>', '<stUnit><iGin>0</iGin><m>0</m><s>0</s><vol>-129</vol></stUnit>', '</mixer>', '<masterTrack>', named('seqName', project.name || 'SUNER'), named('comment', ''), `<resolution>${types_1.PPQ}</resolution>`, `<preMeasure>${LEAD}</preMeasure>`);
    for (const m of project.meters)
        put(`<timeSig><m>${m.bar ? m.bar + LEAD : 0}</m><nu>${m.numerator}</nu><de>${m.denominator}</de></timeSig>`);
    for (const t of project.tempos)
        put(`<tempo><t>${t.tick ? t.tick + shift : 0}</t><v>${Math.round(t.bpm * 100)}</v></tempo>`);
    put('</masterTrack>');
    project.tracks.forEach((t, i) => {
        const last = t.notes[t.notes.length - 1], bar = (0, timing_1.barLength)(project.meters[0]), { range, events } = (0, vocaloid_1.bendEvents)(t.notes, project.tempos, step);
        put('<vsTrack>', `<tNo>${i}</tNo>`, named('name', t.name || `Track ${i + 1}`), named('comment', 'Track'), '<vsPart>', `<t>${shift}</t>`, `<playTime>${Math.ceil((last.tick + last.duration) / bar) * bar}</playTime>`, named('name', t.name || `Track ${i + 1}`), named('comment', ''), `<sPlug>${named('id', 'ACA9C502-A04B-42b5-B2EB-5CEA36D16FCE')}${named('name', 'VOCALOID2 Compatible Style')}${named('version', '3.0.0.1')}</sPlug>`, `<pStyle>${attrs([['accent', 50], ['bendDep', 8], ['bendLen', 0], ['decay', 50], ['fallPort', 0], ['opening', 127], ['risePort', 0]])}</pStyle>`, `<singer><t>0</t><bs>${voices[i].bank}</bs><pc>0</pc></singer>`);
        if (events.length)
            put(`<cc><t>0</t><v id="S">${range}</v></cc>`);
        for (const e of events)
            put(`<cc><t>${e.tick}</t><v id="P">${e.value}</v></cc>`);
        for (const n of t.notes) {
            const w = (0, vocaloid_1.written)(n);
            put(`<note><t>${n.tick}</t><dur>${n.duration}</dur><n>${n.key}</n><v>64</v>${named('y', w.lyric)}<p${w.locked ? ' lock="1"' : ''}>${cdata(w.phoneme)}</p><nStyle>${attrs([['accent', 50], ['bendDep', 0], ['bendLen', 0], ['decay', 50], ['fallPort', 0], ['opening', 127], ['risePort', 0], ['vibLen', 0], ['vibType', 0]])}</nStyle></note>`);
        }
        put('<plane>0</plane>', '</vsPart>', '</vsTrack>');
    });
    put('<monoTrack>', '</monoTrack>', '<stTrack>', '</stTrack>', `<aux>${named('id', 'AUX_VST_HOST_CHUNK_INFO')}${named('content', 'VlNDSwAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=')}</aux>`, '</vsq4>', '');
    return (0, text_1.utf8)(o.join('\n'));
}
function check(bytes) {
    const bad = [], root = (0, xml_1.parseXml)(new TextDecoder().decode(bytes)), order = ['vender', 'version', 'vVoiceTable', 'mixer', 'masterTrack', 'vsTrack', 'monoTrack', 'stTrack', 'aux'];
    const at = root.children.map(c => order.indexOf(c.name));
    if (root.name !== 'vsq4' || new Set(at).size !== order.length || at.some((v, i) => v < 0 || (i > 0 && v < at[i - 1])))
        bad.push('order');
    const known = new Set(root.child('vVoiceTable').all('vVoice').map(v => v.value('bs'))), tracks = root.all('vsTrack');
    if (root.child('mixer').all('vsUnit').length !== tracks.length)
        bad.push('mixer');
    for (const t of tracks)
        for (const p of t.all('vsPart')) {
            const length = int(p.value('playTime'));
            if (!known.has(p.child('singer').value('bs')))
                bad.push('singer');
            let end = 0, tick = -1;
            for (const c of p.all('cc')) {
                const now = int(c.value('t')), v = c.child('v'), value = int(v.text);
                if (now < tick || (v.attrs.get('id') === 'P' ? value < -8192 || value > 8191 : value < 0 || value > 24)) {
                    bad.push('pitch');
                    break;
                }
                tick = now;
            }
            for (const n of p.all('note')) {
                const from = int(n.value('t')), long = int(n.value('dur')), key = int(n.value('n'));
                if (from < end || long < 1 || key < 0 || key > 127 || from + long > length || !n.value('y') || !n.value('p')) {
                    bad.push('note');
                    break;
                }
                end = from + long;
            }
        }
    return bad;
}
exports.vsqx = {
    id: 'vsqx', extensions: ['vsqx'], mime: 'application/xml', keeps: { tempo: true, meter: true },
    importer: {
        detect: (_, head) => /<vsq[34][\s>]/.test(head), read,
        version: bytes => { const head = new TextDecoder().decode(bytes.subarray(0, 4096)); return /<version>\s*(?:<!\[CDATA\[)?\s*([\w.]{1,20})/.exec(head)?.[1] ?? /<vsq([34])/.exec(head)?.[1] ?? ''; },
    },
    exporter: { prepare: vocaloid_1.prepareVocaloid, write }, validator: { check },
};
},
"src/formats/vpr.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.vpr = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const json_1 = require("src/core/json.ts");
const text_1 = require("src/core/text.ts");
const zip_1 = require("src/core/zip.ts");
const vocaloid_1 = require("src/core/vocaloid.ts");
const BAD = 'vpr.broken';
const SEQUENCE = /^Project[\\/]sequence\.json$/;
const AUDIO = 1;
const some = (v, fallback) => typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const maybe = (v) => v === undefined || v === null ? [] : (0, json_1.list)(v, BAD).map(x => (0, json_1.object)(x, BAD));
const inner = (v) => v === undefined || v === null ? {} : (0, json_1.object)(v, BAD);
const text = (v) => typeof v === 'string' ? v : '';
const samples = (v) => maybe(v).flatMap(e => typeof e.value === 'number' && Number.isFinite(e.value) ? [{ tick: (0, json_1.int)(e.pos, BAD), value: e.value }] : []);
async function load(bytes) {
    const zip = new zip_1.ZipReader(bytes), entry = zip.entries.find(e => SEQUENCE.test(e.name));
    if (!entry)
        throw new report_1.FlowError(BAD);
    return (0, json_1.object)((0, json_1.parseJson)((await zip.read(entry.name))), BAD);
}
function directPitch(notes, count) {
    const merged = new Map();
    let any = false;
    for (const n of notes) {
        const points = maybe(n.directPitches), pos = (0, json_1.int)(n.pos, BAD), length = (0, json_1.int)(n.duration, BAD), key = (0, json_1.int)(n.number, BAD);
        if ((count.points -= points.length) < 0)
            throw new report_1.FlowError('file.tooComplex');
        for (const p of points) {
            const at = (0, json_1.int)(p.pos, BAD), far = Math.max(0, -at, at - length + 1), old = merged.get(pos + at), value = typeof p.value === 'number' && Number.isFinite(p.value) ? key + p.value / 100 : null;
            if (value === null && (p.value !== 'ZeroPitch' || far))
                continue;
            if (value !== null)
                any = true;
            if (!old || far < old.far || (far === old.far && old.key === null))
                merged.set(pos + at, { key: value, far });
        }
    }
    if (!any)
        return undefined;
    const all = [...merged].map(([tick, v]) => ({ tick, key: v.key })).sort(vocaloid_1.byTick), ticks = all.map(a => ({ tick: a.tick, value: 0 }));
    const result = new Map();
    for (const n of notes) {
        const pos = (0, json_1.int)(n.pos, BAD), length = (0, json_1.int)(n.duration, BAD), key = (0, json_1.int)(n.number, BAD), from = (0, vocaloid_1.before)(ticks, pos - 1) + 1, inside = [];
        let used = false;
        for (let i = from; i < all.length && all[i].tick < pos + length; i++) {
            const k = all[i].key;
            if (k !== null)
                used = true;
            inside.push({ tick: all[i].tick, value: k === null ? 0 : k - key });
        }
        const lead = maybe(n.directPitches).filter(p => (0, json_1.int)(p.pos, BAD) <= 0).sort((a, b) => (0, json_1.int)(a.pos, BAD) - (0, json_1.int)(b.pos, BAD)).at(-1)?.value, initial = typeof lead === 'number' ? lead / 100 : 0;
        if (used || initial)
            result.set(n, { inside, initial });
    }
    return result;
}
async function read(bytes, report) {
    const root = await load(bytes), master = (0, json_1.object)(root.masterTrack, BAD), tempo = (0, json_1.object)(master.tempo, BAD), fixed = inner(tempo.global), count = new vocaloid_1.Count();
    const tempos = (fixed.isEnabled === true ? [{ pos: 0, value: fixed.value }] : maybe(tempo.events)).map(t => ({ tick: (0, json_1.int)(t.pos, BAD), bpm: some(t.value, NaN) / 100 })).sort(vocaloid_1.byTick);
    const meters = maybe((0, json_1.object)(master.timeSig, BAD).events).map(m => ({ bar: (0, json_1.int)(m.bar, BAD), numerator: (0, json_1.int)(m.numer, BAD), denominator: (0, json_1.int)(m.denom, BAD) }));
    if (!tempos.length)
        tempos.push({ tick: 0, bpm: 120 });
    if (tempos.some(t => !(t.bpm > 0)))
        throw new report_1.FlowError(BAD);
    const names = new Map(maybe(root.voices).map(v => [v.compID, (0, text_1.clean)(text(v.name), limits_1.LIMITS.name)])), sources = (0, json_1.list)(root.tracks, BAD).map(x => (0, json_1.object)(x, BAD));
    if (sources.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let total = 0, audio = 0;
    const tracks = [];
    for (const source of sources) {
        const parts = maybe(source.parts).sort((a, b) => (0, json_1.int)(a.pos, BAD) - (0, json_1.int)(b.pos, BAD));
        if (source.type === AUDIO) {
            audio += parts.length;
            continue;
        }
        const notes = [], singers = new Set(), track = { name: (0, text_1.clean)(text(source.name)), notes };
        for (const part of parts) {
            const start = (0, json_1.int)(part.pos, BAD), rows = maybe(part.notes), controls = maybe(part.controllers), events = (name) => samples(controls.find(c => c.name === name)?.events);
            if ((total += rows.length) > limits_1.LIMITS.notes)
                throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
            const voice = inner(source.type === 2 ? part.aiVoice ?? part.voice ?? source.voice : part.voice ?? part.aiVoice ?? source.voice), spoken = voice.langID ?? maybe(voice.langIDs)[0]?.langID;
            const bend = (0, vocaloid_1.bends)(events('pitchBend'), events('pitchBendSens')), drawn = directPitch(rows, count);
            if (controls.some(c => c.name !== 'pitchBend' && c.name !== 'pitchBendSens' && maybe(c.events).length))
                count.params = true;
            if (rows.length && voice.compID)
                singers.add(voice.compID);
            for (const n of rows) {
                const tick = (0, json_1.int)(n.pos, BAD), duration = (0, json_1.int)(n.duration, BAD), sound = text(n.phoneme).trim(), lyric = (0, text_1.clean)(text(n.lyric)), language = vocaloid_1.BANKS[some(n.langID ?? spoken, -1)];
                if (vocaloid_1.SILENT.has(sound)) {
                    count.silent++;
                    continue;
                }
                if (!notes.length) {
                    track.language = language;
                    track.singer = names.get(voice.compID) || undefined;
                }
                if (n.isProtected === true && sound !== '-')
                    count.phonemes++;
                if (Object.values(inner(n.aiExp)).some(v => v !== 0.5))
                    count.params = true;
                const note = { tick: start + tick, duration, key: (0, json_1.int)(n.number, BAD), lyric: (0, vocaloid_1.lyricOf)(lyric, sound), language: language !== track.language ? language : undefined }, curve = drawn?.get(n);
                note.pitch = curve ? (0, vocaloid_1.heldPitch)(curve.inside, tick, duration, curve.inside[(0, vocaloid_1.before)(curve.inside, tick)]?.value ?? curve.initial) : (0, vocaloid_1.heldPitch)(bend, tick, duration);
                const v = inner(n.vibrato), long = (0, vocaloid_1.clamp)(some(v.duration, 0), 0, duration), place = (s) => ({ tick: (0, vocaloid_1.clamp)((duration - long + s.tick) / duration, 0, 1), value: s.value });
                if (long > 0)
                    (0, vocaloid_1.addVibrato)(note, samples(v.depths).map(place), samples(v.rates).map(place), tempos, count);
                notes.push(note);
            }
        }
        if (singers.size > 1)
            count.singers++;
        notes.sort(vocaloid_1.byTick);
        (0, vocaloid_1.joinSyllables)(notes);
        const level = (v) => some(maybe(inner(v).events)[0]?.value, 0);
        track.mix = { volumeDb: level(source.volume) / 10, pan: (0, vocaloid_1.clamp)(level(source.panpot) / 64, -1, 1), mute: source.isMuted === true, solo: source.isSoloMode === true };
        if ([source.volume, source.panpot].some(v => maybe(inner(v).events).length > 1))
            count.params = true;
        tracks.push(track);
    }
    if (audio)
        report.info('audio.unread', { count: audio });
    (0, vocaloid_1.reportRead)(count, report);
    return { name: (0, text_1.clean)(text(root.title), limits_1.LIMITS.name), tracks, tempos, meters };
}
const lane = (value, isFolded = true) => ({ isFolded, height: isFolded ? 40 : 0, events: [{ pos: 0, value }] });
function write(project) {
    const step = (0, vocaloid_1.stepFor)(project), voices = project.tracks.map(t => (0, vocaloid_1.voiceFor)(t.language)), end = Math.max(...project.tracks.map(t => t.notes[t.notes.length - 1]).map(n => n.tick + n.duration));
    const body = {
        version: { major: 5, minor: 0, revision: 0 }, vender: 'Yamaha Corporation', title: project.name || 'SUNER',
        masterTrack: {
            samplingRate: 44100, loop: { isEnabled: false, begin: 0, end: 4 * 4 * types_1.PPQ },
            tempo: { isFolded: false, height: 0, global: { isEnabled: false, value: Math.round(project.tempos[0].bpm * 100) }, events: project.tempos.map(t => ({ pos: t.tick, value: Math.round(t.bpm * 100) })) },
            timeSig: { isFolded: false, events: project.meters.map(m => ({ bar: m.bar, numer: m.numerator, denom: m.denominator })) },
            volume: lane(0, false),
        },
        voices: [...new Map(voices.map(v => [v.v5[0], { compID: v.v5[0], name: v.v5[1] }])).values()],
        tracks: project.tracks.map((t, i) => {
            const { range, events } = (0, vocaloid_1.bendEvents)(t.notes, project.tempos, step), at = (list) => list.map(e => ({ pos: e.tick, value: e.value }));
            return {
                type: 0, name: t.name || `Track ${i + 1}`, color: i % 8, busNo: 0, isFolded: false, height: 0, volume: lane((0, vocaloid_1.volumeOf)(t.mix?.volumeDb)), panpot: lane(Math.round((t.mix?.pan ?? 0) * 64)), isMuted: !!t.mix?.mute, isSoloMode: !!t.mix?.solo,
                parts: [{
                        pos: 0, duration: end, styleName: 'No Effect', voice: { compID: voices[i].v5[0], langID: voices[i].bank }, midiEffects: [],
                        notes: t.notes.map(n => {
                            const w = (0, vocaloid_1.written)(n);
                            return { lyric: w.lyric, phoneme: w.phoneme, isProtected: w.locked, pos: n.tick, duration: n.duration, number: n.key, velocity: 64, exp: { opening: 127 }, singingSkill: { duration: Math.floor(n.duration * 0.33), weight: { pre: 64, post: 64 } }, vibrato: { type: 0, duration: 0 } };
                        }),
                        ...events.length ? { controllers: [{ name: 'pitchBendSens', events: [{ pos: 0, value: range }] }, { name: 'pitchBend', events: at(events) }] } : {},
                    }],
            };
        }),
    };
    return (0, zip_1.writeZip)([{ name: 'Project/sequence.json', bytes: (0, text_1.utf8)(JSON.stringify(body)) }]);
}
async function check(bytes) {
    const bad = [], root = await load(bytes), whole = (...v) => v.every(Number.isSafeInteger), voices = new Set(root.voices.map((v) => v.compID));
    const { tempo, timeSig } = root.masterTrack;
    if (tempo.events[0]?.pos !== 0 || !tempo.events.every((t) => whole(t.pos, t.value) && t.value > 0))
        bad.push('tempo');
    if (timeSig.events[0]?.bar !== 0)
        bad.push('meter');
    for (const t of root.tracks)
        for (const p of t.parts) {
            if (!voices.has(p.voice.compID))
                bad.push('singer');
            let end = 0;
            for (const n of p.notes) {
                if (!whole(n.pos, n.duration, n.number) || n.pos < end || n.duration < 1 || n.number < 0 || n.number > 127 || n.pos + n.duration > p.duration || !n.lyric || !n.phoneme) {
                    bad.push('note');
                    break;
                }
                end = n.pos + n.duration;
            }
            for (const c of p.controllers ?? []) {
                const [low, high] = c.name === 'pitchBend' ? [-8192, 8191] : [0, 24];
                if (c.events.some((e, i) => !whole(e.pos, e.value) || e.value < low || e.value > high || (i > 0 && e.pos <= c.events[i - 1].pos)))
                    bad.push('pitch');
            }
        }
    return bad;
}
const entries = (bytes) => { try {
    return new zip_1.ZipReader(bytes).entries;
}
catch {
    return [];
} };
exports.vpr = {
    id: 'vpr', extensions: ['vpr'], mime: 'application/octet-stream', keeps: { tempo: true, meter: true },
    importer: {
        detect: (b, head) => (0, zip_1.isZip)(b) && (entries(b).some(e => SEQUENCE.test(e.name)) || /Project[\\/]/.test(head.slice(0, 200))), read,
    },
    exporter: { prepare: vocaloid_1.prepareVocaloid, write }, validator: { check },
};
},
"src/formats/dv.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.dv = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const losses_1 = require("src/core/losses.ts");
const pitch_1 = require("src/core/pitch.ts");
const vocaloid_1 = require("src/core/vocaloid.ts");
const ust_1 = require("src/formats/ust.ts");
const BAD = 'dv.broken', MAGIC = 'SHARPKEY', VERSION = 5;
const FIRST = -3, LEAD = 4;
const TOP = 115, CENTRE = 115.5;
const STEP = 5;
const FAR = 307201;
class Reader {
    bytes;
    at = 0;
    view;
    constructor(bytes) {
        this.bytes = bytes;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }
    take(size) {
        if (size > this.bytes.length - this.at)
            throw new report_1.FlowError(BAD);
        return this.bytes.subarray(this.at, this.at += size);
    }
    int() { this.take(4); return this.view.getInt32(this.at - 4, true); }
    count(limit) { this.take(4); const n = this.view.getUint32(this.at - 4, true); if (n > limit)
        throw new report_1.FlowError(n > this.bytes.length ? BAD : 'file.tooComplex'); return n; }
    block() { return new Reader(this.take(this.count(this.bytes.length))); }
    text() { const s = (0, text_1.tryDecode)(this.take(this.count(this.bytes.length)), 'utf-8'); if (s === null)
        throw new report_1.FlowError(BAD); return s; }
    skip(word) { const found = word.split('').every((c, i) => this.bytes[this.at + i] === c.charCodeAt(0)); if (found)
        this.at += word.length; return found; }
    end() { if (this.at !== this.bytes.length)
        throw new report_1.FlowError(BAD); }
}
function points(block) {
    const out = [];
    for (let n = block.count(limits_1.LIMITS.points); n > 0; n--) {
        const tick = block.int(), value = block.int(), last = out.at(-1);
        if (tick < 0)
            continue;
        if (last && tick < last.tick)
            throw new report_1.FlowError(BAD);
        if (last && tick === last.tick)
            last.value = value < 0 || last.value < 0 ? -1 : value;
        else
            out.push({ tick, value });
    }
    block.end();
    return out;
}
function curve(all, from, length, key) {
    const off = (p) => !p || p.value < 0 ? 0 : CENTRE - p.value / 100 - key, first = (0, vocaloid_1.before)(all, from) + 1;
    const at = (tick, right) => {
        const a = all[right - 1], b = all[right];
        return !a || a.value < 0 || !b || b.value < 0 ? off(a) : off(a) + (off(b) - off(a)) * (tick - a.tick) / (b.tick - a.tick);
    };
    const out = [{ tick: 0, value: at(from, first), shape: 'l' }];
    let used = (all[first - 1]?.value ?? -1) >= 0, i = first;
    for (; i < all.length && all[i].tick < from + length; i++) {
        const tick = all[i].tick - from, previous = all[i - 1];
        if (all[i].value >= 0)
            used = true;
        if ((!previous || previous.value < 0 || all[i].value < 0) && tick - 1 > out[out.length - 1].tick)
            out.push({ tick: tick - 1, value: off(previous), shape: 'l' });
        out.push({ tick, value: off(all[i]), shape: 'l' });
    }
    if (!used)
        return undefined;
    out.push({ tick: length, value: at(from + length, i), shape: 'l' });
    return (0, pitch_1.simplify)(out);
}
function read(bytes, report) {
    const file = new Reader(bytes);
    if (!file.skip(MAGIC))
        throw new report_1.FlowError(BAD);
    const version = file.int();
    if (version !== VERSION)
        throw new report_1.FlowError('dv.version', { version });
    const data = file.block(), has = [false];
    file.end();
    for (let i = 1; i <= 7; i++)
        has[i] = data.skip(`ext${i}`);
    const speed = data.block(), beats = data.block(), tempos = [], meters = [];
    for (let n = beats.count(limits_1.LIMITS.tempos); n > 0; n--)
        meters.push({ bar: beats.int() - FIRST, numerator: beats.int(), denominator: beats.int() });
    beats.end();
    if (meters.some((m, i) => m.bar < (meters[i - 1]?.bar ?? 0) || m.numerator < 1 || m.denominator < 1))
        throw new report_1.FlowError(BAD);
    if (!meters.length || meters[0].bar > 0)
        meters.unshift({ bar: 0, numerator: 4, denominator: 4 });
    let skip = 0;
    meters.forEach((m, i) => { const end = Math.min(LEAD, meters[i + 1]?.bar ?? LEAD); if (end > m.bar)
        skip += (end - m.bar) * (0, timing_1.barLength)(m); });
    for (let n = speed.count(limits_1.LIMITS.tempos); n > 0; n--)
        tempos.push({ tick: speed.int() - skip, bpm: speed.int() / 100 });
    speed.end();
    if (!tempos.length || tempos.some(t => !(t.bpm > 0)))
        throw new report_1.FlowError(BAD);
    tempos.sort(vocaloid_1.byTick);
    const since = (list, at) => { const first = list.findLastIndex(x => at(x) <= 0); return first > 0 ? list.slice(first) : list; };
    const tracks = [];
    let audio = 0, total = 0, singers = 0, left = limits_1.LIMITS.points;
    for (let n = data.count(limits_1.LIMITS.tracks); n > 0; n--) {
        const kind = data.int(), name = (0, text_1.clean)(data.text()), mute = data.take(1)[0] === 1, solo = data.take(1)[0] === 1;
        data.take(8);
        const clips = data.block();
        if (kind === 1) {
            audio += clips.count(limits_1.LIMITS.events);
            continue;
        }
        if (kind !== 0)
            throw new report_1.FlowError(BAD);
        const notes = [], used = new Set();
        for (let c = clips.count(limits_1.LIMITS.events); c > 0; c--) {
            const start = clips.int() - skip;
            clips.int();
            clips.text();
            const singer = (0, text_1.clean)(clips.text(), limits_1.LIMITS.name), rows = clips.block(), own = [];
            if (singer)
                used.add(singer);
            for (let k = rows.count(limits_1.LIMITS.notes - total); k > 0; k--, total++) {
                const at = rows.int(), duration = rows.int(), key = TOP - rows.int();
                rows.int();
                const sound = (0, text_1.clean)(rows.text()), word = (0, text_1.clean)(rows.text());
                rows.take(1);
                rows.block();
                rows.block();
                if (has[1])
                    rows.take(18);
                if (has[2])
                    rows.take(16);
                if (has[4])
                    rows.take(4);
                if (has[7]) {
                    rows.text();
                    rows.take(4);
                }
                const lyric = word || sound;
                own.push({ at, note: { tick: start + at, duration, key, lyric: lyric === '-' ? types_1.EXTEND : lyric, phonemes: sound && sound !== lyric ? sound : undefined } });
            }
            rows.end();
            clips.block();
            const all = points(clips.block());
            if ((left -= all.length) < 0)
                throw new report_1.FlowError('file.tooComplex');
            clips.block();
            for (const k of [3, 5, 6, 7])
                if (has[k])
                    clips.block();
            for (const { note, at } of own) {
                note.pitch = curve(all, at, note.duration, note.key);
                notes.push(note);
            }
        }
        clips.end();
        if (used.size > 1)
            singers++;
        tracks.push({ name, notes: notes.sort(vocaloid_1.byTick), engine: 'deepvocal', singer: [...used][0], mix: { volumeDb: 0, pan: 0, mute, solo } });
    }
    data.end();
    if (audio)
        report.info('audio.unread', { count: audio });
    if (singers)
        report.info('vocaloid.singers', { count: singers });
    report.info('dv.automatic');
    return { name: '', tracks, tempos: since(tempos, t => t.tick).map(t => ({ ...t, tick: Math.max(0, t.tick) })), meters: since(meters.map(m => ({ ...m, bar: m.bar - LEAD })), m => m.bar).map(m => ({ ...m, bar: Math.max(0, m.bar) })) };
}
const HAN = /\p{Script=Han}/u;
const soundOf = (n) => (0, types_1.isExtend)(n.lyric) ? '-' : n.phonemes && !/\s/.test(n.phonemes) ? n.phonemes : n.lyric;
function prepare(source, report) {
    const project = (0, ust_1.fillLyrics)((0, project_1.monophonic)((0, project_1.quantize)(source, report), report), report, /^$/), notes = project.tracks.flatMap(t => t.notes);
    project.tempos = project.tempos.map(t => ({ ...t, bpm: Math.round(t.bpm * 100) / 100 }));
    if (notes.some(n => n.key > TOP))
        throw new report_1.FlowError('dv.high');
    const ours = project.tracks.every(t => t.engine === 'deepvocal' || !t.singer), plain = project.tracks.every(t => !t.mix?.volumeDb && !t.mix?.pan);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true, meter: true, singer: ours, mix: plain, phonemes: notes.every(n => !n.phonemes || !/\s/.test(n.phonemes)) });
    if (notes.some(n => n.vibrato))
        report.info('vibrato.baked');
    const silent = notes.filter(n => HAN.test(soundOf(n))).length;
    if (silent)
        report.warn('dv.pinyin', { count: silent });
    return project;
}
class Writer {
    bytes = new Uint8Array(4096);
    size = 0;
    room(n) { if (this.size + n > this.bytes.length) {
        const b = new Uint8Array(Math.max(this.bytes.length * 2, this.size + n));
        b.set(this.bytes);
        this.bytes = b;
    } const at = this.size; this.size += n; return at; }
    int(...values) { for (const v of values) {
        const at = this.room(4);
        new DataView(this.bytes.buffer).setInt32(at, v, true);
    } return this; }
    float(v) { const at = this.room(4); new DataView(this.bytes.buffer).setFloat32(at, v, true); return this; }
    raw(b) { const at = this.room(b.length); this.bytes.set(b, at); return this; }
    text(s) { const b = (0, text_1.utf8)(s); return this.int(b.length).raw(b); }
    block(fill) { const w = new Writer(); fill(w); return this.int(w.size).raw(w.done()); }
    list(values) { return this.block(w => { w.int(values.length / 2); for (const v of values)
        w.int(v); }); }
    done() { return this.bytes.subarray(0, this.size); }
}
function absolute(notes, tempos) {
    const out = [];
    const put = (tick, value) => { const at = Math.round(tick), last = out.at(-1); if (last && last.tick >= at)
        last.value = value;
    else
        out.push({ tick: at, value }); };
    notes.forEach((n, i) => {
        const line = (0, pitch_1.flatPitch)(notes, i, tempos, true), end = n.duration, point = (t) => put(n.tick + t, Math.max(0, Math.round((CENTRE - n.key - (0, pitch_1.curveAt)(line, t)) * 100)));
        if (!line) {
            if (out.length && out[out.length - 1].value >= 0)
                put(n.tick, -1);
            return;
        }
        line.forEach((p, k) => {
            if (p.tick < end)
                point(p.tick);
            const q = line[k + 1];
            if (q && Math.abs(q.value - p.value) > 1e-6)
                for (let t = p.tick + STEP; t < Math.min(q.tick, end - 1); t += STEP)
                    point(t);
        });
        point(end - 1);
        if (!(0, pitch_1.touches)(n, notes[i + 1]))
            put(n.tick + end, -1);
    });
    return [-1, -1, ...out.flatMap(p => [p.tick, p.value]), Math.max(FAR, (out.at(-1)?.tick ?? 0) + 1), -1];
}
const WAVE = Array.from({ length: 1024 }, (_, k) => -Math.sin(2 * Math.PI * k / 1024));
function write(project) {
    const lead = LEAD * (0, timing_1.barLength)(project.meters[0]), main = new Writer(), wave = new Writer().int(WAVE.length);
    for (const v of WAVE)
        wave.float(v);
    const shape = wave.done();
    for (let i = 1; i <= 7; i++)
        main.raw((0, text_1.utf8)(`ext${i}`));
    main.list(project.tempos.flatMap(t => [t.tick ? t.tick + lead : 0, Math.round(t.bpm * 100)]));
    main.block(w => { w.int(project.meters.length); for (const m of project.meters)
        w.int(m.bar ? m.bar + LEAD + FIRST : FIRST, m.numerator, m.denominator); });
    main.int(project.tracks.length);
    project.tracks.forEach((t, i) => {
        const name = t.name || `Track ${i + 1}`, last = t.notes[t.notes.length - 1];
        main.int(0).text(name).raw([t.mix?.mute ? 1 : 0, t.mix?.solo ? 1 : 0]).int(30, 0).block(clip => {
            clip.int(1, lead, Math.max(4 * types_1.PPQ, last.tick + last.duration)).text(name).text(t.engine === 'deepvocal' ? t.singer ?? '' : '');
            clip.block(w => {
                w.int(t.notes.length);
                t.notes.forEach((n, k) => {
                    const drawn = !!(0, pitch_1.flatPitch)(t.notes, k, project.tempos, true);
                    w.int(n.tick, n.duration, TOP - n.key, 0).text(soundOf(n)).text((0, types_1.isExtend)(n.lyric) ? '-' : n.lyric).raw([0]);
                    w.block(v => { v.list([-1, 0, 100001, 0]).list([-1, 0, 100001, 0]).list([0, 0, 1124, 0]); });
                    w.int(shape.length).raw(shape);
                    w.raw([0]).float(1).raw([0]).float(1).float(1).float(1);
                    w.int(...drawn ? [0, 0, 0, 0] : [8, 5, 16, 16]).int(-1).text('').int(-1);
                });
            });
            const flat = (v) => clip.list([-1, v, FAR, v]);
            flat(128);
            clip.list(absolute(t.notes, project.tempos));
            flat(128);
            flat(128);
            flat(128);
            flat(128);
            flat(0);
        });
    });
    const body = main.done();
    return new Writer().raw((0, text_1.utf8)(MAGIC)).int(VERSION, body.length).raw(body).done().slice();
}
function check(bytes) {
    const project = read(bytes, new report_1.Report());
    return project.tracks.some(t => t.notes.some((n, i) => n.duration < 1 || n.tick < 0 || (i > 0 && n.tick < t.notes[i - 1].tick + t.notes[i - 1].duration) || !n.lyric)) ? ['note'] : [];
}
exports.dv = {
    id: 'dv', extensions: ['dv'], mime: 'application/octet-stream', keeps: { tempo: true, meter: true },
    importer: { detect: (_, head) => head.startsWith(MAGIC), read, version: b => String(new DataView(b.buffer, b.byteOffset).getUint32(8, true)) },
    exporter: { prepare, write }, validator: { check },
};
},
"src/formats/ccs.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.ccs = void 0;
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const xml_1 = require("src/core/xml.ts");
const timing_1 = require("src/core/timing.ts");
const techno_1 = require("src/core/techno.ts");
const svp_1 = require("src/formats/svp.ts");
const BAD = 'ccs.broken', NAME = 'CeVIO';
const CODE = '7251BC4B6168E7B2992FA620BD3E1E77';
function num(text, fallback) {
    if (text !== undefined && /^\s*[+-]?\d{1,15}(\.\d*)?(e[+-]?\d{1,3})?\s*$/i.test(text))
        return Number(text);
    if (fallback === undefined || text)
        throw new report_1.FlowError(BAD);
    return fallback;
}
function int(text, fallback) { const v = num(text, fallback); if (!Number.isSafeInteger(v))
    throw new report_1.FlowError(BAD); return v; }
function spans(node) {
    const out = [];
    let next = 0;
    for (const d of node?.children ?? []) {
        const from = int(d.attrs.get('Index'), next), repeat = int(d.attrs.get('Repeat'), 1);
        if (from < 0 || repeat < 0)
            throw new report_1.FlowError(BAD);
        next = from + repeat;
        if (d.name === 'Data' && repeat)
            out.push({ from, to: next - 1, value: num(d.text) });
    }
    return out.sort((a, b) => a.from - b.from);
}
function read(bytes, report) {
    const root = (0, xml_1.parseXml)((0, text_1.decodeText)(bytes, report)), scene = root.child('Sequence')?.child('Scene'), extra = new techno_1.Extra();
    if (root.name !== 'Scenario' || !scene)
        throw new report_1.FlowError(BAD);
    const all = scene.child('Units')?.all('Unit') ?? [], kind = (u) => u.attrs.get('Category');
    const groups = new Map((scene.child('Groups')?.all('Group') ?? []).map(g => [g.attrs.get('Id'), g]));
    const voices = new Map((root.child('Generation')?.child('SVSS')?.child('SoundSources')?.all('SoundSource') ?? []).map(v => [v.attrs.get('Id'), v.attrs.get('Name')]));
    const clockOf = (x) => int(x.attrs.get('Clock')) / techno_1.UNIT;
    const songs = all.filter(u => kind(u) === 'SingerSong' && u.child('Song')).map((u, i) => {
        const song = u.child('Song'), adjust = song.child('Parameter'), id = u.attrs.get('Group') || `#${i}`, g = groups.get(id)?.attrs, cast = g?.get('CastId') || u.attrs.get('CastId');
        if (['Timing', 'C0', 'Alpha', 'Husky'].some(name => adjust?.child(name)?.child('Data')))
            extra.params = true;
        return {
            id, name: (0, text_1.clean)(g?.get('Name')), singer: (0, text_1.clean)(voices.get(cast) ?? cast, limits_1.LIMITS.name), english: (g?.get('Language') ?? u.attrs.get('Language')) === 'English',
            mix: { volumeDb: num(g?.get('Volume'), 0), pan: num(g?.get('Pan'), 0), mute: g?.get('IsMuted') === 'true', solo: g?.get('IsSolo') === 'true' },
            tempos: (song.child('Tempo')?.all('Sound') ?? []).map(s => ({ tick: clockOf(s), bpm: num(s.attrs.get('Tempo')) })),
            beats: (song.child('Beat')?.all('Time') ?? []).map(b => ({ tick: clockOf(b), numerator: int(b.attrs.get('Beats')), denominator: int(b.attrs.get('BeatType')) })),
            notes: (song.child('Score')?.all('Note') ?? []).map((n) => {
                if (n.attrs.get('Phonetic'))
                    extra.phonemes++;
                return { tick: clockOf(n), duration: int(n.attrs.get('Duration')) / techno_1.UNIT, key: (int(n.attrs.get('PitchOctave')) + 1) * 12 + int(n.attrs.get('PitchStep')), lyric: (0, text_1.clean)(n.attrs.get('Lyric')) };
            }),
            pitch: spans(adjust?.child('LogF0')), vibrato: spans(adjust?.child('VibAmp')),
        };
    });
    extra.audio = all.filter(u => kind(u) === 'OuterAudio').length;
    extra.talk = all.filter(u => kind(u) === 'TextVocal').length;
    return (0, techno_1.assemble)(songs, extra, report, NAME);
}
function prepare(source, report) {
    const project = (0, techno_1.prepareTechno)(source, report, NAME);
    report.info('ccs.voice');
    return project;
}
const clockTime = (ms) => { const s = Math.floor(ms / 1000), two = (v) => String(v).padStart(2, '0'); return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}.${String(Math.floor(ms % 1000)).padStart(3, '0')}0000`; };
function write(project) {
    const shift = techno_1.LEAD * (0, timing_1.barLength)(project.meters[0]), clock = (tick) => Math.round((tick + shift) * techno_1.UNIT), o = [], put = (...lines) => { for (const l of lines)
        o.push(l); };
    const tag = (name, attrs, close = ' />') => `<${name}${Object.entries(attrs).map(([k, v]) => ` ${k}="${(0, xml_1.escapeXml)(String(v))}"`).join('')}${close}`;
    const tempos = (0, techno_1.shifted)(project.tempos, shift), grid = (0, techno_1.byTime)(tempos), starts = (0, timing_1.meterTicks)(project.meters), length = (0, timing_1.msBetween)(tempos, 0, (0, timing_1.endTick)(project) + shift + (0, timing_1.barLength)(project.meters[project.meters.length - 1])), frames = Math.floor(length / 5);
    const ids = project.tracks.map(() => (0, svp_1.uuid)()), spoken = (t) => t.language === 'en' ? 'English' : 'Japanese';
    put('<?xml version="1.0" encoding="utf-8"?>', `<Scenario Code="${CODE}">`, '<Sequence Id="">', '<Scene Id="">', '<Units>');
    project.tracks.forEach((t, i) => {
        put(tag('Unit', { CastId: '', Category: 'SingerSong', Group: ids[i], Language: spoken(t), StartTime: '00:00:00', Duration: clockTime(length) }, '>'), '<Song>', '<Tempo>');
        for (const x of tempos)
            put(tag('Sound', { Clock: Math.round(x.tick * techno_1.UNIT), Tempo: Number(x.bpm.toFixed(6)) }));
        put('</Tempo>', '<Beat>');
        project.meters.forEach((m, k) => put(tag('Time', { Clock: k ? clock(starts[k]) : 0, Beats: m.numerator, BeatType: m.denominator })));
        put('</Beat>', '<Score>', tag('Key', { Clock: 0, Fifths: 0, Mode: 0 }), tag('Dynamics', { Clock: 0, Value: 5 }));
        const words = (0, techno_1.lyrics)(t);
        t.notes.forEach((n, k) => put(tag('Note', { Clock: clock(n.tick), PitchStep: n.key % 12, PitchOctave: Math.floor(n.key / 12) - 1, Duration: clock(n.tick + n.duration) - clock(n.tick), Lyric: words[k] })));
        put('</Score>');
        const { pitch, still } = (0, techno_1.curveRuns)(t.notes, project.tempos, shift, grid.frameAt, grid.tickAt), at = (index) => index === undefined ? {} : { Index: index };
        if (pitch.length) {
            put('<Parameter>', `<LogF0 Length="${frames}">`);
            for (const r of pitch)
                put(`${tag('Data', { ...at(r.index), ...(r.repeat > 1 ? { Repeat: r.repeat } : {}) }, '>')}${r.value}</Data>`);
            put('</LogF0>', `<VibAmp Length="${frames}">`);
            for (const r of still)
                put(tag('NoData', { ...at(r.index), Repeat: r.repeat }));
            put('</VibAmp>', '</Parameter>');
        }
        put('</Song>', '</Unit>');
    });
    put('</Units>', '<Groups>');
    project.tracks.forEach((t, i) => put(tag('Group', { CastId: '', Category: 'SingerSong', Id: ids[i], IsMuted: !!t.mix?.mute, IsSolo: !!t.mix?.solo, Language: spoken(t), Name: t.name || `Track ${i + 1}`, Pan: 0, Volume: t.mix?.volumeDb ?? 0 })));
    put('</Groups>', tag('SoundSetting', { Rhythm: `${project.meters[0].numerator}/${project.meters[0].denominator}`, Tempo: Number(project.tempos[0].bpm.toFixed(6)), MasterVolume: 0 }), '</Scene>', '</Sequence>', '</Scenario>', '');
    return (0, text_1.utf8)(o.join('\n'));
}
function check(bytes) {
    const bad = [], root = (0, xml_1.parseXml)(new TextDecoder().decode(bytes)), scene = root.child('Sequence').child('Scene'), units = scene.child('Units').all('Unit'), groups = scene.child('Groups').all('Group');
    if (root.name !== 'Scenario' || root.attrs.get('Code') !== CODE)
        bad.push('code');
    if (units.length !== groups.length || units.some((u, i) => u.attrs.get('Group') !== groups[i].attrs.get('Id')) || new Set(groups.map(g => g.attrs.get('Id'))).size !== groups.length)
        bad.push('group');
    for (const u of units) {
        const song = u.child('Song'), beat = song.child('Beat').all('Time'), sound = song.child('Tempo').all('Sound'), at = (x, name = 'Clock') => int(x.attrs.get(name));
        if (at(sound[0]) || sound.some((x, i) => !(num(x.attrs.get('Tempo')) > 0) || (i > 0 && at(x) <= at(sound[i - 1]))))
            bad.push('tempo');
        if (at(beat[0]) || beat.some((x, i) => i > 0 && at(x) <= at(beat[i - 1])))
            bad.push('meter');
        let end = at(beat[0], 'Beats') * 4 * 480 * techno_1.UNIT / at(beat[0], 'BeatType');
        for (const n of song.child('Score').all('Note')) {
            const from = at(n), long = at(n, 'Duration'), step = at(n, 'PitchStep');
            if (from < end || long < 1 || step < 0 || step > 11 || !n.attrs.get('Lyric')) {
                bad.push('note');
                break;
            }
            end = from + long;
        }
        for (const p of song.child('Parameter')?.children ?? []) {
            const size = at(p, 'Length');
            let next = 0;
            for (const d of p.children) {
                const from = int(d.attrs.get('Index'), next), repeat = int(d.attrs.get('Repeat'), 1);
                if (from < next || repeat < 1 || from + repeat > size || (d.name === 'Data' && !Number.isFinite(num(d.text)))) {
                    bad.push('pitch');
                    break;
                }
                next = from + repeat;
            }
        }
    }
    return bad;
}
exports.ccs = {
    id: 'ccs', extensions: ['ccs'], mime: 'application/xml', keeps: { tempo: true, meter: true },
    importer: {
        detect: (_, head) => /<Scenario[\s>]/.test(head), read,
        version: bytes => /<Author\s[^>]*Version="([\d.]{1,20})"/.exec(new TextDecoder().decode(bytes.subarray(0, 4096)))?.[1] ?? '',
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/techno.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.byTime = exports.shifted = exports.Extra = exports.marked = exports.LEAD = exports.FRAME = exports.UNIT = void 0;
exports.plain = plain;
exports.assemble = assemble;
exports.prepareTechno = prepareTechno;
exports.lyrics = lyrics;
exports.curveRuns = curveRuns;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const timing_1 = require("src/core/timing.ts");
const pitch_1 = require("src/core/pitch.ts");
const project_1 = require("src/core/project.ts");
const losses_1 = require("src/core/losses.ts");
const vocaloid_1 = require("src/core/vocaloid.ts");
const ust_1 = require("src/formats/ust.ts");
exports.UNIT = 2;
exports.FRAME = 5;
exports.LEAD = 1;
const KANA = /[\u3040-\u30ff]/;
const SYMBOLS = /[※$＄@＠^＾%％=＝_＿]/g;
const toLog = (key) => Math.log(440) + (key - 69) * Math.LN2 / 12, toKey = (log) => 69 + (log - Math.log(440)) * 12 / Math.LN2;
function plain(lyric) {
    let text = lyric.replace(SYMBOLS, '').trim();
    if (KANA.test(text))
        text = text.replace(/’/g, '');
    return text === 'ー' || (0, types_1.isExtend)(text) ? types_1.EXTEND : text.replace(/^-(?=[a-z])/i, '');
}
const marked = (lyric) => lyric.search(SYMBOLS) >= 0 || (KANA.test(lyric) && lyric.includes('’'));
exports.marked = marked;
class Extra {
    phonemes = 0;
    symbols = 0;
    audio = 0;
    talk = 0;
    params = false;
}
exports.Extra = Extra;
function addPitch(notes, list, tempos, budget) {
    let k = 0;
    for (const n of notes) {
        const start = (0, timing_1.msBetween)(tempos, 0, n.tick) / exports.FRAME, end = start + (0, timing_1.msBetween)(tempos, n.tick, n.tick + n.duration) / exports.FRAME, points = [];
        const put = (frame, value) => {
            const tick = Math.max(0, Math.min(n.duration, (0, timing_1.tickAfter)(tempos, n.tick, (frame - start) * exports.FRAME) - n.tick));
            if (!points.length || tick > points[points.length - 1].tick)
                points.push({ tick, value, shape: 'l' });
            if (--budget.left < 0)
                throw new report_1.FlowError('file.tooComplex');
        };
        while (k < list.length && list[k].to < start)
            k++;
        let last = -Infinity;
        for (let i = k; i < list.length && list[i].from < end; i++) {
            const s = list[i], from = Math.max(s.from, Math.ceil(start - 1e-6)), to = Math.min(s.to, Math.ceil(end - 1e-6) - 1), value = toKey(s.value) - n.key;
            if (to < from)
                continue;
            if (from > last + 1) {
                if (last > 0)
                    put(last + 1, 0);
                else if (from - start > 1)
                    put(start, 0);
                if (from - 1 > start)
                    put(from - 1, 0);
            }
            put(from, value);
            if (to > from)
                put(to, value);
            last = to;
        }
        if (!points.length)
            continue;
        if (end - last > 2) {
            put(last + 1, 0);
            put(end, 0);
        }
        n.pitch = (0, pitch_1.simplify)(points);
    }
}
function assemble(songs, extra, report, name) {
    const main = songs.find(s => s.notes.length) ?? songs[0];
    if (!main)
        throw new report_1.FlowError('project.empty');
    for (const s of songs) {
        s.tempos.sort((a, b) => a.tick - b.tick);
        if (s.tempos.length > limits_1.LIMITS.tempos || s.tempos.some(t => !(t.bpm >= 1 && t.bpm <= 10000) || t.tick < 0))
            throw new report_1.FlowError('tempo.invalid');
        if (!s.tempos.length || s.tempos[0].tick)
            s.tempos.unshift({ tick: 0, bpm: 120 });
        if (s.beats.some(b => b.numerator < 1 || b.denominator < 1))
            throw new report_1.FlowError('meter.invalid');
    }
    if (songs.reduce((n, s) => n + s.notes.length, 0) > limits_1.LIMITS.notes)
        throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
    const { meters, moved } = (0, timing_1.metersFromTicks)(main.beats), time = JSON.stringify([main.tempos, main.beats]), budget = { left: limits_1.LIMITS.events };
    if (moved)
        report.warn('meter.moved', { count: moved });
    const { lead, skip } = (0, vocaloid_1.leadOf)(meters, exports.LEAD, from => songs.some(s => s.notes.some(n => n.tick < from)), report, 'techno.lead');
    let vibrato = 0, apart = 0;
    const tracks = new Map();
    for (const s of songs) {
        const { notes, tempos } = s;
        notes.sort((a, b) => a.tick - b.tick);
        if (notes.some(n => n.tick < 0 || n.duration <= 0 || n.tick + n.duration > limits_1.LIMITS.tick))
            throw new report_1.FlowError('note.invalid');
        if (notes.length && JSON.stringify([tempos, s.beats]) !== time)
            apart++;
        addPitch(notes, s.pitch, tempos, budget);
        let k = 0;
        if (s.vibrato.length)
            for (const n of notes) {
                const a = (0, timing_1.msBetween)(tempos, 0, n.tick) / exports.FRAME, b = (0, timing_1.msBetween)(tempos, 0, n.tick + n.duration) / exports.FRAME;
                while (k < s.vibrato.length && s.vibrato[k].to < a)
                    k++;
                if (k < s.vibrato.length && s.vibrato[k].from < b)
                    vibrato++;
            }
        for (const n of notes) {
            n.tick -= skip;
            if ((0, exports.marked)(n.lyric))
                extra.symbols++;
            n.lyric = plain(n.lyric);
        }
        const known = tracks.get(s.id);
        if (known) {
            for (const n of notes)
                known.notes.push(n);
            continue;
        }
        tracks.set(s.id, { name: s.name, notes, singer: s.singer || undefined, language: s.english ? 'en' : undefined, mix: { ...s.mix, pan: 0 } });
    }
    for (const t of tracks.values())
        if (!t.language && t.notes.some(n => KANA.test(n.lyric)))
            t.language = 'ja';
    if (apart)
        report.warn('techno.apart', { count: apart });
    if (extra.audio)
        report.info('audio.unread', { count: extra.audio });
    if (extra.talk)
        report.info('techno.talk', { count: extra.talk });
    if (extra.phonemes)
        report.info('techno.phonemes', { count: extra.phonemes, name });
    if (extra.symbols)
        report.info('techno.symbols', { count: extra.symbols, name });
    if (vibrato)
        report.warn('svp.vibrato', { count: vibrato });
    if (songs.some(s => s.mix.pan))
        report.info('techno.pan');
    if (extra.params)
        report.info('techno.unread');
    report.info('techno.automatic', { name });
    return {
        name: '', tracks: [...tracks.values()],
        tempos: (0, vocaloid_1.since)(main.tempos.map(t => ({ ...t, tick: t.tick - skip })), t => t.tick).map(t => ({ ...t, tick: Math.max(0, t.tick) })),
        meters: (0, vocaloid_1.since)(meters.map(m => ({ ...m, bar: m.bar - lead })), m => m.bar).map(m => ({ ...m, bar: Math.max(0, m.bar) })),
    };
}
function prepareTechno(source, report, name) {
    const project = (0, project_1.monophonic)((0, project_1.quantize)(source, report, exports.UNIT), report), simple = (l) => !l || l === 'ja' || l === 'en';
    let symbols = 0;
    for (const t of project.tracks)
        for (const n of t.notes) {
            if ((0, exports.marked)(n.lyric))
                symbols++;
            n.lyric = plain(n.lyric);
        }
    if (symbols)
        report.info('techno.symbols', { count: symbols, name });
    (0, ust_1.fillLyrics)(project, report, /^$/);
    (0, losses_1.reportLosses)(project, report, { pitch: true, vibrato: true, tempo: true, meter: true, mix: true, language: project.tracks.every(t => simple(t.language) && t.notes.every(n => !n.language || n.language === t.language)) });
    if (project.tracks.some(t => t.mix?.pan))
        report.info('techno.pan');
    if (project.tracks.some(t => t.notes.some(n => n.vibrato)))
        report.info('vibrato.baked');
    return project;
}
function lyrics(t) {
    let roman = t.language === 'en';
    return t.notes.map(n => { if (!(0, types_1.isExtend)(n.lyric))
        roman = /^[\x20-\x7e]+$/.test(n.lyric); return (0, types_1.isExtend)(n.lyric) ? roman ? '-' : 'ー' : n.lyric; });
}
function curveRuns(notes, original, shift, frameAt, tickAt) {
    const pitch = [], still = [];
    let next = -1, quiet = -1;
    notes.forEach((n, k) => {
        const curve = (0, pitch_1.flatPitch)(notes, k, original, true);
        if (!curve)
            return;
        const at = n.tick + shift, from = Math.ceil(frameAt(at) - 1e-6), to = Math.ceil(frameAt(at + n.duration) - 1e-6);
        let value = '', repeat = 0, first = from;
        const flush = () => { if (!repeat)
            return; pitch.push({ index: first !== next ? first : undefined, repeat, value }); next = first + repeat; };
        for (let f = from; f < to; f++) {
            const now = toLog(n.key + (0, pitch_1.curveAt)(curve, tickAt(f) - at)).toFixed(5);
            if (now === value) {
                repeat++;
                continue;
            }
            flush();
            value = now;
            repeat = 1;
            first = f;
        }
        flush();
        if (to > from) {
            still.push({ index: from !== quiet ? from : undefined, repeat: to - from, value: '' });
            quiet = to;
        }
    });
    return { pitch, still };
}
const shifted = (tempos, shift) => tempos.map((t, i) => ({ ...t, tick: i ? t.tick + shift : 0 }));
exports.shifted = shifted;
const byTime = (tempos) => ({ frameAt: (tick) => (0, timing_1.msBetween)(tempos, 0, tick) / exports.FRAME, tickAt: (frame) => (0, timing_1.tickAfter)(tempos, 0, frame * exports.FRAME) });
exports.byTime = byTime;
},
"src/formats/tssln.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.tssln = void 0;
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const timing_1 = require("src/core/timing.ts");
const techno_1 = require("src/core/techno.ts");
const valuetree_1 = require("src/core/valuetree.ts");
const BAD = 'tssln.broken', NAME = 'VoiSona', ROOT = 'TSSolution', STATE = 'StateInformation';
const SINGING = 0, AUDIO = 2;
const STEP = 5;
const PHONEMES = /\[[^\]]*\]/g;
const VERSION = '1.10.1.0';
const num = (v, fallback) => { if (typeof v === 'number' && Number.isFinite(v))
    return v; if (fallback === undefined || (v !== undefined && v !== null))
    throw new report_1.FlowError(BAD); return fallback; };
const int = (v, fallback) => { const n = num(v, fallback); if (!Number.isSafeInteger(n))
    throw new report_1.FlowError(BAD); return n; };
const text = (v) => typeof v === 'string' ? v : '';
const all = (t, name) => t?.children.filter(c => c.name === name) ?? [];
function stateOf(track) {
    const data = track.attrs.get('PluginData');
    if (!(data instanceof Uint8Array))
        throw new report_1.FlowError(BAD);
    const from = new TextDecoder('latin1').decode(data.subarray(0, 4096)).indexOf(`${STATE}\0`);
    if (from < 0)
        throw new report_1.FlowError(BAD);
    return (0, valuetree_1.readTree)(data.subarray(from), BAD);
}
function load(bytes) {
    const root = (0, valuetree_1.readTree)(bytes, BAD);
    if (root.name !== ROOT)
        throw new report_1.FlowError(BAD);
    return { root, tracks: all((0, valuetree_1.child)(root, 'Tracks'), 'Track') };
}
function spans(t) {
    const out = [];
    let next = 0;
    for (const d of t?.children ?? []) {
        const from = int(d.attrs.get('Index'), next), repeat = int(d.attrs.get('Repeat'), 1);
        if (from < 0 || repeat < 0)
            throw new report_1.FlowError(BAD);
        next = from + repeat;
        if (d.name === 'Data' && repeat)
            out.push({ from, to: next - 1, value: num(d.attrs.get('Value')) });
    }
    return out.sort((a, b) => a.from - b.from);
}
function read(bytes, report) {
    const { tracks } = load(bytes), extra = new techno_1.Extra(), singing = tracks.filter(t => t.attrs.get('Type') === SINGING);
    if (singing.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    const clockOf = (t) => int(t.attrs.get('Clock')) / techno_1.UNIT;
    const songs = singing.map((track, i) => {
        const state = stateOf(track), song = (0, valuetree_1.child)(state, 'Song'), adjust = (0, valuetree_1.child)(state, 'Parameter'), voice = (0, valuetree_1.child)(state, 'VoiceInformation');
        if (!song)
            throw new report_1.FlowError(BAD);
        if (['Timing', 'C0', 'Alpha', 'Husky'].some(name => (0, valuetree_1.child)(adjust, name)?.children.length))
            extra.params = true;
        return {
            id: `#${i}`, name: (0, text_1.clean)(text(track.attrs.get('Name'))), singer: (0, text_1.clean)(text(voice?.attrs.get('CharacterName')), limits_1.LIMITS.name), english: text(voice?.attrs.get('Language')).startsWith('en'),
            mix: { volumeDb: num(track.attrs.get('Volume'), 0), pan: num(track.attrs.get('Pan'), 0), mute: false, solo: false },
            tempos: all((0, valuetree_1.child)(song, 'Tempo'), 'Sound').map(s => ({ tick: clockOf(s), bpm: num(s.attrs.get('Tempo')) })),
            beats: all((0, valuetree_1.child)(song, 'Beat'), 'Time').map(b => ({ tick: clockOf(b), numerator: int(b.attrs.get('Beats')), denominator: int(b.attrs.get('BeatType')) })),
            notes: all((0, valuetree_1.child)(song, 'Score'), 'Note').map((n) => {
                const raw = text(n.attrs.get('Lyric')), own = text(n.attrs.get('DefaultPhoneme')), lyric = raw.replace(PHONEMES, '');
                if (raw !== lyric || (own && text(n.attrs.get('Phoneme')) !== own))
                    extra.phonemes++;
                return { tick: clockOf(n), duration: int(n.attrs.get('Duration')) / techno_1.UNIT, key: (int(n.attrs.get('PitchOctave')) + 1) * 12 + int(n.attrs.get('PitchStep')), lyric: (0, text_1.clean)(lyric.replace(/\/+$/, '')) };
            }),
            pitch: spans((0, valuetree_1.child)(adjust, 'LogF0')), vibrato: spans((0, valuetree_1.child)(adjust, 'VibAmp')).filter(s => s.value > 0),
        };
    });
    extra.audio = tracks.filter(t => t.attrs.get('Type') === AUDIO).reduce((n, t) => n + Math.max(1, all(t, 'AudioEvent').length), 0);
    return (0, techno_1.assemble)(songs, extra, report, NAME);
}
function prepare(source, report) {
    const project = (0, techno_1.prepareTechno)(source, report, NAME);
    if (project.tracks.some(t => t.mix?.mute || t.mix?.solo))
        report.info('tssln.mute');
    report.info('tssln.voice');
    return project;
}
function write(project) {
    const shift = techno_1.LEAD * (0, timing_1.barLength)(project.meters[0]), clock = (tick) => (0, valuetree_1.int32)(Math.round((tick + shift) * techno_1.UNIT)), tempos = (0, techno_1.shifted)(project.tempos, shift), starts = (0, timing_1.meterTicks)(project.meters);
    const end = (0, timing_1.endTick)(project) + shift + (0, timing_1.barLength)(project.meters[project.meters.length - 1]), time = (0, techno_1.byTime)(tempos), grid = { frameAt: (tick) => tick / STEP, tickAt: (frame) => frame * STEP };
    const curve = (name, runs, length) => (0, valuetree_1.node)(name, { Length: (0, valuetree_1.int32)(Math.ceil(length)) }, runs.map(r => (0, valuetree_1.node)('Data', { ...(r.index === undefined ? {} : { Index: (0, valuetree_1.int32)(r.index) }), ...(r.repeat > 1 ? { Repeat: (0, valuetree_1.int32)(r.repeat) } : {}), Value: Number(r.value) })));
    const tracks = project.tracks.map((t, i) => {
        const words = (0, techno_1.lyrics)(t), a = (0, techno_1.curveRuns)(t.notes, project.tempos, shift, time.frameAt, time.tickAt), b = (0, techno_1.curveRuns)(t.notes, project.tempos, shift, grid.frameAt, grid.tickAt);
        const state = (0, valuetree_1.node)(STATE, { VersionOfAppFileSaved: VERSION }, [
            (0, valuetree_1.node)('SongEditor', { EditorWidth: (0, valuetree_1.int32)(1294), EditorHeight: (0, valuetree_1.int32)(488) }),
            (0, valuetree_1.node)('ControlPanelStatus', { Quantization: (0, valuetree_1.int32)(8), RecordNote: false, RecordTempo: false, EditTool: (0, valuetree_1.int32)(2) }),
            (0, valuetree_1.node)('AdjustToolBarStatus', { MainPanel: (0, valuetree_1.int32)(-1), SubPanel: (0, valuetree_1.int32)(1) }),
            (0, valuetree_1.node)('MainPanelStatus', { ScaleX_V2: 5, ScaleY: 0.5, ScrollX: 0, ScrollY: 0 }),
            (0, valuetree_1.node)('PanelControllerStatus', { TempoPanel: false, BeatPanel: false, KeyPanel: false, DynamicsPanel: false }),
            (0, valuetree_1.node)('VoiceInformation', { CharacterName: 'Chis-A', VoiceFileName: 'nitech-jp_ja_JP_f008_svss.tsnvoice', Language: 'ja_JP', VoiceVersion: '2.0.0', ActiveAfterThisVersion: '1.7.1.2' }, [(0, valuetree_1.node)('EmotionList', {}, [(0, valuetree_1.node)('Emotion', { Label: 'Normal', Ratio: 1 })]), (0, valuetree_1.node)('NeuralVocoderList')]),
            (0, valuetree_1.node)('GlobalParameters', { GlobalTune: 0, GlobalVibAmp: 1, GlobalVibFrq: 1, GlobalAlpha: 0, GlobalHusky: 0 }),
            (0, valuetree_1.node)('Song', {}, [
                (0, valuetree_1.node)('Tempo', {}, tempos.map(x => (0, valuetree_1.node)('Sound', { Clock: (0, valuetree_1.int32)(Math.round(x.tick * techno_1.UNIT)), Tempo: x.bpm }))),
                (0, valuetree_1.node)('Beat', {}, project.meters.map((m, k) => (0, valuetree_1.node)('Time', { Clock: k ? clock(starts[k]) : (0, valuetree_1.int32)(0), Beats: (0, valuetree_1.int32)(m.numerator), BeatType: (0, valuetree_1.int32)(m.denominator) }))),
                (0, valuetree_1.node)('Score', {}, [
                    (0, valuetree_1.node)('Key', { Clock: (0, valuetree_1.int32)(0), Fifths: (0, valuetree_1.int32)(0), Mode: (0, valuetree_1.int32)(0) }), (0, valuetree_1.node)('Dynamics', { Clock: (0, valuetree_1.int32)(0), Value: (0, valuetree_1.int32)(5) }),
                    ...t.notes.map((n, k) => (0, valuetree_1.node)('Note', { Clock: clock(n.tick), Duration: (0, valuetree_1.int32)(Math.round(n.duration * techno_1.UNIT)), PitchStep: (0, valuetree_1.int32)(n.key % 12), PitchOctave: (0, valuetree_1.int32)(Math.floor(n.key / 12) - 1), Lyric: words[k], Syllabic: (0, valuetree_1.int32)(0), Phoneme: '' })),
                ]),
            ]),
            (0, valuetree_1.node)('Parameter', { VocoderLogF0: 0 }, a.pitch.length ? [
                curve('LogF0', a.pitch, time.frameAt(end)), curve('LogF0CTick', b.pitch, grid.frameAt(end)),
                curve('VibAmp', a.still, time.frameAt(end)), curve('VibAmpCTick', b.still, grid.frameAt(end)),
            ] : []),
            (0, valuetree_1.node)('SignerConfig'),
        ]);
        return (0, valuetree_1.node)('Track', { Type: (0, valuetree_1.int32)(SINGING), Name: t.name || `Track ${i + 1}`, State: (0, valuetree_1.int32)(0), Volume: t.mix?.volumeDb ?? 0, Pan: 0, PluginData: (0, valuetree_1.writeTree)(state) });
    });
    return (0, valuetree_1.writeTree)((0, valuetree_1.node)(ROOT, { VersionOfAppFileSaved: VERSION }, [
        (0, valuetree_1.node)('PlayControl', { Loop: false, LoopStart: 0, LoopEnd: 0, PlayPosition: 0 }), (0, valuetree_1.node)('Tracks', {}, tracks), (0, valuetree_1.node)('GUIStatus', { ScaleX: 100, ScaleY: 0.5, GridMode: (0, valuetree_1.int32)(1) }),
    ]));
}
function check(bytes) {
    const bad = [], at = (t, name = 'Clock') => int(t.attrs.get(name));
    for (const track of load(bytes).tracks) {
        const state = stateOf(track), song = (0, valuetree_1.child)(state, 'Song'), sound = all((0, valuetree_1.child)(song, 'Tempo'), 'Sound'), beat = all((0, valuetree_1.child)(song, 'Beat'), 'Time');
        if (!sound.length || at(sound[0]) || sound.some((x, i) => !(num(x.attrs.get('Tempo')) > 0) || (i > 0 && at(x) <= at(sound[i - 1]))))
            bad.push('tempo');
        if (!beat.length || at(beat[0]) || beat.some((x, i) => i > 0 && at(x) <= at(beat[i - 1])))
            bad.push('meter');
        let end = 0;
        for (const n of all((0, valuetree_1.child)(song, 'Score'), 'Note')) {
            const from = at(n), long = at(n, 'Duration'), step = at(n, 'PitchStep');
            if (from < end || long < 1 || step < 0 || step > 11 || !n.attrs.get('Lyric')) {
                bad.push('note');
                break;
            }
            end = from + long;
        }
        for (const p of (0, valuetree_1.child)(state, 'Parameter').children) {
            let next = 0;
            for (const s of spans(p)) {
                if (s.from < next) {
                    bad.push('pitch');
                    break;
                }
                next = s.to + 1;
            }
            if (next > at(p, 'Length'))
                bad.push('pitch');
        }
    }
    return bad;
}
exports.tssln = {
    id: 'tssln', extensions: ['tssln'], mime: 'application/octet-stream', keeps: { tempo: true, meter: true },
    importer: {
        detect: (_, head) => head.startsWith(`${ROOT}\0`), read,
        version: bytes => (0, text_1.clean)(text(load(bytes).root.attrs.get('VersionOfAppFileSaved')), 20),
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/valuetree.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.child = exports.node = exports.int32 = void 0;
exports.readTree = readTree;
exports.writeTree = writeTree;
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const int32 = (v) => ({ int32: v });
exports.int32 = int32;
const node = (name, attrs = {}, children = []) => ({ name, attrs: new Map(Object.entries(attrs)), children });
exports.node = node;
const child = (t, name) => t?.children.find(c => c.name === name);
exports.child = child;
function readTree(bytes, code) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), fail = () => { throw new report_1.FlowError(code); }, names = new Map();
    let at = 0, nodes = 0;
    const take = (size) => { if (size < 0 || at + size > bytes.length)
        fail(); at += size; return at - size; };
    const count = () => {
        const head = bytes[take(1)], size = head & 127, from = take(size);
        if (size > 4)
            fail();
        let v = 0;
        for (let i = size - 1; i >= 0; i--)
            v = v * 256 + bytes[from + i];
        if (head & 128 || v > bytes.length)
            fail();
        return v;
    };
    const text = (from, to) => (0, text_1.tryDecode)(bytes.subarray(from, to), 'utf-8') ?? fail();
    const name = () => {
        const end = bytes.indexOf(0, at);
        if (end < 0 || end - at > limits_1.LIMITS.text)
            fail();
        const key = String.fromCharCode(...bytes.subarray(at, end)), known = names.get(key) ?? text(at, end);
        names.set(key, known);
        at = end + 1;
        return known;
    };
    const value = () => {
        const size = count();
        if (!size)
            return null;
        const from = take(size), type = bytes[from], need = (n) => { if (size < n + 1)
            fail(); };
        switch (type) {
            case 1:
                need(4);
                return view.getInt32(from + 1, true);
            case 2: return true;
            case 3: return false;
            case 4:
                need(8);
                return view.getFloat64(from + 1, true);
            case 5: {
                const end = bytes.indexOf(0, from + 1);
                return text(from + 1, end < 0 || end > from + size ? from + size : end);
            }
            case 6:
                need(8);
                return Number(view.getBigInt64(from + 1, true));
            case 8: return bytes.subarray(from + 1, from + size);
            default: return null;
        }
    };
    const read = (depth) => {
        if (depth > limits_1.LIMITS.depth || ++nodes > limits_1.LIMITS.xmlNodes)
            throw new report_1.FlowError('file.tooComplex');
        const t = { name: name(), attrs: new Map(), children: [] };
        for (let k = count(); k > 0; k--) {
            const key = name();
            t.attrs.set(key, value());
        }
        for (let k = count(); k > 0; k--)
            t.children.push(read(depth + 1));
        return t;
    };
    return read(0);
}
function writeTree(tree) {
    let out = new Uint8Array(65536), view = new DataView(out.buffer), at = 0;
    const grow = (size) => {
        if (at + size > out.length) {
            const more = new Uint8Array(Math.max(out.length * 2, at + size));
            more.set(out);
            out = more;
            view = new DataView(out.buffer);
        }
        at += size;
        return at - size;
    };
    const put = (b) => { const from = grow(b.length); out.set(b, from); };
    const byte = (v) => { const from = grow(1); out[from] = v; };
    const count = (v) => { const b = []; for (; v > 0; v = Math.floor(v / 256))
        b.push(v % 256); byte(b.length); b.forEach(byte); };
    const known = new Map(), text = (s) => { let b = known.get(s); if (!b)
        known.set(s, b = (0, text_1.utf8)(`${s}\0`)); put(b); };
    const value = (v) => {
        if (v === null)
            return count(0);
        if (typeof v === 'boolean') {
            count(1);
            return byte(v ? 2 : 3);
        }
        if (typeof v === 'number') {
            count(9);
            byte(4);
            const from = grow(8);
            return view.setFloat64(from, v, true);
        }
        if (typeof v === 'string') {
            const b = (0, text_1.utf8)(`${v}\0`);
            count(b.length + 1);
            byte(5);
            return put(b);
        }
        if (v instanceof Uint8Array) {
            count(v.length + 1);
            byte(8);
            return put(v);
        }
        count(5);
        byte(1);
        const from = grow(4);
        view.setInt32(from, v.int32, true);
    };
    const write = (t) => {
        text(t.name);
        count(t.attrs.size);
        for (const [k, v] of t.attrs) {
            text(k);
            value(v);
        }
        count(t.children.length);
        t.children.forEach(write);
    };
    write(tree);
    return out.slice(0, at);
}
},
"src/formats/ppsf.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.ppsf = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const json_1 = require("src/core/json.ts");
const text_1 = require("src/core/text.ts");
const zip_1 = require("src/core/zip.ts");
const timing_1 = require("src/core/timing.ts");
const project_1 = require("src/core/project.ts");
const losses_1 = require("src/core/losses.ts");
const kana_1 = require("src/core/kana.ts");
const ust_1 = require("src/formats/ust.ts");
const BAD = 'ppsf.broken', FILE = 'ppsf.json', { some, maybe, inner } = (0, json_1.reader)(BAD);
const RATE = 10000;
const SILENT = /^(br\d*|Sil|Asp|\?)$/;
const text = (v) => typeof v === 'string' ? v : '';
const all = (v) => maybe(v).map(x => (0, json_1.object)(x, BAD));
async function load(bytes) {
    if (!(0, zip_1.isZip)(bytes))
        throw new report_1.FlowError('ppsf.old');
    const data = await new zip_1.ZipReader(bytes).read(FILE);
    if (!data)
        throw new report_1.FlowError(BAD);
    const root = (0, json_1.object)((0, json_1.object)((0, json_1.parseJson)(data), BAD).ppsf, BAD);
    return { root, project: (0, json_1.object)(root.project, BAD) };
}
async function read(bytes, report) {
    const { root, project } = await load(bytes), tempo = inner(project.tempo), meter = inner(project.meter), fixed = inner(meter.const);
    const tempos = (tempo.use_sequence === true ? all(tempo.sequence) : []).map(t => ({ tick: (0, json_1.int)(t.tick, BAD), bpm: some(t.value, NaN) / RATE })).sort((a, b) => a.tick - b.tick);
    if (!tempos.length || tempos[0].tick)
        tempos.unshift({ tick: 0, bpm: some(tempo.const, 120 * RATE) / RATE });
    const meters = (meter.use_sequence === true ? all(meter.sequence) : []).map(m => ({ bar: (0, json_1.int)(m.measure, BAD), numerator: (0, json_1.int)(m.nume, BAD), denominator: (0, json_1.int)(m.denomi, BAD) })).sort((a, b) => a.bar - b.bar);
    if (!meters.length || meters[0].bar)
        meters.unshift({ bar: 0, numerator: some(fixed.nume, 4), denominator: some(fixed.denomi, 4) });
    const sources = (0, json_1.list)(project.dvl_track, BAD).map(x => (0, json_1.object)(x, BAD)), views = all(inner(inner(root.gui_settings)['track-editor'])['event-tracks']);
    if (sources.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let silent = 0, locked = 0, bent = false;
    const tracks = sources.map((t, i) => {
        const notes = [], view = inner(views.find(v => v.index === i)), state = some(view['mute-solo'], 0), voice = inner(t.singer);
        const curves = all(t.parameters).map(p => inner(p['base-sequence'])), points = all(view.notes).some(n => maybe(n['edit-f0-points']).length);
        if (points || curves.some(c => c.name === 'pitch_bend' && c.use_sequence === true && all(c.sequence).some(p => some(p.value, 0))))
            bent = true;
        for (const e of all(t.events)) {
            if (e.enabled === false)
                continue;
            const symbols = text(e.symbols).trim(), lyric = (0, text_1.clean)(text(e.lyric));
            if (SILENT.test(symbols)) {
                silent++;
                continue;
            }
            if (e.protected === true)
                locked++;
            notes.push({ tick: (0, json_1.int)(e.pos, BAD), duration: (0, json_1.int)(e.length, BAD), key: (0, json_1.int)(e.note_number, BAD), lyric: lyric === '-' || symbols === '-' ? types_1.EXTEND : lyric });
        }
        return { name: (0, text_1.clean)(text(t.name)), notes, singer: (0, text_1.clean)(text(voice.singer_name), limits_1.LIMITS.name) || undefined, language: notes.some(n => /[\u3040-\u30ff]/.test(n.lyric)) ? 'ja' : undefined, mix: { volumeDb: 0, pan: 0, mute: t.enabled === false || state < 0, solo: state > 0 } };
    });
    const audio = maybe(project.audio_track).length, older = maybe(project.vocaloid_track).length;
    if (audio)
        report.info('audio.unread', { count: audio });
    if (older)
        report.warn('ppsf.vocaloid', { count: older });
    if (silent)
        report.info('vocaloid.silent', { count: silent });
    if (locked)
        report.info('techno.phonemes', { count: locked, name: 'Piapro Studio' });
    if (bent)
        report.warn('ppsf.pitch');
    report.info('ppsf.unread');
    return { name: (0, text_1.clean)(text(project.name), limits_1.LIMITS.name), tracks, tempos, meters };
}
function prepare(source, report) {
    const project = (0, project_1.monophonic)((0, project_1.quantize)(source, report), report);
    (0, ust_1.fillLyrics)(project, report, /^$/);
    for (const t of project.tracks)
        for (const n of t.notes)
            if (n.lyric === '+')
                n.lyric = types_1.EXTEND;
    (0, losses_1.reportLosses)(project, report, { tempo: true, meter: true, mix: true, language: project.tracks.every(t => !t.language || t.language === 'ja') });
    if (project.tracks.some(t => t.notes.some(n => n.pitch || n.vibrato)))
        report.info('ppsf.vsqx');
    if (project.tracks.some(t => t.mix?.volumeDb || t.mix?.pan))
        report.info('ppsf.mix');
    const unknown = project.tracks.reduce((k, t) => k + t.notes.filter(n => !(0, types_1.isExtend)(n.lyric) && !(0, kana_1.kanaPhonemes)(n.lyric)).length, 0);
    if (unknown)
        report.warn('ppsf.lyric', { count: unknown });
    report.info('ppsf.voice');
    return project;
}
const PARAMETERS = [['dynamics', 500000], ['breathiness', 0], ['pitch_bend', 0], ['gender_factor', 500000], ['spectral_shifter', 0], ['breathiness_for_voice_release', 0], ['flutter_depth', 200000], ['flutter_rate', 500000], ['voltage', 16393], ['hosfilter_low', 0], ['hosfilter_high', 0], ['overtone_dynamics', 500000], ['super_formant_shifter', 0], ['hosfilter_mid_low', 0], ['hosfilter_mid_high', 0], ['hosfilter_simplex_noise', 0]];
const fixedValue = (name, constant) => ({ 'base-sequence': { constant, name, sequence: [], use_sequence: false }, layers: [] });
const SINGER = 'HATSUNE MIKU NT Whisper';
function write(project) {
    const end = Math.ceil((0, timing_1.endTick)(project)), bar = (0, timing_1.barLength)(project.meters[project.meters.length - 1]), length = (Math.floor(end / bar) + 1) * bar, [first] = project.meters, bpm = (v) => Math.round(v * RATE);
    const symbols = (n) => (0, types_1.isExtend)(n.lyric) ? ['-', '-'] : [n.lyric, (0, kana_1.kanaPhonemes)(n.lyric) ?? 'a'], still = () => ({ length: 0, offset: 0, points: [], use_length: true });
    const body = {
        app_ver: '3.0.0.0',
        gui_settings: {
            'file-fullpath': '', loop_point: { begin: 0, enabled: false, end: 0 }, metronome: { enabled: false, wav: 'null' }, 'playback-position': 0, 'project-length': length,
            'track-editor': {
                'event-tracks': project.tracks.map((t, i) => ({
                    'curve-points': [], 'fsm-effects': [], height: 64, index: i, 'mute-solo': t.mix?.solo ? 1 : t.mix?.mute ? -1 : 0,
                    notes: t.notes.map((n, k) => { const [lyric, sound] = symbols(n); return { event_index: k, language: 0, length: n.duration, muted: false, note_env_preset_id: 2, note_gain_value: 0, note_param_edited_stats: 0, portamento_length: 180, portamento_offset: -120, 'region-index': 0, syllables: [{ 'footer-text': '', 'header-text': '', 'is-list-end': true, 'is-list-top': true, 'is-word-end': true, 'is-word-top': true, 'lyric-text': lyric, 'symbols-text': sound }], vibrato_preset_id: 0, voice_color_id: 0, voice_release_id: 0 }; }),
                    regions: [{ 'auto-expand-left': true, 'auto-expand-right': true, length, muted: false, name: t.name || `Track ${i + 1}`, position: 0, 'z-order': 0 }],
                    'sub-tracks': [], 'total-height': 64, 'track-type': 4, 'vertical-scale': 1, 'vertical-scroll': 0,
                })),
                'header-width': 264, height: 720, 'horizontal-scale': 0.5, 'horizontal-scroll': 0, 'tempo-track': { height: 0, 'vertical-scale': 1, 'vertical-scroll': 0 }, width: 1280, x: 0, y: 0,
            },
        },
        ppsf_ver: '3.2',
        project: {
            audio_track: [], block_size: 512,
            dvl_track: project.tracks.map((t, i) => ({
                enabled: true,
                events: t.notes.map(n => { const [lyric, sound] = symbols(n); return { adjust_speed: false, attack_speed_rate: 1000000, consonant_rate: 1000000, consonant_speed_rate: 1000000, enabled: true, length: n.duration, lyric, note_number: n.key, note_off_pit_envelope: still(), note_on_pit_envelope: still(), portamento_envelope: { length: 115, offset: -76, points: [], use_length: true }, portamento_type: 5, pos: n.tick, protected: false, release_speed_rate: 1000000, symbols: sound, vcl_like_note_off: false }; }),
                mixer: { gain: fixedValue('Gain', 868852), mixer_type: 'stereo', panpot: fixedValue('Panpot', 0) },
                name: t.name || `Track ${i + 1}`, parameters: PARAMETERS.map(([name, v]) => fixedValue(name, v)), plugin_output_bus_index: 0,
                singer: { character_name: 'miku', do_extrapolation: false, frame_shift: 0.001, gender: 0, language_id: 0, library_id: '25E2EBEC-9AE4-40BB-A0A9-FABFDB9A2AF0', name: '', singer_name: SINGER, stationaly_type: 'ParamedNDR', synthesis_version: 'V20200915_H', tail_silent: 0.05, vprm_morph_mode: 'Linear' },
            })),
            meter: { const: { denomi: first.denominator, nume: first.numerator }, ...(project.meters.length > 1 ? { sequence: project.meters.map(m => ({ denomi: m.denominator, measure: m.bar, nume: m.numerator })) } : {}), use_sequence: project.meters.length > 1 },
            name: project.name || 'SUNER', sampling_rate: 44100, singer_table: [],
            tempo: { const: bpm(project.tempos[0].bpm), ...(project.tempos.length > 1 ? { sequence: project.tempos.map(t => ({ curve_type: 0, tick: t.tick, value: bpm(t.bpm) })) } : {}), use_sequence: project.tempos.length > 1 },
            vocaloid_track: [],
        },
    };
    return (0, zip_1.writeZip)([{ name: FILE, bytes: (0, text_1.utf8)(JSON.stringify({ ppsf: body })) }]);
}
async function check(bytes) {
    const bad = [], { root, project } = await load(bytes), whole = (...v) => v.every(Number.isSafeInteger), views = root.gui_settings['track-editor']['event-tracks'];
    if (project.tempo.const <= 0 || project.tempo.sequence?.some((t, i, s) => !whole(t.tick, t.value) || t.value <= 0 || (i ? t.tick <= s[i - 1].tick : t.tick)))
        bad.push('tempo');
    if (project.meter.sequence?.some((m, i, s) => !whole(m.measure) || (i ? m.measure <= s[i - 1].measure : m.measure)))
        bad.push('meter');
    project.dvl_track.forEach((t, i) => {
        let end = 0;
        if (views[i].index !== i || views[i].notes.length !== t.events.length)
            bad.push('view');
        for (const e of t.events) {
            if (!whole(e.pos, e.length, e.note_number) || e.pos < end || e.length < 1 || !e.lyric || !e.symbols || e.pos + e.length > views[i].regions[0].length) {
                bad.push('note');
                break;
            }
            end = e.pos + e.length;
        }
    });
    return bad;
}
const entries = (b) => { try {
    return new zip_1.ZipReader(b).entries;
}
catch {
    return [];
} };
exports.ppsf = {
    id: 'ppsf', extensions: ['ppsf'], mime: 'application/octet-stream', keeps: { tempo: true, meter: true },
    importer: {
        detect: (b, head) => head.startsWith('PPSF') || ((0, zip_1.isZip)(b) && (entries(b).some(e => e.name === FILE) || head.slice(0, 200).includes(FILE))), read,
    },
    exporter: { prepare, write }, validator: { check },
};
},
"src/core/kana.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.kanaPhonemes = void 0;
const rows = [
    ['あいうえお', ''], ['かきくけこ', 'k', "k'"], ['がぎぐげご', 'g', "g'"], ['さしすせそ', 's', 'S'], ['ざじずぜぞ', 'dz', 'dZ'], ['たちつてと', 't', 'tS'], ['だぢづでど', 'd', 'dZ'], ['なにぬねの', 'n', 'J'], ['はひふへほ', 'h', 'C'],
    ['ばびぶべぼ', 'b', "b'"], ['ぱぴぷぺぽ', 'p', "p'"], ['まみむめも', 'm', "m'"], ['らりるれろ', '4', "4'"],
];
const VOWELS = ['a', 'i', 'M', 'e', 'o'], table = new Map(), join = (c, v) => c ? `${c} ${v}` : v;
for (const [kana, plain, soft = plain] of rows) {
    [...kana].forEach((k, i) => table.set(k, join(i === 1 ? soft : plain, VOWELS[i])));
    if (plain) {
        ['ゃ', 'ゅ', 'ょ', 'ぇ'].forEach((small, i) => table.set(kana[1] + small, join(soft, ['a', 'M', 'o', 'e'][i])));
    }
}
for (const [k, v] of Object.entries({
    つ: 'ts M', づ: 'dz M', ふ: 'p\\ M', や: 'j a', ゆ: 'j M', よ: 'j o', わ: 'w a', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'N\\', いぇ: 'j e', うぃ: 'w i', うぇ: 'w e', うぉ: 'w o', すぃ: 's i', ずぃ: 'dz i', てぃ: "t' i", でぃ: "d' i", とぅ: 't M', どぅ: 'd M', てゅ: "t' M", でゅ: "d' M",
    つぁ: 'ts a', つぃ: 'ts i', つぇ: 'ts e', つぉ: 'ts o', ふぁ: 'p\\ a', ふぃ: "p\\' i", ふぇ: 'p\\ e', ふぉ: 'p\\ o', ふゅ: "p\\' M", ゔ: 'b M', ゔぁ: 'b a', ゔぃ: "b' i", ゔぇ: 'b e', ゔぉ: 'b o', ぁ: 'a', ぃ: 'i', ぅ: 'M', ぇ: 'e', ぉ: 'o',
}))
    table.set(k, v);
const kanaPhonemes = (lyric) => table.get(lyric.normalize('NFKC').replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)));
exports.kanaPhonemes = kanaPhonemes;
},
"src/formats/acep.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.acep = void 0;
const types_1 = require("src/core/types.ts");
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const json_1 = require("src/core/json.ts");
const text_1 = require("src/core/text.ts");
const cbor_1 = require("src/core/cbor.ts");
const zstd_1 = require("src/core/zstd.ts");
const pitch_1 = require("src/core/pitch.ts");
const timing_1 = require("src/core/timing.ts");
const BAD = 'acep.broken', { some, maybe, inner } = (0, json_1.reader)(BAD);
const PLAIN = 1000;
const PAN = 10;
const LANGUAGES = [['zh-Hant', 'CHN'], ['zh-Hans', 'CHN'], ['ja', 'JPN'], ['en', 'ENG'], ['ko', 'KOR']];
const language = (v) => LANGUAGES.find(l => l[1] === v)?.[0];
const text = (v) => typeof v === 'string' ? v : '';
const LONGEST = 4_000_000;
const OTHER = { pos: 0, from: 0, to: 0, enabled: true, notes: [], pitch: [], adjusted: false };
const isPack = (b, version) => b[0] === 0x41 && b[1] === 0x43 && b[2] === 0x45 && b[3] === 0x50 && b[4] === 0x30 + version;
const u32 = (b, at) => { if (at + 4 > b.length)
    throw new report_1.FlowError(BAD); return new DataView(b.buffer, b.byteOffset).getUint32(at, true); };
const slice = (b, from, size) => { if (from < 0 || size < 0 || !(from + size <= b.length))
    throw new report_1.FlowError(BAD); return b.subarray(from, from + size); };
const DRAWN = ['energy', 'tension', 'breathiness', 'falsetto', 'gender'];
const adjusted = (p) => DRAWN.some(k => { const v = p[k]; return (Array.isArray(v) || v instanceof Float64Array) && v.length > 0; });
function older(value) {
    const root = (0, json_1.object)(value, BAD);
    return {
        version: String(some(root.version, 0)), tempos: maybe(root.tempos).map(x => (0, json_1.object)(x, BAD)), meters: maybe(root.timeSignatures).map(x => (0, json_1.object)(x, BAD)),
        tracks: (0, json_1.list)(root.tracks, BAD).map(x => (0, json_1.object)(x, BAD)).map(t => ({
            type: text(t.type) || 'sing', base: t, language: t.language, singer: text(inner(inner(maybe(t.singers)[0]).singer ?? maybe(t.singers)[0] ?? t.singer).name) || text(inner(t.soundSourceMetadata).name),
            clips: maybe(t.patterns).map(x => (0, json_1.object)(x, BAD)).map(p => {
                const q = inner(p.parameters), from = some(p.clipPos, 0);
                return { pos: some(p.pos, 0), from, to: from + some(p.clipDur, some(p.dur, 0)), enabled: p.enabled !== false, notes: maybe(p.notes).map(n => (0, json_1.object)(n, BAD)), pitch: maybe(q.pitchDelta), adjusted: adjusted(q) };
            }),
        })),
    };
}
function newest(b, version) {
    const plain = u32(b, 8), locked = u32(b, 12), index = u32(b, 16), at = 20 + plain + locked, sections = new Map();
    let room = limits_1.LIMITS.unzippedBytes;
    for (const e of (0, json_1.list)((0, cbor_1.readCbor)(slice(b, at, index), BAD), BAD).map(x => (0, json_1.object)(x, BAD))) {
        const name = text(e.name);
        if (name !== 'project' && !/^track\/\d+$/.test(name))
            continue;
        const part = slice(b, at + index + (0, json_1.int)(e.offset, BAD), (0, json_1.int)(e.storedSize, BAD)), data = e.compression === 'zstd' ? (0, zstd_1.unzstd)(part, room) : part;
        room -= data.length;
        sections.set(name, (0, cbor_1.readCbor)(data, BAD));
    }
    const root = (0, json_1.object)(sections.get('project'), BAD), tracks = [...sections].filter(([name]) => name !== 'project').sort((x, y) => Number(x[0].slice(6)) - Number(y[0].slice(6))).map(([, v]) => (0, json_1.object)(v, BAD));
    return {
        version, tempos: maybe(root.tempos).map(x => (0, json_1.object)(x, BAD)), meters: maybe(root.timeSignatures).map(x => (0, json_1.object)(x, BAD)),
        tracks: tracks.map(t => ({
            type: text(t.type), base: inner(t.base), language: t.language, singer: text(inner(inner(maybe(t.singers)[0]).singer).name),
            clips: text(t.type) !== 'sing' ? maybe(t.clips).map(() => OTHER) : maybe(t.clips).map(x => (0, json_1.object)(x, BAD)).map(c => {
                const own = inner(c.base), ticks = inner(own.ticks), from = some(ticks.clipPos, 0), q = inner(c.parameters);
                return { pos: some(ticks.pos, 0), from, to: from + some(ticks.clipDur, some(ticks.dur, 0)), enabled: own.enabled !== false, notes: maybe(c.notes).map(n => (0, json_1.object)(n, BAD)), pitch: maybe(q.pitch), adjusted: adjusted(q) };
            }),
        })),
    };
}
function base64(s) {
    let raw = '';
    try {
        raw = atob(s);
    }
    catch {
        throw new report_1.FlowError(BAD);
    }
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++)
        out[i] = raw.charCodeAt(i);
    return out;
}
function load(b) {
    if (isPack(b, 3))
        return newest(b, 'ACEP3');
    if (isPack(b, 2)) {
        const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
        if (b.length < 32)
            throw new report_1.FlowError(BAD);
        const from = Number(view.getBigUint64(8, true)), size = Number(view.getBigUint64(16, true));
        for (let i = 32; i + 20 < Math.min(from, 4096); i++)
            if (isPack(b.subarray(i, i + 5), 3))
                return newest(b.subarray(i), 'ACEP3');
        return older((0, cbor_1.readCbor)((0, zstd_1.unzstd)(slice(b, from, size), limits_1.LIMITS.unzippedBytes), BAD));
    }
    const root = (0, json_1.object)((0, json_1.parseJson)(b), BAD);
    if (!(some(root.version, 0) >= PLAIN))
        throw new report_1.FlowError('acep.locked');
    if (root.compressMethod !== 'zstd' || typeof root.content !== 'string')
        throw new report_1.FlowError(BAD);
    return older((0, json_1.parseJson)((0, zstd_1.unzstd)(base64(root.content), limits_1.LIMITS.unzippedBytes)));
}
function steps(points) {
    const tempos = [];
    let ramps = 0;
    points.forEach((p, i) => {
        const q = points[i + 1], span = q ? q.tick - p.tick : 0;
        if (!q || span <= 2 || Math.abs(q.bpm - p.bpm) < 1e-6) {
            tempos.push(p);
            return;
        }
        ramps++;
        const n = Math.min(64, Math.ceil(Math.abs(q.bpm - p.bpm) / 0.5), Math.ceil(span / 60)), at = (k) => p.bpm + (q.bpm - p.bpm) * k / n;
        for (let k = 0; k < n; k++)
            tempos.push({ tick: p.tick + span * k / n, bpm: (at(k + 1) - at(k)) / Math.log(at(k + 1) / at(k)) });
    });
    return { tempos, ramps };
}
function baseline(notes, tempos, shift) {
    const turns = notes.slice(1).map((n, i) => ({ tick: (notes[i].to + n.from) / 2 + shift, step: n.key - notes[i].key }));
    let first = 0, sum = notes[0]?.key ?? 0, last = -Infinity;
    const ms = (from, to) => (0, timing_1.msBetween)(tempos, Math.max(0, from), Math.max(0, to));
    return tick => {
        const at = tick + shift;
        if (at < last) {
            first = 0;
            sum = notes[0].key;
        }
        last = at;
        while (first < turns.length && at > turns[first].tick && ms(turns[first].tick, at) >= 60)
            sum += turns[first++].step;
        let v = sum;
        for (let i = first; i < turns.length; i++) {
            const x = at >= turns[i].tick ? ms(turns[i].tick, at) / 60 : -ms(at, turns[i].tick) / 60;
            if (x <= -1)
                break;
            v += turns[i].step * (1 + Math.sin(Math.PI * x / 2)) / 2;
        }
        return v;
    };
}
function anchors(points, end, put) {
    const n = points.length, h = points.slice(1).map((p, i) => p[0] - points[i][0]), m = points.slice(1).map((p, i) => (p[1] - points[i][1]) / h[i]);
    const slope = points.map((_, i) => i && i < n - 1 && m[i - 1] * m[i] > 0 ? 2 * m[i - 1] * m[i] / (m[i - 1] + m[i]) : 0);
    if (n > 1) {
        const first = n > 2 ? slope[1] : 0, last = n > 2 ? slope[n - 2] : 0;
        slope[0] = m[0] - first / 2;
        slope[n - 1] = m[n - 2] - last / 2;
    }
    if (n === 1)
        put(Math.round(points[0][0]), points[0][1]);
    for (let i = 0; i < n - 1; i++)
        for (let t = Math.max(0, Math.ceil(points[i][0])); t < end && t <= points[i + 1][0]; t++) {
            const s = (t - points[i][0]) / h[i], r = 1 - s;
            put(t, points[i][1] * (1 + 2 * s) * r * r + slope[i] * h[i] * s * r * r + points[i + 1][1] * s * s * (3 - 2 * s) + slope[i + 1] * h[i] * s * s * (s - 1));
        }
}
const LOWEST = 24, STEEP = 0.5;
function voiced(line) {
    for (let i = 0; i < line.length; i++) {
        if (!(line[i] < LOWEST))
            continue;
        let from = i, to = i;
        while (from > 0 && line[from - 1] - line[from] > STEEP)
            from--;
        while (to + 1 < line.length && (line[to + 1] < LOWEST || line[to + 1] - line[to] > STEEP))
            to++;
        const left = from > 0 ? line[from - 1] : NaN, right = to + 1 < line.length ? line[to + 1] : NaN, a = left === left ? left : right, b = right === right ? right : left;
        for (let k = from; k <= to; k++)
            line[k] = a + (b - a) * (k - from + 1) / (to - from + 2);
        i = to;
    }
}
const numbers = (v) => v instanceof Float64Array ? v : maybe(v).map(x => typeof x === 'number' ? x : NaN);
function drawn(clip, notes, tempos, budget) {
    const end = notes.reduce((n, x) => Math.max(n, x.to), 0) + 1;
    if (!clip.pitch.length)
        return null;
    if (end > LONGEST || (budget.left -= end) < 0)
        throw new report_1.FlowError('file.tooComplex');
    const line = new Float64Array(end).fill(NaN), put = (t, v) => { if (t >= 0 && t < end && Number.isFinite(v))
        line[t] = v; };
    let base = null, any = false;
    for (const c of clip.pitch) {
        const own = c instanceof Float64Array || Array.isArray(c) ? null : (0, json_1.object)(c, BAD);
        if (own && own.type !== 'anchor') {
            const values = numbers(own.values), offset = Math.round(some(own.offset, 0));
            base ??= baseline(notes, tempos, clip.pos);
            for (let i = Math.max(0, -offset); i < values.length && offset + i < end; i++)
                if (Number.isFinite(values[i])) {
                    put(offset + i, base(offset + i) + values[i]);
                    any = true;
                }
            continue;
        }
        const flat = numbers(own ? own.points : c), points = [];
        for (let i = 0; i + 1 < flat.length; i += 2)
            if (Number.isFinite(flat[i]) && Number.isFinite(flat[i + 1]) && flat[i] > (points.at(-1)?.[0] ?? -Infinity) && Math.abs(flat[i]) < LONGEST)
                points.push([flat[i], flat[i + 1]]);
        if (points.length) {
            anchors(points, end, put);
            any = true;
        }
    }
    if (any)
        voiced(line);
    return any ? line : null;
}
function read(bytes, report) {
    const root = load(bytes), points = root.tempos.map(t => ({ tick: some(t.position, 0), bpm: some(t.bpm, 120) })).sort((a, b) => a.tick - b.tick);
    if (points.length > limits_1.LIMITS.tempos || points.some(t => !(t.bpm >= 1 && t.bpm <= 10000) || t.tick < 0))
        throw new report_1.FlowError('tempo.invalid');
    if (!points.length)
        points.push({ tick: 0, bpm: 120 });
    if (points[0].tick)
        points.unshift({ tick: 0, bpm: points[0].bpm });
    const { tempos, ramps } = steps(points), budget = { left: LONGEST * 8 };
    const singing = root.tracks.filter(t => t.type === 'sing'), others = root.tracks.filter(t => t.type !== 'sing' && t.type !== 'empty' && t.clips.length).length;
    if (singing.length > limits_1.LIMITS.tracks)
        throw new report_1.FlowError('limit.tracks', { limit: limits_1.LIMITS.tracks });
    let total = 0, disabled = 0, vibrato = 0, params = false;
    const tracks = singing.map((t) => {
        const own = language(t.language), notes = [];
        for (const clip of t.clips) {
            if (!clip.enabled) {
                disabled += clip.notes.length ? 1 : 0;
                continue;
            }
            if ((total += clip.notes.length) > limits_1.LIMITS.notes)
                throw new report_1.FlowError('limit.notes', { limit: limits_1.LIMITS.notesPerTrack });
            if (clip.adjusted)
                params = true;
            const rows = clip.notes.map(n => ({ n, from: (0, json_1.int)(n.pos, BAD), to: (0, json_1.int)(n.pos, BAD) + (0, json_1.int)(n.dur, BAD), key: (0, json_1.int)(n.pitch, BAD) })).sort((a, b) => a.from - b.from);
            const line = rows.length ? drawn(clip, rows, tempos, budget) : null;
            for (const { n, from: a, to: b, key } of rows) {
                const from = Math.max(a, clip.from), to = Math.min(b, clip.to);
                if (to <= from)
                    continue;
                const raw = (0, text_1.clean)(text(n.lyric)), part = /^(.+)#(\d+)$/.exec(raw), said = language(n.language), note = { tick: clip.pos + from, duration: to - from, key, lyric: raw === '-' ? types_1.EXTEND : part ? part[2] === '1' ? part[1] : '+' : raw, language: said !== own ? said : undefined };
                if (line) {
                    const curve = [];
                    let any = false;
                    for (let tick = Math.ceil(from); tick <= to; tick++) {
                        const v = line[tick < to ? tick : tick - 1];
                        if (v === v)
                            any = true;
                        curve.push({ tick: tick - from, value: v === v ? v - key : 0, shape: 'l' });
                    }
                    if (any)
                        note.pitch = (0, pitch_1.simplify)(curve);
                }
                const v = inner(n.vibrato), swing = some(v.amplitude, 0), hz = some(v.frequency, 0), start = (Math.max(from, a + some(v.startPos, 0)) - from) / (to - from);
                if (swing > 0 && hz > 0 && start < 1) {
                    const attack = some(v.attackLevel, 1), release = some(v.releaseLevel, 1);
                    if (Math.abs(attack - 1) > 1e-6 || Math.abs(release - 1) > 1e-6)
                        vibrato++;
                    note.vibrato = { from: start, to: 1, periodMs: 1000 / hz, depth: swing / 2 * (attack + release) / 2, fadeIn: some(v.attackRatio, 0), fadeOut: some(v.releaseRatio, 0), phase: -some(v.phase, 0) / 2, drift: 0 };
                }
                notes.push(note);
            }
        }
        return { name: (0, text_1.clean)(t.base.name), notes: notes.sort((a, b) => a.tick - b.tick), language: own, singer: (0, text_1.clean)(t.singer, limits_1.LIMITS.name) || undefined, mix: { volumeDb: some(t.base.gain, 0), pan: Math.max(-1, Math.min(1, some(t.base.pan, 0) / PAN)), mute: t.base.mute === true, solo: t.base.solo === true } };
    });
    if (!singing.length)
        throw new report_1.FlowError('project.empty');
    if (ramps)
        report.info('acep.ramp', { count: ramps });
    if (others)
        report.info('acep.others', { count: others });
    if (disabled)
        report.info('acep.disabled', { count: disabled });
    if (vibrato)
        report.info('acep.vibrato', { count: vibrato });
    if (params)
        report.info('acep.unread');
    if (!tracks.some(t => t.notes.some(n => n.pitch)))
        report.info('techno.automatic', { name: 'ACE Studio' });
    return { name: '', tracks, tempos, meters: root.meters.map(m => ({ bar: (0, json_1.int)(m.barPos, BAD), numerator: (0, json_1.int)(m.numerator, BAD), denominator: (0, json_1.int)(m.denominator, BAD) })) };
}
exports.acep = {
    id: 'acep', extensions: ['acep'], mime: 'application/octet-stream', keeps: { tempo: true, meter: true },
    importer: { detect: (b, head) => isPack(b, 2) || isPack(b, 3) || (/^\s*\{/.test(head) && head.includes('"compressMethod"')), read },
};
},
"src/core/cbor.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.readCbor = readCbor;
const report_1 = require("src/core/report.ts");
const limits_1 = require("src/core/limits.ts");
const text_1 = require("src/core/text.ts");
const FLOAT64_LE = 86;
function readCbor(b, code) {
    const view = new DataView(b.buffer, b.byteOffset, b.byteLength), fail = () => { throw new report_1.FlowError(code); }, names = new Map();
    let at = 0, items = 0;
    const take = (n) => { if (at + n > b.length)
        fail(); at += n; return at - n; };
    const text = (from, to) => {
        if (to - from > 32)
            return (0, text_1.tryDecode)(b.subarray(from, to), 'utf-8') ?? fail();
        let key = '';
        for (let i = from; i < to; i++)
            key += String.fromCharCode(b[i]);
        let known = names.get(key);
        if (known === undefined) {
            known = (0, text_1.tryDecode)(b.subarray(from, to), 'utf-8') ?? fail();
            if (names.size < 65536)
                names.set(key, known);
        }
        return known;
    };
    const read = (depth) => {
        if (depth > limits_1.LIMITS.depth || ++items > limits_1.LIMITS.points * 16)
            throw new report_1.FlowError('file.tooComplex');
        const head = b[take(1)], type = head >> 5, info = head & 31, open = info === 31;
        let n = info;
        if (type === 7) {
            if (info === 20 || info === 21)
                return info === 21;
            if (info === 22 || info === 23)
                return null;
            if (info === 25) {
                const v = view.getUint16(take(2)), e = v >> 10 & 31, m = v & 1023, s = v & 0x8000 ? -1 : 1;
                return e === 31 ? (m ? NaN : s * Infinity) : s * (e ? (1 + m / 1024) * 2 ** (e - 15) : m * 2 ** -24);
            }
            if (info === 26)
                return view.getFloat32(take(4));
            if (info === 27)
                return view.getFloat64(take(8));
            return fail();
        }
        if (info === 24)
            n = b[take(1)];
        else if (info === 25)
            n = view.getUint16(take(2));
        else if (info === 26)
            n = view.getUint32(take(4));
        else if (info === 27)
            n = Number(view.getBigUint64(take(8)));
        else if (info > 27 && !(open && type > 1 && type < 6))
            fail();
        const more = () => { if (at >= b.length)
            fail(); if (b[at] === 0xff) {
            at++;
            return false;
        } return true; };
        switch (type) {
            case 0: return n;
            case 1: return -1 - n;
            case 2:
                if (open)
                    fail();
                {
                    const from = take(n);
                    return b.subarray(from, from + n);
                }
            case 3:
                if (open) {
                    let s = '';
                    while (more()) {
                        const part = read(depth + 1);
                        if (typeof part !== 'string')
                            fail();
                        s += part;
                    }
                    return s;
                }
                {
                    const from = take(n);
                    return text(from, from + n);
                }
            case 4: {
                const list = [];
                if (open)
                    while (more())
                        list.push(read(depth + 1));
                else
                    for (let i = 0; i < n; i++)
                        list.push(read(depth + 1));
                return list;
            }
            case 5: {
                const map = Object.create(null), put = () => { const k = read(depth + 1); map[String(k)] = read(depth + 1); };
                if (open)
                    while (more())
                        put();
                else
                    for (let i = 0; i < n; i++)
                        put();
                return map;
            }
            default: {
                const v = read(depth + 1);
                if (n !== FLOAT64_LE)
                    return v;
                if (!(v instanceof Uint8Array) || v.length % 8)
                    return fail();
                return new Float64Array(v.slice().buffer);
            }
        }
    };
    return read(0);
}
},
"src/core/zstd.ts"(exports, require) {
Object.defineProperty(exports, "__esModule", { value: true });
exports.unzstd = unzstd;
const report_1 = require("src/core/report.ts");
const MAGIC = 0xfd2fb528, BLOCK = 131072;
const fail = () => { throw new report_1.FlowError('zip.broken'); };
const high = (v) => 31 - Math.clz32(v);
function bitsAt(b, from, at, n) {
    if (at < 0)
        return at + n <= 0 ? 0 : bitsAt(b, from, 0, at + n) << -at;
    const i = from + (at >> 3);
    return ((b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> (at & 7)) & ((1 << n) - 1);
}
class Backward {
    b;
    from;
    left;
    constructor(b, from, to) {
        this.b = b;
        this.from = from;
        if (to <= from || !b[to - 1])
            fail();
        this.left = (to - from - 1) * 8 + high(b[to - 1]);
    }
    take(n) {
        if (n > 24) {
            const top = this.take(n - 16);
            return top * 65536 + this.take(16);
        }
        this.left -= n;
        return n ? bitsAt(this.b, this.from, this.left, n) : 0;
    }
}
function fseTable(norm, log) {
    const size = 1 << log, symbol = new Uint8Array(size), bits = new Uint8Array(size), next = new Uint16Array(size), count = [];
    let top = size, pos = 0;
    norm.forEach((p, s) => { if (p < 0)
        symbol[--top] = s; count[s] = Math.abs(p); });
    norm.forEach((p, s) => { for (let i = 0; i < p; i++) {
        symbol[pos] = s;
        do
            pos = (pos + (size >> 1) + (size >> 3) + 3) & (size - 1);
        while (pos >= top);
    } });
    for (let i = 0; i < size; i++) {
        const n = count[symbol[i]]++;
        bits[i] = log - high(n);
        next[i] = (n << bits[i]) - size;
    }
    return { log, symbol, bits, next };
}
function readFse(b, from, to, maxLog, maxSymbol) {
    const log = (b[from] & 15) + 5, norm = [];
    if (from >= to || log > maxLog)
        fail();
    let at = 4, left = 1 << log;
    while (left > 0) {
        if (norm.length > maxSymbol || from + (at >> 3) >= to)
            fail();
        const n = high(left + 1) + 1, low = (1 << (n - 1)) - 1, edge = (1 << n) - 1 - (left + 1);
        let v = bitsAt(b, from, at, n);
        at += n;
        if ((v & low) < edge) {
            at--;
            v &= low;
        }
        else if (v > low)
            v -= edge;
        const p = v - 1;
        left -= Math.abs(p);
        norm.push(p);
        if (!p)
            for (let again = 3; again === 3;) {
                again = bitsAt(b, from, at, 2);
                at += 2;
                for (let i = 0; i < again; i++)
                    norm.push(0);
                if (norm.length > maxSymbol + 1)
                    fail();
            }
    }
    const end = from + ((at + 7) >> 3);
    if (left || end > to || norm.length > maxSymbol + 1)
        fail();
    return { table: fseTable(norm, log), end };
}
function readHuffman(b, from, to) {
    const head = b[from], weights = [];
    let end = from + 1;
    if (from >= to)
        fail();
    if (head >= 128) {
        const n = head - 127;
        end += (n + 1) >> 1;
        for (let i = 0; i < n; i++) {
            const v = b[from + 1 + (i >> 1)];
            weights.push(i & 1 ? v & 15 : v >> 4);
        }
    }
    else {
        end += head;
        if (end > to)
            fail();
        const { table: t, end: data } = readFse(b, from + 1, end, 6, 255), r = new Backward(b, data, end);
        const state = [r.take(t.log), r.take(t.log)];
        for (let k = 0;; k ^= 1) {
            weights.push(t.symbol[state[k]]);
            if (weights.length > 254)
                fail();
            const n = t.bits[state[k]];
            if (r.left < n) {
                weights.push(t.symbol[state[k ^ 1]]);
                break;
            }
            state[k] = t.next[state[k]] + r.take(n);
        }
    }
    if (end > to)
        fail();
    const sum = weights.reduce((n, w) => n + (w ? 1 << (w - 1) : 0), 0);
    if (!sum)
        fail();
    const log = high(sum) + 1, rest = (1 << log) - sum;
    if (log > 11 || rest & (rest - 1) || weights.some(w => w > log))
        fail();
    weights.push(high(rest) + 1);
    const symbol = new Uint8Array(1 << log), bits = new Uint8Array(1 << log);
    let at = 0;
    for (let w = 1; w <= log; w++)
        weights.forEach((x, s) => { if (x === w) {
            const n = 1 << (w - 1);
            symbol.fill(s, at, at + n);
            bits.fill(log + 1 - w, at, at + n);
            at += n;
        } });
    return { table: { log, symbol, bits }, end };
}
function decodeHuffman(b, from, to, t, out, at, size) {
    const r = new Backward(b, from, to);
    let left = r.left;
    for (const end = at + size; at < end; at++) {
        const i = bitsAt(b, from, left - t.log, t.log);
        left -= t.bits[i];
        out[at] = t.symbol[i];
    }
    if (left)
        fail();
}
const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
const LL_BASE = [...range(0, 16), 16, 18, 20, 22, 24, 28, 32, 40, 48, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536];
const LL_BITS = [...Array(16).fill(0), 1, 1, 1, 1, 2, 2, 3, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const ML_BASE = [...range(3, 35), 35, 37, 39, 41, 43, 47, 51, 59, 67, 83, 99, 131, 259, 515, 1027, 2051, 4099, 8195, 16387, 32771, 65539];
const ML_BITS = [...Array(32).fill(0), 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const LL_TABLE = fseTable([4, 3, ...Array(11).fill(2), 1, 1, 1, ...Array(9).fill(2), 3, 2, 1, 1, 1, 1, 1, -1, -1, -1, -1], 6);
const ML_TABLE = fseTable([1, 4, 3, ...Array(6).fill(2), ...Array(37).fill(1), ...Array(7).fill(-1)], 6);
const OF_TABLE = fseTable([...Array(6).fill(1), 2, 2, 2, ...Array(15).fill(1), ...Array(5).fill(-1)], 5);
function unzstd(b, limit) {
    let out = new Uint8Array(0), size = 0, p = 0;
    const room = (more) => {
        if (size + more > limit)
            throw new report_1.FlowError('file.tooComplex');
        if (size + more > out.length) {
            const next = new Uint8Array(Math.min(limit, Math.max(out.length * 2, size + more)));
            next.set(out.subarray(0, size));
            out = next;
        }
    };
    const u32 = (at) => (b[at] | b[at + 1] << 8 | b[at + 2] << 16 | b[at + 3] << 24) >>> 0;
    if (b.length < 6)
        fail();
    while (p < b.length) {
        if (p + 6 > b.length)
            fail();
        const magic = u32(p);
        if (magic >>> 4 === 0x184d2a5) {
            p += 8 + u32(p + 4);
            continue;
        }
        if (magic !== MAGIC)
            fail();
        const flags = b[p + 4], single = flags >> 5 & 1, dictionary = [0, 1, 2, 4][flags & 3], known = [single, 2, 4, 8][flags >> 6];
        if (flags & 8 || dictionary)
            fail();
        p += single ? 5 : 6;
        if (known) {
            let n = 0;
            for (let i = known - 1; i >= 0; i--)
                n = n * 256 + b[p + i];
            if (known === 2)
                n += 256;
            if (!(n <= limit))
                throw new report_1.FlowError('file.tooComplex');
            if (size + n > out.length) {
                const more = n;
                room(more);
            }
            p += known;
        }
        const start = size, repeat = [1, 4, 8];
        let huffman = null, tables = [null, null, null], last = false;
        while (!last) {
            if (p + 3 > b.length)
                fail();
            const head = b[p] | b[p + 1] << 8 | b[p + 2] << 16, type = head >> 1 & 3, length = head >> 3;
            last = !!(head & 1);
            p += 3;
            if (type === 3 || length > BLOCK || p + (type === 1 ? 1 : length) > b.length)
                fail();
            if (type === 0) {
                room(length);
                out.set(b.subarray(p, p + length), size);
                size += length;
                p += length;
                continue;
            }
            if (type === 1) {
                room(length);
                out.fill(b[p], size, size + length);
                size += length;
                p++;
                continue;
            }
            const end = p + length;
            const h = b[p], kind = h & 3, form = h >> 2 & 3;
            let count = 0, packed = 0, streams = 1, literals;
            if (kind < 2) {
                if (form === 1) {
                    count = (h | b[p + 1] << 8) >> 4;
                    p += 2;
                }
                else if (form === 3) {
                    count = (h | b[p + 1] << 8 | b[p + 2] << 16) >> 4;
                    p += 3;
                }
                else {
                    count = h >> 3;
                    p++;
                }
                if (count > BLOCK || p + (kind ? 1 : count) > end)
                    fail();
                literals = kind ? new Uint8Array(count).fill(b[p]) : b.subarray(p, p + count);
                p += kind ? 1 : count;
            }
            else {
                const n = [10, 10, 14, 18][form], header = [3, 3, 4, 5][form];
                count = bitsAt(b, p, 4, n);
                packed = bitsAt(b, p, 4 + n, n);
                streams = form ? 4 : 1;
                p += header;
                const stop = p + packed;
                if (count > BLOCK || stop > end)
                    fail();
                if (kind === 2) {
                    const r = readHuffman(b, p, stop);
                    huffman = r.table;
                    p = r.end;
                }
                if (!huffman)
                    fail();
                literals = new Uint8Array(count);
                if (streams === 1)
                    decodeHuffman(b, p, stop, huffman, literals, 0, count);
                else {
                    const sizes = [0, 2, 4].map(i => b[p + i] | b[p + i + 1] << 8), part = (count + 3) >> 2;
                    let from = p + 6;
                    if (from + sizes[0] + sizes[1] + sizes[2] >= stop || part * 3 > count)
                        fail();
                    for (let i = 0; i < 4; i++) {
                        const to = i < 3 ? from + sizes[i] : stop;
                        decodeHuffman(b, from, to, huffman, literals, part * i, i < 3 ? part : count - part * 3);
                        from = to;
                    }
                }
                p = stop;
            }
            if (p >= end)
                fail();
            let n = b[p++];
            if (n >= 128) {
                if (n < 255)
                    n = (n - 128 << 8) + b[p++];
                else {
                    n = b[p] + (b[p + 1] << 8) + 0x7f00;
                    p += 2;
                }
            }
            let used = 0;
            if (n) {
                const modes = b[p++];
                if (modes & 3)
                    fail();
                tables = tables.map((old, i) => {
                    const mode = modes >> (6 - i * 2) & 3, top = [35, 31, 52][i];
                    if (mode === 0)
                        return [LL_TABLE, OF_TABLE, ML_TABLE][i];
                    if (mode === 1) {
                        const s = b[p++];
                        if (s > top)
                            fail();
                        return { log: 0, symbol: Uint8Array.of(s), bits: new Uint8Array(1), next: new Uint16Array(1) };
                    }
                    if (mode === 2) {
                        const r = readFse(b, p, end, [9, 8, 9][i], top);
                        p = r.end;
                        return r.table;
                    }
                    return old ?? fail();
                });
                const [ll, of, ml] = tables, r = new Backward(b, p, end);
                let a = r.take(ll.log), c = r.take(of.log), m = r.take(ml.log);
                for (let i = 0; i < n; i++) {
                    const far = of.symbol[c], lc = ll.symbol[a], mc = ml.symbol[m], value = 2 ** far + r.take(far), match = ML_BASE[mc] + r.take(ML_BITS[mc]), lit = LL_BASE[lc] + r.take(LL_BITS[lc]);
                    let offset;
                    if (value > 3) {
                        offset = value - 3;
                        repeat[2] = repeat[1];
                        repeat[1] = repeat[0];
                        repeat[0] = offset;
                    }
                    else {
                        const k = value - (lit ? 1 : 0);
                        offset = k < 3 ? repeat[k] : repeat[0] - 1;
                        if (k) {
                            if (k > 1)
                                repeat[2] = repeat[1];
                            repeat[1] = repeat[0];
                            repeat[0] = offset;
                        }
                    }
                    if (i + 1 < n) {
                        a = ll.next[a] + r.take(ll.bits[a]);
                        m = ml.next[m] + r.take(ml.bits[m]);
                        c = of.next[c] + r.take(of.bits[c]);
                    }
                    if (r.left < 0 || used + lit > count)
                        fail();
                    room(lit + match);
                    for (let k = 0; k < lit; k++)
                        out[size++] = literals[used++];
                    if (offset < 1 || offset > size - start)
                        fail();
                    if (offset >= match) {
                        out.copyWithin(size, size - offset, size - offset + match);
                        size += match;
                    }
                    else
                        for (let k = 0; k < match; k++, size++)
                            out[size] = out[size - offset];
                }
                if (r.left)
                    fail();
            }
            room(count - used);
            out.set(literals.subarray(used), size);
            size += count - used;
            p = end;
        }
        if (flags & 4)
            p += 4;
    }
    return out.subarray(0, size);
}
}
};
const loaded = {};
const require = id => { if (!loaded[id]) { loaded[id] = {}; modules[id](loaded[id], require); } return loaded[id]; };
require("src/worker.ts");
};
