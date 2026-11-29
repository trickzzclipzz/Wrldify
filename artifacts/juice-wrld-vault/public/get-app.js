(function () {
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return;
  if (document.getElementById("wrldify-get-app-btn")) return;

  var APK_URL = "https://github.com/trickzzclipzz/Wrldify/releases/download/latest/app-debug.apk";

  var btn = document.createElement("button");
  btn.id = "wrldify-get-app-btn";
  btn.textContent = "⬇ Get App";
  btn.style.cssText = "position:fixed;bottom:84px;right:16px;z-index:999999;background:#9333ea;color:#fff;padding:10px 16px;border-radius:9999px;font-weight:700;font-size:13px;border:1px solid rgba(255,255,255,0.25);box-shadow:0 8px 24px rgba(0,0,0,0.7);cursor:pointer;font-family:sans-serif;";

  var modal = document.createElement("div");
  modal.style.cssText = "display:none;position:fixed;inset:0;z-index:1000000;background:rgba(0,0,0,0.85);align-items:center;justify-content:center;padding:16px;font-family:sans-serif;";
  modal.innerHTML =
    '<div style="background:#09090b;border:1px solid rgba(255,255,255,0.15);border-radius:16px;padding:24px;width:100%;max-width:400px;color:#fff;position:relative;">' +
      '<button id="wrldify-close-modal" style="position:absolute;top:14px;right:16px;background:none;border:none;color:#a1a1aa;font-size:20px;cursor:pointer;">✕</button>' +
      '<h2 style="font-size:20px;font-weight:700;margin:0 0 4px;">Download Wrldify</h2>' +
      '<p style="font-size:12px;color:#a1a1aa;margin:0 0 18px;">Install on Android (.APK) or Windows/PC</p>' +
      '<div style="background:rgba(255,255,255,0.06);border-radius:12px;padding:14px;margin-bottom:12px;">' +
        '<div style="font-weight:600;margin-bottom:6px;">📱 Android App (.APK)</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0 0 10px;">Standalone Android app with custom icon &amp; offline caching.</p>' +
        '<a href="' + APK_URL + '" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;background:#10b981;color:#000;font-weight:700;font-size:14px;padding:10px;border-radius:8px;text-decoration:none;">Download Android APK</a>' +
      '</div>' +
      '<div style="background:rgba(255,255,255,0.06);border-radius:12px;padding:14px;">' +
        '<div style="font-weight:600;margin-bottom:6px;">💻 Windows / PC App</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0;">In Chrome or Edge on PC, click the Install icon in the right side of the address bar (or Menu → Install Wrldify).</p>' +
      '</div>' +
    '</div>';

  btn.onclick = function () { modal.style.display = "flex"; };
  modal.querySelector("#wrldify-close-modal").onclick = function () { modal.style.display = "none"; };
  modal.onclick = function (e) { if (e.target === modal) modal.style.display = "none"; };

  document.body.appendChild(btn);
  document.body.appendChild(modal);
  if (location.pathname === "/download" || location.hash === "#download") modal.style.display = "flex";
})();
