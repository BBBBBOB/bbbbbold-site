// 제목이 바뀌어도 주소를 찾을 수 있도록 ID 끝 6자리를 붙입니다.
export const slugify = (s) =>
  s.normalize('NFKD').toLowerCase().replace(/[’'‘]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export const slugOf = (title, id, custom) =>
  slugify(custom || '') || [slugify(title), id.replace(/-/g, '').slice(-6)].filter(Boolean).join('-');
