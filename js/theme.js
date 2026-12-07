// 테마 선택: 사이트 전체 색 조합을 바꿉니다. 고른 테마는 이 브라우저에 기억됩니다.
// <head>에서 바로(defer 없이) 불러와야 페이지가 처음부터 고른 색으로 그려집니다.
(function () {
  var THEMES = [
    ['cobalt', '코발트', '#FFFFFF', '#3D56AD'],
    ['midnight', '미드나잇', '#0B1530', '#4C7DFF'],
    ['graphite', '그래파이트', '#0E0F12', '#5B6CF0'],
    ['ivory', '아이보리', '#F6F6F4', '#2C47A8'],
    ['indigo', '인디고', '#2B3FA0', '#4C7DFF']
  ];
  var KEY = 'jomath_theme', root = document.documentElement, cur = 'cobalt';
  try { var saved = localStorage.getItem(KEY); if (THEMES.some(function (t) { return t[0] === saved; })) cur = saved; } catch (e) {}
  root.setAttribute('data-theme', cur);

  function set(id) {
    cur = id; root.setAttribute('data-theme', id);
    try { localStorage.setItem(KEY, id); } catch (e) {}
    var bs = document.querySelectorAll('.th-bar button');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-id') === id ? 'true' : 'false');
  }
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.createElement('div');
    bar.className = 'th-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', '테마 선택');
    bar.innerHTML = '<span class="th-label">테마</span>' + THEMES.map(function (t) {
      return '<button type="button" data-id="' + t[0] + '" aria-pressed="' + (t[0] === cur) + '" title="' + t[1] + '"><i style="background:linear-gradient(135deg,' + t[2] + ' 50%,' + t[3] + ' 50%)"></i><span>' + t[1] + '</span></button>';
    }).join('');
    bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) set(b.getAttribute('data-id')); });
    document.body.appendChild(bar);
  });
})();
