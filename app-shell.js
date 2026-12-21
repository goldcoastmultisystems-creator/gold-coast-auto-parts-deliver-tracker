/* Left-hand menu for every page (like Golden Ledger): one clean sidebar instead of a row of crowded header buttons.
   It does not rebuild any feature: it MOVES the page's existing header buttons into grouped sections, so every button
   keeps its handler, label updates (Live Map count, Checks count, Tracking ON/OFF) and show/hide rules.
   Load at the very end of <body>. Shown only while someone is logged in. */
(function() {
  var PAGES = [
    { file: 'index.html', icon: '🚚', label: 'Delivery Board', title: 'Delivery Status Board', sub: 'Today’s stops and drivers' },
    { file: 'sales-routes.html', icon: '🧾', label: 'Sales Routes', title: 'Sales Representative Routes', sub: 'Today’s visits' },
    { file: 'inventory.html', icon: '📦', label: 'Inventory', title: 'Inventory Management', sub: 'Stock levels and prices' },
    { file: 'returns-refunds.html', icon: '↩', label: 'Cancellations & Returns', title: 'Cancellations, Returns & Refunds', sub: 'Cancelled orders, returns and refunds' },
    { file: 'invoices.html', icon: '💵', label: 'Invoices', title: 'Invoices', sub: 'Zoho invoices: deposited, cancelled or not yet paid', money: true },
    { file: 'sales-tax.html', icon: '🧾', label: 'Sales Tax Certificates', title: 'Sales Tax Certificates', sub: 'Who has whose certificate this year', money: true }
  ];
  var here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (here === '' || here.indexOf('.') === -1) here = 'index.html';
  var page = PAGES.filter(function(p) { return p.file === here; })[0];
  if (!page) return;

  /* which group a moved header button belongs to, by what it calls */
  var PRIMARY = /startNewList|openNewCase|refreshInvoices|openAddCustomer/;
  var GROUPS = [
    { id: 'tools', label: 'Parts & Money', re: /openZohoOrders|openPartsList|openPartsToPurchase|openReturnsModal|openChecksModal/ },
    { id: 'help', label: 'Help', re: /openAssistantModal|openTraining/ },
    { id: 'admin', label: 'Admin', re: /openTeamModal/ }
  ];
  var ICONS = { openHistory: '🕘', shareList: '↗', printReport: '📊', openPartsList: '📋', openPartsToPurchase: '🛒', downloadCasesCsv: '⬇', downloadInvoicesCsv: '⬇', downloadTaxCsv: '⬇', openImport: '📋', openZohoCustomers: '🔎', openChecklist: '✅' };
  var LINK_OR_LOGOUT = /location\.href|goToCases\(|doLogout/;

  var CSS =
    ':root { --side-w: 264px; --side-bg: #0b0a08; }' +
    'html[data-theme="light"] { --side-bg: #ffffff; }' +
    '#gcapSide { position: fixed; top: 0; left: 0; bottom: 0; width: var(--side-w); z-index: 40; display: flex; flex-direction: column; background: var(--side-bg); border-right: 1px solid var(--glass-border); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; transition: transform .2s ease; }' +
    '#gcapSide .side-brand { display: flex; align-items: center; justify-content: center; margin: 14px 12px 6px; padding: 12px; border: 1px solid var(--glass-border-gold); border-radius: 12px; background: rgba(212,164,65,0.07); }' +
    '#gcapSide .side-brand img { height: 40px; width: auto; max-width: 100%; }' +
    '#gcapSide .side-scroll { flex: 1 1 auto; overflow-y: auto; padding: 8px 12px 10px; }' +
    '#gcapSide .side-label { font-size: 11px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; color: var(--text-soft); opacity: .8; margin: 16px 8px 5px; }' +
    '#gcapSide .side-item, #gcapSide a.side-item { display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; padding: 9px 11px; margin: 1px 0; border: 0; border-radius: 10px; background: transparent; color: var(--text-soft); font: 600 13.5px/1.25 inherit; text-align: left; cursor: pointer; text-decoration: none; white-space: normal; box-shadow: none; backdrop-filter: none; }' +
    '#gcapSide .side-item:hover { background: rgba(212,164,65,0.10); color: var(--text); box-shadow: none; border: 0; }' +
    '#gcapSide .side-item.active { background: rgba(212,164,65,0.18); color: var(--gold-2); }' +
    '#gcapSide .side-item .ico { width: 20px; text-align: center; flex-shrink: 0; font-size: 15px; }' +
    '#gcapSide .side-item.tracking-off { color: var(--red); }' +
    '#gcapSide .side-primary { justify-content: center; margin: 10px 0 2px; padding: 10px 12px; background: linear-gradient(135deg, var(--gold), #b9862a); color: var(--gold-ink); font-weight: 800; }' +
    '#gcapSide .side-primary:hover { background: linear-gradient(135deg, var(--gold), #b9862a); color: var(--gold-ink); filter: brightness(1.08); }' +
    '#gcapSide .side-foot { border-top: 1px solid var(--glass-border); padding: 10px 12px 12px; }' +
    '#gcapSide .side-user { display: flex; align-items: center; gap: 10px; padding: 2px 2px 8px; }' +
    '#gcapSide .side-avatar { width: 32px; height: 32px; border-radius: 50%; background: rgba(212,164,65,0.22); color: var(--gold-2); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; flex-shrink: 0; }' +
    '#gcapSide .side-user b { display: block; font-size: 13px; line-height: 1.2; }' +
    '#gcapSide .side-user span { display: block; font-size: 11.5px; color: var(--text-soft); }' +
    /* the theme and language buttons float at the bottom-left of every page; this row leaves them room inside the menu */
    '#gcapSide .side-tools { display: flex; align-items: center; justify-content: flex-end; height: 42px; padding-left: 104px; }' +
    '#gcapSide .side-tools .side-item { width: auto; padding: 8px 12px; }' +
    '#gcapSideToggle { display: none; position: fixed; top: 10px; left: 10px; z-index: 39; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--glass-border-gold); background: var(--side-bg); color: var(--text); font-size: 20px; cursor: pointer; }' +
    '#gcapSideScrim { display: none; position: fixed; inset: 0; z-index: 39; background: rgba(0,0,0,0.55); }' +
    'body.has-side { padding-left: var(--side-w); }' +
    '#gcapAskFab { position: fixed; right: 16px; bottom: 16px; z-index: 38; display: flex; align-items: center; gap: 8px; border: 0; border-radius: 999px; padding: 13px 18px; font: 800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; cursor: pointer; background: linear-gradient(135deg, var(--gold), #b9862a); color: var(--gold-ink); box-shadow: 0 8px 24px rgba(0,0,0,0.45); }' +
    'body.has-askfab { padding-bottom: 76px; }' +
    /* page header becomes a slim title bar */
    'body.has-side header { background: transparent !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; border-bottom: 1px solid var(--glass-border) !important; padding: 16px 24px !important; overflow: visible; }' +
    'body.has-side header::after { display: none !important; }' +
    'body.has-side header .brand-logo, body.has-side header .brand img { display: none !important; }' +
    'body.has-side header .driver-bar, body.has-side #gcapOldActions { display: none !important; }' +
    'body.has-side header .brand-row { gap: 12px; }' +
    'body.has-side header h1 { font-size: 20px !important; letter-spacing: 0 !important; text-shadow: none !important; white-space: normal !important; color: var(--text) !important; }' +
    'body.has-side header .brand .sub, body.has-side header #who { font-size: 12.5px !important; color: var(--text-soft) !important; font-weight: 500 !important; letter-spacing: 0 !important; margin-top: 2px; }' +
    'body.has-side.shell-brandrow header h1 { display: none !important; }' +
    'body.has-side.shell-brandrow header .brand .sub { font-size: 20px !important; font-weight: 800 !important; color: var(--text) !important; margin-top: 0; }' +
    'body.has-side header .date-pill { color: var(--text) !important; }' +
    /* the old header forced a dark palette; with the menu in place the title bar follows the page theme (light or dark) */
    'html[data-theme="light"] body.has-side header { --glass: rgba(255,255,255,0.86); --glass-border: rgba(60,45,10,0.16); --glass-border-gold: rgba(160,112,20,0.5); --gold: #d9a93f; --gold-2: #a47612; --green: #0e9468; --red: #c93a30; --amber: #a86a0a; --blue: #1f5fd6; --text: #1c1912; --text-soft: #645d52; color-scheme: light; color: #1c1912; }' +
    'body.has-side header .brand-row, body.has-side header > div { color: var(--text); }' +
    '@media (max-width: 900px) {' +
    '  body.has-side { padding-left: 0; }' +
    '  #gcapSide { transform: translateX(-102%); width: min(86vw, 300px); box-shadow: 0 0 40px rgba(0,0,0,0.5); }' +
    '  body.side-open #gcapSide { transform: none; }' +
    '  body.side-open #gcapSideScrim { display: block; }' +
    '  #gcapSideToggle { display: block; }' +
    '  body.has-side header { padding: 14px 16px 14px 62px !important; min-height: 60px; }' +
    '}';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getSession() { try { return window.gcapLoadSession ? window.gcapLoadSession() : null; } catch (e) { return null; } }
  function onclickOf(b) { return (b.getAttribute('onclick') || '') + ' ' + (b.id || ''); }
  function addStyle() {
    if (document.getElementById('gcap-shell-css')) return;
    var st = document.createElement('style'); st.id = 'gcap-shell-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  function buttonRow() {
    var hdr = document.querySelector('header');
    if (!hdr) return null;
    var row = hdr.querySelector('.header-actions');
    if (row) return row;
    var divs = hdr.querySelectorAll('div');
    for (var i = 0; i < divs.length; i++) { if (divs[i].querySelector(':scope > button.hdr-btn')) return divs[i]; }
    return null;
  }
  function section(label, el, scroll) {
    if (label) { var l = document.createElement('div'); l.className = 'side-label'; l.textContent = label; scroll.appendChild(l); }
    scroll.appendChild(el);
    return el;
  }
  function makeItem(btn) {
    btn.classList.remove('hdr-btn'); btn.classList.add('side-item');
    var ic = ICONS[(onclickOf(btn).match(/([A-Za-z]+)\(/) || [])[1]];
    if (ic && !/^[←-⯿\u{1F000}-\u{1FFFF}]/u.test(btn.textContent.trim())) btn.setAttribute('data-icon', ic);
    return btn;
  }
  /* icons for buttons whose text has no emoji of its own */
  addStyle();
  var iconCss = document.createElement('style');
  iconCss.textContent = '#gcapSide .side-item[data-icon]::before { content: attr(data-icon); width: 20px; text-align: center; flex-shrink: 0; font-size: 15px; }';
  document.head.appendChild(iconCss);

  function build() {
    var s = getSession();
    if (!s) return;
    var row = buttonRow();
    if (!row) return;
    var side = document.createElement('aside');
    side.id = 'gcapSide';
    var brand = document.createElement('div'); brand.className = 'side-brand';
    brand.innerHTML = '<img src="gca-logo.png" alt="Gold Coast Auto Parts">';
    side.appendChild(brand);
    var scroll = document.createElement('div'); scroll.className = 'side-scroll'; side.appendChild(scroll);

    var salesOnly = s.type === 'guest' && !s.isAdmin && s.role === 'Sales Rep';
    var primary = null, thisPage = [], groups = {};
    GROUPS.forEach(function(g) { groups[g.id] = []; });
    Array.prototype.slice.call(row.querySelectorAll('button')).forEach(function(b) {
      var oc = onclickOf(b);
      if (LINK_OR_LOGOUT.test(oc)) return;                   // replaced by the Workspaces links / Log out below
      if (!primary && PRIMARY.test(oc)) { primary = b; return; }
      for (var i = 0; i < GROUPS.length; i++) { if (GROUPS[i].re.test(oc)) { groups[GROUPS[i].id].push(b); return; } }
      thisPage.push(b);
    });

    if (primary) { primary.classList.remove('hdr-btn'); primary.classList.add('side-item', 'side-primary'); primary.classList.remove('primary'); scroll.appendChild(primary); }

    var ws = document.createElement('div');
    PAGES.forEach(function(p) {
      if (salesOnly && p.file === 'index.html') return;
      if (p.money && !(s.type === 'owner' || s.isAdmin || s.role === 'Dispatcher')) return;   // invoices: owner, admins and dispatchers only
      var a = document.createElement('a'); a.className = 'side-item' + (p.file === here ? ' active' : ''); a.href = p.file;
      a.innerHTML = '<span class="ico">' + p.icon + '</span><span>' + esc(p.label) + '</span>';
      ws.appendChild(a);
    });
    section('Workspaces', ws, scroll);

    if (thisPage.length) { var d1 = document.createElement('div'); thisPage.forEach(function(b) { d1.appendChild(makeItem(b)); }); section('This Page', d1, scroll); }
    GROUPS.forEach(function(g) {
      if (!groups[g.id].length) return;
      var d = document.createElement('div'); groups[g.id].forEach(function(b) { d.appendChild(makeItem(b)); });
      section(g.label, d, scroll);
    });

    var foot = document.createElement('div'); foot.className = 'side-foot';
    var nm = s.name || 'Signed in', role = s.type === 'owner' ? 'Owner' : (s.role || '');
    foot.innerHTML = '<div class="side-user"><div class="side-avatar">' + esc(nm.charAt(0).toUpperCase()) + '</div><div><b>' + esc(nm) + '</b><span>' + esc(role) + (s.isAdmin && s.type !== 'owner' ? ' • Admin' : '') + '</span></div></div>' +
      '<div class="side-tools"><button type="button" class="side-item" onclick="doLogout()"><span class="ico">⎋</span><span>Log Out</span></button></div>';
    side.appendChild(foot);

    var toggle = document.createElement('button'); toggle.id = 'gcapSideToggle'; toggle.type = 'button'; toggle.setAttribute('aria-label', 'Menu'); toggle.textContent = '☰';
    toggle.onclick = function() { document.body.classList.toggle('side-open'); };
    var scrim = document.createElement('div'); scrim.id = 'gcapSideScrim'; scrim.onclick = function() { document.body.classList.remove('side-open'); };
    side.addEventListener('click', function(e) { if (e.target.closest && e.target.closest('button.side-item, a.side-item') && window.innerWidth <= 900) setTimeout(function() { document.body.classList.remove('side-open'); }, 50); });
    row.id = row.id || 'gcapOldActions';
    document.body.appendChild(side); document.body.appendChild(toggle); document.body.appendChild(scrim);
    document.body.classList.add('has-side');
    /* Ask AI stays one tap away for drivers and warehouse staff */
    if (here === 'index.html' || here === 'inventory.html') {
      var fab = document.createElement('button'); fab.id = 'gcapAskFab'; fab.type = 'button';
      fab.innerHTML = '<span>🤖</span><span>Ask AI</span>';
      fab.onclick = function() { if (typeof openAssistantModal === 'function') openAssistantModal(); };
      document.body.appendChild(fab);
      document.body.classList.add('has-askfab');
    }
    if (document.querySelector('header .brand-row')) {
      document.body.classList.add('shell-brandrow');
      var sub = document.querySelector('header .brand .sub'); if (sub) sub.textContent = page.title;
    }
  }
  function teardown() {
    ['gcapSide', 'gcapSideToggle', 'gcapSideScrim', 'gcapAskFab'].forEach(function(id) { var el = document.getElementById(id); if (el) el.remove(); });
    document.body.classList.remove('has-side', 'side-open', 'has-askfab');
  }
  /* pages show their login gate first; build the menu once someone is logged in, remove it when they log out */
  /* a section whose buttons are all hidden for this person (Admin, Live Map, Tracking…) hides its title too */
  function tidyLabels() {
    Array.prototype.forEach.call(document.querySelectorAll('#gcapSide .side-label'), function(l) {
      var box = l.nextElementSibling; if (!box) return;
      var any = Array.prototype.some.call(box.children, function(c) { return getComputedStyle(c).display !== 'none'; });
      l.style.display = any ? '' : 'none';
    });
  }
  function tick() {
    var has = !!document.getElementById('gcapSide'), s = getSession();
    if (s && !has) build(); else if (!s && has) teardown();
    if (has) tidyLabels();
  }
  tick();
  setInterval(tick, 700);
})();
