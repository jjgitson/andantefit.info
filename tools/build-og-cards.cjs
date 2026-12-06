#!/usr/bin/env node
/*
 * Share images (og:image) for case studies that have none.
 *
 * A link shared to KakaoTalk, LinkedIn or Slack shows og:image as its preview.
 * Articles without one got a bare text card or the site logo, and several
 * pointed og:image at a relative path, which most scrapers ignore. This
 * renders a 1200x630 card per article (field label, headline, date) to
 * <locale>/assets/og/<article>.png and points og:image / twitter:image at it
 * with an absolute URL.
 *
 * Only articles whose og:image is missing, relative, or the logo are touched;
 * an article with its own cover image keeps it. Re-running regenerates the
 * cards it made before (so a changed headline updates its card).
 *
 *     NOTO_KR_DIR=<node_modules>/@fontsource/noto-sans-kr/files \
 *       node tools/build-og-cards.cjs ko
 *
 * Install the font with `npm i @fontsource/noto-sans-kr`; without it the
 * system CJK font is used.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://andantefit.info';
const LOCALES = { ko: 'ko/case-studies' };  // add others here when needed
const NAME_RE = /^\d{4}-\d{2}-\d{2}-.+\.html$/;
const OG_RE = /<meta\b[^>]*(?:property="og:image"[^>]*content="([^"]*)"|content="([^"]*)"[^>]*property="og:image")[^>]*>/;

function decode(s) {
  return s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—')
    .replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/\s+/g, ' ').trim();
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fontCss() {
  const dir = process.env.NOTO_KR_DIR;
  if (!dir) return '';
  const face = (fam, sub, w) => {
    const f = path.join(dir, `noto-sans-kr-${sub}-${w}-normal.woff2`);
    return fs.existsSync(f) ? `@font-face{font-family:${fam};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')})}` : '';
  };
  return ['500', '700', '800'].map((w) => face('NKRL', 'latin', w) + face('NKR', 'korean', w)).join('');
}

function card({ label, title, date }, css) {
  const size = title.length > 46 ? 50 : title.length > 30 ? 58 : 66;
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${css}
  *{margin:0;box-sizing:border-box}
  body{width:1200px;height:630px;font-family:NKRL,NKR,'WenQuanYi Zen Hei',sans-serif;background:#0F4C81;color:#fff;
    display:flex;flex-direction:column;padding:72px 84px 64px;position:relative;overflow:hidden}
  body::after{content:"";position:absolute;right:-160px;top:-160px;width:520px;height:520px;border-radius:50%;
    border:70px solid rgba(24,191,191,.18)}
  .label{font-size:26px;font-weight:700;color:#7FE0E0;letter-spacing:.02em;margin-bottom:28px;position:relative;z-index:1}
  h1{font-size:${size}px;font-weight:800;line-height:1.28;letter-spacing:-.02em;word-break:keep-all;max-width:1000px;
    position:relative;z-index:1;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
  .foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;font-size:26px;font-weight:500;
    color:#CFE3F5;border-top:2px solid rgba(255,255,255,.18);padding-top:28px}
  .brand{font-weight:800;color:#fff;font-size:30px;letter-spacing:-.01em}
  </style><body><div class="label">${esc(label)}</div><h1>${esc(title)}</h1>
  <div class="foot"><span class="brand">AndanteFit</span><span>andantefit.info · ${esc(date)}</span></div></body></html>`;
}

function setMeta(s, imgUrl) {
  const tag = (attr, key, val) => `<meta ${attr}="${key}" content="${val}">`;
  const put = (re, html, after) => {
    if (re.test(s)) { s = s.replace(re, html); return; }
    s = s.replace(after, (m) => `${m}\n  ${html}`);
  };
  const anchor = /<meta\b[^>]*(?:property="og:(?:url|description|title)")[^>]*>|<title>[\s\S]*?<\/title>/;
  put(OG_RE, tag('property', 'og:image', imgUrl), anchor);
  put(/<meta\b[^>]*(?:name="twitter:image"[^>]*|content="[^"]*"[^>]*name="twitter:image")[^>]*>/,
    tag('name', 'twitter:image', imgUrl), /<meta\b[^>]*property="og:image"[^>]*>/);
  put(/<meta\b[^>]*name="twitter:card"[^>]*>|<meta\b[^>]*content="[^"]*"[^>]*name="twitter:card"[^>]*>/,
    tag('name', 'twitter:card', 'summary_large_image'), /<meta\b[^>]*name="twitter:image"[^>]*>/);
  return s;
}

(async () => {
  const want = process.argv.slice(2);
  const css = fontCss();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  let made = 0;
  for (const [loc, folder] of Object.entries(LOCALES)) {
    if (want.length && !want.includes(loc)) continue;
    const outDir = path.join(ROOT, loc, 'assets', 'og');
    fs.mkdirSync(outDir, { recursive: true });
    for (const name of fs.readdirSync(path.join(ROOT, folder)).sort()) {
      if (!NAME_RE.test(name)) continue;
      const file = path.join(ROOT, folder, name);
      let s = fs.readFileSync(file, 'utf8');
      if (/name="robots"[^>]*noindex/.test(s)) continue;
      const og = s.match(OG_RE);
      const cur = og ? (og[1] || og[2]) : '';
      const ours = cur.includes(`/${loc}/assets/og/`);
      if (cur && !ours && /^https?:\/\//.test(cur) && !/andantefit-logo/.test(cur)) continue;

      const h1 = s.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/);
      const title = decode(h1 ? h1[1] : s.match(/<title>([\s\S]*?)<\/title>/)[1].split(' | ')[0]);
      const lab = s.match(/class="label">([^<]+)</);
      const label = lab && !/Evidence/.test(lab[1]) ? decode(lab[1]) : '케이스 스터디';
      const date = name.slice(0, 10).replace(/-/g, '.');
      const png = name.replace(/\.html$/, '.png');

      await page.setContent(card({ label, title, date }, css), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(outDir, png), type: 'png' });
      const out = setMeta(s, `${SITE}/${loc}/assets/og/${png}`);
      if (out !== s) fs.writeFileSync(file, out);
      made++;
      console.log(`  ${png}  [${label}] ${title.slice(0, 50)}`);
    }
  }
  await browser.close();
  console.log(`\n${made} cards`);
})();
