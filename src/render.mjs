// content.json → HTML. 화면 구조는 모두 이 파일에 있습니다.
import { slugify } from './slug.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safe = (u) => (/^(https?:|mailto:|\/)/i.test(u) ? u : '#');
// 외부 링크는 새 탭에서 엽니다.
const ext = (u, h) => `<a href="${esc(safe(u))}"${/^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : ''}>${h}</a>`;
const text = (a = []) =>
  a.map((t) => {
    let h = esc(t.t).replace(/\n/g, '<br>');
    if (t.b) h = `<b>${h}</b>`;
    if (t.i) h = `<i>${h}</i>`;
    return t.href ? ext(t.href, h) : h;
  }).join('');
export const plain = (a = []) => a.map((t) => t.t).join('').trim();

export function find(list, k) {
  for (const b of list || []) {
    if (b.k === k) return b;
    const r = find(b.kids, k);
    if (r) return r;
  }
}
const cover = (w) => find(w.body, 'image') || find(w.body, 'video')?.poster;
export const youtube = (u = '') =>
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(u)?.[1];
const vimeo = (u = '') => /vimeo\.com\/(?:video\/)?(\d+)/.exec(u)?.[1];

const img = (im, alt, { small, eager } = {}) =>
  `<img src="/media/${esc(small ? im.small : im.src)}"${
    im.small !== im.src && im.w > 1200 && !im.anim ? ` srcset="/media/${esc(im.small)} 1200w, /media/${esc(im.src)} ${im.w}w" sizes="${small ? '(max-width:760px) 50vw, 30vw' : '100vw'}"` : ''} style="max-width:${im.w}px" width="${im.w}" height="${im.h}" alt="${esc(alt)}"${
    eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

function videoHtml(v, w, poster) {
  // 노션에 직접 올린 영상은 화면에 들어오면 소리 없이 바로 반복 재생합니다.
  if (v.file) return `<div class="clip"${v.w ? ` style="--w:${v.w}px;--r:${v.w}/${v.h}"` : ''}><video src="/media/${esc(v.file)}" muted loop playsinline preload="metadata"${
    v.poster ? ` poster="/media/${esc(v.poster.src)}"` : ''}${v.w ? ` width="${v.w}" height="${v.h}"` : ''} aria-label="${esc(w.title)}"></video>${
    v.sound ? '<button type="button" class="sound" aria-pressed="false">Sound on</button>' : ''}</div>`;
  const y = youtube(v.url), m = vimeo(v.url);
  const embed = y ? `https://www.youtube-nocookie.com/embed/${y}?autoplay=1` : m ? `https://player.vimeo.com/video/${m}?autoplay=1` : '';
  // 클릭하기 전에는 외부 플레이어를 불러오지 않습니다 (속도).
  return `<a class="play" href="${esc(safe(v.url))}"${embed ? ` data-embed="${esc(embed)}"` : ''}>${
    poster ? img(poster, `${w.title} 映像`, { eager: true }) : ''}<span>再生</span></a>`;
}

// 토글 안쪽. '작품명' 다음 줄에 '{Role : …}'이 오면 한 행으로 묶고, 그 외(크레딧)는 여러 단으로 흘립니다.
const ROLE = /^\{\s*Rol\w\s*:\s*(.*?)\s*\}$/;
function fold(list = [], w) {
  if (!list.some((b) => b.k === 'p' && ROLE.test(plain(b.text)))) {
    const onlyText = list.every((b) => ['p', 'hr'].includes(b.k));
    return `<div class="${onlyText && list.length > 8 ? 'credits' : 'inner'}">${list.map((b) =>
      b.k === 'p' ? `<p>${text(b.text) || '&nbsp;'}</p>` : b.k === 'hr' ? '<p>&nbsp;</p>' : body([b], w)).join('')}</div>`;
  }
  let h = '', names = [];
  const flush = (role = '') => { if (names.length) h += `<div class="row"><div>${names.join('<br>')}</div><div>${esc(role)}</div></div>`; names = []; };
  for (const b of list) {
    const m = b.k === 'p' && ROLE.exec(plain(b.text));
    if (m) flush(m[1]);
    else if (b.k === 'p') { if (plain(b.text)) names.push(text(b.text)); }
    else { flush(); h += body([b], w); }
  }
  flush();
  return `<div class="inner">${h}</div>`;
}

function body(list, w) {
  let h = '', li = false;
  for (const b of list) {
    if (li && b.k !== 'li') { h += '</ul>'; li = false; }
    if (b.k === 'li') { if (!li) h += '<ul>'; li = true; h += `<li>${text(b.text)}</li>`; }
    else if (b.k === 'p' && plain(b.text)) h += `<p>${text(b.text)}</p>`;
    else if (b.k === 'h2' || b.k === 'h3') h += `<${b.k}>${text(b.text)}</${b.k}>`;
    else if (b.k === 'quote') h += `<blockquote>${text(b.text)}</blockquote>`;
    else if (b.k === 'toggle') h += `<details><summary>${esc(plain(b.text).replace(/^[［\[]\s*|\s*[］\]]$/g, ''))}</summary>${fold(b.kids, w)}</details>`;
    else if (b.k === 'cols') h += `<div class="cols">${body(b.kids, w)}</div>`;
    else if (b.k === 'col') h += `<div>${body(b.kids, w)}</div>`;
    else if (b.k === 'image') h += `<figure>${img(b, b.caption || w.title)}${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`;
    else if (b.k === 'video') h += videoHtml(b, w);
  }
  return h + (li ? '</ul>' : '');
}

const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function site({ works, about }, cfg) {
  const hide = new Set(cfg.notInMenu.map((v) => v.toLowerCase()));
  // 메뉴와 목록의 Genre는 노션의 Role에서 만듭니다. 나머지 직책은 작품 페이지의 Role에만 표시합니다.
  const rank = (v) => (cfg.genres.indexOf(v) + 1 || 99);
  works = works.map((w) => ({
    ...w,
    genre: [...new Set(w.role.filter((v) => !hide.has(v.toLowerCase())).map((v) => cfg.merge[v] || v))]
      .sort((a, b) => rank(a) - rank(b)),
    credit: w.role.filter((v) => hide.has(v.toLowerCase()) && v !== 'ALL'),
  }));
  works = [...works].sort((a, b) =>
    (a.order ?? 1e9) - (b.order ?? 1e9) || b.year.localeCompare(a.year) || (b.created || '').localeCompare(a.created || ''));
  const tally = (key) => {
    const m = new Map();
    works.forEach((w) => w[key].forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
    return [...m].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]);
  };
  const genres = tally('genre');
  const years = [...new Set(works.map((w) => w.year))].sort().reverse();
  const href = (w) => `/work/${w.slug}/`;
  const tag = (kind, v) => `/${kind}/${slugify(v) || encodeURIComponent(v)}/`;
  const label = (v) => (v === v.toUpperCase() && v.length > 3 ? v[0] + v.slice(1).toLowerCase() : v);

  const card = (w, eager) => {
    const im = cover(w);
    return `<li><a href="${href(w)}">${im ? img(im, w.title, { small: true, eager }) : '<span class="noimg"></span>'}<span class="cap"><b>${esc(w.title)}</b><span>${esc((w.genre.length ? w.genre : w.credit).map(label).join(', '))}</span></span></a></li>`;
  };
  const on = (here, u) => (here === u ? ' class="on" aria-current="page"' : '');
  const cats = (here) => genres.map(([v]) => `<li><a href="${tag('genre', v)}"${on(here, tag('genre', v))}>${esc(label(v))}</a></li>`).join('');
  const bar = (here) => `<header class="bar"><a href="/"><b>${esc(cfg.altName)}</b></a><nav><a href="/work/"${on(here, '/work/')}>Work</a><ul>${cats(here)}</ul><a href="/about/"${on(here, '/about/')}>About</a></nav></header>`;
  const foot = `<footer><div>${esc(cfg.altName)}<br>${esc(cfg.name)}</div><div>${
    cfg.emails.map((e) => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join('<br>')}</div><div>${
    cfg.links.map(([n, u]) => ext(u, esc(n))).join('<br>')}</div><a href="#top">Top</a></footer>`;

  const pages = [];
  const add = (p) => pages.push(p);
  const recent = works.slice(0, cfg.homeCount);
  const lead = recent[0] && cover(recent[0]);

  add({
    path: '/', title: cfg.siteTitle, desc: cfg.description, image: lead, kind: 'home',
    main: `<section class="index"><header><h1>${esc(cfg.altName)}<span>${esc(cfg.name)}</span></h1>
<div><a href="/work/">Work</a><ul>${cats()}</ul></div>
<ul><li><a href="/about/">About</a></li>${cfg.links.map(([n, u]) => `<li>${ext(u, esc(n))}</li>`).join('')}</ul></header>
<div class="recent"><ul>${recent.map((w, i) => `<li><a href="${href(w)}"${i ? '' : ' class="on"'}>${esc(w.title)}, ${esc(w.year)}</a></li>`).join('')}</ul><a class="all" href="/work/">すべての作品（${works.length}）</a></div>
<div class="strip">${recent.map((w, i) => {
      const im = cover(w);
      return `<a href="${href(w)}">${im ? img(im, w.title, { eager: !i }) : esc(w.title)}</a>`;
    }).join('')}</div></section>`,
  });

  const groups = (list) => years.map((y) => [y, list.filter((w) => w.year === y)]).filter(([, l]) => l.length)
    .map(([y, l], gi) => `<section class="year"><h2>${esc(y)}</h2><ul class="grid">${l.map((w, i) => card(w, !gi && i < 4)).join('')}</ul></section>`).join('');

  const span = `${years[years.length - 1]}–${years[0]}`;
  const listing = (path, name, l) => `${bar(path)}<main class="listing"><div class="head"><h1>${esc(name)}</h1><span>${l.length}</span><div class="view" hidden><button type="button" data-view="grid" aria-pressed="true">Grid</button><button type="button" data-view="list" aria-pressed="false">List</button></div></div>${groups(l)}</main>`;

  add({ path: '/work/', title: `Work｜${cfg.siteTitle}`, desc: `${cfg.name}の作品一覧（${span}、${works.length}点）。${genres.map(([v]) => label(v)).join('、')}。`, image: lead, main: listing('/work/', 'Work', works) });

  for (const [v] of genres) {
    const l = works.filter((w) => w.genre.includes(v));
    add({ path: tag('genre', v), title: `${label(v)}｜${cfg.siteTitle}`, desc: `${cfg.name}の${label(v)}作品（${l.length}点）：${cut(l.map((w) => w.title).join('、'), 90)}`, image: cover(l[0]), main: listing(tag('genre', v), label(v), l) });
  }

  works.forEach((w, i) => {
    const v = find(w.body, 'video'), im = find(w.body, 'image') || v?.poster;
    const used = new Set([im?.anim ? null : im, v]); // 움직이는 gif는 대표 이미지여도 아래에 그대로 보여줍니다
    const rest = w.body.filter((b) => !used.has(b));
    const words = rest.filter((b) => ['p', 'h2', 'h3', 'li', 'quote', 'hr'].includes(b.k));
    const folds = rest.filter((b) => b.k === 'toggle');
    const pics = rest.filter((b) => !words.includes(b) && !folds.includes(b));
    const d = words.filter((b) => b.k === 'p').map((b) => plain(b.text)).filter(Boolean).join(' ').replace(/\s+/g, ' ');
    const next = works[(i + 1) % works.length], prev = works[(i - 1 + works.length) % works.length];
    const desc = cut(`${w.title}（${w.year}）。${[...w.credit, ...w.genre].length ? `担当：${[...w.credit, ...w.genre].map(label).join('、')}。` : ''}${d}`, 150);
    const y = v?.url && youtube(v.url);
    add({
      path: href(w), title: `${w.title}｜${cfg.siteTitle}`, desc, image: im, type: 'article', modified: w.edited,
      ld: {
        '@type': 'CreativeWork', name: w.title, dateCreated: w.year, genre: w.genre, description: desc,
        url: cfg.url + href(w), contributor: { '@type': 'Person', name: cfg.name, alternateName: cfg.alternateNames, url: cfg.url + '/' },
        ...(im && { image: `${cfg.url}/media/${im.src}` }), ...(y && { sameAs: `https://www.youtube.com/watch?v=${y}` }),
      },
      main: `${bar()}<main><div class="info"><h1>${esc(w.title)}</h1><dl><dt>Year</dt><dd>${esc(w.year)}</dd>${w.genre.length ? `<dt>Genre</dt><dd>${w.genre.map((g) => `<a href="${tag('genre', g)}">${esc(label(g))}</a>`).join('<br>')}</dd>` : ''}${w.credit.length ? `<dt>Role</dt><dd>${w.credit.map(esc).join('<br>')}</dd>` : ''}</dl><div class="words">${body(words, w)}</div></div>${folds.length ? `<div class="folds">${body(folds, w)}</div>` : ''}
<div class="hero">${v ? videoHtml(v, w, im) : im && !im.anim ? img(im, w.title, { eager: true }) : ''}</div>
<div class="pics">${body(pics, w)}</div>
<nav class="next"><a href="${href(prev)}"><span>Previous</span>${esc(prev.title)}</a><a href="${href(next)}"><span>Next</span>${esc(next.title)}</a></nav></main>`,
    });
  });

  // 소개 페이지: 메일과 SNS는 왼쪽에 따로 두므로 노션 본문의 같은 줄은 뺍니다.
  const own = (b) => b.k === 'p' && (cfg.emails.some((e) => plain(b.text).includes(e)) || /^Instagram\s*\|/.test(plain(b.text)));
  const reel = find(about, 'video');
  const aboutText = about.filter((b) => !['hr', 'toggle', 'video', 'image'].includes(b.k) && !own(b));
  const aboutFolds = about.filter((b) => b.k === 'toggle');
  add({ path: '/about/', title: `About｜${cfg.siteTitle}`, desc: cfg.description, image: reel?.poster || lead,
    main: `${bar('/about/')}<main><div class="info"><h1>About</h1><div><dl><dt>Mail</dt><dd>${
      cfg.emails.map((e) => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join('<br>')}</dd></dl></div><div class="words">${body(aboutText, { title: cfg.name })}</div></div>${
      aboutFolds.length ? `<div class="folds">${body(aboutFolds, { title: cfg.name })}</div>` : ''}${reel ? `<div class="hero">${videoHtml(reel, { title: 'REEL' }, reel.poster)}</div>` : ''}</main>` });

  for (const p of pages) if (p.kind !== 'home') p.main += foot;
  return { pages, works };
}

export function document(p, cfg) {
  const url = cfg.url + p.path, image = p.image && `${cfg.url}/media/${p.image.og || p.image.src}`;
  const person = { '@type': 'Person', name: cfg.name, alternateName: cfg.alternateNames, url: cfg.url + '/', jobTitle: cfg.jobTitle, sameAs: cfg.links.slice(0, 3).map((l) => l[1]) };
  const ld = JSON.stringify({ '@context': 'https://schema.org', ...(p.ld || person) }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title><meta name="description" content="${esc(p.desc)}"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" href="/icon-512.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="${p.type || 'website'}"><meta property="og:site_name" content="${esc(cfg.siteTitle)}">${
    image ? `<meta property="og:image" content="${esc(image)}">` : ''}<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/style.css"><script type="application/ld+json">${ld}</script></head>
<body id="top"${p.kind ? ` class="${p.kind}"` : ''}>${p.main}<script src="/site.js" defer></script></body></html>`;
}
