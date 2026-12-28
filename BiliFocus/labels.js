// Fix existing text nodes in place, preserving links, badges and event handlers.
(() => {
  const selector = location.hostname === 'space.bilibili.com'
    ? '.header-upinfo .nickname, .header-sign .pure-text, .bili-video-card__title, .bili-video-card__subtitle'
    : '.video-info-container .video-title, .video-info-container h1, .up-panel-container .up-name, ' +
      '.video-pod__body .title, .video-pod__body .stat-item, .video-pod__body .title-txt, ' +
      '.video-desc-container .desc-info-text, .video-desc-container .desc-info .desc-info-content';
  const queue = new Set();
  let pending = false;

  function fixTitle(el) {
    if (el.hasAttribute('title')) {
      const value = biliText.decode(el.title);
      if (el.title !== value) el.title = value;
    }
  }
  function flush() {
    pending = false;
    for (const el of queue) {
      if (!el.isConnected || el.isContentEditable) continue;
      fixTitle(el);
      el.querySelectorAll('[title]').forEach(fixTitle);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.parentElement.closest('script,style,textarea,code,pre,[contenteditable]')) continue;
        const fixed = biliText.decode(node.data);
        if (fixed !== node.data) node.data = fixed;
      }
    }
    queue.clear();
  }
  function add(node) {
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (el?.closest('video, canvas, .bpx-player-container, .bpx-player-dm-wrap, #comment, bili-comments')) return;
    const label = el?.closest(selector);
    if (label) queue.add(label);
    else if (node.nodeType === Node.ELEMENT_NODE) node.querySelectorAll(selector).forEach(item => queue.add(item));
    if (queue.size && !pending) {
      pending = true;
      requestAnimationFrame(flush);
    }
  }
  const observer = new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(add);
      else add(r.target);
    }
  });
  observer.observe(document, {
    childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['title']
  });
  if (document.documentElement) add(document.documentElement);
})();
