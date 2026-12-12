// 홈 전용: 첫 화면의 최신 공지 한 줄.
(function () {
  const el = document.getElementById('hero-notice');
  if (!el) return;
  function draw(n) {
    if (!n) return;
    el.innerHTML = `<span class="tag">공지사항</span><b>${esc(n[1])}</b><span class="date">${esc(n[2])}</span><span class="more">전체 보기 →</span>`;
  }
  draw(NOTICES[0]);
  window.loadYehanNotices?.().then(([latest]) => draw(latest));
})();
