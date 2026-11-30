#!/usr/bin/env node
// Copy the canonical course-ads component into a site's config folder, filling in the site's utm_source,
// topic and course links from sites.json. Re-runnable (overwrites its own output only).
//
//   node sync-course-ads.mjs --site rfm --out <site>/pkgdown --kind pkgdown
//       writes pkgdown/extra.css block, pkgdown/templates/{before-body,footer,content-*}.html, pkgdown/assets/course-ads/*.webp
//   node sync-course-ads.mjs --site blog --out <site>/_includes/course-ads --kind quarto --img <site>/img
//       writes course-ads.css + bar/nav-button/card/footer/side/before/after.html, copies course-ads-*.webp into --img
//
// Course block = a dark code card: big headline, a mini lesson editor with the actual output of make-ad-output.R, an offer strip.
// The navbar item is added by hand in the site config (the script prints the href to use).
// pkgdown: the template pieces replace before-body.html / footer.html (merge by hand if the site has its own).
// Spec: pm/notes/2026-11-29-course-ads-spec.md
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, r) => x.startsWith('--') ? [...a, [x.slice(2), r[i + 1]?.startsWith('--') || r[i + 1] === undefined ? true : r[i + 1]]] : a, []));
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8'));
const site = args.site, out = args.out, kind = args.kind || 'quarto';
const s = cfg.sites[site];
const utm = (medium) => `${cfg.base}/?utm_source=${site}&amp;utm_medium=${medium}&amp;utm_campaign=own-sites`;
const courseUrl = (slug) => `${cfg.base}/${slug}?utm_source=${site}&amp;utm_medium=card&amp;utm_campaign=own-sites`;
const items = [
  ...s.courses.map((c) => `<li><a href="${courseUrl(c)}">${cfg.courses[c].title}</a></li>`),
  ...(s.soon || []).map((c) => `<li>${cfg.courses[c].title} (launching ${cfg.courses[c].launch})</li>`),
].join('\n');
const imgDir = path.join(here, 'img');
const imgBase = kind === 'pkgdown' ? '{{#site}}{{root}}{{/site}}course-ads/' : '/img/';
const side = { ...cfg.copy.side, ...(s.side || {}) }, hero = { ...cfg.copy.hero, ...(s.hero || {}) };
const adOut = JSON.parse(fs.readFileSync(path.join(here, 'ad-output.json'), 'utf8'))[s.snippet || cfg.copy.snippet];
const esc = (x) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
// minimal R highlighter in the lesson editor's palette: comments, strings, numbers, <- and operators
const tok = (line) => /^\s*#/.test(line) ? `<span class="t-c">${esc(line)}</span>` : esc(line).replace(/(&quot;|")([^"]*)(&quot;|")|(&lt;-|\|&gt;)|(\d+)|([A-Za-z_.][A-Za-z0-9_.]*)(?=\()|(\$)/g, (m, q1, s1, q3, op, num, fn, dl) => dl ? '<span class="t-dl"></span>' : s1 !== undefined ? `<span class="t-s">"${s1}"</span>` : op ? `<span class="t-o">${op}</span>` : num ? `<span class="t-n">${num}</span>` : `<span class="t-f">${fn}</span>`);
const codeHtml = adOut.code.map(tok).join(String.fromCharCode(10));
const codeWideHtml = (adOut.codeWide || adOut.code).map(tok).join(String.fromCharCode(10));
// table-style output: a muted column-header row, then label | value rows (rfm); `outLines` = R's own printed lines, verbatim (generic)
const tableHtml = (cols, rows) => [`<div class="rsa-orow rsa-otr rsa-othead"><span class="rsa-olab">${esc(cols[0])}</span><span class="rsa-oval">${esc(cols[1])}</span></div>`, ...rows.map((r) => `<div class="rsa-orow rsa-otr"><span class="rsa-olab">${esc(String(r.label))}</span><span class="rsa-oval">${esc(r.text)}</span></div>`)].join(String.fromCharCode(10));
const labStyle = (rows) => `--lab:${Math.max(7.4, Math.ceil(Math.max(...rows.map((r) => String(r.label).length)) * 0.62 + 0.8))}em`;
const rowsW = adOut.rowsWide || adOut.rows;
const preHtml = (lines) => `<pre class="rsa-outpre">${lines.map(esc).join(String.fromCharCode(10))}</pre>`;
const outRows = adOut.outLines ? preHtml(adOut.outLines) : tableHtml(adOut.table, adOut.rows), outRowsWide = adOut.outLines ? preHtml(adOut.outLines) : tableHtml(adOut.table, rowsW);
const headHtml = (h) => (h ? `<div class="rsa-ohead">${esc(h)}</div>` : '');
const altOut = adOut.rows.map((r) => `${r.label} ${r.text}`).join(', ');
const fill = (t, cls = '') => t.replaceAll('__SITE__', site).replaceAll('__TOPIC__', s.topic)
  .replaceAll('__SENTENCE__', s.sentence || cfg.defaultSentence).replaceAll('__COURSE_ITEMS__', items)
  .replaceAll('__CLASS__', cls).replaceAll('__IMG__', imgBase)
  .replaceAll('__HEADLINE__', side.h).replaceAll('__SUPPORT__', side.p).replaceAll('__HERO_HEADLINE__', hero.h)
  .replaceAll('__FILE_WIDE__', esc(adOut.fileWide || adOut.file)).replaceAll('__FILE__', esc(adOut.file).replaceAll('$', '<span class="t-dl"></span>')).replaceAll('__CODE_WIDE__', codeWideHtml).replaceAll('__CODE__', codeHtml).replaceAll('__OUT_ROWS_WIDE__', outRowsWide).replaceAll('__OUT_ROWS__', outRows).replaceAll('__OUT_STYLE_WIDE__', labStyle(rowsW)).replaceAll('__OUT_STYLE__', labStyle(adOut.rows)).replaceAll('__OUT_HEAD_WIDE__', headHtml(adOut.headWide)).replaceAll('__OUT_HEAD__', headHtml(adOut.head)).replaceAll('__ALT__', esc(altOut))
  .replaceAll('__BARCLASS__', '').replaceAll('rsa-course-bar ', 'rsa-course-bar');
const block = (cls) => fill(fs.readFileSync(path.join(here, 'block.html'), 'utf8'), cls);
const footerBlock = block(`rsa-course-footer`), sideBlock = block(`rsa-course-footer rsa-course-side`);
const copyImgs = (dest) => { fs.mkdirSync(dest, { recursive: true }); for (const f of fs.readdirSync(imgDir)) fs.copyFileSync(path.join(imgDir, f), path.join(dest, f)); };
fs.mkdirSync(out, { recursive: true });
const css = fs.readFileSync(path.join(here, 'course-ads.css'), 'utf8');
const navUrl = utm('nav').replaceAll('&amp;', '&');
if (kind !== 'pkgdown')
  for (const f of ['bar.html', 'nav-button.html', 'card.html'])
    fs.writeFileSync(path.join(out, f), fill(fs.readFileSync(path.join(here, f), 'utf8')));
if (kind === 'pkgdown') {
  // CSS: pkgdown/extra.css is linked on every page; keep our block between markers.
  const target = path.join(out, 'extra.css'); const A = '/* rsa-course-ads:start */', B = '/* rsa-course-ads:end */';
  let cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  { const a = cur.indexOf(A), b = cur.indexOf(B); if (a >= 0 && b > a) cur = cur.slice(0, a) + cur.slice(b + B.length).trimStart(); }
  fs.writeFileSync(target, `${cur}${cur && !cur.endsWith('\n') ? '\n' : ''}${A}\n${css}${B}\n`);
  copyImgs(path.join(out, 'assets', 'course-ads'));
  // Template pieces: bar before the navbar; card + footer block inside <footer>.
  const tpl = path.join(out, 'templates'); fs.mkdirSync(tpl, { recursive: true });
  fs.writeFileSync(path.join(tpl, 'before-body.html'), `{{#includes}}{{{before_body}}}{{/includes}}\n` + fill(fs.readFileSync(path.join(here, 'bar.html'), 'utf8')));
  const dollar = (x) => x.replaceAll('$', '&#36;'); // article pages compile these files as pandoc templates, where $ starts a variable
  fs.writeFileSync(path.join(tpl, 'footer.html'), dollar(fill(fs.readFileSync(path.join(here, 'card.html'), 'utf8'))) +
    `{{#footer}}\n<div class="pkgdown-footer-left">\n  {{#left}}{{{.}}}{{/left}}\n</div>\n\n<div class="pkgdown-footer-right">\n  {{#right}}{{{.}}}{{/right}}\n</div>\n{{/footer}}\n` + dollar(footerBlock));
  // Sidebar block (2026-11-29 change): copy pkgdown's own content templates and add the block at the end of their
  // <aside>. Pages without an aside keep the footer block (CSS hides the footer block when a sidebar block exists).
  const base = execFileSync('Rscript', ['-e', 'cat(system.file("BS5/templates", package = "pkgdown"))']).toString().trim();
  for (const t of ['content-home', 'content-article', 'content-reference-index', 'content-reference-topic']) {
    const src = fs.readFileSync(path.join(base, `${t}.html`), 'utf8');
    const i = src.lastIndexOf('</aside>');
    if (i < 0) throw new Error(`no <aside> in pkgdown template ${t}`);
    fs.writeFileSync(path.join(tpl, `${t}.html`), src.slice(0, i) + dollar(sideBlock) + src.slice(i));
  }
} else {
  fs.writeFileSync(path.join(out, 'course-ads.css'), css);
  if (args.img && args.img !== true) copyImgs(args.img); else console.warn('warning: no --img dir given, images were not copied (the block links /img/course-ads-*.webp)');
  // Quarto's include-before/after-body land INSIDE <main>, and Quarto builds RSS items from <main> but strips every
  // <nav>: wrapping the bar, card and footer block in <nav> keeps the ads out of feed items (verified by grep).
  // (`website: announcement` was tried and rejected: it sits inside the fixed header, so it would behave as sticky.)
  fs.writeFileSync(path.join(out, 'before.html'), '<nav class="rsa-course-nav column-screen" aria-label="Free courses">\n' + fill(fs.readFileSync(path.join(here, 'bar.html'), 'utf8')) + '</nav>\n');
  // Sidebar block for Quarto: used as `margin-footer` (inside the sticky margin sidebar, under the TOC; outside <main>, so never in RSS).
  fs.writeFileSync(path.join(out, 'side.html'), sideBlock);
  fs.writeFileSync(path.join(out, 'footer.html'), footerBlock);
  fs.writeFileSync(path.join(out, 'after.html'), '<nav class="rsa-course-wrap" aria-label="Free courses">\n' + fill(fs.readFileSync(path.join(here, 'card.html'), 'utf8')) + footerBlock + '</nav>\n');
}
console.log(`course-ads synced for ${site} -> ${out} (${kind}). Navbar item: text "Courses", href ${navUrl}`);
