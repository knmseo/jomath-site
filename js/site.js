// 사이트 공통 정보: 여기 값만 바꾸면 모든 페이지 하단(푸터)에 반영됩니다.
// 바꾼 뒤에는 모든 html 파일의 ?v= 숫자를 하나 올려 주세요.
window.SITE = {
  address: '[학원명 · 주소]',  // 학원명과 주소
  contact: '[문의 연락처]'     // 문의 전화번호
};

// 새로고침하면 항상 맨 위에서 시작합니다 (페이지가 그려진 뒤 아래로 튀는 현상 방지).
// 뒤로 가기로 돌아올 때만 보던 위치로 돌려 놓습니다.
{
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const key = 'scroll:' + location.pathname;
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  const back = nav && nav.type === 'back_forward';
  addEventListener('pagehide', () => { try { sessionStorage.setItem(key, String(scrollY)); } catch (e) {} });
  addEventListener('load', () => {
    let y = 0;
    if (back) { try { y = Number(sessionStorage.getItem(key)) || 0; } catch (e) {} }
    requestAnimationFrame(() => window.scrollTo(0, y));
  });
}
