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

  // ----- 로그인 (Supabase) -----
  // Auth.user(): 로그인한 수강생·선생님 { id, name, cls(보여 주기용 "반1 / 반2"), classes(반 목록), role } 또는 null. 바뀌면 Auth.on(fn)으로 알려 줍니다.
  const SB = SITE.supabase || {};
  const sb = window.supabase && SB.url ? window.supabase.createClient(SB.url, SB.key) : null;
  window.sb = sb;

  // ----- 반 목록 (선생님 화면 > 반에서 관리) -----
  // CLASSES: 열린 반만 (시간표·수강 신청·코드 발급), ALL_CLASSES: 닫힌 반 포함. 표를 못 읽으면 data.js의 예비 목록을 씀.
  window.ALL_CLASSES = CLASSES.map((c, i) => ({ ...c, open: true, sort: i }));
  const toClass = (r) => ({ id: r.id, g: r.g, name: r.name, days: r.days || [], time: `${r.start_time}–${r.end_time}`, start: r.start_time, end: r.end_time, subject: r.subject, tone: r.tone, open: r.open, sort: r.sort });
  window.loadClasses = async function () {
    if (!sb) return;
    const { data, error } = await sb.from('classes').select('*').order('sort').order('id');
    if (error || !data || !data.length) return;
    ALL_CLASSES.length = 0; data.map(toClass).forEach((c) => ALL_CLASSES.push(c));
    CLASSES.length = 0; ALL_CLASSES.filter((c) => c.open).forEach((c) => CLASSES.push(c));
  };
  window.ClassesReady = Promise.race([window.loadClasses().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  const MKEY = 'jomath_me';
  let me = null; try { me = JSON.parse(localStorage.getItem(MKEY) || 'null'); } catch (e) {}
  const Auth = {
    user() { return me; },
    subs: [],
    on(fn) { this.subs.push(fn); },
    set(u) {
      const same = JSON.stringify(u) === JSON.stringify(me);
      me = u; try { u ? localStorage.setItem(MKEY, JSON.stringify(u)) : localStorage.removeItem(MKEY); } catch (e) {}
      if (!same) this.subs.forEach((f) => f(u));
    },
    open(reason) { openLogin(reason); },
    // 학생은 아이디만, 선생님은 이메일로 로그인
    email(id) { id = id.trim().toLowerCase(); return id.includes('@') ? id : id + '@' + SITE.studentDomain; },
    async load() {
      if (!sb) return Auth.set(null);
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return Auth.set(null);
      const { data: p } = await sb.from('profiles').select('id,name,cls,classes,role').eq('id', session.user.id).maybeSingle();
      Auth.set(p && p.role !== 'pending' ? { id: p.id, name: p.name, cls: p.cls, classes: p.classes || (p.cls ? [p.cls] : []), role: p.role } : null);
    },
    async logout() { if (sb) await sb.auth.signOut(); Auth.set(null); }
  };
  window.Auth = Auth;
  if (sb) {
    Auth.ready = Auth.load().catch(() => {});
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') setTimeout(() => Auth.load(), 0); });
  } else { Auth.ready = Promise.resolve(); Auth.set(null); }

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
      ? `<span class="nav-user">${u.role === 'teacher' ? '<a class="btn-plain" href="teacher.html">선생님 화면</a>' : `<b>${esc(u.name)}</b>`}<button class="btn-plain" type="button" data-logout>로그아웃</button></span>`
      : `<button class="btn-plain" type="button" data-login>로그인</button>`;
  }
  nav.addEventListener('click', (e) => {
    if (e.target.closest('[data-login]')) openLogin();
    if (e.target.closest('[data-logout]')) Auth.logout();
  });
  Auth.on(paintAuth); paintAuth(Auth.user());


  // ----- 왼쪽 눈금자 (64px마다 숫자) -----
  const ruler = document.createElement('div');
  ruler.className = 'ruler'; ruler.setAttribute('aria-hidden', 'true');
  body.append(ruler);
  const paintRuler = () => { let h = ''; for (let y = 64; y < innerHeight - 60; y += 64) h += `<span style="top:${y + 64}px">${y}</span>`; ruler.innerHTML = h; };
  paintRuler(); addEventListener('resize', paintRuler);

  // ----- 수강생 바로가기 -----
  if (body.dataset.page !== 'apply' && body.dataset.page !== 'teacher') {
    const q = document.createElement('nav');
    q.className = 'quick'; q.setAttribute('aria-label', '수강생 바로가기');
    q.innerHTML = '<span class="mono">수강생</span><a href="videos.html"><i></i>강의 영상</a><a href="qna.html"><i></i>질의응답</a><a href="wrong.html"><i></i>오답노트</a>';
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
    <div class="dialog-head"><div><span class="mono lg-reason">수강생 전용</span><h2 id="lg-t">로그인</h2></div><button class="x" type="button" aria-label="닫기">×</button></div>
    <div class="field"><label for="lg-id">아이디</label><input class="input" id="lg-id" autocomplete="username" autocapitalize="off" spellcheck="false"></div>
    <div class="field"><label for="lg-pw">비밀번호</label><input class="input" id="lg-pw" type="password" autocomplete="current-password"></div>
    <span class="err-t lg-err" hidden></span>
    <button class="btn btn-ink" type="button" style="justify-content:space-between" data-go><span class="lg-label">로그인</span><span class="dot">↗</span></button>
    <p class="hint">처음이면 수강 등록 때 받은 가입 코드로 먼저 <a href="join.html" style="text-decoration:underline;text-underline-offset:3px">가입</a>해 주세요.</p></div>`;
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
  let busy = false;
  const submit = async () => {
    const id = $('#lg-id', modal).value.trim(), pw = $('#lg-pw', modal).value;
    const fail = (t) => { lgErr.textContent = t; lgErr.hidden = false; };
    if (!id || !pw) return fail('아이디와 비밀번호를 입력해 주세요.');
    if (!sb) return fail('지금은 로그인할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (busy) return; busy = true; $('.lg-label', modal).textContent = '확인 중…';
    const { error } = await sb.auth.signInWithPassword({ email: Auth.email(id), password: pw });
    if (!error) await Auth.load();
    busy = false; $('.lg-label', modal).textContent = '로그인';
    if (error) return fail(/invalid/i.test(error.message) ? '아이디 또는 비밀번호가 맞지 않아요.' : '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.');
    if (!Auth.user()) { await sb.auth.signOut(); return fail('아직 수강생으로 등록되지 않은 계정이에요. 선생님께 문의해 주세요.'); }
    closeLogin(); $('#lg-pw', modal).value = ''; lgErr.hidden = true;
  };
  $('[data-go]', modal).addEventListener('click', submit);
  modal.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) submit(); });

  // ----- 탭: 선택 표시가 미끄러지듯 이동 (페이지가 탭을 다시 그려도 따라감) -----
  function slideTabs(t) {
    const place = () => {
      const b = t.querySelector('button[aria-selected="true"]');
      if (!b || !b.offsetWidth) return;
      t.style.setProperty('--tx', b.offsetLeft + 'px'); t.style.setProperty('--tw', b.offsetWidth + 'px');
      if (!t.classList.contains('ready')) requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('ready')));
    };
    t.classList.add('slide');
    new MutationObserver(place).observe(t, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
    addEventListener('resize', place);
    if (document.fonts) document.fonts.ready.then(place);
    place();
  }
  document.querySelectorAll('.tabs').forEach(slideTabs);

  // ----- 스크롤하면 나타나기 -----
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  document.querySelectorAll('.reveal').forEach((el) => io ? io.observe(el) : el.classList.add('in'));
})();
