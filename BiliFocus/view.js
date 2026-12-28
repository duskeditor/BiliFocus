// Only this fixed template is parsed as HTML. All site data is written as text.
function createFocusView(host, keyword, category, onSearch) {
  const root = host.attachShadow({mode: 'open'});
  root.innerHTML = `
    <style>
      * {box-sizing:border-box}
      main {
        --ink:#1b2430; --soft:#677484; --line:#e4e9ee; --paper:white;
        --accent:#008abe; --hover:#f2f9fc; --button:#009acb;
        color-scheme:light; background:var(--paper); color:var(--ink);
        font:16px/1.5 "Microsoft YaHei UI","Microsoft YaHei",system-ui,"Segoe UI Emoji","Segoe UI Symbol","Cambria Math",sans-serif;
        height:100%; padding:clamp(22px,5vh,54px) 18px 32px;
        overflow:auto; overscroll-behavior:contain;
      }
      @media (prefers-color-scheme:dark) {
        main {
          color-scheme:dark; --ink:#edf3fa; --soft:#a2adbc; --line:#333d49;
          --paper:#14181e; --hover:#1b262e; --accent:#57c5f4; --button:#008dbb;
        }
      }
      main.home {display:grid; place-items:center; padding-bottom:12vh}
      section {width:min(100%,720px); margin:auto}
      .home section {max-width:570px}
      form {
        display:flex; align-items:center; border:1px solid var(--line);
        padding:5px 5px 5px 20px; border-radius:28px; gap:10px;
        box-shadow:0 4px 18px #1937540b;
      }
      form:focus-within {border-color:var(--accent); box-shadow:0 0 0 3px #00aeec15}
      input,button {font:inherit; background:none; border:0; color:inherit}
      input {flex:1; min-width:0; outline:none; padding:0; height:38px; font-size:17px}
      input::placeholder {color:var(--soft); font-size:16px}
      button {cursor:pointer; display:grid; place-items:center; border-radius:24px}
      form button {width:56px; height:40px; color:white; background:var(--button)}
      button:hover {filter:brightness(1.08)}
      :focus-visible {outline:2px solid var(--accent); outline-offset:3px}
      input:focus-visible {outline:none}
      nav {display:flex; justify-content:center; gap:4px; margin:0 auto 14px}
      nav button {font-size:15px; font-weight:500; padding:7px 19px; color:var(--soft)}
      nav button:hover, nav button[aria-pressed=true] {background:var(--hover); color:var(--accent)}
      nav button[aria-pressed=true] {font-weight:650; box-shadow:inset 0 0 0 1px #00aeec30}
      ol {padding:0; margin:12px 0 0; list-style:none}
      #primary li+li {border-top:1px solid var(--line)}
      #primary.upuser li {display:flex;align-items:center;gap:18px}
      #primary.upuser li>a:first-child {flex:1;min-width:0}
      #primary.upuser figure {width:60px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;color:var(--soft)}
      #primary.upuser a.room {flex:none;gap:7px;margin:0;padding:6px 12px;
        background:#e53971;color:white;font-size:13px;font-weight:600;border-radius:18px}
      #primary.upuser a.room::before {content:"";width:7px;height:7px;border-radius:50%;background:white}
      #primary.upuser a.room:hover {background:#ca2059}
      #jump {font-size:14px; color:var(--accent); padding:4px 0; margin:12px 0 0 auto}
      #jump:not([hidden]) ~ #primary {margin-top:0}
      [hidden] {display:none!important}
      h2 {margin:30px 0 14px; font-size:19px; font-weight:600}
      #films {display:grid; grid-template-columns:repeat(auto-fill,minmax(min(124px,100%),1fr)); gap:22px 16px}
      #films li {min-width:0}
      #films a {display:block; margin:0; padding:0; font-size:14px}
      #films figure {width:100%;aspect-ratio:3/4;margin-bottom:8px}
      #films small {font-size:12px;margin-top:3px}
      #films strong {font-weight:600}
      #films a:hover {background:none}
      a {
        display:flex; align-items:center; color:inherit; text-decoration:none;
        padding:14px 8px; margin:0 -8px; border-radius:10px; gap:18px;
      }
      a:hover {background:var(--hover)}
      a:hover strong {color:var(--accent)}
      figure {
        flex:none; margin:0; width:clamp(108px,23vw,156px); aspect-ratio:16/9;
        border-radius:8px; overflow:hidden; position:relative; background:var(--line);
      }
      img {display:block; width:100%; height:100%; object-fit:cover}
      time {
        font-size:12px; position:absolute; bottom:5px; right:5px; line-height:18px;
        color:white; background:#000a; padding:0 5px; border-radius:4px;
      }
      strong,small {display:-webkit-box; -webkit-box-orient:vertical; overflow:hidden}
      strong {font-weight:550; -webkit-line-clamp:2; overflow-wrap:anywhere}
      small {font-size:13px; color:var(--soft); margin-top:7px; -webkit-line-clamp:1}
      [role=status] {text-align:center; color:var(--soft); font-size:14px}
      [role=status]:not(:empty) {margin-top:42px}
      [role=status] button {display:inline-block; color:var(--accent); margin-left:8px}
      .home ol,.home [role=status],.home #cinema {display:none}
      @media(max-width:540px) {
        a {gap:12px; font-size:14px}
        small {margin-top:4px; font-size:12px}
      }
    </style>
    <main lang="zh-CN">
      <section>
        <nav aria-label="搜索类型">
          <button type="button" data-type="video">视频</button>
          <button type="button" data-type="upuser">UP 主</button>
          <button type="button" data-type="pgc">影视</button>
        </nav>
        <form role="search" autocomplete="off">
          <input type="search" aria-label="搜索哔哩哔哩" placeholder="搜索哔哩哔哩" spellcheck="false" enterkeyhint="search">
          <button type="submit" aria-label="搜索" title="搜索">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5 5"/>
            </svg>
          </button>
        </form>
        <button id="jump" type="button" hidden></button>
        <div role="status" id="notice"></div>
        <ol id="primary"></ol>
        <div id="cinema" hidden>
          <h2 id="filmTitle" tabindex="-1">影视</h2>
          <ol id="films" aria-labelledby="filmTitle"></ol>
          <div role="status" id="filmStatus"></div>
        </div>
      </section>
    </main>`;
  const input = root.querySelector('input');
  const list = root.querySelector('#primary');
  const status = root.querySelector('#notice');
  const films = root.querySelector('#films');
  const notice = root.querySelector('#filmStatus');
  const jump = root.querySelector('#jump');
  const heading = root.querySelector('#filmTitle');
  jump.onclick = () => {
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
  };
  let type = category;
  list.className = category;
  list.setAttribute('aria-label', category === 'upuser' ? 'UP 主' : '视频');
  function select(next) {
    type = next;
    for (const b of root.querySelectorAll('nav button')) {
      b.setAttribute('aria-pressed', String(b.dataset.type === type));
    }
    input.placeholder = '搜索' + ({video:'视频',upuser:'UP 主',pgc:'影视'})[type];
  }
  input.value = keyword;
  select(type);
  for (const b of root.querySelectorAll('nav button')) {
    b.onclick = () => {
      select(b.dataset.type);
      const text = input.value.trim();
      if (keyword && text && (category !== type || keyword !== text)) onSearch(text, type);
      else input.focus();
    };
  }
  root.querySelector('main').classList.toggle('home', !keyword);
  root.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const query = input.value.trim();
    if (query) onSearch(query, type);
    else input.focus();
  });
  // Avoid triggering page shortcuts when typing.
  root.addEventListener('keydown', event => event.stopPropagation());
  function element(tag, parent, value) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    parent.append(node);
    return node;
  }
  function result(item) {
    const li = document.createElement('li');
    const link = element('a', li);
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.title = item.title;
    if (item.uid) li.dataset.uid = item.uid;
    if (item.image || item.uid) {
      const frame = element('figure', link);
      const fallback = () => {
        if (item.uid) frame.textContent = new Intl.Segmenter().segment(item.title).containing(0).segment;
        else frame.remove();
      };
      if (item.image) {
        const img = element('img', frame);
        img.loading = 'lazy';
        img.alt = '';
        img.onerror = fallback;
        img.src = item.image;
      } else fallback();
      if (item.duration) element('time', frame, item.duration);
    }
    const copy = element('div', link);
    element('strong', copy, item.title);
    if (item.info) element('small', copy, item.info);
    return li;
  }
  let rooms = new Map();
  function applyRooms() {
    for (const row of list.querySelectorAll('li[data-uid]')) {
      const url = rooms.get(row.dataset.uid);
      const old = row.querySelector('a.room');
      if (!url) { old?.remove(); continue; }
      const live = old || element('a', row, '直播中');
      live.href = url;
      live.className = 'room';
      live.rel = 'noopener';
      live.target = '_blank';
      live.title = '进入' + row.querySelector('strong').textContent + '的直播间';
    }
  }
  const track = category === 'upuser' ? watchLiveRooms(next => {
    rooms = next;
    applyRooms();
  }) : null;
  return {
    focus() { input.focus({preventScroll:true}); },
    render(items, message, retry) {
      list.replaceChildren(...items.map(result));
      if (track) {
        applyRooms();
        track(items.map(item => item.uid));
      }
      status.textContent = message;
      if (retry) element('button', status, '重新加载').onclick = () => location.reload();
    },
    movies(items, message = '', retry = null) {
      root.querySelector('#cinema').hidden = !items.length && !message;
      heading.textContent = items.length ? '影视 · ' + items.length : '影视';
      jump.hidden = !items.length || category === 'pgc';
      jump.textContent = '查看影视（' + items.length + '）↓';
      for (const item of items.slice(films.children.length)) films.append(result(item));
      notice.textContent = message;
      if (retry) element('button', notice, '重试').onclick = retry;
    }
  };
}
