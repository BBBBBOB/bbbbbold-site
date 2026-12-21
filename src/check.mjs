// 노션이 마지막으로 바뀐 시각을 확인해, 사이트에 올라간 것과 다를 때만 다시 만듭니다.
// 몇 초면 끝나므로 자주 실행해도 부담이 없습니다.
import { appendFile } from 'node:fs/promises';
import cfg from '../site.config.mjs';

const API = process.env.NOTION_API || 'https://api.notion.com';
const ask = async (method, url, body) => {
  const res = await fetch(`${API}/v1/${url}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.NOTION_TOKEN}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) {
    const hint = { 401: 'NOTION_TOKEN이 틀렸거나 비어 있습니다. GitHub Secrets를 확인하세요.',
      404: '페이지나 데이터베이스를 찾지 못했습니다. 노션에서 おび 페이지에 연결(Connections)을 추가했는지, site.config.mjs의 ID가 맞는지 확인하세요.' }[res.status] || '';
    throw new Error(`Notion ${res.status} ${hint}\n${(await res.text()).slice(0, 300)}`);
  }
  return res.json();
};

// 작품 페이지는 안의 글, 토글, 이미지를 고쳐도 수정 시각이 바뀝니다. 작품을 지운 경우를 위해 개수도 함께 봅니다.
const times = [(await ask('GET', `pages/${cfg.notion.homePage}`)).last_edited_time];
let cursor, count = 0;
do {
  const r = await ask('POST', `databases/${cfg.notion.workDatabase}/query`, { page_size: 100, ...(cursor && { start_cursor: cursor }) });
  for (const p of r.results) times.push(p.last_edited_time);
  count += r.results.length;
  cursor = r.has_more ? r.next_cursor : null;
} while (cursor);
const stamp = `${times.sort().at(-1)} ${count}`;

let live = '';
try { live = (await (await fetch(`${(process.env.SITE_URL || cfg.url).replace(/\/$/, '')}/stamp.txt`, { cache: 'no-store' })).text()).trim(); } catch {}
const changed = process.env.FORCE === 'true' || live !== stamp;
console.log(changed ? `변경 있음 (사이트: ${live || '없음'} → 노션: ${stamp})` : `변경 없음 (${stamp})`);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\nstamp=${stamp}\n`);
