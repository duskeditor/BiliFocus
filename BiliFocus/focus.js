(() => {
  'use strict';

  const limit = 5;
  const site = location.hostname;
  const route = location.pathname.replace(/^\/|\/$/g, '');
  const home = site === 'www.bilibili.com';
  if (home && route && route !== 'index.html') return;
  if (!home && !['', 'all', 'video', 'upuser', 'pgc'].includes(route)) return;

  const keyword = home ? '' : (new URLSearchParams(location.search).get('keyword') || '').trim();
  const category = !route || route === 'all' || home ? 'video' : route;
  const selectors = {
    video: ['.bili-video-card, .video-item', /^www\.bilibili\.com\/video\/(?:BV\w+|av\d+)\/?$/i,
            '.bili-video-card__info--owner, .up-name'],
    upuser: ['.b-user-info-card', /^space\.bilibili\.com\/\d+\/?$/, '.user-content p'],
    pgc: ['.media-card', /^www\.bilibili\.com\/bangumi\/play\/(?:ss|ep)\d+\/?$/, '.media-card-content-head-label']
  };

  function searchURL(query, type, page = 1) {
    const url = new URL('https://search.bilibili.com/' + type);
    url.searchParams.set('keyword', query);
    if (page > 1) url.searchParams.set('page', page);
    return url;
  }
  function search(query, type) {
    location.assign(searchURL(query, type).href);
  }

  function normalizeSearchText(value) {
    return value.normalize('NFKC').toLocaleLowerCase('en-US')
      .replace(/[\u0027\u2018\u2019\u02bc\u0060\u00b4]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function matchesKeyword(title, query) {
    const result = normalizeSearchText(title);
    const wanted = normalizeSearchText(query);
    if (!wanted) return true;
    if (result.includes(wanted)) return true;

    // All distinct Latin/numeric words must appear. This prevents a result
    // matching only one generic word in a multi-word search.
    const words = [...new Set(wanted.match(/[a-z0-9]+/g) || [])];
    if (words.some(word => !result.includes(word))) return false;

    // One- and two-character CJK searches need an exact match. For longer
    // CJK queries, overlapping bigrams allow ordinary word-order variations
    // while rejecting titles that share only a broad, generic word.
    const cjkRuns = wanted.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu) || [];
    for (const run of cjkRuns) {
      if (result.includes(run)) continue;
      if ([...run].length < 3) return false;
      const chars = [...run];
      const pairs = new Set(Array.from({length: chars.length - 1}, (_, i) => chars[i] + chars[i + 1]));
      let overlap = 0;
      for (const pair of pairs) if (result.includes(pair)) overlap++;
      if (overlap < 2 || overlap / pairs.size < 0.6) return false;
    }
    return words.length > 0 || cjkRuns.length > 0;
  }

  function cover(card, type) {
    const img = type === 'upuser'
      ? card.querySelector('img.bili-avatar-face, .search-user-avatar img[src*="/face/"], img.b-avatar__face') ||
        card.querySelector('.search-user-avatar img, .avatar img, img')
      : card.querySelector('picture img, img:not([class*="avatar"])');
    if (!img) return '';
    for (const src of [img.dataset.src, img.currentSrc, img.getAttribute('src')]) {
      if (!src) continue;
      try {
        const url = new URL(src, location.href);
        if (/^(https?:)$/.test(url.protocol) && /\.(hdslb|biliimg)\.com$/i.test(url.hostname)) {
          url.protocol = 'https:';
          return url.href;
        }
      } catch { /* An unfinished lazy-load attribute can be invalid. */ }
    }
    return '';
  }

  function readResults(doc, type) {
    const [cards, validLink, details] = selectors[type];
    const items = [];
    const seen = new Set();
    for (const card of doc.querySelectorAll(cards)) {
      const links = [...card.querySelectorAll('a[href]')].filter(a =>
        /^https?:$/.test(a.protocol) && validLink.test(a.hostname + a.pathname)
      );
      const link = links[0];
      if (!link) continue;
      const key = link.hostname + link.pathname.replace(/\/$/, '');
      if (seen.has(key)) continue;
      const heading = card.querySelector('.user-content h2 a, h3, .media-card-content-head-title a, .title')
        || links.find(a => a.textContent.trim() && !a.querySelector('img, picture'));
      // Strip residual encoding before matching. The cover link can contain
      // view counts and a duration, so prefer title metadata to its raw text.
      const title = biliText.first(heading?.textContent, heading?.title, heading?.getAttribute('aria-label'),
        link.title, link.getAttribute('aria-label'), link.querySelector('img')?.alt, link.textContent);
      if (!title) continue;
      if (!matchesKeyword(title, keyword)) continue;
      seen.add(key);
      items.push({
        title, url: 'https://' + key + (type === 'pgc' ? link.search : ''), image: cover(card, type),
        uid: type === 'upuser' ? key.split('/')[1] : '',
        info: biliText.clean(card.querySelector(details)?.textContent),
        duration: biliText.clean(card.querySelector('.bili-video-card__stats__duration, .duration')?.textContent)
      });
      if (type !== 'pgc' && items.length === limit) break;
    }
    return items;
  }

  function movieCount(doc) {
    const label = [...doc.querySelectorAll('.vui_tabs--nav-text')].find(e => e.textContent.trim() === '影视');
    const count = label?.parentElement.querySelector('.vui_tabs--nav-num')?.textContent.trim();
    if (!count) return null;
    return /^\d+$/.test(count) ? Number(count) : count.includes('+') ? Infinity : null;
  }

  // The film tab is separate from both videos and authors. Fetch only Bilibili's
  // same-origin search documents. Their scripts are never executed.
  function movieLoader(view) {
    const onlyFilms = category === 'pgc';
    const found = new Map();
    const pages = new Set();
    let started = false;
    let page = 1;
    let count = null;
    let loaded = 0;
    const render = (msg, retry) => view.movies([...found.values()], msg, retry);
    async function collect() {
      render('正在加载影视…');
      try {
        for (;;) {
          let doc;
          if (page === 1 && onlyFilms && document.querySelector('.media-card')) {
            doc = document;
          } else {
            const response = await fetch(searchURL(keyword, 'pgc', page), {
              mode:'same-origin', signal:AbortSignal.timeout(15000)
            });
            if (!response.ok) throw new Error('film search');
            doc = new DOMParser().parseFromString(await response.text(), 'text/html');
            if (doc.querySelector('#risk-captcha-app') || /^验证码/.test(doc.title)) throw new Error('verification');
          }
          const cards = [...doc.querySelectorAll('.media-card')];
          if (page === 1) {
            count = movieCount(doc) ?? count;
          }
          if (!cards.length) {
            if (count === 0 || doc.querySelector('.search-content .no-data') ||
                (page > 1 && (count === Infinity || count === null) && doc.querySelector('.search-content'))) break;
            throw new Error('no film data');
          }
          // An entire page can be filtered out. Detect repetitions and the
          // last page using the original cards, independently of matching.
          const signature = JSON.stringify(cards.map(c =>
            c.querySelector('a[href*="/bangumi/play/"]')?.pathname || c.textContent));
          if (pages.has(signature)) throw new Error('repeated film page');
          pages.add(signature);
          for (const row of readResults(doc, 'pgc')) found.set(row.url.split('?')[0], row);
          loaded += cards.length;
          if (count !== null && loaded >= count) break;
          if ((count === null || count === Infinity) && cards.length < 12 &&
              !doc.querySelector('button[aria-label="下一页"]:not(:disabled)')) break;
          page++;
          render('正在加载更多影视…');
          await new Promise(resolve => setTimeout(resolve, 400));
        }
        render(!found.size && onlyFilms ? '没有找到相关影视。' : '');
      } catch {
        render(found.size ? '还有部分影视未加载。' : '暂时无法读取影视结果。', collect);
      }
    }
    return timedOut => {
      if (started || document.readyState === 'loading') return;
      count = movieCount(document);
      const hasFilms = !!document.querySelector('.media-card');
      if (!timedOut && onlyFilms && !hasFilms && count !== 0 && !document.querySelector('.search-content .no-data')) return;
      started = true;
      if (count === 0 && !hasFilms) {
        if (onlyFilms) render('没有找到相关影视。');
        return;
      }
      collect();
    };
  }

  function start() {
    const html = document.documentElement;
    const host = document.createElement('div');
    host.id = 'bili-focus-view';
    const view = createFocusView(host, keyword, category, search);
    const loadMovies = movieLoader(view);
    if (keyword && category === 'pgc') view.movies([], '正在加载影视…');
    html.dataset.biliFocus = keyword ? 'results' : 'home';
    html.append(host);

    let last = '';
    let timedOut = false;
    let pending = false;
    let inertBody;
    function update() {
      pending = false;
      // Leave Bilibili's verification flow fully accessible.
      const verify = document.getElementById('risk-captcha-app') ||
        [...document.querySelectorAll('.geetest_panel, .geetest_box')].some(el =>
          el.style.display !== 'none' && !el.hidden && getComputedStyle(el).display !== 'none');
      if (verify || /^验证码/.test(document.title)) {
        delete html.dataset.biliFocus;
        if (inertBody) inertBody.inert = false;
        inertBody = null;
        return;
      }
      if (!html.hasAttribute('data-bili-focus')) html.dataset.biliFocus = keyword ? 'results' : 'home';
      if (document.body && !document.body.inert) {
        inertBody = document.body;
        inertBody.inert = true;
      }
      if (!keyword) return;
      loadMovies(timedOut);
      if (category === 'pgc') return;

      const empty = [...document.querySelectorAll('.search-content .empty, .search-empty, .no-result, .no-data, .vui_empty')]
        .some(el => el.getClientRects().length && /没有找到|没有相关|未找到|无搜索结果|暂无相关|寂寞如雪/.test(el.textContent));
      const results = empty ? [] : readResults(document, category);
      const hasCards = !!document.querySelector(selectors[category][0]);
      const retry = !results.length && !empty && timedOut;
      const message = results.length ? '' : empty ? '没有找到相关结果，换个关键词试试。'
        : hasCards ? '没有找到明显匹配的结果，试试更具体的关键词。'
        : retry ? '暂时没有读取到结果。' : '正在搜索…';
      const signature = JSON.stringify([results, message]);
      if (last === signature) return;
      last = signature;
      view.render(results, message, retry);
    }

    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(update);
    }
    const observer = new MutationObserver(changes => {
      if (changes.some(change => change.attributeName !== 'style' ||
          change.target.matches('.geetest_panel, .geetest_box'))) schedule();
    });
    observer.observe(document, {childList:true, subtree:true, characterData:true,
      attributes:true, attributeFilter:['href', 'src', 'srcset', 'data-src', 'title', 'alt', 'aria-label', 'style', 'hidden']});
    update();
    if (keyword) {
      document.addEventListener('DOMContentLoaded', schedule, {once:true});
      setTimeout(() => {timedOut = true; schedule();}, 12000);
    } else {
      view.focus();
      document.addEventListener('DOMContentLoaded', () => {
        if (document.activeElement !== host) view.focus();
      }, {once:true});
    }
  }

  if (document.documentElement) start();
  else {
    const ready = new MutationObserver(() => {
      if (!document.documentElement) return;
      ready.disconnect();
      start();
    });
    ready.observe(document, {childList:true});
  }
})();
