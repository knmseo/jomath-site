// 홈 전용: 수업 흐름(스크롤 진행), 바로가기 카드 펼치기, 최근 공지 카드.
(function () {
  // 최근 공지 3개
  const box = document.getElementById('home-notices');
  if (box) box.innerHTML = NOTICES.slice(0, 3).map((n, i) =>
    `<a class="ncard" href="notice.html"><span class="mono"><span>0${i + 1} · ${esc(n[0])}</span><span>${esc(n[2])}</span></span><h3>${esc(n[1])}</h3><p>${esc(n[3].split('\n')[0])}</p></a>`).join('');

  // 바로가기: 마우스를 올리거나 키보드로 오면 그 카드가 펼쳐집니다
  const fold = document.getElementById('fold');
  if (fold) {
    const pick = (a) => fold.querySelectorAll('a').forEach((x) => x.classList.toggle('open', x === a));
    fold.addEventListener('mouseover', (e) => { const a = e.target.closest('a'); if (a) pick(a); });
    fold.addEventListener('focusin', (e) => { const a = e.target.closest('a'); if (a) pick(a); });
  }

  // 수업 흐름: 스크롤 위치(0~1)에 따라 4단계를 보여 줍니다 (시험 → 개념 → 풀이 → 리포트)
  const story = document.getElementById('story');
  if (!story) return;
  const steps = story.querySelectorAll('.story-step');
  const layers = story.querySelectorAll('.layer');
  const pct = story.querySelector('.story-pct b');
  const bar = story.querySelector('.story-bar');
  const marks = story.querySelector('.marks');
  const sc = story.querySelector('.sc');
  const probs = story.querySelectorAll('.prob');
  const graph = story.querySelector('.l1'), report = story.querySelector('.l4');
  const WRONG = [4, 9, 17];
  marks.innerHTML = Array.from({ length: 20 }, (_, i) => `<span class="mark">${i + 1}</span>`).join('');
  const cells = marks.querySelectorAll('.mark');
  const mobile = matchMedia('(max-width: 960px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let last = -1;

  function paint(step, s) {
    steps.forEach((el, i) => el.classList.toggle('on', i === step));
    layers.forEach((el, i) => { el.classList.toggle('on', i === step); });
    graph.style.setProperty('--s', step > 1 ? 1 : step === 1 ? Math.min(1, s * 1.4).toFixed(3) : 0);
    const nP = step > 2 ? 6 : step === 2 ? Math.ceil(s * 6.5) : 0;
    probs.forEach((p, i) => p.classList.toggle('on', i < nP));
    const nM = step > 0 ? 20 : Math.min(20, Math.floor(s * 24));
    let ok = 0;
    cells.forEach((c, i) => { const n = i + 1, show = i < nM, bad = WRONG.includes(n); c.className = 'mark' + (show ? (bad ? ' no' : ' ok') : ''); if (show && !bad) ok++; });
    sc.textContent = ok;
    report.style.setProperty('--s', step === 3 ? Math.min(1, s * 1.6).toFixed(3) : 0);
  }
  function update() {
    if (mobile.matches || still.matches) { if (last !== 99) { last = 99; steps.forEach((e) => e.classList.add('on')); paint(3, 1); layers.forEach((l) => { l.classList.add('on'); l.style.setProperty('--s', 1); }); probs.forEach((p) => p.classList.add('on')); } return; }
    const r = story.getBoundingClientRect();
    const total = r.height - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / total));
    const step = Math.min(3, Math.floor(p * 4));
    const s = p * 4 - step;
    pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
    bar.style.setProperty('--p', p.toFixed(4));
    paint(step, s); last = step;
  }
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } }, { passive: true });
  addEventListener('resize', update);
  mobile.addEventListener('change', () => { last = -1; update(); });
  update();
})();
