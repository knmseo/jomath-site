// 모든 페이지 공통: 상단 메뉴, 공지 한 줄(홈), 눈금자, 수강생 바로가기, 푸터, 로그인(체험용), 등장 효과.
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.esc = esc;
  const PAGES = [['curriculum.html', '커리큘럼'], ['schedule.html', '시간표'], ['videos.html', '강의 영상'], ['qna.html', '질의응답'], ['notice.html', '공지'], ['about.html', '소개']];
  const here = location.pathname.split('/').pop() || 'index.html';
  const body = document.body;

  // 새로고침하면 맨 위에서 시작 (뒤로 가기는 보던 위치 유지)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const skey = 'scroll:' + location.pathname;
  const navType = (performance.getEntriesByType('navigation')[0] || {}).type;
  addEventListener('pagehide', () => { try { sessionStorage.setItem(skey, String(scrollY)); } catch (e) {} });
  addEventListener('load', () => { let y = 0; if (navType === 'back_forward') { try { y = +sessionStorage.getItem(skey) || 0; } catch (e) {} } requestAnimationFrame(() => scrollTo(0, y)); });

  // ----- 로그인 (체험용: student / 1234) -----
  const AKEY = 'jomath_demo_user';
  const Auth = {
    user() {
      let u = null; try { u = JSON.parse(localStorage.getItem(AKEY) || 'null'); } catch (e) {}
      if (u && window.CLASSES && !CLASSES.some((c) => c.name === u.cls)) u.cls = '고2 대수'; // 예전 반 이름으로 저장된 체험 계정
      return u;
    },
    subs: [],
    on(fn) { this.subs.push(fn); },
    set(u) { try { u ? localStorage.setItem(AKEY, JSON.stringify(u)) : localStorage.removeItem(AKEY); } catch (e) {} this.subs.forEach((f) => f(u)); },
    open(reason) { openLogin(reason); }
  };
  window.Auth = Auth;

  // ----- 상단 메뉴 -----
  const links = PAGES.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const nav = document.createElement('header');
  nav.className = 'nav';
  nav.innerHTML = `<div class="nav-in"><a class="logo" href="index.html">${esc(SITE.name)}</a><nav class="nav-links" aria-label="주 메뉴">${links}</nav>
    <div class="nav-right"><span class="nav-auth"></span><a class="btn btn-ink btn-sm" href="apply.html">수강 신청<span class="dot">↗</span></a>
    <button class="burger" type="button" aria-label="메뉴 열기" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 9h14M5 15h14"/></svg></button></div></div>`;
  body.prepend(nav);
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.innerHTML = PAGES.concat([['apply.html', '수강 신청']]).map(([h, t], i) => `<a href="${h}">${t}<span>0${i + 1}</span></a>`).join('');
  nav.after(menu);
  const burger = $('.burger', nav);
  burger.addEventListener('click', () => { const o = !menu.classList.contains('open'); menu.classList.toggle('open', o); burger.setAttribute('aria-expanded', String(o)); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });

  function paintAuth(u) {
    $('.nav-auth', nav).innerHTML = u
      ? `<span class="nav-user"><b>${esc(u.name)}</b><button class="btn-plain" type="button" data-logout>로그아웃</button></span>`
      : `<button class="btn-plain" type="button" data-login>로그인</button>`;
  }
  nav.addEventListener('click', (e) => {
    if (e.target.closest('[data-login]')) openLogin();
    if (e.target.closest('[data-logout]')) Auth.set(null);
  });
  Auth.on(paintAuth); paintAuth(Auth.user());


  // ----- 왼쪽 눈금자 (64px마다 숫자) -----
  const ruler = document.createElement('div');
  ruler.className = 'ruler'; ruler.setAttribute('aria-hidden', 'true');
  body.append(ruler);
  const paintRuler = () => { let h = ''; for (let y = 64; y < innerHeight - 60; y += 64) h += `<span style="top:${y + 64}px">${y}</span>`; ruler.innerHTML = h; };
  paintRuler(); addEventListener('resize', paintRuler);

  // ----- 수강생 바로가기 -----
  if (body.dataset.page !== 'apply') {
    const q = document.createElement('nav');
    q.className = 'quick'; q.setAttribute('aria-label', '수강생 바로가기');
    q.innerHTML = '<span class="mono">수강생</span><a href="videos.html"><i></i>강의 영상</a><a href="qna.html"><i></i>질의응답</a>';
    body.append(q);

    // 홈: 첫 화면에서는 사진 아래 자리에 붙어 있다가, 스크롤하면 오른쪽 아래로 옮겨 갑니다 (다시 올라오면 돌아옵니다)
    const slot = document.getElementById('quick-slot');
    if (slot && 'IntersectionObserver' in window) {
      const still = matchMedia('(prefers-reduced-motion: reduce)');
      let docked = null;
      const place = (dock, animate) => {
        if (dock === docked) return;
        docked = dock;
        const a = q.getBoundingClientRect();
        if (dock) slot.append(q); else body.append(q);
        q.classList.toggle('docked', dock);
        if (!animate || still.matches) return;
        const b = q.getBoundingClientRect();
        q.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }],
          { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' });
      };
      let first = true;
      // 휴대폰에서는 붙지 않고 늘 오른쪽에 떠 있습니다
      const wide = matchMedia('(min-width: 961px)');
      let seen = false;
      const update = (animate) => place(seen && wide.matches, animate);
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; update(!first); first = false; }).observe(slot);
      wide.addEventListener('change', () => update(false));
    }
  }

  // ----- 푸터 -----
  const foot = document.createElement('footer');
  foot.className = 'foot';
  foot.innerHTML = `<div class="foot-in"><div style="display:flex;flex-direction:column;gap:8px"><span class="logo">${esc(SITE.name)}</span><span>${esc(SITE.address)}</span><a href="tel:${SITE.contact.replace(/[^0-9]/g, '')}">${esc(SITE.contact)}</a></div>
    <nav aria-label="하단 메뉴">${PAGES.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}<a href="apply.html">수강 신청</a></nav>
    <div class="mono"><span>© ${new Date().getFullYear()} ${esc(SITE.name)}</span><span>고등수학 · 내신 · 수능</span></div></div>`;
  body.append(foot);

  // ----- 로그인 창 -----
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="lg-t">
    <div class="dialog-head"><div><span class="mono lg-reason">수강생 전용</span><h2 id="lg-t">수강생 로그인</h2></div><button class="x" type="button" aria-label="닫기">×</button></div>
    <div class="field"><label for="lg-id">아이디</label><input class="input" id="lg-id" autocomplete="username"></div>
    <div class="field"><label for="lg-pw">비밀번호</label><input class="input" id="lg-pw" type="password" autocomplete="current-password"></div>
    <span class="err-t lg-err" hidden></span>
    <button class="btn btn-ink" type="button" style="justify-content:space-between" data-go>로그인<span class="dot">↗</span></button>
    <p class="hint">체험용입니다. 아이디 <code>student</code>, 비밀번호 <code>1234</code> 로 로그인해 보세요. 실제 계정 정보는 넣지 마세요.</p></div>`;
  body.append(modal);
  const lgErr = $('.lg-err', modal);
  function openLogin(reason) {
    $('.lg-reason', modal).textContent = reason || '수강생 전용';
    lgErr.hidden = true; modal.classList.add('open');
    setTimeout(() => $('#lg-id', modal).focus(), 50);
  }
  const closeLogin = () => modal.classList.remove('open');
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.x')) closeLogin(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLogin(); });
  const submit = () => {
    const id = $('#lg-id', modal).value.trim(), pw = $('#lg-pw', modal).value;
    if (id === 'student' && pw === '1234') { Auth.set({ name: '박지호', cls: '고2 대수' }); closeLogin(); $('#lg-pw', modal).value = ''; }
    else { lgErr.textContent = '아이디 또는 비밀번호가 맞지 않아요.'; lgErr.hidden = false; }
  };
  $('[data-go]', modal).addEventListener('click', submit);
  modal.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) submit(); });

  // ----- 스크롤하면 나타나기 -----
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  document.querySelectorAll('.reveal').forEach((el) => io ? io.observe(el) : el.classList.add('in'));
})();
