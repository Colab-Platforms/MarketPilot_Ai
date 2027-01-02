/* MarketPilot · bottom nav, browser version.
   In a mobile browser the browser draws its own toolbar at the bottom, so the floating app bar
   gets in the way. Here the bar is fixed to the bottom and tucks away while scrolling down. Installed / home-screen use keeps the app version. */
(function () {
  var standalone = false;
  try { standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) {}
  if (standalone) return;
  var root = document.documentElement;
  root.classList.add('mp-web');
  var css = [
    '@media (max-width:599px){',
    'html.mp-web [style*="height: 100vh"]{height:100dvh!important}',
    'html.mp-web [style*="min-height: 100vh"]{min-height:100dvh!important}',
    'html.mp-web .mp-dockw{position:fixed!important;left:0!important;right:0!important;bottom:0!important;margin:0!important;padding:0 12px calc(12px + env(safe-area-inset-bottom,0px))!important;transition:transform .25s ease}','html.mp-web .mp-dockw:has(.mp-genbar){padding:0!important}',
    'html.mp-web .mp-dockw.mp-tuck{transform:translateY(calc(100% + 40px))}','html.mp-web .mp-dockw.mp-tuck>nav{box-shadow:none!important}',
    'html.mp-web .mp-navsp{height:96px!important}',
    '}'
  ].join('');
  var st = document.createElement('style'); st.id = 'mp-navweb'; st.textContent = css;
  (document.head || root).appendChild(st);

  /* Tuck the bar away while scrolling down; bring it back on scroll up, near the top or the end. */
  var still = false;
  try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var last = new WeakMap(), lastWin = window.scrollY || 0;
  function bar() { return document.querySelector('.mp-dockw'); }
  function onScroll(e) {
    if (window.innerWidth > 599) return;
    var b = bar(); if (!b) return;
    var t = e.target, y, max;
    if (t === document || t === document.documentElement || t === document.body) {
      y = window.scrollY || 0; max = document.documentElement.scrollHeight - window.innerHeight;
      var d = y - lastWin; lastWin = y; decide(b, d, y, max);
    } else if (t && t.nodeType === 1 && t.scrollHeight > t.clientHeight + 40 && t.clientHeight > window.innerHeight * 0.5) {
      y = t.scrollTop; max = t.scrollHeight - t.clientHeight;
      var p = last.get(t) || 0; last.set(t, y); decide(b, y - p, y, max);
    }
  }
  function decide(b, d, y, max) {
    if (Math.abs(d) < 6) return;
    if (y < 80 || y > max - 24 || d < 0) b.classList.remove('mp-tuck');
    else if (d > 0) b.classList.add('mp-tuck');
  }
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  /* Keyboard users: bring the bar back as soon as focus enters it. */
  document.addEventListener('focusin', function (e) { var b = bar(); if (b && b.contains(e.target)) b.classList.remove('mp-tuck'); });
})();
