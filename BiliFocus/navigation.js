(() => {
  const home = 'https://www.bilibili.com/';
  const site = location.hostname;
  if (/(^|\.)live([.-]|$)/.test(site)) return;

  function destination() {
    const path = location.pathname;
    if (/^\/(?:login|passport|captcha|risk|blackboard\/activity-login)(?:\/|$)/i.test(path)) return;
    if (site === 'www.bilibili.com') {
      if (path === '/' || path === '/index.html' ||
          /^\/(?:video\/(?:BV\w+|av\d+)|bangumi\/play\/(?:ep|ss)\d+|list\/[^/]+|medialist\/play\/[^/]+|live(?:\/.*)?)(?:\/|$)/i.test(path)) return;
    }
    if (site === 'search.bilibili.com' && /^\/(?:all|video|upuser|pgc|live)?\/?$/.test(path)) {
      // Start at page one so paging links cannot skip the first five results.
      const url = new URL(location.href);
      if (path.startsWith('/live')) return;
      if (url.searchParams.has('page') || url.searchParams.has('pn')) {
        url.searchParams.delete('page');
        url.searchParams.delete('pn');
        return url.href;
      }
      return;
    }
    if (site === 'space.bilibili.com') {
      const match = path.match(/^\/(\d+)(?:\/|$)/);
      if (match) {
        if (/^\/\d+(?:\/upload(?:\/video)?|\/video)?\/?$/.test(path)) return;
        return 'https://space.bilibili.com/' + match[1] + '/upload/video';
      }
    }
    return home;
  }

  function check() {
    const target = destination();
    if (target && target !== location.href) location.replace(target);
  }
  check();
  window.addEventListener('pageshow', check);
  window.addEventListener('popstate', check);
  window.navigation?.addEventListener('currententrychange', check);
})();
