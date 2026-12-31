// 오프라인 설치(PWA): 서비스 워커(sw.js)를 켜고, 게임이 다 열린 뒤 나머지 파일을 뒤에서 저장합니다. 웹(https)에서만 동작하고 본 프로그램 안에서는 아무 일도 안 합니다.
(function () {
  var me = document.currentScript, ask = +(me && me.dataset.ask) || 0;   // data-ask = 큰 게임의 전체 크기(MB): 설치한 뒤에 물어보고 받음
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) || window.top !== window) return;
  var app = matchMedia("(display-mode: fullscreen)").matches && !document.fullscreenElement || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, KEY = "pwa.all." + location.pathname;
  var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } }, set = function (v) { try { localStorage.setItem(KEY, v); } catch (e) { /* 무시 */ } };
  var go = function () { navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage({ pwa: "fill" }); }); };
  function bar() {
    var d = document.createElement("div"), t = document.createElement("span"), y = document.createElement("button"), n = document.createElement("button");
    d.style.cssText = "position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));z-index:2147483000;display:flex;gap:8px;align-items:center;padding:10px 12px;border-radius:10px;background:#14121bf2;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 2px 14px #000a";
    t.style.cssText = "flex:1"; t.textContent = "인터넷 없이 하려면 게임 전체(약 " + ask + "MB)를 받아 두세요. 와이파이 권장."; y.textContent = "받기"; n.textContent = "나중에";
    [y, n].forEach(function (b) { b.style.cssText = "min-height:44px;padding:0 14px;border:0;border-radius:8px;background:#ffd479;color:#1a1d2a;font:inherit;font-weight:700"; }); n.style.background = "#3a4060"; n.style.color = "#fff";
    n.onclick = function () { d.remove(); }; y.onclick = function () { set("1"); y.remove(); n.textContent = "숨기기"; t.textContent = "받는 중…"; go(); };
    ["pointerdown", "touchstart", "mousedown", "click", "keydown"].forEach(function (k) { d.addEventListener(k, function (e) { e.stopPropagation(); }); });
    navigator.serviceWorker.addEventListener("message", function (e) { var m = e.data || {}; if (m.pwa === "fill") t.textContent = "받는 중… " + Math.floor(m.n * 100 / m.all) + "%"; if (m.pwa === "done") { t.textContent = m.bad ? "일부를 받지 못했습니다. 다음에 열 때 이어서 받습니다." : "다 받았습니다. 이제 인터넷 없이 할 수 있습니다."; setTimeout(function () { d.remove(); }, 6000); } });
    d.append(t, y, n); document.body.appendChild(d);
  }
  addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function () {
      setTimeout(function () { if (!navigator.onLine) return; if (!ask || get()) go(); else if (app) bar(); }, 6000);   // 게임을 여는 데 방해되지 않게 조금 뒤에
    }).catch(function () { /* 저장이 막힌 브라우저: 온라인으로만 */ });
    if (app && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});   // 설치한 게임은 저장본이 함부로 지워지지 않게
  });
})();
