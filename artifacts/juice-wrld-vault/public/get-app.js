(function () {
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return;
  if (document.getElementById("wrldify-get-app-btn")) return;

  var APK_URL = "https://github.com/trickzzclipzz/Wrldify/releases/download/latest/app-debug.apk";

  var btn = document.createElement("button");
  btn.id = "wrldify-get-app-btn";
  btn.innerHTML =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
    '<span>Get App</span>';
  btn.style.cssText = "position:fixed;bottom:84px;right:16px;z-index:999999;display:inline-flex;align-items:center;gap:6px;background:rgba(24,24,27,0.92);backdrop-filter:blur(12px);color:#fff;padding:9px 15px;border-radius:9999px;font-weight:600;font-size:13px;border:1px solid rgba(168,85,247,0.5);box-shadow:0 8px 24px rgba(0,0,0,0.75);cursor:pointer;font-family:inherit;";

  var modal = document.createElement("div");
  modal.style.cssText = "display:none;position:fixed;inset:0;z-index:1000000;background:rgba(0,0,0,0.82);backdrop-filter:blur(6px);align-items:center;justify-content:center;padding:16px;font-family:inherit;";
  modal.innerHTML =
    '<div style="background:#121215;border:1px solid rgba(255,255,255,0.1);border-radius:20px;padding:24px;width:100%;max-width:380px;color:#fff;position:relative;box-shadow:0 24px 48px rgba(0,0,0,0.85);">' +
      '<button id="wrldify-close-modal" style="position:absolute;top:16px;right:16px;width:30px;height:30px;border-radius:9999px;background:rgba(255,255,255,0.06);border:none;color:#a1a1aa;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>' +
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">' +
        '<img src="/wrldify-logo.jpg" alt="Wrldify" style="width:44px;height:44px;border-radius:12px;object-fit:cover;border:1px solid rgba(255,255,255,0.12);" />' +
        '<div>' +
          '<h2 style="font-size:18px;font-weight:700;margin:0;letter-spacing:-0.01em;">Get Wrldify</h2>' +
          '<p style="font-size:12px;color:#a1a1aa;margin:2px 0 0;">999 Vault • Mobile &amp; Desktop</p>' +
        '</div>' +
      '</div>' +
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:14px;padding:14px;margin-bottom:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
          '<span style="font-weight:600;font-size:14px;">Android</span>' +
          '<span style="font-size:11px;color:#c084fc;background:rgba(168,85,247,0.15);padding:2px 8px;border-radius:9999px;font-weight:600;">APK</span>' +
        '</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0 0 12px;line-height:1.4;">Native app with offline saves and background playback.</p>' +
        '<a href="' + APK_URL + '" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;gap:8px;background:#a855f7;color:#fff;font-weight:600;font-size:13px;padding:10px;border-radius:10px;text-decoration:none;">Download APK</a>' +
      '</div>' +
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:14px;padding:14px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
          '<span style="font-weight:600;font-size:14px;">Windows / PC</span>' +
          '<span style="font-size:11px;color:#a1a1aa;background:rgba(255,255,255,0.08);padding:2px 8px;border-radius:9999px;font-weight:600;">Web App</span>' +
        '</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0;line-height:1.4;">Open in Chrome or Edge and click the <strong style="color:#e4e4e7;">Install</strong> icon in the address bar.</p>' +
      '</div>' +
    '</div>';

  btn.onclick = function () { modal.style.display = "flex"; };
  modal.querySelector("#wrldify-close-modal").onclick = function () { modal.style.display = "none"; };
  modal.onclick = function (e) { if (e.target === modal) modal.style.display = "none"; };

  document.body.appendChild(btn);
  document.body.appendChild(modal);
  if (location.pathname === "/download" || location.hash === "#download") modal.style.display = "flex";
})();


(function () {


(function () {
  if (window.__nativeMediaWired) return;
  window.__nativeMediaWired = true;

  function getTrackInfo() {
    var title = "";
    var artist = "Juice WRLD";
    var artUrl = "";

    // Find the "Juice WRLD" artist label in the player and read its previous sibling (the exact song title!)
    var nodes = Array.from(document.querySelectorAll("p, span, h1, h2, h3, div"));
    for (var i = nodes.length - 1; i >= 0; i--) {
      var el = nodes[i];
      if (el.children.length === 0 && (el.textContent || "").trim() === "Juice WRLD") {
        var prev = el.previousElementSibling;
        if (prev && (prev.textContent || "").trim().length > 1) {
          title = (prev.textContent || "").trim();
          break;
        }
      }
    }

    // Grab the largest visible cover image on screen (the album artwork)
    var imgs = Array.from(document.querySelectorAll("img"));
    var bestArea = 0;
    imgs.forEach(function (img) {
      var rect = img.getBoundingClientRect();
      var area = rect.width * rect.height;
      if (area > bestArea && img.src && img.src.indexOf("wrldify-logo") === -1) {
        bestArea = area;
        artUrl = img.src;
      }
    });

    if (!title) title = "Wrldify";
    return { title: title, artist: artist, artUrl: artUrl };
  }

  function pushState(playing) {
    try {
      if (!window.AndroidMedia) return;
      var info = getTrackInfo();
      window.AndroidMedia.update(info.title, info.artist, info.artUrl, !!playing);
    } catch (e) {}
  }

  window.__wrldifyNav = function (dir) {
    var btns = Array.from(document.querySelectorAll("button"));
    // Look for skip buttons next to the center play/pause circle
    var bigBtn = btns.find(function (b) {
      var r = b.getBoundingClientRect();
      return r.width >= 52 && r.height >= 52 && r.top > 300;
    });
    if (bigBtn) {
      var target = dir === "next" ? bigBtn.nextElementSibling : bigBtn.previousElementSibling;
      if (target && target.tagName === "BUTTON") target.click();
    }
  };

  document.addEventListener("play", function () { pushState(true); }, true);
  document.addEventListener("pause", function () { pushState(false); }, true);
  setInterval(function () {
    var audios = Array.from(document.querySelectorAll("audio"));
    var active = audios.find(function (a) { return !a.paused; });
    if (active) pushState(true);
  }, 1500);
})();
