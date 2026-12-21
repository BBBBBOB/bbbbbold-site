// content/ → dist/
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import cfg from '../site.config.mjs';
import { site, document, esc } from './render.mjs';

const demo = process.argv.includes('--demo');
// 도메인을 연결하기 전 임시 주소(아이디.github.io/저장소명/)에서도 보이도록 모든 주소 앞에 붙일 경로
const BASE = (process.env.BASE_PATH || '').replace(/\/$/, '');
const based = (h) => (BASE ? h.replace(/(href|src|srcset|poster)="\//g, `$1="${BASE}/`).replace(/( \/media\/)/g, ` ${BASE}/media/`) : h);
const SRC = demo ? 'demo' : 'content', MEDIA = demo ? 'demo/img' : 'content/media', OUT = 'dist';
const data = JSON.parse(await readFile(`${SRC}/content.json`, 'utf8'));
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(MEDIA, `${OUT}/media`, { recursive: true });

const { pages, works } = site(data, cfg);
const seen = new Set();
const og = new Set();
for (const p of pages) {
  if (seen.has(p.path)) throw new Error(`주소가 겹칩니다: ${p.path}`);
  seen.add(p.path);
  if (p.image) { // SNS 공유 이미지는 JPG로
    p.image.og = p.image.src.replace(/\.\w+$/, '-og.jpg');
    if (!og.has(p.image.og)) {
      og.add(p.image.og);
      await sharp(`${MEDIA}/${p.image.src}`).resize(1200, 630, { fit: 'cover' }).flatten({ background: '#fff' }).jpeg({ quality: 82 }).toFile(`${OUT}/media/${p.image.og}`);
    }
  }
  const dir = path.join(OUT, p.path);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), based(document(p, cfg)));
}
await cp('src/style.css', `${OUT}/style.css`);
await cp('src/site.js', `${OUT}/site.js`);
await cp('public', OUT, { recursive: true }); // 사이트 아이콘 등 그대로 올릴 파일
await writeFile(`${OUT}/CNAME`, new URL(cfg.url).hostname + '\n');
await writeFile(`${OUT}/.nojekyll`, '');
// 자동 갱신 확인용: 이 사이트를 만든 노션의 수정 시각
if (process.env.STAMP) await writeFile(`${OUT}/stamp.txt`, process.env.STAMP + '\n');
await writeFile(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${cfg.url}/sitemap.xml\n`);
await writeFile(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
  pages.map((p) => `<url><loc>${esc(cfg.url + p.path)}</loc>${p.modified ? `<lastmod>${p.modified.slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);

// 기존 노션 주소(/제목-32자리ID)로 들어온 방문자를 새 주소로 보냅니다.
// 작품 제목을 바꿔 주소가 달라진 경우도 ID 끝 6자리로 찾아 보냅니다.
const old = Object.fromEntries(works.map((w) => [w.id, `${BASE}/work/${w.slug}/`]));
old[cfg.notion.homePage] = `${BASE}/`;
await writeFile(`${OUT}/404.html`, based(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>ページが見つかりません｜${esc(cfg.siteTitle)}</title><link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/style.css"><script>const m=${JSON.stringify(old)};const i=(location.pathname.match(/[0-9a-f]{32}/)||[])[0];const t=Object.entries(m).find(([k])=>location.pathname.replace(/\\/$/,'').endsWith(k.slice(-6)));const u=m[i]||(t&&t[1]);if(u)location.replace(u)</script></head><body><main><h1>ページが見つかりません</h1><p><a href="/">トップへ</a></p></main></body></html>`));
console.log(`${pages.length}페이지 생성 → ${OUT}/`);
