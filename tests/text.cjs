// Run with Node.js, Playwright and Microsoft Edge: node tests/text.cjs
// All network requests are fulfilled locally in a disposable browser profile.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const extension = path.resolve(process.env.BILIFOCUS_DIR || path.join(__dirname, '../BiliFocus'));
const origin = 'https://search.bilibili.com';
const count = n => '<div><span class="vui_tabs--nav-text">影视</span><span class="vui_tabs--nav-num">' + n + '</span></div>';
const video = (n, text, attr = '') =>
  '<div class="bili-video-card"><a href="https://www.bilibili.com/video/BV' + n +
  '/"><img src="https://i0.hdslb.com/cover.svg"><h3 title="' + attr + '">' + text + '</h3></a>' +
  '<span class="up-name">作者&amp;amp;朋友</span><time class="duration">10&amp;#58;02</time></div>';
const film = (n, title) =>
  '<div class="media-card"><div class="media-card-content-head-title"><a href="https://www.bilibili.com/bangumi/play/ss' +
  n + '">' + title + '</a></div><div class="media-card-content-head-label">剧情&amp;nbsp;·&amp;nbsp;动画</div></div>';

function fixture(url) {
  if (url.hostname === 'space.bilibili.com') return '<div class="header-upinfo"><div class="nickname">猫&amp;#x26;狗</div></div>' +
    '<div class="header-sign"><span class="pure-text">读书&amp;hellip;</span></div>' +
    '<div class="bili-video-card__title" title="It&amp;apos;s"><a href="#keep">It&amp;apos;s</a></div>';
  if (url.hostname === 'www.bilibili.com') return '<div class="video-info-container"><h1 title="Don&amp;#x27;t">Don&amp;#x27;t</h1></div>' +
    '<div class="video-desc-container"><span class="desc-info-text">中文 &amp;quot;引号&amp;quot;<code>&amp;amp;</code></span></div>';
  if (url.pathname === '/pgc') {
    return count(3) + (url.searchParams.has('page')
      ? film(2,'<em>猫</em>&amp;amp;狗') + film(3,'猫&amp;#x1F431;')
      : film(1,'完全无关'));
  }
  if (url.pathname === '/upuser') return count(0) +
    '<div class="b-user-info-card"><div class="user-content"><h2><a href="https://space.bilibili.com/42">A&amp;#38;B音乐</a></h2>' +
    '<p>数字&amp;#x2F;艺术 &amp;amp; 影像</p></div></div>';
  if (url.searchParams.get('keyword') === 'dont') return count(0) +
    video(1,'Don&amp;amp;#x27;t') + video(2,'Don&amp;#39;t') +
    video(3,'Don&amp;rsquo;t') + video(4,'  ','Don&amp;apos;t') +
    video(5,'Donâ€™t') + video(6,'Don’t');
  return count(0) + video(10,'其他') +
    video(11,'<em>中文</em> &amp;quot;引号&amp;quot; &amp;amp; &amp;#x1F600; &amp;#55357;&amp;#56832;') +
    video(12,'中文 &amp;lt;img src=x onerror=alert(1)&amp;gt;') +
    video(13,'ä¸­æ–‡ café → 👩‍💻 / 日本語 / 𠮷') +
    video(14,'中文�','中文完好') +
    video(15,'中文 C++ 100% A+B &amp; R&amp;D 1 &lt; 2 &amp;unknown;') + video(16,'中文第六条');
}

(async () => {
  const context = await chromium.launchPersistentContext('', {
    channel: 'msedge', headless: true, locale: 'zh-CN',
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
  });
  try {
    const p = context.pages()[0];
    p.setDefaultTimeout(5000);
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'i0.hdslb.com') {
        return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'});
      }
      if (url.hostname === 'api.live.bilibili.com') {
        return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'}, json:{code:0,data:{42:{live_status:1,room_id:101}}}});
      }
      return route.fulfill({contentType:'text/html; charset=utf-8',
        body:'<!doctype html><html><body>' + fixture(url) + '</body></html>'});
    });
    const view = p.locator('#bili-focus-view');
    const primary = view.locator('#primary strong');
    const query = (type, text) => p.goto(origin + '/' + type + '?keyword=' + encodeURIComponent(text));
    await query('video', 'dont');
    await primary.nth(4).waitFor();
    const expected = ["Don't", "Don't", 'Don’t', "Don't", 'Don’t'];
    assert.deepEqual(await primary.allTextContents(), expected);
    assert.deepEqual(await view.locator('#primary a').evaluateAll(links => links.map(a => a.title)), expected);
    assert.equal(await view.locator('small').first().textContent(), '作者&朋友');
    assert.equal(await view.locator('time').first().textContent(), '10:02');

    await query('video','中文');
    await primary.nth(4).waitFor();
    assert.deepEqual(await primary.allTextContents(), [
      '中文 "引号" & 😀 😀', '中文 <img src=x onerror=alert(1)>',
      '中文 café → 👩‍💻 / 日本語 / 𠮷', '中文完好', '中文 C++ 100% A+B & R&D 1 < 2 &unknown;'
    ]);
    assert.equal(await view.locator('strong img').count(),0);
    await query('upuser','音乐');
    await view.locator('.room').waitFor();
    assert.equal(await primary.textContent(),'A&B音乐');
    assert.equal(await view.locator('small').textContent(),'数字/艺术 & 影像');
    assert.equal(await view.locator('.room').getAttribute('title'),'进入A&B音乐的直播间');

    await query('pgc','猫');
    await view.locator('#films strong').nth(1).waitFor();
    assert.deepEqual(await view.locator('#films strong').allTextContents(),['猫&狗','猫🐱']);
    assert.equal(await view.locator('#films small').first().textContent(),'剧情 · 动画');
    assert.equal(await view.locator('#filmStatus').textContent(),'');
    await p.goto('https://space.bilibili.com/42/upload/video');
    await p.locator('.bili-video-card__title[title="It\'s"]').waitFor();
    assert.equal(await p.locator('.nickname').textContent(),'猫&狗');
    assert.equal(await p.locator('.pure-text').textContent(),'读书…');
    assert.equal(await p.locator('a[href="#keep"]').textContent(),"It's");
    await p.goto('https://www.bilibili.com/video/BV123/');
    await p.locator('h1[title="Don\'t"]').waitFor();
    assert.equal(await p.locator('h1').textContent(),"Don't");
    assert.equal(await p.locator('.desc-info-text').textContent(),'中文 "引号"&amp;');
    await p.locator('h1').evaluate(h => { h.textContent = '甲&amp;amp;乙'; });
    await p.waitForFunction(() => document.querySelector('h1').textContent === '甲&乙');
    console.log('OK: encoding, title fallbacks, tooltips, live badge, films, profiles, playback and dynamic updates');
  } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
