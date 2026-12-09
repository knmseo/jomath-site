// 강의 영상: 로그인 전에는 전체 목록(잠김) + 학년 필터, 로그인하면 내 반 영상만 보여 줍니다.
(function () {
  const F = [['all', '전체']].concat(GRADES);
  const tabs = document.getElementById('v-tabs'), grid = document.getElementById('vgrid'), count = document.getElementById('v-count');
  const modal = document.getElementById('vmodal'), frame = document.getElementById('vframe');
  const thumb = `https://i.ytimg.com/vi/${SITE.video}/hqdefault.jpg`;
  let f = 'all';
  function draw() {
    const u = Auth.user();
    tabs.hidden = !!u;
    tabs.innerHTML = u ? '' : F.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === f}" data-k="${k}">${t}</button>`).join('');
    const list = u ? VIDEOS.filter((v) => v[1] === u.cls) : VIDEOS.filter((v) => f === 'all' || v[0] === f);
    count.textContent = u ? `${u.cls} 영상 ${list.length}개 · ${u.name} 님` : `영상 ${list.length}개`;
    grid.innerHTML = (u && !list.length) ? '<p class="empty">아직 올라온 우리 반 영상이 없어요.</p>' : list.map((v) => `<button class="vcard" type="button" data-i="${VIDEOS.indexOf(v)}"><span class="thumb" style="background-image:url(${thumb})">${u ? '' : '<span class="lock">수강생 전용</span>'}<span class="play" aria-hidden="true">${u ? '▶' : '🔒'}</span><span class="len">${esc(v[4])}</span></span><h3>${esc(v[2])}</h3><span class="mono">${esc(v[1])} · ${esc(v[3])}</span></button>`).join('');
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { f = b.dataset.k; draw(); } });
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.vcard'); if (!b) return;
    if (!Auth.user()) { Auth.open('영상은 수강생만 볼 수 있어요.'); return; }
    const v = VIDEOS[+b.dataset.i];
    document.getElementById('vtitle').textContent = v[2];
    document.getElementById('vmeta').textContent = `${v[1]} · ${v[3]} · 예시 영상`;
    frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${SITE.video}?autoplay=1&rel=0" title="${esc(v[2])}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    modal.classList.add('open');
  });
  const close = () => { modal.classList.remove('open'); frame.innerHTML = ''; };
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.x')) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  Auth.on(draw); draw();
})();
