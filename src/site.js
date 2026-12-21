function start() {
  // 1) 첫 화면: 작품명과 아래 이미지가 서로 따라 움직입니다.
  const strip = document.querySelector('.strip');
  if (strip) {
    const names = [...document.querySelectorAll('.recent li a')];
    const shots = [...strip.children];
    let held = -1; // 커서를 올린 작품
    const mark = (n) => names.forEach((a, i) => a.classList.toggle('on', i === n));
    names.forEach((a, i) => {
      const go = () => { held = i; mark(i); strip.scrollTo({ left: shots[i].offsetLeft - strip.offsetLeft }); };
      a.addEventListener('mouseenter', go);
      a.addEventListener('focus', go);
    });
    const free = () => { held = -1; };
    strip.addEventListener('wheel', free, { passive: true });
    strip.addEventListener('pointerdown', free);
    strip.addEventListener('scroll', () => {
      if (held >= 0) return;
      const end = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
      const at = shots.findIndex((s) => s.offsetLeft - strip.offsetLeft + s.offsetWidth / 2 > strip.scrollLeft);
      mark(end ? shots.length - 1 : at);
    }, { passive: true });
  }
  // 2) 작품 목록: Grid / List 전환 (선택을 기억합니다)
  const page = document.querySelector('.listing');
  if (page) {
    const buttons = [...page.querySelectorAll('.view button')];
    const show = (v) => { page.dataset.view = v; buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v)); };
    let saved;
    try { saved = localStorage.getItem('view'); } catch {}
    show(saved === 'list' ? 'list' : 'grid');
    page.querySelector('.view').hidden = false;
    buttons.forEach((b) => b.addEventListener('click', () => { show(b.dataset.view); try { localStorage.setItem('view', b.dataset.view); } catch {} }));
  }
  // 3) 노션에 직접 올린 영상: 화면에 보이는 동안 자동 재생, 벗어나면 멈춤
  const clips = [...document.querySelectorAll('.clip video')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = new IntersectionObserver((list) => list.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) v.play().catch(() => { v.controls = true; });
    else v.pause();
  }), { threshold: 0.2 });
  clips.forEach((v) => {
    v.muted = true;
    if (still) v.controls = true;
    else seen.observe(v);
    const b = v.parentNode.querySelector('.sound');
    b?.addEventListener('click', () => {
      const on = v.muted;
      document.querySelectorAll('.clip').forEach((c) => { // 소리는 한 번에 하나만
        c.querySelector('video').muted = true;
        const s = c.querySelector('.sound');
        if (s) { s.textContent = 'Sound on'; s.setAttribute('aria-pressed', 'false'); }
      });
      if (!on) return;
      v.muted = false;
      v.play();
      b.textContent = 'Sound off';
      b.setAttribute('aria-pressed', 'true');
    });
  });
  // 4) YouTube, Vimeo: 클릭했을 때만 플레이어를 불러옵니다.
  document.querySelectorAll('[data-embed]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const f = document.createElement('iframe');
    Object.assign(f, { className: 'film', src: a.dataset.embed, title: a.textContent, allow: 'autoplay; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' });
    a.replaceWith(f);
  }));
}
start();
