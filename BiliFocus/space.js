(() => {
  const id = location.pathname.match(/^\/(\d+)(?:\/|$)/)?.[1];
  if (!id) return;
  const base = '/' + id;
  let saved = [];
  let pending = false;
  let switching = false;
  let room;
  const watch = watchLiveRooms(rooms => {
    room = rooms.get(id);
    schedule();
  });

  function link(parent, href, text, className) {
    const el = document.createElement('a');
    el.className = className;
    el.href = href;
    el.textContent = text;
    parent.append(el);
    return el;
  }

  // On some logged-out sessions the native uploads list is unavailable.
  // Keep only the author's public videos already shown on their homepage.
  function rememberVideos() {
    const videos = new Map();
    const sections = ['.video-section', '.top-section', '.lists-section'];
    for (const section of sections) {
      for (const card of document.querySelectorAll('.route_home ' + section + ' .bili-video-card')) {
        const a = card.querySelector('.bili-video-card__title a');
        if (!a || a.hostname !== 'www.bilibili.com' || !/^\/video\/(BV\w+|av\d+)\/?$/i.test(a.pathname)) continue;
        const src = card.querySelector('.bili-cover-card__thumbnail img, img')?.src;
        const image = /^https:\/\/[\w.-]+\.(hdslb|biliimg)\.com\//.test(src) ? src : '';
        const title = biliText.first(a.textContent, a.title, a.parentElement.title);
        if (title) videos.set(a.pathname, {title, image, url:'https://www.bilibili.com' + a.pathname});
      }
    }
    saved = [...videos.values()];
  }

  function showFallback(blocked) {
    if (document.getElementById('bf-available')) return;
    const box = document.createElement('section');
    box.id = 'bf-available';
    const text = document.createElement('p');
    text.textContent = saved.length
      ? 'B 站暂未返回完整投稿，以下是主页已公开展示的视频。'
      : 'B 站暂未返回完整投稿，请稍后重试。';
    const retry = document.createElement('button');
    retry.textContent = '重试';
    retry.onclick = () => location.replace('https://space.bilibili.com/' + id);
    text.append(retry);
    box.append(text);
    const grid = document.createElement('div');
    for (const item of saved) {
      const a = link(grid, item.url, '', 'bf-item');
      a.title = item.title;
      a.target = '_blank';
      a.rel = 'noopener';
      if (item.image) {
        const img = new Image();
        img.loading = 'lazy';
        img.alt = '';
        img.src = item.image;
        a.append(img);
      }
      const title = document.createElement('span');
      title.textContent = item.title;
      a.append(title);
    }
    box.append(grid);
    blocked.after(box);
  }

  function update() {
    pending = false;
    if (location.pathname.split('/')[1] !== id) return;
    const header = document.querySelector('.header-upinfo');
    const top = header?.querySelector('.upinfo-detail__top');
    if (header && !header.querySelector('.bf-home')) {
      link(header, 'https://www.bilibili.com/', '返回搜索', 'bf-home');
    }
    if (top) {
      watch([id]);
      const badge = top.querySelector('.bf-live');
      if (room && !badge) {
        const a = link(top, room, '直播中', 'bf-live');
        a.target = '_blank';
        a.rel = 'noopener';
      } else if (room && badge.href !== room) badge.href = room;
      else if (!room) badge?.remove();
    }
    if (/^\/\d+\/?$/.test(location.pathname)) {
      if (switching || !document.querySelector('main.route_home')) return;
      switching = true;
      // Use the site's own upload tab, keeping the built-in sort and pagination.
      setTimeout(() => {
        if (!/^\/\d+\/?$/.test(location.pathname)) return;
        rememberVideos();
        const tab = [...document.querySelectorAll('.nav-tab a')].find(a =>
          a.hostname === location.hostname && [base + '/upload', base + '/upload/video'].includes(a.pathname));
        if (tab) tab.click();
        else location.replace(base + '/upload/video');
        setTimeout(() => {
          if (/^\/\d+\/?$/.test(location.pathname)) location.replace(base + '/upload/video');
        }, 2200);
      }, 480);
    } else {
      switching = false;
    }
    const heading = document.querySelector('.video-header__top .title');
    const count = document.querySelector('.upload-sidenav .side-nav__item.active')
      ?.textContent.match(/视频\s*([\d,.万亿+]+)/)?.[1];
    if (heading && count && heading.dataset.bfCount !== count) heading.dataset.bfCount = count;
    const blocked = document.querySelector('.video-body .request-blocked');
    if (blocked) showFallback(blocked);
    else document.getElementById('bf-available')?.remove();
  }

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  new MutationObserver(schedule).observe(document, {childList:true, subtree:true});
  window.addEventListener('pageshow', schedule);
  window.navigation?.addEventListener('currententrychange', schedule);
  schedule();
})();
