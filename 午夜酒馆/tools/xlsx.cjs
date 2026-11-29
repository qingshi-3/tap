'use strict';
// 零依赖的最小 xlsx 读写（只用 Node 自带 zlib）。
// 读：兼容 Excel / WPS / Numbers 保存的文件（共享字符串、内联字符串、富文本、数字、布尔）。
// 写：多工作表、表头样式、列宽、冻结首行、自动筛选、下拉校验、自动换行。
const zlib = require('zlib');

// ---------------------------------------------------------------- zip
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipWrite(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, 'utf8');
    const comp = zlib.deflateRawSync(data);
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, name, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(0, 38); ch.writeUInt32LE(offset, 42);
    centrals.push(ch, name);
    offset += lh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

function zipRead(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('不是有效的 xlsx（找不到 zip 目录）');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const loff = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(loff + 26);
    const lxlen = buf.readUInt16LE(loff + 28);
    const start = loff + 30 + lnlen + lxlen;
    const raw = buf.slice(start, start + csize);
    out[name] = method === 8 ? zlib.inflateRawSync(raw) : raw;
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

// ---------------------------------------------------------------- xml helpers
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => String(s)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
  .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&amp;/g, '&');

function colName(i) {
  let s = '';
  i += 1;
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
}
function colIndex(ref) {
  const m = /^([A-Z]+)/.exec(ref);
  let n = 0;
  for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

// ---------------------------------------------------------------- read
function textOf(xml) {
  // <t>..</t> 可能多段（富文本 <r><t>）
  const parts = [];
  const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g;
  let m;
  while ((m = re.exec(xml))) parts.push(m[1] ? unesc(m[1]) : '');
  return parts.join('');
}

function readWorkbook(buf) {
  const files = zipRead(buf);
  const get = (n) => (files[n] ? files[n].toString('utf8') : '');
  const shared = [];
  const sst = get('xl/sharedStrings.xml');
  if (sst) {
    const re = /<si>([\s\S]*?)<\/si>/g;
    let m;
    while ((m = re.exec(sst))) shared.push(textOf(m[1]));
  }
  const wb = get('xl/workbook.xml');
  const rels = get('xl/_rels/workbook.xml.rels');
  const relMap = {};
  rels.replace(/<Relationship\b([^>]*)\/?>/g, (all, attrs) => {
    const id = /Id="([^"]+)"/.exec(attrs);
    const tg = /Target="([^"]+)"/.exec(attrs);
    if (id && tg) relMap[id[1]] = tg[1];
    return all;
  });
  const sheets = {};
  const order = [];
  wb.replace(/<sheet\b([^>]*)\/>/g, (all, attrs) => {
    const name = unesc((/name="([^"]+)"/.exec(attrs) || [])[1] || '');
    const rid = (/r:id="([^"]+)"/.exec(attrs) || /\bid="([^"]+)"/.exec(attrs) || [])[1];
    let target = relMap[rid] || '';
    target = target.replace(/^\/?xl\//, '').replace(/^\//, '');
    const xml = get('xl/' + target);
    sheets[name] = parseSheet(xml, shared);
    order.push(name);
    return all;
  });
  return { sheets, order };
}

function parseSheet(xml, shared) {
  const rows = [];
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g;
  let rm;
  let autoR = 0;
  while ((rm = rowRe.exec(xml))) {
    const attrs = rm[1] || rm[3] || '';
    const rAttr = /\br="(\d+)"/.exec(attrs);
    const r = rAttr ? Number(rAttr[1]) - 1 : autoR;
    autoR = r + 1;
    const row = [];
    const body = rm[2] || '';
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    let autoC = 0;
    while ((cm = cellRe.exec(body))) {
      const ca = cm[1];
      const ref = /\br="([A-Z]+\d+)"/.exec(ca);
      const c = ref ? colIndex(ref[1]) : autoC;
      autoC = c + 1;
      const t = (/\bt="([^"]+)"/.exec(ca) || [])[1] || 'n';
      const inner = cm[2] || '';
      let v = '';
      const vm = /<v>([\s\S]*?)<\/v>/.exec(inner);
      if (t === 's') v = vm ? shared[Number(vm[1])] || '' : '';
      else if (t === 'inlineStr') v = textOf(inner);
      else if (t === 'b') v = vm ? vm[1] === '1' : '';
      else if (t === 'str' || t === 'e') v = vm ? unesc(vm[1]) : '';
      else v = vm ? Number(vm[1]) : '';
      row[c] = v;
    }
    rows[r] = row;
  }
  for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
  return rows;
}

// ---------------------------------------------------------------- write
// sheet = { name, rows: [[...]], widths: [..], freeze: true, filter: true, validations: [{col, list:[...]}], groupFill: [{from,to,style}] }
const STYLES = {
  normal: 0, header: 1, wrap: 2, headerAlt: 3, mono: 4, title: 5, dim: 6
};

function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5">
<font><sz val="11"/><name val="Microsoft YaHei"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font>
<font><sz val="10"/><name val="Consolas"/></font>
<font><b/><sz val="13"/><name val="Microsoft YaHei"/></font>
<font><sz val="10"/><color rgb="FF808080"/><name val="Microsoft YaHei"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF2F3B52"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF6B4E16"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFD0D0D0"/></left><right style="thin"><color rgb="FFD0D0D0"/></right><top style="thin"><color rgb="FFD0D0D0"/></top><bottom style="thin"><color rgb="FFD0D0D0"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function sheetXml(sh) {
  const rows = sh.rows || [];
  const ncols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const parts = [];
  parts.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
  parts.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">');
  parts.push('<sheetViews><sheetView workbookViewId="0"' + (sh.freeze ? '' : ' tabSelected="0"') + '>');
  if (sh.freeze) {
    const fc = sh.freezeCols || 0;
    const tl = colName(fc) + '2';
    parts.push(`<pane ${fc ? `xSplit="${fc}" ` : ''}ySplit="1" topLeftCell="${tl}" activePane="${fc ? 'bottomRight' : 'bottomLeft'}" state="frozen"/>`);
  }
  parts.push('</sheetView></sheetViews>');
  parts.push('<sheetFormatPr defaultRowHeight="18"/>');
  if (sh.widths && sh.widths.length) {
    parts.push('<cols>');
    sh.widths.forEach((w, i) => { if (w) parts.push(`<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`); });
    parts.push('</cols>');
  }
  parts.push('<sheetData>');
  rows.forEach((row, r) => {
    const rowStyle = (sh.rowStyles && sh.rowStyles[r]) != null ? sh.rowStyles[r] : null;
    const ht = r === 0 && sh.headerHeight ? ` ht="${sh.headerHeight}" customHeight="1"` : '';
    parts.push(`<row r="${r + 1}"${ht}>`);
    for (let c = 0; c < ncols; c++) {
      const v = row[c];
      let s = rowStyle != null ? rowStyle : (r === 0 && sh.header !== false ? STYLES.header : (sh.colStyles && sh.colStyles[c]) || 0);
      if (r === 0 && sh.header !== false && sh.headerAltCols && sh.headerAltCols.has(c)) s = STYLES.headerAlt;
      const ref = colName(c) + (r + 1);
      if (v === undefined || v === null || v === '') { parts.push(`<c r="${ref}" s="${s}"/>`); continue; }
      if (typeof v === 'number' && isFinite(v)) parts.push(`<c r="${ref}" s="${s}"><v>${v}</v></c>`);
      else if (typeof v === 'boolean') parts.push(`<c r="${ref}" s="${s}" t="b"><v>${v ? 1 : 0}</v></c>`);
      else parts.push(`<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`);
    }
    parts.push('</row>');
  });
  parts.push('</sheetData>');
  if (sh.filter && rows.length > 1) parts.push(`<autoFilter ref="A1:${colName(ncols - 1)}${rows.length}"/>`);
  const vals = (sh.validations || []).filter((v) => v.list && v.list.length);
  if (vals.length) {
    parts.push(`<dataValidations count="${vals.length}">`);
    for (const v of vals) {
      const sqref = `${colName(v.col)}2:${colName(v.col)}${Math.max(rows.length + 200, 500)}`;
      const formula = v.range ? v.range : `"${v.list.join(',')}"`;
      parts.push(`<dataValidation type="list" allowBlank="1" showErrorMessage="${v.strict ? 1 : 0}" errorStyle="warning" sqref="${sqref}"><formula1>${esc(formula)}</formula1></dataValidation>`);
    }
    parts.push('</dataValidations>');
  }
  parts.push('</worksheet>');
  return parts.join('');
}

function writeWorkbook(sheets) {
  const files = [];
  files.push({ name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
</Types>` });
  files.push({ name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>` });
  files.push({ name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>` });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>` });
  files.push({ name: 'xl/styles.xml', data: stylesXml() });
  sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) }));
  return zipWrite(files);
}

module.exports = { readWorkbook, writeWorkbook, STYLES, colName };
