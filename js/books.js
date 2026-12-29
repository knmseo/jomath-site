// 선생님 화면 > 교재: 교재 PDF 올리기, 문제 위치 자동 찾기, 상자 고치기.
// 문제 번호(예: 001)를 PDF 글자에서 찾고, 다음 번호 전까지를 그 문제로 잡은 뒤 빈 여백을 잘라 냅니다.
// 자동으로 못 찾거나 잘못 잡힌 상자는 끌어서 옮기고, 모서리로 크기를 바꾸고, 번호를 고칠 수 있습니다.
// 위치는 PDF 단위(pt)로 저장하고, 오답노트는 서버(Edge Function "wrongnote")가 만듭니다.
(function () {
  // ===== 1. 문제 번호 찾기 (글자 정보만 쓰는 순수 함수: 테스트에서도 그대로 씀) =====
  // pages: [{ w, h, items: [{ s, x, y, w, h }] }]  (y는 쪽 위에서부터, 단위 pt)
  // 돌려줌: [{ p, n, x, y, w, h }]  (같은 좌표계)
  function detect(pages) {
    const g = detectGrid(pages), f = detectFlow(pages);
    // 칸 방식이 더 많이(거의 비슷하게라도) 찾으면 칸 방식, 아니면 번호 흐름 방식
    return g && g.length >= f.length * 0.9 ? g : f;
  }
  function detectFlow(pages) {
    const cands = [];
    pages.forEach((pg, p) => {
      pg.items.forEach((it) => {
        const m = /^\s*(\d{1,4})\s*[.)]?\s*$/.exec(it.s || '');
        if (!m || it.y < pg.h * 0.04 || it.y > pg.h * 0.93) return; // 머리글·쪽 번호 자리 제외
        // 줄의 맨 앞이어야 함 (같은 줄, 같은 단에서 왼쪽에 다른 글자가 없음)
        const lineStart = !pg.items.some((o) => o !== it && Math.abs(o.y - it.y) < it.h * 0.6 && o.x + o.w <= it.x + 1 && it.x - (o.x + o.w) < it.h * 1.5);
        const rightText = pg.items.some((o) => o !== it && o.y < it.y + it.h * 3 && o.y + o.h > it.y - it.h * 0.5 && o.x + o.w > it.x + it.w && o.x - (it.x + it.w) < pg.w * 0.15);
        if (lineStart && rightText) cands.push({ p, s: m[1], v: +m[1], x: it.x, y: it.y, w: it.w, h: it.h });
      });
    });
    if (!cands.length) return [];
    // 단(세로줄)의 왼쪽 끝: 번호들이 같은 x에 모이는 곳
    const cols = [];
    cands.slice().sort((a, b) => a.x - b.x).forEach((c) => {
      const g = cols.find((k) => Math.abs(k.x - c.x) < 8);
      if (g) { g.n++; g.x = (g.x * (g.n - 1) + c.x) / g.n; } else cols.push({ x: c.x, n: 1 });
    });
    const okCols = cols.filter((k) => k.n >= 2 || cands.length < 4).sort((a, b) => a.x - b.x);
    let list = cands.map((c) => ({ ...c, col: okCols.findIndex((k) => Math.abs(k.x - c.x) < 8) })).filter((c) => c.col >= 0);
    list.sort((a, b) => a.p - b.p || a.col - b.col || a.y - b.y);
    // 번호가 차례대로 이어지는 가장 긴 줄기만 남김 (보기 번호 "2" 같은 것 걸러냄). 단원마다 1번부터 다시 시작해도 됨.
    const n = list.length, best = new Array(n).fill(1), prev = new Array(n).fill(-1);
    for (let j = 0; j < n; j++) for (let i = Math.max(0, j - 60); i < j; i++) {
      const d = list[j].v - list[i].v;
      if (((d >= 1 && d <= 10) || list[j].v <= 1) && best[i] + 1 > best[j]) { best[j] = best[i] + 1; prev[j] = i; }
    }
    let end = 0; for (let j = 1; j < n; j++) if (best[j] > best[end]) end = j;
    const keep = []; for (let j = end; j >= 0; j = prev[j]) keep.unshift(list[j]);
    list = keep;
    // 단원마다 번호가 다시 시작하면 "단원-번호"로 (예: 2-001)
    let ch = 1, restarted = false;
    list.forEach((c, i) => { if (i && c.v <= list[i - 1].v) { ch++; restarted = true; } c.ch = ch; });
    // 상자: 번호 위치에서 같은 단의 다음 번호 전까지 (마지막 문제는 쪽 아래 여백까지)
    const out = [];
    pages.forEach((pg, p) => {
      const on = list.filter((c) => c.p === p);
      const colsHere = [...new Set(on.map((c) => c.col))].sort((a, b) => a - b);
      colsHere.forEach((ci, k) => {
        const left = okCols[ci].x;
        const nextLeft = k + 1 < colsHere.length ? okCols[colsHere[k + 1]].x : null;
        const inCol = pg.items.filter((o) => o.x >= left - 4 && (nextLeft == null || o.x < nextLeft - 4) && o.y < pg.h * 0.93);
        const right = nextLeft != null ? nextLeft - 10 : Math.min(pg.w - 8, Math.max(left + 40, ...inCol.map((o) => o.x + o.w)) + 4);
        const mine = on.filter((c) => c.col === ci).sort((a, b) => a.y - b.y);
        mine.forEach((c, i) => {
          const top = c.y - 4;
          const limit = i + 1 < mine.length ? mine[i + 1].y - 6 : pg.h * 0.93;
          const below = inCol.filter((o) => o.y >= top && o.y + o.h <= limit + 2);
          const textBottom = Math.max(c.y + c.h, ...below.map((o) => o.y + o.h)) + 4;
          out.push({ p, n: restarted ? `${c.ch}-${c.s}` : c.s, x: left - 4, y: top, w: right - left + 4, h: (i + 1 < mine.length ? limit : textBottom) - top, limit: limit - top });
        });
      });
    });
    return out;
  }

  // 교재가 쪽마다 같은 칸(예: 2×2)에 문제를 놓는 경우: 번호가 여러 쪽에서 같은 자리에 반복되는 것을 찾아 칸을 정합니다.
  // 칸이 보이면 그 칸 전체를 한 문제로 잡고(번호 아래 수식·그림 포함), 번호가 없는 칸(표지·빈 칸)은 건너뜁니다.
  function detectGrid(pages) {
    const num = (it) => /^\s*(\d{1,4})\s*[.)]?\s*$/.exec(it.s || '');
    const spots = [];
    pages.forEach((pg, p) => pg.items.forEach((it) => {
      const m = num(it);
      if (m && it.y > pg.h * 0.04 && it.y < pg.h * 0.93) spots.push({ p, s: m[1], x: it.x, y: it.y, h: it.h, side: p % 2 });
    }));
    // 같은 자리(가로 ±5pt, 세로 ±16pt)에 번호가 여러 쪽 반복되면 칸 (홀짝 쪽은 여백이 달라 따로)
    const slots = [];
    spots.forEach((c) => {
      let g = slots.find((k) => k.side === c.side && Math.abs(k.x - c.x) < 5 && Math.abs(k.y - c.y) < 16);
      if (!g) slots.push(g = { side: c.side, x: c.x, y: c.y, pages: new Set() });
      g.pages.add(c.p);
    });
    const need = Math.max(3, Math.floor(pages.length * 0.04));
    const good = slots.filter((k) => k.pages.size >= need);
    if (good.length < 2) return null;
    const out = [];
    [0, 1].forEach((side) => {
      const ks = good.filter((k) => k.side === side);
      if (!ks.length) return;
      const sidePages = pages.map((pg, p) => ({ pg, p })).filter((o) => o.p % 2 === side);
      // 번호보다 왼쪽으로 내어 쓴 본문 폭(예: 번호 96pt, 본문 85pt) → 칸의 왼쪽 끝
      const offs = [];
      sidePages.forEach(({ pg, p }) => spots.filter((c) => c.p === p).forEach((c) => {
        const inCol = pg.items.filter((o) => o.x >= c.x - 40 && o.x < c.x + 150 && o.y > c.y && o.y < c.y + 60);
        if (inCol.length > 2) offs.push(c.x - Math.min(...inCol.map((o) => o.x)));
      }));
      offs.sort((a, b) => a - b);
      const off = Math.max(0, Math.min(40, offs.length ? offs[Math.floor(offs.length / 2)] : 0));
      sidePages.forEach(({ pg, p }) => {
        const here = spots.filter((c) => c.p === p && ks.some((k) => Math.abs(k.x - c.x) < 6 && Math.abs(k.y - c.y) < 16));
        const rightMax = Math.max(...pg.items.filter((o) => o.y > pg.h * 0.04 && o.y < pg.h * 0.93).map((o) => o.x + o.w), 0);
        here.forEach((c) => {
          // 오른쪽 칸: 이 번호보다 40pt 이상 오른쪽에 있는 가장 가까운 칸 / 아래 칸: 같은 세로줄에서 가장 가까운 아래 칸
          const nx = ks.filter((k) => k.x > c.x + 40).map((k) => k.x);
          const ny = ks.filter((k) => Math.abs(k.x - c.x) < 40 && k.y > c.y + 40).map((k) => k.y - 16);
          const left = Math.max(2, c.x - off - 5);
          const right = nx.length ? Math.min(...nx) - off - 6 : Math.min(pg.w - 6, Math.max(rightMax, c.x + 120) + 6);
          const top = c.y - 4;
          const limit = ny.length ? Math.min(...ny) - 8 : pg.h * 0.93;
          const inCell = pg.items.filter((o) => o.x >= left - 2 && o.x < right && o.y >= top && o.y + o.h <= limit + 2);
          const textBottom = Math.max(c.y + c.h, ...inCell.map((o) => o.y + o.h)) + 6;
          out.push({ p, n: c.s, x: left, y: top, w: right - left, h: textBottom - top, limit: limit - top, grid: true });
        });
      });
    });
    out.sort((a, b) => a.p - b.p || a.x - b.x || a.y - b.y);
    return out.length ? out : null;
  }

  // 글자 없는 그림까지 포함하도록, 그려진 쪽 그림에서 상자 아래쪽 빈 줄을 잘라 냄
  // img: ImageData(쪽 전체), s: 그림 배율(px/pt). 아래 한계(limit)까지 보고 마지막 잉크 줄 + 여유
  function trimByInk(box, img, s) {
    const x0 = Math.max(0, Math.floor(box.x * s)), x1 = Math.min(img.width, Math.ceil((box.x + box.w) * s));
    const y0 = Math.max(0, Math.floor(box.y * s)), y1 = Math.min(img.height, Math.ceil((box.y + (box.limit || box.h)) * s));
    const d = img.data, W = img.width;
    const dark = (x, y) => { const i = (y * W + x) * 4; return d[i + 3] > 40 && (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) < 205; };
    // 세로 구분선(단 사이 줄)은 잉크로 치지 않음: 위아래로 거의 다 칠해진 세로줄
    const rows = Math.max(1, Math.floor((y1 - y0) / 2)), rule = new Uint8Array(x1 - x0);
    for (let x = x0; x < x1; x++) { let c = 0; for (let y = y0; y < y1; y += 2) if (dark(x, y)) c++; if (c > rows * 0.7) rule[x - x0] = 1; }
    const ink = (x, y) => !rule[x - x0] && dark(x, y);
    let lastX = -1;
    for (let x = x1 - 1; x >= x0 && lastX < 0; x--) if (!rule[x - x0]) for (let y = y0; y < y1; y += 2) if (dark(x, y)) { lastX = x; break; }
    if (lastX < 0) return box;
    let last = -1;
    for (let y = y1 - 1; y >= y0 && last < 0; y--) for (let x = x0; x <= lastX; x++) if (ink(x, y)) { last = y; break; }
    if (last < 0) return box;
    const h = Math.min(box.limit || box.h, (last + 1) / s - box.y + 5);
    const w = Math.min(box.w, (lastX + 1) / s - box.x + 5);
    return { ...box, h: Math.max(16, h), w: Math.max(40, w) };
  }

  if (typeof module !== 'undefined') { module.exports = { detect, detectGrid, detectFlow, trimByInk }; return; }

  // ===== 2. PDF 읽기 (pdf.js) =====
  const PDFJS = window.PDFJS_BASE || 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  let lib = null;
  async function pdfjs() {
    if (!lib) { lib = await import(PDFJS + 'pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; }
    return lib;
  }
  async function openPdf(bytes) { const L = await pdfjs(); return L.getDocument({ data: bytes }).promise; }
  async function pageText(page) {
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    return {
      w: vp.width, h: vp.height, vp,
      items: tc.items.filter((it) => (it.str && it.str.trim()) || it.width > 0.5).map((it) => {
        const t = it.transform, h = Math.hypot(t[2], t[3]) || it.height || 10;
        const [x, y] = vp.convertToViewportPoint(t[4], t[5]);
        return { s: it.str.trim() ? it.str : '', x, y: y - h, w: it.width, h };
      }),
    };
  }
  async function render(page, scale, canvas) {
    const vp = page.getViewport({ scale });
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return ctx;
  }
  // 화면 좌표(위에서부터, 배율 1) ↔ PDF 좌표(아래에서부터)
  function toPdf(vp, b) {
    const [ax, ay] = vp.convertToPdfPoint(b.x, b.y), [bx, by] = vp.convertToPdfPoint(b.x + b.w, b.y + b.h);
    const r = (v) => Math.round(v * 10) / 10;
    return { n: b.n, p: b.p, x: r(Math.min(ax, bx)), y: r(Math.min(ay, by)), w: r(Math.abs(bx - ax)), h: r(Math.abs(by - ay)) };
  }
  function fromPdf(vp, q) {
    const [ax, ay] = vp.convertToViewportPoint(q.x, q.y), [bx, by] = vp.convertToViewportPoint(q.x + q.w, q.y + q.h);
    return { n: q.n, p: q.p, x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
  }

  // 자동 찾기: 쪽마다 글자 읽기 → 번호 찾기 → 그림으로 아래 여백 정리
  async function autoDetect(doc, onProgress, onlyPage) {
    const texts = [];
    for (let i = 1; i <= doc.numPages; i++) {
      texts.push(await pageText(await doc.getPage(i)));
      if (onProgress && i % 5 === 0) onProgress(`글자 읽는 중… ${i}/${doc.numPages}쪽`);
    }
    let boxes = detect(texts);
    if (onlyPage != null) boxes = boxes.filter((b) => b.p === onlyPage);
    const canvas = document.createElement('canvas'), S = 1.5;
    const pagesWith = [...new Set(boxes.filter((b) => b.limit && b.limit > b.h - 1).map((b) => b.p))];
    for (let k = 0; k < pagesWith.length; k++) {
      const p = pagesWith[k];
      const ctx = await render(await doc.getPage(p + 1), S, canvas);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      boxes = boxes.map((b) => (b.p === p ? trimByInk(b, img, S) : b));
      if (onProgress && k % 5 === 0) onProgress(`여백 정리 중… ${k + 1}/${pagesWith.length}쪽`);
    }
    return { boxes: boxes.map(({ limit, grid, ...b }) => b), texts };
  }

  // ===== 3. 상자 편집기 =====
  const esc = window.esc;
  const sortKey = (a, b) => a.p - b.p || (Math.abs(a.x - b.x) > 30 ? a.x - b.x : 0) || a.y - b.y;

  async function openEditor(root, { book, bytes, onSaved, onClose }) {
    root.innerHTML = '<p class="empty mono">교재를 여는 중…</p>';
    let doc;
    try { doc = await openPdf(bytes); } catch (e) { root.innerHTML = '<p class="empty">PDF를 열지 못했어요. 다른 파일로 다시 올려 주세요.</p>'; return; }
    const vps = [];
    for (let i = 1; i <= doc.numPages; i++) vps.push((await doc.getPage(i)).getViewport({ scale: 1 }));
    let boxes = (book.problems || []).filter((q) => vps[q.p]).map((q) => fromPdf(vps[q.p], q));
    let page = boxes.length ? boxes[0].p : 0, sel = null, adding = false, dirty = false;

    root.innerHTML = `<div class="be">
      <div class="be-top">
        <input class="input be-title" value="${esc(book.title)}" maxlength="60" aria-label="교재 이름">
        <label class="be-check"><input type="checkbox" ${book.active !== false ? 'checked' : ''} data-active> 수강생에게 보이기</label>
        <span class="be-count mono"></span>
        <button class="btn btn-ink btn-sm" type="button" data-besave>저장<span class="dot">↗</span></button>
        <button class="btn-plain" type="button" data-close>목록으로</button>
      </div>
      <div class="be-cls"><b>쓰는 반</b>${(window.ALL_CLASSES || window.CLASSES || []).filter((c) => c.open !== false || (book.classes || []).includes(c.name)).map((c) => `<label class="be-check"><input type="checkbox" data-cls value="${esc(c.name)}" ${(book.classes || []).includes(c.name) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}<span class="mono be-cls-note">체크한 반 학생에게만 이 교재가 보여요. 하나도 안 고르면 모든 반에 보여요.</span></div>
      <p class="t-help be-help">빨간 상자가 한 문제입니다. 상자를 끌어 옮기고, 오른쪽 아래 모서리로 크기를 바꿔요. 상자 위 번호를 누르면 번호를 고칠 수 있어요. 빠진 문제는 <b>상자 추가</b>를 누르고 문제 둘레를 끌어 그리면 됩니다.</p>
      <div class="be-bar">
        <button class="btn-plain" type="button" data-prev aria-label="이전 쪽">←</button>
        <span class="mono be-page"></span>
        <button class="btn-plain" type="button" data-next aria-label="다음 쪽">→</button>
        <input class="input be-go" type="number" min="1" max="${doc.numPages}" aria-label="쪽 번호로 가기" placeholder="쪽">
        <span class="be-sp"></span>
        <button class="btn btn-line btn-sm" type="button" data-add>상자 추가</button>
        <button class="btn btn-line btn-sm" type="button" data-del disabled>상자 삭제</button>
        <button class="btn btn-line btn-sm" type="button" data-redetect>이 쪽 다시 찾기</button>
        <button class="btn btn-line btn-sm" type="button" data-redetect-all>전체 다시 찾기</button>
      </div>
      <p class="be-msg mono" aria-live="polite"></p>
      <div class="be-stage"><canvas></canvas><div class="be-layer"></div></div>
    </div>`;
    const $ = (s) => root.querySelector(s);
    const canvas = $('.be-stage canvas'), layer = $('.be-layer'), stage = $('.be-stage');
    const msg = (t) => { $('.be-msg').textContent = t || ''; };
    let scale = 1, seq = 0;

    function count() {
      const labels = boxes.map((b) => b.n), dup = [...new Set(labels.filter((n, i) => labels.indexOf(n) !== i))];
      $('.be-count').innerHTML = `문제 ${boxes.length}개${dup.length ? ` · <span class="be-warn">번호 겹침: ${esc(dup.slice(0, 6).join(', '))}${dup.length > 6 ? ' …' : ''}</span>` : ''}`;
    }
    function drawBoxes() {
      const pb = boxes.filter((b) => b.p === page);
      layer.innerHTML = pb.map((b) => {
        const i = boxes.indexOf(b);
        return `<div class="be-box${sel === i ? ' sel' : ''}" data-i="${i}" style="left:${b.x * scale}px;top:${b.y * scale}px;width:${b.w * scale}px;height:${b.h * scale}px">
          <button class="be-lab" type="button" data-label>${esc(b.n)}</button><span class="be-h" data-h></span></div>`;
      }).join('');
      $('[data-del]').disabled = sel == null;
      count();
    }
    async function drawPage() {
      const my = ++seq;
      $('.be-page').textContent = `${page + 1} / ${doc.numPages}쪽`;
      const pg = await doc.getPage(page + 1);
      const vw = stage.clientWidth || 800, byH = (innerHeight - 150) * vps[page].width / vps[page].height;
      const fit = Math.min(1100, vw, Math.max(Math.min(560, vw), byH));
      scale = fit / vps[page].width;
      const tmp = document.createElement('canvas');
      await render(pg, scale * (window.devicePixelRatio || 1), tmp);
      if (my !== seq) return;
      canvas.width = tmp.width; canvas.height = tmp.height;
      canvas.getContext('2d').drawImage(tmp, 0, 0);
      canvas.style.width = vps[page].width * scale + 'px'; canvas.style.height = vps[page].height * scale + 'px';
      layer.style.width = canvas.style.width; layer.style.height = canvas.style.height;
      drawBoxes();
    }
    const go = (p) => { page = Math.max(0, Math.min(doc.numPages - 1, p)); sel = null; drawPage(); };
    const nextLabel = () => {
      const nums = boxes.map((b) => b.n).filter((n) => /^\d+$/.test(n));
      if (!nums.length) return '1';
      const last = nums.reduce((a, b) => (+b > +a ? b : a));
      return String(+last + 1).padStart(last.length, '0');
    };
    const touch = () => { dirty = true; };

    // 끌기: 옮기기 / 크기 바꾸기 / 새 상자
    let drag = null;
    const pt = (e) => { const r = layer.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };
    layer.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-label]')) return;
      const el = e.target.closest('.be-box'), p0 = pt(e);
      if (adding) {
        const b = { p: page, n: nextLabel(), x: p0.x, y: p0.y, w: 1, h: 1 };
        boxes.push(b); sel = boxes.length - 1; drag = { mode: 'new', i: sel, p0 };
      } else if (el) {
        sel = +el.dataset.i; const b = boxes[sel];
        drag = { mode: e.target.closest('[data-h]') ? 'size' : 'move', i: sel, p0, b0: { ...b } };
      } else { sel = null; drawBoxes(); return; }
      layer.setPointerCapture(e.pointerId); drawBoxes(); e.preventDefault();
    });
    layer.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = pt(e), b = boxes[drag.i], W = vps[page].width, H = vps[page].height;
      if (drag.mode === 'move') { b.x = Math.max(0, Math.min(W - b.w, drag.b0.x + p.x - drag.p0.x)); b.y = Math.max(0, Math.min(H - b.h, drag.b0.y + p.y - drag.p0.y)); }
      if (drag.mode === 'size') { b.w = Math.max(20, Math.min(W - b.x, drag.b0.w + p.x - drag.p0.x)); b.h = Math.max(12, Math.min(H - b.y, drag.b0.h + p.y - drag.p0.y)); }
      if (drag.mode === 'new') { b.x = Math.min(drag.p0.x, p.x); b.y = Math.min(drag.p0.y, p.y); b.w = Math.abs(p.x - drag.p0.x); b.h = Math.abs(p.y - drag.p0.y); }
      const el = layer.querySelector(`[data-i="${drag.i}"]`);
      if (el) Object.assign(el.style, { left: b.x * scale + 'px', top: b.y * scale + 'px', width: b.w * scale + 'px', height: b.h * scale + 'px' });
    });
    const endDrag = () => {
      if (!drag) return;
      const b = boxes[drag.i];
      if (drag.mode === 'new') {
        adding = false; $('[data-add]').classList.remove('on'); stage.classList.remove('adding');
        if (b.w < 12 || b.h < 12) { boxes.splice(drag.i, 1); sel = null; }
      }
      drag = null; touch(); drawBoxes();
    };
    layer.addEventListener('pointerup', endDrag);
    layer.addEventListener('pointercancel', endDrag);

    layer.addEventListener('click', (e) => {
      const lab = e.target.closest('[data-label]'); if (!lab) return;
      const i = +lab.closest('.be-box').dataset.i;
      const v = prompt('문제 번호', boxes[i].n);
      if (v != null && v.trim()) { boxes[i].n = v.trim().slice(0, 12); touch(); }
      sel = i; drawBoxes();
    });
    addEventListener('keydown', (e) => {
      if (!root.isConnected || e.target.matches('input, textarea')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null) { boxes.splice(sel, 1); sel = null; touch(); drawBoxes(); }
      if (e.key === 'ArrowRight' && sel == null) go(page + 1);
      if (e.key === 'ArrowLeft' && sel == null) go(page - 1);
    });

    async function redetect(only) {
      msg('문제 번호를 찾는 중…');
      const r = await autoDetect(doc, msg, only ? page : null);
      if (only) boxes = boxes.filter((b) => b.p !== page).concat(r.boxes);
      else boxes = r.boxes;
      sel = null; touch(); drawBoxes();
      msg(r.boxes.length ? `${r.boxes.length}개를 찾았어요. 상자를 한 번씩 확인해 주세요.` : '번호를 찾지 못했어요. 상자 추가로 직접 그려 주세요. (스캔한 PDF는 글자 정보가 없어 자동으로 찾을 수 없어요)');
    }

    root.querySelector('.be').addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.matches('[data-prev]')) go(page - 1);
      if (b.matches('[data-next]')) go(page + 1);
      if (b.matches('[data-add]')) { adding = !adding; b.classList.toggle('on', adding); stage.classList.toggle('adding', adding); msg(adding ? '문제 둘레를 끌어서 상자를 그려 주세요.' : ''); }
      if (b.matches('[data-del]') && sel != null) { boxes.splice(sel, 1); sel = null; touch(); drawBoxes(); }
      if (b.matches('[data-redetect]')) { if (!boxes.some((x) => x.p === page) || confirm('이 쪽의 상자를 지우고 다시 찾을까요?')) redetect(true); }
      if (b.matches('[data-redetect-all]')) { if (!boxes.length || confirm('모든 쪽의 상자를 지우고 처음부터 다시 찾을까요? 직접 고친 내용이 사라집니다.')) redetect(false); }
      if (b.matches('[data-close]')) { if (!dirty || confirm('저장하지 않은 변경이 있어요. 그래도 나갈까요?')) onClose && onClose(); }
      if (b.matches('[data-besave]')) {
        const title = $('.be-title').value.trim();
        if (!title) { $('.be-title').classList.add('err'); $('.be-title').focus(); return; }
        b.disabled = true;
        const problems = boxes.slice().sort(sortKey).map((x) => toPdf(vps[x.p], x));
        const classes = [...root.querySelectorAll('[data-cls]:checked')].map((x) => x.value);
        const { error } = await sb.from('books').update({ title, active: $('[data-active]').checked, classes, problems, page_count: doc.numPages, updated_at: new Date().toISOString() }).eq('id', book.id);
        b.disabled = false;
        if (error) return msg('저장하지 못했어요. 다시 시도해 주세요.');
        dirty = false; book.title = title; book.problems = problems; book.classes = classes;
        msg(`저장했어요. 문제 ${problems.length}개`);
        onSaved && onSaved(book);
      }
    });
    $('.be-go').addEventListener('change', (e) => { const v = +e.target.value; if (v) go(v - 1); e.target.value = ''; });
    $('.be-title').addEventListener('input', touch);
    $('[data-active]').addEventListener('change', touch);
    root.querySelectorAll('[data-cls]').forEach((x) => x.addEventListener('change', touch));
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => root.isConnected && drawPage(), 200); });

    await drawPage();
    if (!boxes.length) await redetect(false);
    else msg(`저장된 문제 ${boxes.length}개를 불러왔어요.`);
  }

  // 새 교재: 파일 → 저장소에 올리고 → 표에 기록 → 편집기
  async function upload(file, title) {
    if (file.size > 50 * 1024 * 1024) throw new Error('too_big');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await openPdf(bytes.slice());
    const path = `jomath/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`;
    const { error: upErr } = await sb.storage.from('books').upload(path, file, { contentType: 'application/pdf' });
    if (upErr) throw upErr;
    const { data, error } = await sb.from('books').insert({ title, file_path: path, page_count: doc.numPages }).select().single();
    if (error) { await sb.storage.from('books').remove([path]); throw error; }
    return { book: data, bytes };
  }
  async function download(book) {
    const { data, error } = await sb.storage.from('books').download(book.file_path);
    if (error) throw error;
    return new Uint8Array(await data.arrayBuffer());
  }

  window.Books = { detect, trimByInk, openEditor, upload, download };
})();
