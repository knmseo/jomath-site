// 사이트 공통 정보: 여기 값만 바꾸면 모든 페이지 하단(푸터)에 반영됩니다.
// 바꾼 뒤에는 모든 html 파일의 ?v= 숫자를 하나 올려 주세요.
window.SITE = {
  address: '[학원명 · 주소]',  // 학원명과 주소
  contact: '[문의 연락처]'     // 문의 전화번호
};

// 새로고침하면 항상 맨 위에서 시작합니다 (페이지가 그려진 뒤 아래로 튀는 현상 방지).
// 뒤로 가기로 돌아올 때는 브라우저가 원래 위치를 그대로 기억합니다.
{
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (nav && nav.type === 'reload' && 'scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });
  }
}
