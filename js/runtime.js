// 템플릿 엔진: 모든 페이지 공통. 고칠 일이 없는 파일입니다.
(function(){
  class DCLogic {
    constructor(props){ this.props = props || {}; this.state = {}; }
    setState(p){ Object.assign(this.state, typeof p === 'function' ? p(this.state, this.props) : p); schedule(); }
    forceUpdate(){ schedule(); }
  }
  window.DCLogic = DCLogic;
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  function look(path, scope){
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  }
  const str = (v) => (v == null ? '' : String(v));
  function interp(text, scope){ return text.replace(HOLE, (_, p) => str(look(p, scope))); }
  const EVENTS = { onclick: 'click', onchange: 'input', oninput: 'input', onsubmit: 'submit', onkeydown: 'keydown', onkeyup: 'keyup', onfocus: 'focus', onblur: 'blur', onmouseenter: 'mouseenter', onmouseleave: 'mouseleave' };

  /* ---- build a virtual copy of the page from the template ---- */
  function renderChildren(src, parent, scope){ for (const n of src.childNodes) renderNode(n, parent, scope); }
  function renderNode(n, parent, scope){
    if (n.nodeType === 3){ parent.appendChild(document.createTextNode(interp(n.nodeValue, scope))); return; }
    if (n.nodeType !== 1) return;
    if (n.localName === 'template' && n.dataset.sc){
      if (n.dataset.sc === 'for'){
        const list = look(n.getAttribute('list').match(WHOLE)[1], scope) || [];
        const as = n.getAttribute('as') || 'item';
        list.forEach((item, i) => renderChildren(n.content, parent, Object.assign(Object.create(scope), { [as]: item, $index: i })));
      } else if (look(n.getAttribute('value').match(WHOLE)[1], scope)) {
        renderChildren(n.content, parent, scope);
      }
      return;
    }
    const el = document.createElementNS(n.namespaceURI, n.localName);
    el.__h = {};
    for (const a of n.attributes){
      if (a.name.startsWith('hint-')) continue;
      const m = a.value.match(WHOLE);
      if (EVENTS[a.name]){ const fn = m ? look(m[1], scope) : null; if (typeof fn === 'function') el.__h[EVENTS[a.name]] = fn; continue; }
      if (m){
        const v = look(m[1], scope);
        if (a.name === 'value'){ el.__val = str(v); el.setAttribute('value', str(v)); continue; }
        if (a.name === 'disabled' || a.name === 'checked'){ if (v) el.setAttribute(a.name, ''); continue; }
        if (v === false || v == null) continue;
        el.setAttribute(a.name, str(v));
      } else {
        el.setAttribute(a.name, a.value.indexOf('{{') >= 0 ? interp(a.value, scope) : a.value);
      }
    }
    renderChildren(n.localName === 'template' ? n.content : n, el, scope);
    parent.appendChild(el);
  }

  /* ---- patch the live page in place, so nothing reloads ---- */
  function bind(el, handlers){
    el.__h = handlers; el.__b = el.__b || {};
    for (const type in handlers){
      if (!el.__b[type]){ el.__b[type] = true; el.addEventListener(type, (e) => { const f = el.__h[type]; if (f) f(e); }); }
    }
  }
  function adopt(n){ // first mount of a new node: bind its handlers and value
    if (n.nodeType !== 1) return n;
    if (n.__h) bind(n, n.__h);
    if (n.__val !== undefined) n.value = n.__val;
    for (const c of n.childNodes) adopt(c);
    return n;
  }
  function morph(o, n){
    for (const a of Array.from(o.attributes)) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
    for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    bind(o, n.__h || {});
    if (n.__val !== undefined && o.value !== n.__val && !(o === document.activeElement && composing)) o.value = n.__val;
    morphChildren(o, n);
  }
  function morphChildren(op, np){
    const oc = Array.from(op.childNodes), nc = Array.from(np.childNodes);
    for (let i = 0; i < nc.length; i++){
      const o = oc[i], n = nc[i];
      if (!o){ op.appendChild(adopt(n)); continue; }
      if (o.nodeType === n.nodeType && (o.nodeType === 3 || o.localName === n.localName)){
        if (o.nodeType === 3){ if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
        else morph(o, n);
      } else op.replaceChild(adopt(n), o);
    }
    for (let i = nc.length; i < oc.length; i++) oc[i].remove();
  }


  /* ---- demo login (shared across pages via localStorage) ---- */
  const AUTH = (function(){
    const KEY = 'jomath_demo_user';
    let user = null; try { user = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    const st = { modal: false, id: '', pw: '', err: '', loading: false, reason: '' };
    const save = (u) => { user = u; try { u ? localStorage.setItem(KEY, JSON.stringify(u)) : localStorage.removeItem(KEY); } catch (e) {} };
    const set = (p) => { Object.assign(st, p); schedule(); };
    const api = {
      user: () => user,
      open: (reason) => set({ modal: true, err: '', reason: reason || '', id: '', pw: '' }),
      vals: () => ({
        in: !!user, out: !user, name: user ? user.name : '', cls: user ? user.cls : '',
        modal: st.modal, id: st.id, pw: st.pw, err: st.err, hasErr: !!st.err, loading: st.loading, reason: st.reason, hasReason: !!st.reason,
        btnLabel: st.loading ? '로그인 중…' : '로그인',
        open: () => api.open(''),
        close: () => set({ modal: false }),
        stop: (e) => e.stopPropagation(),
        logout: () => { save(null); schedule(); },
        onId: (e) => set({ id: e.target.value, err: '' }),
        onPw: (e) => set({ pw: e.target.value, err: '' }),
        onKey: (e) => { if (e.key === 'Enter') api.vals().submit(); },
        submit: () => {
          if (st.loading) return;
          if (!st.id.trim() || !st.pw) { set({ err: '아이디와 비밀번호를 입력해 주세요.' }); return; }
          set({ loading: true, err: '' });
          setTimeout(() => {
            if (st.id.trim() === 'student' && st.pw === '1234') { save({ name: '박지호', cls: '고2 A반' }); set({ loading: false, modal: false, id: '', pw: '' }); }
            else set({ loading: false, err: '아이디 또는 비밀번호가 맞지 않아요. 체험용 계정은 student / 1234 입니다.' });
          }, 700);
        }
      })
    };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.modal) set({ modal: false }); });
    return api;
  })();
  window.JoAuth = AUTH;

  let comp, root, tpl, queued = false, composing = false;
  document.addEventListener('compositionstart', () => { composing = true; });
  document.addEventListener('compositionend', (e) => { composing = false; e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  function schedule(){ if (!queued && !composing){ queued = true; requestAnimationFrame(() => { queued = false; render(); }); } }
  function render(){
    const frag = document.createElement('div');
    renderChildren(tpl.content, frag, Object.assign(Object.create(comp.renderVals()), { auth: AUTH.vals(), site: window.SITE || {} }));
    if (!root.firstChild){ while (frag.firstChild) root.appendChild(adopt(frag.firstChild)); }
    else morphChildren(root, frag);
  }
  window.addEventListener('DOMContentLoaded', () => {
    root = document.getElementById('app'); tpl = document.getElementById('tpl');
    comp = new window.Component({});
    render();
    if (comp.componentDidMount) comp.componentDidMount();
  });
})();
