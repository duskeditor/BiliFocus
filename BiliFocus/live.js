// Read public live status for visible authors, without sending cookies or the search term.
function watchLiveRooms(onChange) {
  let ids = [];
  let current = '';
  let revision = 0;
  let timer;
  async function refresh() {
    clearTimeout(timer);
    if (!ids.length || document.hidden) return;
    const ticket = ++revision;
    const url = new URL('https://api.live.bilibili.com/room/v1/Room/get_status_info_by_uids');
    for (const id of ids) url.searchParams.append('uids[]', id);
    const rooms = new Map();
    try {
      const response = await fetch(url, {
        credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store',
        signal:AbortSignal.timeout(9000)
      });
      if (!response.ok) throw new Error('live status unavailable');
      const result = await response.json();
      if (result.code !== 0 || !result.data) throw new Error('no status');
      for (const id of ids) {
        const data = result.data[id];
        if (Number(data?.live_status) === 1 && /^[1-9]\d*$/.test(data.room_id)) {
          rooms.set(id, 'https://live.bilibili.com/' + data.room_id);
        }
      }
    } catch {
      // Never guess a room or advertise a live session with an unknown status.
    }
    if (ticket !== revision) return;
    onChange(rooms);
    timer = setTimeout(refresh, 90000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
    else if (ids.length) {
      clearTimeout(timer);
      timer = setTimeout(refresh, 450);
    }
  });
  return values => {
    const next = [...new Set(values.filter(id => /^\d+$/.test(id)))].slice(0, 5);
    const key = next.join(',');
    if (current === key) return;
    current = key;
    ids = next;
    revision++;
    clearTimeout(timer);
    if (ids.length) timer = setTimeout(refresh, 250);
  };
}
