// 카카오톡에서 게시한 공지를 가져옵니다. 연결이 끊기면 기존 공지를 표시합니다.
(function () {
  const feed = 'https://slffabwssvttffuahdht.supabase.co/functions/v1/kakao-skill/feed?site=jomath';

  window.loadYehanNotices = async function () {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(feed, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) return [];
      const { notices } = await response.json();
      if (!Array.isArray(notices)) return [];
      return notices
        .filter((item) => typeof item?.title === 'string' && typeof item?.text === 'string'
          && typeof item?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.day))
        .map(({ title, text, day }) => ['수업', title, day.slice(5).replace('-', '.'), text]);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  };
})();
