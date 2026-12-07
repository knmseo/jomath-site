// 소개: 리포트 예시의 20문항 채점 칸.
(function () {
  const WRONG = [4, 9, 17];
  document.getElementById('about-marks').innerHTML = Array.from({ length: 20 }, (_, i) => `<span class="mark ${WRONG.includes(i + 1) ? 'no' : 'ok'}">${i + 1}</span>`).join('');
})();
