// 노션 → content/content.json + content/media/*
// 노션 파일 URL은 약 1시간 뒤 만료되므로, 이미지를 내려받아 사이트에 함께 배포합니다.
import { mkdir, writeFile, rm, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import sharp from 'sharp';
import cfg from '../site.config.mjs';
import { slugOf } from './slug.mjs';

const TOKEN = process.env.NOTION_TOKEN;
const API = process.env.NOTION_API || 'https://api.notion.com';
const OUT = path.resolve('content');
const MEDIA = path.join(OUT, 'media');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;

async function notion(method, url, body, tries = 6) {
  // 노션 API는 평균 초당 3회로 제한됩니다.
  const wait = last + 350 - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(`${API}/v1/${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json',
    },
    body: body && JSON.stringify(body),
  });
  if ((res.status === 429 || res.status >= 500) && tries > 1) {
    await sleep((Number(res.headers.get('retry-after')) || 2) * 1000);
    return notion(method, url, body, tries - 1);
  }
  if (!res.ok) throw new Error(`Notion ${res.status} (${url}): ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function all(method, url, body = {}) {
  const out = [];
  let cursor;
  do {
    const r =
      method === 'GET'
        ? await notion('GET', `${url}?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`)
        : await notion('POST', url, { ...body, page_size: 100, ...(cursor && { start_cursor: cursor }) });
    out.push(...r.results);
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return out;
}

const rich = (a = []) =>
  a.map((t) => ({
    t: t.plain_text,
    ...(t.href && { href: t.href }),
    ...(t.annotations?.bold && { b: 1 }),
    ...(t.annotations?.italic && { i: 1 }),
  }));
const plain = (a = []) => a.map((t) => t.plain_text).join('');

async function image(id, url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`image ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const animated = (await sharp(buf).metadata()).pages > 1;
  const name = id.replace(/-/g, '');
  const info = await sharp(buf, { animated }).rotate()
    .resize({ width: 2400, withoutEnlargement: true }).webp({ quality: 90 })
    .toFile(path.join(MEDIA, `${name}.webp`));
  await sharp(buf).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 88 })
    .toFile(path.join(MEDIA, `${name}-s.webp`));
  // SNS 공유용 (webp를 지원하지 않는 서비스 대비)
  return { src: `${name}.webp`, small: `${name}-s.webp`, w: info.width, h: info.pageHeight || info.height, ...(animated && { anim: 1 }), buf };
}

async function video(id, v) {
  if (v.type === 'external') {
    const url = v.external.url;
    // 대표 이미지가 없는 곳(소개 페이지의 REEL)에서 쓸 Vimeo 썸네일
    let poster;
    if (/vimeo\.com/.test(url)) {
      try {
        const o = await (await fetch(`https://vimeo.com/api/oembed.json?width=1920&url=${encodeURIComponent(url.split('?')[0])}`)).json();
        const { buf, ...im } = await image(id, o.thumbnail_url);
        poster = im;
      } catch { /* 썸네일이 없어도 영상 링크는 표시됩니다 */ }
    }
    return { url, ...(poster && { poster }) };
  }
  return movie(id, v.file.url);
}

const run = promisify(execFile);
const extOf = (url) => path.extname(decodeURIComponent(new URL(url).pathname)).toLowerCase();
const MOVIE = ['.mp4', '.mov', '.m4v', '.webm'];
const PICTURE = ['.gif', '.png', '.jpg', '.jpeg', '.webp'];

// 노션에 올린 영상: 어떤 브라우저에서도 바로 재생되도록 H.264 mp4(최대 1920px)로 바꾸고, 첫 화면 이미지를 만듭니다.
async function movie(id, url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`video ${res.status}`);
  if (Number(res.headers.get('content-length')) > cfg.maxVideoMB * 1048576) {
    await res.body?.cancel();
    throw new Error(`영상이 ${cfg.maxVideoMB}MB보다 큽니다. YouTube/Vimeo 링크를 권장합니다`);
  }
  const name = id.replace(/-/g, '');
  const raw = path.join(MEDIA, `${name}-raw${extOf(url) || '.mp4'}`);
  await writeFile(raw, Buffer.from(await res.arrayBuffer()));
  try {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', raw]);
    const sound = stdout.includes('audio');
    const file = `${name}.mp4`, out = path.join(MEDIA, file), still = path.join(MEDIA, `${name}-still.png`);
    await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-map', '0:v:0', '-map', '0:a:0?',
      '-vf', "scale='min(1920,iw)':-2,format=yuv420p", '-c:v', 'libx264', '-preset', 'medium', '-crf', '21',
      '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out], { maxBuffer: 1e8 });
    const { size } = await stat(out);
    if (size > 95 * 1048576) { await rm(out); throw new Error('줄인 뒤에도 95MB를 넘습니다. YouTube/Vimeo 링크를 권장합니다'); }
    await run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-frames:v', '1', still]);
    const { width: w, height: h } = await sharp(still).metadata();
    const poster = { src: `${name}-still.webp`, small: `${name}-still.webp`, w, h };
    await sharp(still).webp({ quality: 88 }).toFile(path.join(MEDIA, poster.src));
    await rm(still);
    return { file, w, h, sound, poster };
  } finally {
    await rm(raw, { force: true });
  }
}

// 북마크와 임베드는 주소 대신 읽을 수 있는 이름으로 표시합니다.
async function linkName(url) {
  if (/^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\//.test(url)) return 'Xで見る';
  try {
    const html = await (await fetch(url, { signal: AbortSignal.timeout(8000) })).text();
    const t = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i.exec(html)?.[1] || /<title[^>]*>([^<]+)/i.exec(html)?.[1];
    if (t?.trim()) return t.trim().replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
  } catch { /* 아래의 도메인 이름을 씁니다 */ }
  return new URL(url).hostname.replace(/^www\./, '');
}

const fileUrl = (v) => v.url || v[v.type]?.url || 'https://x/';

const TEXT = { paragraph: 'p', heading_1: 'h2', heading_2: 'h2', heading_3: 'h3', quote: 'quote', callout: 'p',
  bulleted_list_item: 'li', numbered_list_item: 'li' };

async function blocks(id, where) {
  const out = [];
  for (const b of await all('GET', `blocks/${id}/children`)) {
    const v = b[b.type] || {};
    const kids = () => (b.has_children ? blocks(b.id, where) : []);
    try {
      if (TEXT[b.type]) {
        out.push({ k: TEXT[b.type], text: rich(v.rich_text) });
        out.push(...(await kids()));
      } else if (b.type === 'toggle') out.push({ k: 'toggle', text: rich(v.rich_text), kids: await kids() });
      else if (b.type === 'column_list') out.push({ k: 'cols', kids: await kids() });
      else if (b.type === 'column') out.push({ k: 'col', kids: await kids() });
      else if (b.type === 'image') {
        const { buf, ...im } = await image(b.id, v[v.type].url);
        out.push({ k: 'image', ...im, caption: plain(v.caption) });
      } else if (b.type === 'video') out.push({ k: 'video', ...(await video(b.id, v)) });
      else if (['file', 'embed'].includes(b.type) && MOVIE.includes(extOf(fileUrl(v)))) // 파일로 첨부한 영상
        out.push({ k: 'video', ...(await movie(b.id, fileUrl(v))) });
      else if (['file', 'embed'].includes(b.type) && PICTURE.includes(extOf(fileUrl(v)))) {
        const { buf, ...im } = await image(b.id, fileUrl(v));
        out.push({ k: 'image', ...im, caption: plain(v.caption) });
      }
      else if (b.type === 'bookmark' || b.type === 'embed' || b.type === 'link_preview')
        out.push({ k: 'p', text: [{ t: plain(v.caption) || (await linkName(v.url)), href: v.url }] });
      else if (b.type === 'divider') out.push({ k: 'hr' });
      else if (!['child_database', 'child_page', 'unsupported'].includes(b.type))
        console.warn(`  건너뜀: ${b.type} (${where})`);
    } catch (e) {
      console.warn(`  건너뜀: ${b.type} (${where}): ${e.message}`);
    }
  }
  return out;
}

export const firstOf = (list, k) => {
  for (const b of list) {
    if (b.k === k) return b;
    const r = b.kids && firstOf(b.kids, k);
    if (r) return r;
  }
};

if (!TOKEN) {
  console.error('NOTION_TOKEN 환경 변수가 없습니다. README의 1단계를 확인하세요.');
  process.exit(1);
}
await rm(OUT, { recursive: true, force: true });
await mkdir(MEDIA, { recursive: true });

const rows = await all('POST', `databases/${cfg.notion.workDatabase}/query`);
const works = [];
for (const r of rows) {
  const p = r.properties;
  const list = (n) => (p[n]?.multi_select || (p[n]?.select ? [p[n].select] : [])).map((o) => o.name);
  const title = plain(Object.values(p).find((x) => x.type === 'title')?.title).trim();
  // 선택 사항: Publish 체크박스를 만들면 체크한 작품만 공개합니다.
  if (!title || (p.Publish?.type === 'checkbox' && !p.Publish.checkbox)) continue;
  console.log(title);
  const body = await blocks(r.id, title);
  works.push({
    id: r.id.replace(/-/g, ''), title, slug: slugOf(title, r.id, plain(p.Slug?.rich_text)),
    year: list('Year')[0] || r.created_time.slice(0, 4), role: list('Role'),
    order: p.Order?.number ?? null, created: r.created_time, edited: r.last_edited_time, body,
  });
}
if (!works.length) throw new Error('작품이 0개입니다. 통합이 WORK 데이터베이스에 연결되어 있는지 확인하세요.');
const about = await blocks(cfg.notion.homePage, '소개 페이지');
await writeFile(path.join(OUT, 'content.json'), JSON.stringify({ works, about }, null, 1));
console.log(`완료: 작품 ${works.length}개`);
