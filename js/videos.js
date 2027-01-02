// 강의 영상: 로그인한 수강생에게 자기 반 유튜브 재생목록을 자동으로 보여 줍니다.
// 재생목록 연결은 선생님 화면에서 합니다. 선생님은 반을 골라 모든 반 영상을 볼 수 있습니다.
(function () {
  const tabs = document.getElementById('v-tabs'), grid = document.getElementById('vgrid'), count = document.getElementById('v-count');
  const modal = document.getElementById('vmodal'), frame = document.getElementById('vframe');
  const DAY = '일월화수목금토';
  let lists = [], pick = null, videos = [], seq = 0;

  const fmtLen = (iso) => {
    const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || '') || [];
    const h = +m[1] || 0, mi = +m[2] || 0, se = +m[3] || 0;
    const p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(mi)}:${p(se)}` : `${mi}:${p(se)}`;
  };
  const fmtDate = (t) => { const d = new Date(t); return isNaN(d) ? '' : `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')} (${DAY[d.getDay()]})`; };

  // 유튜브 재생목록 → 영상 목록 (10분 동안 이 탭에 저장)
  async function fetchPlaylist(id) {
    const ck = 'yt:' + id;
    try { const c = JSON.parse(sessionStorage.getItem(ck) || 'null'); if (c && Date.now() - c.t < 600000) return c.v; } catch (e) {}
    const key = SITE.youtubeKey, base = 'https://www.googleapis.com/youtube/v3/';
    let items = [], page = '';
    for (let n = 0; n < 4; n++) {
      const r = await fetch(`${base}playlistItems?part=snippet,contentDetails,status&maxResults=50&playlistId=${encodeURIComponent(id)}&key=${key}${page ? '&pageToken=' + page : ''}`);
      if (!r.ok) throw new Error('yt ' + r.status);
      const j = await r.json(); items = items.concat(j.items || []); page = j.nextPageToken; if (!page) break;
    }
    items = items.filter((x) => x.status && x.status.privacyStatus !== 'private' && x.contentDetails && x.contentDetails.videoId);
    const lens = {};
    for (let i = 0; i < items.length; i += 50) {
      const ids = items.slice(i, i + 50).map((x) => x.contentDetails.videoId).join(',');
      const r = await fetch(`${base}videos?part=contentDetails&id=${ids}&key=${key}`);
      if (r.ok) ((await r.json()).items || []).forEach((v) => { lens[v.id] = v.contentDetails.duration; });
    }
    const v = items.map((x) => {
      const t = x.snippet.thumbnails || {};
      return { id: x.contentDetails.videoId, title: x.snippet.title, at: x.contentDetails.videoPublishedAt || x.snippet.publishedAt,
        thumb: (t.medium || t.high || t.default || {}).url || '', len: fmtLen(lens[x.contentDetails.videoId]) };
    }).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
    return v;
  }

  const note = (h) => { grid.innerHTML = `<div class="v-note">${h}</div>`; };

  function drawLocked() {
    tabs.hidden = true; count.textContent = '';
    note(`<span class="mono">수강생 전용</span><h3>로그인하면 우리 반 수업 영상이 보입니다.</h3><p>결석한 날도 그날 수업을 다시 볼 수 있습니다. 처음이면 수강 등록 때 받은 가입 코드로 먼저 가입해 주세요.</p>
      <div class="v-note-act"><button class="btn btn-ink" type="button" data-login>로그인<span class="dot">↗</span></button><a class="btn btn-line" href="join.html">가입하기<span class="dot">↗</span></a></div>`);
  }

  function drawGrid() {
    const u = Auth.user();
    count.textContent = `${pick ? pick.cls + ' · ' : ''}영상 ${videos.length}개${u && u.role !== 'teacher' ? ' · ' + u.name + ' 님' : ''}`;
    if (!videos.length) return note('<h3>아직 올라온 영상이 없어요.</h3><p>수업 영상이 올라오면 여기에 자동으로 나타납니다.</p>');
    grid.innerHTML = videos.map((v, i) => `<button class="vcard" type="button" data-i="${i}"><span class="thumb" style="background-image:url('${esc(v.thumb)}')"><span class="play" aria-hidden="true">▶</span><span class="len">${esc(v.len)}</span></span><h3>${esc(v.title)}</h3><span class="mono">${esc(fmtDate(v.at))}</span></button>`).join('');
  }

  async function showList() {
    const my = ++seq;
    if (!pick) { videos = []; count.textContent = ''; return note('<h3>아직 우리 반 재생목록이 연결되지 않았어요.</h3><p>선생님이 재생목록을 연결하면 수업 영상이 자동으로 나타납니다.</p>'); }
    if (!SITE.youtubeKey) { count.textContent = ''; return note('<h3>영상 목록을 불러오도록 설정하는 중이에요.</h3><p>잠시 후 다시 확인해 주세요.</p>'); }
    note('<p class="mono">영상 목록을 불러오는 중…</p>');
    try { const v = await fetchPlaylist(pick.playlist_id); if (my !== seq) return; videos = v; drawGrid(); }
    catch (e) { if (my === seq) note('<h3>영상 목록을 불러오지 못했어요.</h3><p>잠시 후 다시 시도해 주세요.</p>'); }
  }

  async function draw() {
    const u = Auth.user();
    if (!u || !window.sb) return drawLocked();
    const { data, error } = await sb.from('playlists').select('cls,playlist_id');
    if (error) return note('<h3>영상 목록을 불러오지 못했어요.</h3><p>잠시 후 다시 시도해 주세요.</p>');
    const order = (window.ALL_CLASSES || CLASSES).map((c) => c.name);
    lists = (data || []).sort((a, b) => order.indexOf(a.cls) - order.indexOf(b.cls));
    // 선생님은 모든 반, 수강생은 자기 반들(서버가 자기 반 재생목록만 돌려줌). 반이 둘 이상이면 탭으로 고름.
    if (u.role !== 'teacher') lists = lists.filter((l) => (u.classes || []).includes(l.cls));
    if (u.role === 'teacher' || lists.length > 1) {
      if (!pick || !lists.some((l) => l.cls === pick.cls)) pick = lists[0] || null;
      tabs.hidden = !lists.length;
      tabs.innerHTML = lists.map((l) => `<button type="button" role="tab" aria-selected="${pick && l.cls === pick.cls}" data-c="${esc(l.cls)}">${esc(l.cls)}</button>`).join('');
    } else { tabs.hidden = true; pick = lists[0] || null; }
    showList();
  }

  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pick = lists.find((l) => l.cls === b.dataset.c); tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', x === b)); showList(); });
  grid.addEventListener('click', (e) => {
    if (e.target.closest('[data-login]')) { Auth.open('영상은 수강생만 볼 수 있어요.'); return; }
    const b = e.target.closest('.vcard'); if (!b) return;
    const v = videos[+b.dataset.i];
    document.getElementById('vtitle').textContent = v.title;
    document.getElementById('vmeta').textContent = `${pick ? pick.cls + ' · ' : ''}${fmtDate(v.at)}`;
    frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    modal.classList.add('open');
  });
  const close = () => { modal.classList.remove('open'); frame.innerHTML = ''; };
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.x')) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  Auth.on(draw); draw();
})();
