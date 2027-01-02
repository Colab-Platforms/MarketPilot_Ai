/* MarketPilot notifications (prototype). Opens from every bell button. */
(function () {
  var KEY = 'mp-notif-read-2';
  var t = function (s) { try { return (window.MPI18N && window.MPI18N.t) ? window.MPI18N.t(s) : s; } catch (e) { return s; } };
  var IC = {
    approve: 'M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z',
    posted: 'M20 6 9 17l-5-5',
    failed: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
    tip: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z',
    brand: 'M3 5h18v14H3zM7 9h4M7 13h6M15 9h2'
  };
  var ITEMS = [
    { id: 'n1', type: 'approve', group: 'Today', title: '3 posts need your OK', body: 'The first, “Thank you for 1,000 followers”, goes out today at 8:00 pm.', time: '10 min ago', act: 'Review', href: '/app/calendar/' },
    { id: 'n2', type: 'posted', group: 'Today', title: '“Winter immunity offer” is live', body: 'Posted to Instagram and Facebook. We’ll show how it did tomorrow.', time: '1 h ago', act: '', href: '/app/calendar/' },
    { id: 'n3', type: 'failed', group: 'Earlier', title: 'A post didn’t go out', body: '“Weekend chai, sorted” didn’t post to Facebook. Open it in Calendar to try again.', time: 'Yesterday', act: 'Fix it', href: '/app/calendar/' },
    { id: 'n4', type: 'tip', group: 'Earlier', title: 'Christmas is 3 weeks away', body: 'You have 2 Christmas images ready in Library. Schedule them before the rush.', time: 'Mon', act: 'See them', href: '/app/library/' },
    { id: 'n5', type: 'brand', group: 'Earlier', title: 'Your Brand Brain is 41% done', body: 'Add your audience and tone so posts sound more like you.', time: '28 Nov', act: 'Continue', href: '/app/brand/' }
  ];
  var START_UNREAD = ['n1', 'n2', 'n3'];
  var readSet = function () { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  var saveRead = function (a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} };
  var isUnread = function (id) { return START_UNREAD.indexOf(id) >= 0 && readSet().indexOf(id) < 0; };
  var unreadN = function () { return START_UNREAD.filter(isUnread).length; };
  var BELL = 'path[d^="M6 8a6 6 0 0 1 12 0"]';
  var bellOf = function (n) { var b = n && n.closest ? n.closest('button') : null; return b && b.querySelector(BELL) ? b : null; };
  var bells = function () { return Array.prototype.slice.call(document.querySelectorAll('button')).filter(function (b) { return b.querySelector(BELL); }); };
  var hasOwn = function () { return !!document.getElementById('notif'); };
  function syncBadges() {
    if (hasOwn()) return;
    var n = unreadN();
    bells().forEach(function (b) {
      var dot = b.querySelector('span'); if (dot) dot.style.display = n ? '' : 'none';
      var lab = n ? t('Notifications, ' + n + ' new') : t('Notifications');
      if (b.getAttribute('aria-label') !== lab) b.setAttribute('aria-label', lab);
      b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', panel ? 'true' : 'false');
    });
  }
  var dark = function (el) {
    var h = el.closest('header') || document.body; var c = getComputedStyle(h).backgroundColor.match(/\d+/g) || [255, 255, 255];
    return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) < 110;
  };
  var TH = {
    light: { surface: '#FFFFFF', surface2: '#E8ECEE', bg: '#F2F4F5', border: '#D9DFE2', text: '#16222B', body: '#36444E', muted: '#59666F', link: '#2F5873', selBg: '#EAF1F5', unreadBg: '#F5F8FA', approve: ['#FFF4CC', '#6A4D00'], posted: ['#DCFAE6', '#05603A'], failed: ['#FEE4E2', '#B42318'], tip: ['#EAF1F5', '#2F5873'], brand: ['#E8ECEE', '#36444E'], dot: '#2F5873' },
    dark: { surface: '#1A1D1C', surface2: '#232726', bg: '#121413', border: '#313635', text: '#EFF1EF', body: '#D3D8D6', muted: '#A2AAA7', link: '#A8C3CE', selBg: '#1E2A31', unreadBg: '#1E2A31', approve: ['#2E2608', '#F5D77A'], posted: ['#0F2E1E', '#7EDBA6'], failed: ['#3A1512', '#FDA29B'], tip: ['#1E2A31', '#A8C3CE'], brand: ['#232726', '#D3D8D6'], dot: '#A8C3CE' }
  };
  var panel = null, scrim = null, opener = null;
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function svg(d, size) { return '<svg width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"></path></svg>'; }
  function close(focusBack) {
    if (panel) panel.remove(); if (scrim) scrim.remove(); panel = scrim = null;
    syncBadges();
    if (focusBack && opener && document.contains(opener)) opener.focus();
  }
  function render() {
    var phone = window.innerWidth < 600; var C = TH[dark(opener) ? 'dark' : 'light'];
    var old = panel; var keepScroll = old ? (old.querySelector('[data-list]') || {}).scrollTop : 0;
    panel = el('div', '');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', t('Notifications')); panel.id = 'mp-notif-panel';
    var r = opener.getBoundingClientRect();
    var base = 'position: fixed; z-index: 9999; box-sizing: border-box; background: ' + C.surface + '; color: ' + C.text + '; font-family: \'Noto Sans\', sans-serif; display: flex; flex-direction: column; overflow: hidden; border: 1px solid ' + C.border + ';';
    panel.style.cssText = phone ? base + ' left: 0; right: 0; bottom: 0; max-height: 85vh; border-radius: 20px 20px 0 0; box-shadow: 0 -8px 32px rgba(16,24,32,.2); padding-bottom: env(safe-area-inset-bottom, 0px);'
      : base + ' top: ' + Math.round(r.bottom + 8) + 'px; right: ' + Math.max(12, Math.round(window.innerWidth - r.right - 8)) + 'px; width: 420px; max-height: min(640px, calc(100vh - ' + Math.round(r.bottom + 24) + 'px)); border-radius: 16px; box-shadow: 0 16px 40px rgba(16,24,32,.18);';
    var n = unreadN();
    var CHK2 = 'M18 6 7 17l-5-5M22 10l-7.5 7.5L13 16';
    var h = '';
    if (phone) h += '<div aria-hidden="true" style="width: 40px; height: 4px; margin: 8px auto 0; border-radius: 999px; background: ' + C.border + '"></div>';
    h += '<div style="flex: 0 0 auto; padding: ' + (phone ? '8px 8px 12px 20px' : '12px 8px 12px 20px') + '; border-bottom: 1px solid ' + C.border + '; display: flex; align-items: center; gap: 8px">'
      + '<h2 style="margin: 0; font-family: \'Anek Latin\', sans-serif; font-size: 22px; line-height: 28px; font-weight: 700">' + esc(t('Notifications')) + '</h2>'
      + (n && !phone ? '<span style="padding: 2px 8px; border-radius: 999px; background: ' + C.selBg + '; color: ' + C.link + '; font-size: 12px; line-height: 17px; font-weight: 700; white-space: nowrap">' + esc(t(n + ' new')) + '</span>' : '')
      + '<span style="flex: 1 1 auto"></span>'
      + (n ? '<button type="button" data-all style="min-height: 44px; padding: 0 8px; border: 0; border-radius: 10px; background: transparent; color: ' + C.link + '; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 6px; white-space: nowrap">' + esc(t('Mark all as read')) + '</button>'
          : '<span style="padding: 0 8px; display: flex; align-items: center; gap: 6px; font-size: 14px; line-height: 20px; color: ' + C.muted + '">' + svg(CHK2, 16) + esc(t('All read')) + '</span>')
      + '<button type="button" data-close aria-label="' + esc(t('Close notifications')) + '" style="flex: 0 0 auto; width: 44px; height: 44px; border: 0; border-radius: 999px; background: transparent; color: ' + C.body + '; display: flex; align-items: center; justify-content: center; cursor: pointer">' + svg('M18 6 6 18M6 6l12 12', 18) + '</button></div>';
    h += '<div data-list style="flex: 1 1 auto; overflow-y: auto; scrollbar-width: thin; scrollbar-color: ' + C.border + ' transparent; padding: 0 0 8px">';
    ['Today', 'Earlier'].forEach(function (g) {
      var list = ITEMS.filter(function (it) { return it.group === g; });
      if (!list.length) return;
      h += '<h3 style="margin: 0; padding: 16px 20px 8px; font-size: 12px; line-height: 17px; font-weight: 600; color: ' + C.muted + '">' + esc(t(g)) + '</h3><ul style="margin: 0; padding: 0; list-style: none">';
      list.forEach(function (it, i) {
        var un = isUnread(it.id); var col = C[it.type]; var actC = it.type === 'failed' ? col[1] : C.link;
        h += '<li style="position: relative">'
          + (i ? '<span aria-hidden="true" style="position: absolute; top: 0; left: 72px; right: 20px; height: 1px; background: ' + C.border + '"></span>' : '')
          + '<a href="' + it.href + '" data-id="' + it.id + '" style="position: relative; display: flex; gap: 14px; padding: 14px 20px; text-decoration: none; color: ' + C.text + '; background: ' + (un ? C.unreadBg : 'transparent') + '">'
          + (un ? '<span aria-hidden="true" style="position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: ' + C.dot + '"></span>' : '')
          + '<span aria-hidden="true" style="flex: 0 0 auto; width: 38px; height: 38px; border-radius: 999px; background: ' + col[0] + '; color: ' + col[1] + '; display: flex; align-items: center; justify-content: center">' + svg(IC[it.type], 18) + '</span>'
          + '<span style="flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px">'
          + '<span style="display: flex; align-items: flex-start; gap: 10px"><b style="flex: 1 1 auto; font-size: 14px; line-height: 20px; font-weight: ' + (un ? 700 : 600) + '">' + (un ? '<span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">' + esc(t('Unread')) + ': </span>' : '') + esc(t(it.title)) + '</b>'
          + '<span style="flex: 0 0 auto; display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 20px; color: ' + C.muted + '">' + esc(t(it.time)) + (un ? '<span aria-hidden="true" style="width: 8px; height: 8px; border-radius: 999px; background: ' + C.dot + '"></span>' : '') + '</span></span>'
          + '<span style="font-size: 14px; line-height: 20px; color: ' + C.body + '">' + esc(t(it.body)) + '</span>'
          + (it.act ? '<span style="align-self: flex-start; margin-top: 6px; min-height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 999px; border: 1px solid ' + C.border + '; background: ' + C.surface + '; color: ' + actC + '; display: inline-flex; align-items: center; gap: 4px; font-size: 14px; line-height: 20px; font-weight: 600">' + esc(t(it.act)) + svg('m9 18 6-6-6-6', 14) + '</span>' : '')
          + '</span></a></li>';
      });
      h += '</ul>';
    });
    h += '</div>';
    h += '<div style="flex: 0 0 auto; border-top: 1px solid ' + C.border + '; padding: 4px 8px"><a href="/app/settings/#s-prefs" style="min-height: 44px; padding: 0 12px; border-radius: 10px; display: flex; align-items: center; gap: 8px; color: ' + C.body + '; text-decoration: none; font-size: 14px; font-weight: 600">' + svg('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', 18) + esc(t('Notification settings')) + '</a></div>';
    panel.innerHTML = h;
    if (old) old.replaceWith(panel); else document.body.appendChild(panel);
    var lst = panel.querySelector('[data-list]'); if (lst && keepScroll) lst.scrollTop = keepScroll;
    panel.querySelector('[data-close]').addEventListener('click', function () { close(true); });
    var all = panel.querySelector('[data-all]');
    if (all) all.addEventListener('click', function () { saveRead(START_UNREAD.slice()); render(); syncBadges(); var c = panel.querySelector('[data-close]'); if (c) c.focus(); });
    Array.prototype.forEach.call(panel.querySelectorAll('a[data-id]'), function (a) {
      a.addEventListener('click', function () { var id = a.getAttribute('data-id'); var rs = readSet(); if (rs.indexOf(id) < 0) { rs.push(id); saveRead(rs); } });
    });
    if (!scrim) {
      scrim = el('div', 'position: fixed; inset: 0; z-index: 9998; background: ' + (phone ? 'rgba(16,24,32,.45)' : 'transparent'));
      scrim.setAttribute('aria-hidden', 'true'); scrim.addEventListener('click', function () { close(true); });
      document.body.appendChild(scrim);
    }
  }
  function open(b) {
    opener = b; render(); syncBadges();
    var f = panel.querySelector('[data-close]'); if (f) f.focus();
  }
  document.addEventListener('click', function (e) {
    var b = bellOf(e.target);
    if (!b || hasOwn()) return;
    e.preventDefault();
    if (panel) close(false); else open(b);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!panel) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(true); return; }
    if (e.key === 'Tab') {
      var f = panel.querySelectorAll('a[href], button'); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }, true);
  window.addEventListener('resize', function () { if (panel) render(); });
  var raf = 0;
  new MutationObserver(function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; syncBadges(); }); }).observe(document.documentElement, { subtree: true, childList: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncBadges); else syncBadges();
})();
