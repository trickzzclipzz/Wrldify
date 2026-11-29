(function () {
  var isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  var isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (!isNative && !isStandalone && !document.getElementById("wrldify-get-app-btn")) {
    var APK_URL = "https://github.com/trickzzclipzz/Wrldify/releases/download/latest/app-debug.apk";

    var btn = document.createElement("button");
    btn.id = "wrldify-get-app-btn";
    btn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
      '<span>Get App</span>';
    btn.style.cssText = "position:fixed;bottom:84px;right:16px;z-index:999999;display:inline-flex;align-items:center;gap:6px;background:rgba(24,24,27,0.92);backdrop-filter:blur(12px);color:#fff;padding:9px 15px;border-radius:9999px;font-weight:600;font-size:13px;border:1px solid rgba(168,85,247,0.5);box-shadow:0 8px 24px rgba(0,0,0,0.75);cursor:pointer;font-family:inherit;";

    var androidCard =
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:14px;padding:14px;margin-bottom:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
          '<span style="font-weight:600;font-size:14px;">Android</span>' +
          '<span style="font-size:11px;color:#c084fc;background:rgba(168,85,247,0.15);padding:2px 8px;border-radius:9999px;font-weight:600;">APK</span>' +
        '</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0 0 12px;line-height:1.4;">Native app with offline saves and lock-screen controls.</p>' +
        '<a href="' + APK_URL + '" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;gap:8px;background:#a855f7;color:#fff;font-weight:600;font-size:13px;padding:10px;border-radius:10px;text-decoration:none;">Download APK</a>' +
      '</div>';

    var iosCard =
      '<div style="background:rgba(255,255,255,0.04);border:1px solid ' + (isIOS ? 'rgba(168,85,247,0.45)' : 'rgba(255,255,255,0.07)') + ';border-radius:14px;padding:14px;margin-bottom:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
          '<span style="font-weight:600;font-size:14px;">iPhone / iPad</span>' +
          '<span style="font-size:11px;color:' + (isIOS ? '#c084fc' : '#a1a1aa') + ';background:' + (isIOS ? 'rgba(168,85,247,0.15)' : 'rgba(255,255,255,0.08)') + ';padding:2px 8px;border-radius:9999px;font-weight:600;">iOS</span>' +
        '</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0;line-height:1.45;">Open in <strong style="color:#e4e4e7;">Safari</strong>, tap the <strong style="color:#e4e4e7;">Share</strong> button <span style="display:inline-flex;vertical-align:middle;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg></span>, then select <strong style="color:#e4e4e7;">Add to Home Screen</strong>.</p>' +
      '</div>';

    var desktopCard =
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:14px;padding:14px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
          '<span style="font-weight:600;font-size:14px;">Windows / Mac</span>' +
          '<span style="font-size:11px;color:#a1a1aa;background:rgba(255,255,255,0.08);padding:2px 8px;border-radius:9999px;font-weight:600;">Desktop</span>' +
        '</div>' +
        '<p style="font-size:12px;color:#a1a1aa;margin:0;line-height:1.4;">Open in Chrome or Edge and click the <strong style="color:#e4e4e7;">Install</strong> icon in the address bar.</p>' +
      '</div>';

    var cardsHtml = isIOS ? (iosCard + androidCard + desktopCard) : (androidCard + iosCard + desktopCard);

    var modal = document.createElement("div");
    modal.style.cssText = "display:none;position:fixed;inset:0;z-index:1000000;background:rgba(0,0,0,0.82);backdrop-filter:blur(6px);align-items:center;justify-content:center;padding:16px;font-family:inherit;";
    modal.innerHTML =
      '<div style="background:#121215;border:1px solid rgba(255,255,255,0.1);border-radius:20px;padding:24px;width:100%;max-width:380px;color:#fff;position:relative;box-shadow:0 24px 48px rgba(0,0,0,0.85);max-height:88vh;overflow-y:auto;">' +
        '<button id="wrldify-close-modal" style="position:absolute;top:16px;right:16px;width:30px;height:30px;border-radius:9999px;background:rgba(255,255,255,0.06);border:none;color:#a1a1aa;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>' +
        '<div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">' +
          '<img src="/wrldify-logo.jpg" alt="Wrldify" style="width:44px;height:44px;border-radius:12px;object-fit:cover;border:1px solid rgba(255,255,255,0.12);" />' +
          '<div>' +
            '<h2 style="font-size:18px;font-weight:700;margin:0;letter-spacing:-0.01em;">Get Wrldify</h2>' +
            '<p style="font-size:12px;color:#a1a1aa;margin:2px 0 0;">999 Vault • Android, iOS &amp; Desktop</p>' +
          '</div>' +
        '</div>' +
        cardsHtml +
      '</div>';

    btn.onclick = function () { modal.style.display = "flex"; };
    modal.querySelector("#wrldify-close-modal").onclick = function () { modal.style.display = "none"; };
    modal.onclick = function (e) { if (e.target === modal) modal.style.display = "none"; };

    document.body.appendChild(btn);
    document.body.appendChild(modal);
    if (location.pathname === "/download" || location.hash === "#download") modal.style.display = "flex";
  }

  if (!window.__nativeMediaWired) {
    window.__nativeMediaWired = true;
    var trackedAudio = null;

    var origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      trackedAudio = this;
      setTimeout(pushState, 80);
      return origPlay.apply(this, arguments);
    };
    var origPause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
      trackedAudio = this;
      var res = origPause.apply(this, arguments);
      setTimeout(pushState, 80);
      return res;
    };

    function parseTimeToMs(str) {
      var m = (str || "").trim().match(/^(\d+):(\d{2})$/);
      if (!m) return -1;
      return (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) * 1000;
    }

    function getCoverUrl(img) {
      if (img && img.currentSrc) return img.currentSrc;
      if (img && img.src) return img.src;
      var divs = Array.from(document.querySelectorAll("div"));
      for (var i = 0; i < divs.length; i++) {
        var bg = window.getComputedStyle(divs[i]).backgroundImage;
        if (bg && bg.indexOf("url(") === 0 && bg.indexOf("wrldify-logo") === -1) {
          var r = divs[i].getBoundingClientRect();
          if (r.width >= 120 && r.height >= 120) {
            return bg.slice(4, -1).replace(/["']/g, "");
          }
        }
      }
      return "";
    }

    function getTrackInfo() {
      var title = "";
      var artist = "Juice WRLD";
      var bestImg = null;
      var posMs = 0;
      var durMs = 0;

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

      var imgs = Array.from(document.querySelectorAll("img"));
      var bestArea = 0;
      imgs.forEach(function (img) {
        var rect = img.getBoundingClientRect();
        var area = rect.width * rect.height;
        if (area > bestArea && img.src && img.src.indexOf("wrldify-logo") === -1) {
          bestArea = area;
          bestImg = img;
        }
      });

      if (trackedAudio && !isNaN(trackedAudio.duration) && trackedAudio.duration > 0) {
        posMs = Math.round(trackedAudio.currentTime * 1000);
        durMs = Math.round(trackedAudio.duration * 1000);
      } else {
        var times = [];
        nodes.forEach(function (el) {
          if (el.children.length === 0) {
            var ms = parseTimeToMs(el.textContent);
            if (ms >= 0) times.push(ms);
          }
        });
        if (times.length >= 2) {
          posMs = times[times.length - 2];
          durMs = times[times.length - 1];
        }
      }

      if (!title) title = "Wrldify";
      return {
        title: title,
        artist: artist,
        artUrl: getCoverUrl(bestImg),
        posMs: posMs,
        durMs: durMs
      };
    }

    function findCenterPlayButton() {
      var btns = Array.from(document.querySelectorAll("button"));
      return btns.find(function (b) {
        var r = b.getBoundingClientRect();
        return r.width >= 48 && r.height >= 48 && Math.abs(r.width - r.height) < 10 && r.top > 250;
      });
    }

    function isPlayingNow() {
      if (trackedAudio) return !trackedAudio.paused;
      var domAudios = Array.from(document.querySelectorAll("audio"));
      if (domAudios.some(function (a) { return !a.paused; })) return true;
      var playBtn = findCenterPlayButton();
      if (playBtn) {
        var rects = playBtn.querySelectorAll("rect, line");
        if (rects.length >= 2) return true;
      }
      return false;
    }

    function pushState() {
      try {
        if (!window.AndroidMedia) return;
        var info = getTrackInfo();
        var playing = isPlayingNow();
        window.AndroidMedia.update(info.title, info.artist, info.artUrl, playing, info.posMs, info.durMs);
      } catch (e) {}
    }

    window.__wrldifyControl = function (action) {
      var bigBtn = findCenterPlayButton();
      if (action === "play") {
        if (trackedAudio && trackedAudio.paused) {
          trackedAudio.play();
        } else if (bigBtn && !isPlayingNow()) {
          bigBtn.click();
        }
      } else if (action === "pause") {
        if (trackedAudio && !trackedAudio.paused) {
          trackedAudio.pause();
        } else if (bigBtn && isPlayingNow()) {
          bigBtn.click();
        }
      } else if (action === "next" && bigBtn && bigBtn.nextElementSibling) {
        bigBtn.nextElementSibling.click();
      } else if (action === "prev" && bigBtn && bigBtn.previousElementSibling) {
        bigBtn.previousElementSibling.click();
      }
      setTimeout(pushState, 120);
    };

    window.__wrldifySeek = function (posMs) {
      var sec = posMs / 1000;
      if (trackedAudio && !isNaN(trackedAudio.duration)) {
        trackedAudio.currentTime = sec;
      }
      var range = document.querySelector("input[type='range']");
      if (range) {
        var nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        nativeSetter.call(range, sec);
        range.dispatchEvent(new Event("input", { bubbles: true }));
        range.dispatchEvent(new Event("change", { bubbles: true }));
      }
      setTimeout(pushState, 100);
    };

    document.addEventListener("click", function () { setTimeout(pushState, 120); }, true);
    setInterval(pushState, 1000);
  }
})();
