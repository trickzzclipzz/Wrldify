(function () {
  if (window.__wrldifyProLoaded) return;
  window.__wrldifyProLoaded = true;

  // ==========================================
  // 1. INDEXEDDB OFFLINE AUDIO CACHE
  // ==========================================
  var DB_NAME = "wrldify_offline_vault";
  var STORE_NAME = "tracks";
  var dbPromise = new Promise(function (resolve) {
    if (!window.indexedDB) return resolve(null);
    var req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = function (e) {
      var db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "title" });
      }
    };
    req.onsuccess = function (e) { resolve(e.target.result); };
    req.onerror = function () { resolve(null); };
  });

  async function saveTrackOffline(title, url, art) {
    var db = await dbPromise;
    if (!db || !url) return false;
    try {
      var res = await fetch(url);
      var blob = await res.blob();
      return await new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({
          title: title,
          url: url,
          art: art || "/wrldify-logo.jpg",
          blob: blob,
          savedAt: Date.now()
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    } catch (e) {
      return false;
    }
  }

  async function getOfflineTracks() {
    var db = await dbPromise;
    if (!db) return [];
    return await new Promise(function (resolve) {
      var tx = db.transaction(STORE_NAME, "readonly");
      var req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { resolve([]); };
    });
  }

  async function deleteOfflineTrack(title) {
    var db = await dbPromise;
    if (!db) return;
    var tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(title);
  }

  // ==========================================
  // 2. WEB AUDIO SLOWED + REVERB & CROSSFADE
  // ==========================================
  var state = {
    slowed: false,
    crossfade: true,
    sleepEnd: 0,
    playlists: JSON.parse(localStorage.getItem("wrldify_custom_playlists") || "{}"),
    activeAudio: null,
    currentUrl: "",
    fadingOut: false
  };

  function savePlaylists() {
    localStorage.setItem("wrldify_custom_playlists", JSON.stringify(state.playlists));
  }

  function applyAudioEffects(audio) {
    if (!audio) return;
    audio.preservesPitch = !state.slowed;
    audio.playbackRate = state.slowed ? 0.86 : 1.0;
  }

  var origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    state.activeAudio = this;
    state.fadingOut = false;
    if (this.src && this.src.indexOf("blob:") !== 0) {
      state.currentUrl = this.src;
    }
    applyAudioEffects(this);

    if (!this.__wrldifyHooked) {
      this.__wrldifyHooked = true;
      this.addEventListener("timeupdate", function () {
        // Crossfade / Gapless soft fade out in final 3 seconds
        if (state.crossfade && this.duration > 12 && !this.paused) {
          var rem = this.duration - this.currentTime;
          if (rem <= 3.0 && rem > 0.1) {
            this.volume = Math.max(0.15, rem / 3.0);
          } else if (!state.sleepEnd) {
            this.volume = 1.0;
          }
        }
        // Auto-scroll lyrics container if visible
        autoScrollLyrics(this.currentTime, this.duration);
      });
    }
    return origPlay.apply(this, arguments);
  };

  // Sleep timer tick
  setInterval(function () {
    if (!state.sleepEnd) return;
    var remMs = state.sleepEnd - Date.now();
    if (remMs <= 0) {
      state.sleepEnd = 0;
      if (state.activeAudio) {
        state.activeAudio.pause();
        state.activeAudio.volume = 1.0;
      }
      updateStudioBadge();
      showToast("Sleep timer ended — playback paused");
    } else if (remMs < 10000 && state.activeAudio) {
      state.activeAudio.volume = Math.max(0.05, remMs / 10000);
    }
  }, 1000);

  // ==========================================
  // 3. TIME-SYNCED LYRICS AUTO-SCROLL
  // ==========================================
  function autoScrollLyrics(cur, dur) {
    if (!dur || dur <= 0) return;
    var pct = cur / dur;
    var modals = Array.from(document.querySelectorAll("div")).filter(function (d) {
      var s = window.getComputedStyle(d);
      return (s.overflowY === "auto" || s.overflowY === "scroll") && d.scrollHeight > d.clientHeight + 120 && d.clientHeight > 220;
    });
    modals.forEach(function (box) {
      var txt = (box.innerText || "");
      if (txt.split("\n").length > 8 && txt.indexOf("Good evening") === -1) {
        var target = (box.scrollHeight - box.clientHeight) * pct;
        if (Math.abs(box.scrollTop - target) > 25) {
          box.scrollTo({ top: target, behavior: "smooth" });
        }
      }
    });
  }

  // ==========================================
  // 4. SMART VAULT SEARCH FILTER CHIPS
  // ==========================================
  var SMART_FILTERS = [
    { label: "GB&GR Era", query: "Goodbye" },
    { label: "DRFL Era", query: "Death Race" },
    { label: "JW3 / Outsiders", query: "Outsiders" },
    { label: "Nick Mira", query: "Nick Mira" },
    { label: "Maxlord", query: "Maxlord" },
    { label: "Studio Sessions", query: "Session" },
    { label: "OG Files", query: "OG" }
  ];

  setInterval(function () {
    var searchInput = document.querySelector("input[type='search'], input[placeholder*='Search'], input[placeholder*='song'], input[placeholder*='vault']");
    if (searchInput && !document.getElementById("wrldify-smart-filters")) {
      var bar = document.createElement("div");
      bar.id = "wrldify-smart-filters";
      bar.style.cssText = "display:flex;gap:8px;overflow-x:auto;padding:10px 0 6px;scrollbar-width:none;";
      SMART_FILTERS.forEach(function (f) {
        var chip = document.createElement("button");
        chip.textContent = f.label;
        chip.style.cssText = "flex-shrink:0;background:rgba(168,85,247,0.14);border:1px solid rgba(168,85,247,0.35);color:#e9d5ff;font-size:12px;font-weight:600;padding:6px 12px;border-radius:9999px;cursor:pointer;";
        chip.onclick = function () {
          var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
          setter.call(searchInput, f.query);
          searchInput.dispatchEvent(new Event("input", { bubbles: true }));
          searchInput.focus();
        };
        bar.appendChild(chip);
      });
      if (searchInput.parentElement) {
        searchInput.parentElement.insertAdjacentElement("afterend", bar);
      }
    }
  }, 1000);

  // ==========================================
  // 5. HELPER: READ CURRENT TRACK METADATA
  // ==========================================
  function getCurrentTrack() {
    var title = "Wrldify Track";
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
    var art = "/wrldify-logo.jpg";
    var bestArea = 0;
    Array.from(document.querySelectorAll("img")).forEach(function (img) {
      var r = img.getBoundingClientRect();
      if (r.width * r.height > bestArea && img.src && img.src.indexOf("wrldify-logo") === -1) {
        bestArea = r.width * r.height;
        art = img.src;
      }
    });
    return { title: title, art: art, url: state.currentUrl };
  }

  function showToast(msg) {
    var t = document.getElementById("wrldify-pro-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "wrldify-pro-toast";
      t.style.cssText = "position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:2000000;background:#18181b;border:1px solid rgba(168,85,247,0.6);color:#fff;padding:10px 18px;border-radius:9999px;font-size:13px;font-weight:600;box-shadow:0 12px 30px rgba(0,0,0,0.8);transition:opacity 0.25s;pointer-events:none;font-family:inherit;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t.__timer);
    t.__timer = setTimeout(function () { t.style.opacity = "0"; }, 2600);
  }

  // ==========================================
  // 6. 999 STUDIO DRAWER UI (OFFLINE, PLAYLISTS, FX, SLEEP)
  // ==========================================
  var studioBtn = document.createElement("button");
  studioBtn.id = "wrldify-studio-btn";
  studioBtn.innerHTML =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c084fc" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' +
    '<span id="wrldify-studio-label">999 Studio</span>';
  studioBtn.style.cssText = "position:fixed;bottom:84px;left:16px;z-index:999998;display:inline-flex;align-items:center;gap:6px;background:rgba(24,24,27,0.92);backdrop-filter:blur(12px);color:#fff;padding:9px 14px;border-radius:9999px;font-weight:600;font-size:13px;border:1px solid rgba(255,255,255,0.14);box-shadow:0 8px 24px rgba(0,0,0,0.75);cursor:pointer;font-family:inherit;";

  function updateStudioBadge() {
    var lbl = document.getElementById("wrldify-studio-label");
    if (!lbl) return;
    var tags = [];
    if (state.slowed) tags.push("Slowed");
    if (state.sleepEnd) tags.push("Sleep");
    lbl.textContent = tags.length ? "999 • " + tags.join("+") : "999 Studio";
  }

  var drawer = document.createElement("div");
  drawer.style.cssText = "display:none;position:fixed;inset:0;z-index:1500000;background:rgba(0,0,0,0.84);backdrop-filter:blur(8px);align-items:flex-end;justify-content:center;font-family:inherit;";
  drawer.innerHTML =
    '<div style="background:#121215;border-top:1px solid rgba(255,255,255,0.12);border-radius:24px 24px 0 0;padding:22px 20px 32px;width:100%;max-width:480px;color:#fff;max-height:85vh;overflow-y:auto;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">' +
        '<div>' +
          '<h2 style="font-size:18px;font-weight:700;margin:0;">999 Studio &amp; Vault Tools</h2>' +
          '<p id="wrldify-now-name" style="font-size:12px;color:#a855f7;margin:2px 0 0;font-weight:600;">Ready</p>' +
        '</div>' +
        '<button id="wrldify-studio-close" style="width:32px;height:32px;border-radius:9999px;background:rgba(255,255,255,0.08);border:none;color:#a1a1aa;font-size:16px;cursor:pointer;">✕</button>' +
      '</div>' +

      // Audio FX & Sleep Timer
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:16px;padding:14px;margin-bottom:12px;">' +
        '<div style="font-size:12px;font-weight:700;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px;">Audio Engine &amp; Sleep Timer</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
          '<button id="wrldify-toggle-slowed" style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#fff;font-weight:600;font-size:13px;cursor:pointer;">Slowed Mode: OFF</button>' +
          '<button id="wrldify-toggle-xfade" style="padding:10px;border-radius:10px;background:rgba(168,85,247,0.2);border:1px solid rgba(168,85,247,0.5);color:#fff;font-weight:600;font-size:13px;cursor:pointer;">Crossfade: ON</button>' +
        '</div>' +
        '<div style="display:flex;gap:6px;">' +
          '<button data-sleep="15" class="wrldify-sleep-btn" style="flex:1;padding:8px;border-radius:8px;background:rgba(255,255,255,0.06);border:none;color:#e4e4e7;font-size:12px;font-weight:600;cursor:pointer;">15m Sleep</button>' +
          '<button data-sleep="30" class="wrldify-sleep-btn" style="flex:1;padding:8px;border-radius:8px;background:rgba(255,255,255,0.06);border:none;color:#e4e4e7;font-size:12px;font-weight:600;cursor:pointer;">30m Sleep</button>' +
          '<button data-sleep="60" class="wrldify-sleep-btn" style="flex:1;padding:8px;border-radius:8px;background:rgba(255,255,255,0.06);border:none;color:#e4e4e7;font-size:12px;font-weight:600;cursor:pointer;">60m Sleep</button>' +
          '<button data-sleep="0" class="wrldify-sleep-btn" style="padding:8px 10px;border-radius:8px;background:rgba(239,68,68,0.15);border:none;color:#fca5a5;font-size:12px;font-weight:600;cursor:pointer;">Off</button>' +
        '</div>' +
      '</div>' +

      // Offline Downloads
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:16px;padding:14px;margin-bottom:12px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">' +
          '<span style="font-size:12px;font-weight:700;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.05em;">Offline Downloads</span>' +
          '<button id="wrldify-save-offline-btn" style="background:#a855f7;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;">+ Save Current Song</button>' +
        '</div>' +
        '<div id="wrldify-offline-list" style="display:flex;flex-direction:column;gap:6px;max-height:150px;overflow-y:auto;"></div>' +
      '</div>' +

      // Custom Playlists & Share Codes
      '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:16px;padding:14px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">' +
          '<span style="font-size:12px;font-weight:700;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.05em;">Custom Playlists</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button id="wrldify-add-pl-btn" style="background:rgba(255,255,255,0.1);color:#fff;border:none;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:600;cursor:pointer;">+ Add Track</button>' +
            '<button id="wrldify-import-pl-btn" style="background:rgba(255,255,255,0.1);color:#fff;border:none;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:600;cursor:pointer;">Import Code</button>' +
          '</div>' +
        '</div>' +
        '<div id="wrldify-pl-list" style="display:flex;flex-direction:column;gap:6px;max-height:140px;overflow-y:auto;"></div>' +
      '</div>' +
    '</div>';

  async function renderStudioLists() {
    var cur = getCurrentTrack();
    drawer.querySelector("#wrldify-now-name").textContent = "Active: " + cur.title;

    // Render Offline List
    var offList = drawer.querySelector("#wrldify-offline-list");
    var saved = await getOfflineTracks();
    if (!saved.length) {
      offList.innerHTML = '<div style="font-size:12px;color:#71717a;">No offline tracks saved yet. Play a song and tap Save Current Song.</div>';
    } else {
      offList.innerHTML = "";
      saved.forEach(function (item) {
        var row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.04);padding:8px 10px;border-radius:10px;";
        row.innerHTML = '<span style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:65%;">● ' + item.title + '</span>';
        var actions = document.createElement("div");
        actions.style.cssText = "display:flex;gap:6px;";
        var playB = document.createElement("button");
        playB.textContent = "Play";
        playB.style.cssText = "background:#10b981;color:#000;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;";
        playB.onclick = function () {
          var blobUrl = URL.createObjectURL(item.blob);
          if (state.activeAudio) {
            state.activeAudio.src = blobUrl;
            state.activeAudio.play();
          } else {
            var a = new Audio(blobUrl);
            a.play();
          }
          showToast("Playing offline: " + item.title);
          drawer.style.display = "none";
        };
        var delB = document.createElement("button");
        delB.textContent = "✕";
        delB.style.cssText = "background:rgba(255,255,255,0.08);color:#a1a1aa;border:none;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer;";
        delB.onclick = async function () {
          await deleteOfflineTrack(item.title);
          renderStudioLists();
        };
        actions.appendChild(playB);
        actions.appendChild(delB);
        row.appendChild(actions);
        offList.appendChild(row);
      });
    }

    // Render Custom Playlists
    var plList = drawer.querySelector("#wrldify-pl-list");
    var names = Object.keys(state.playlists);
    if (!names.length) {
      plList.innerHTML = '<div style="font-size:12px;color:#71717a;">No custom playlists yet. Tap + Add Track to create one.</div>';
    } else {
      plList.innerHTML = "";
      names.forEach(function (name) {
        var tracks = state.playlists[name] || [];
        var row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.04);padding:8px 10px;border-radius:10px;";
        row.innerHTML = '<div><div style="font-size:13px;font-weight:600;">' + name + '</div><div style="font-size:11px;color:#a1a1aa;">' + tracks.length + ' songs</div></div>';
        var shareB = document.createElement("button");
        shareB.textContent = "Copy Share Code";
        shareB.style.cssText = "background:rgba(168,85,247,0.2);color:#e9d5ff;border:1px solid rgba(168,85,247,0.4);border-radius:6px;padding:5px 10px;font-size:11px;font-weight:600;cursor:pointer;";
        shareB.onclick = function () {
          var code = "wrldify://" + btoa(unescape(encodeURIComponent(JSON.stringify({ name: name, tracks: tracks }))));
          navigator.clipboard && navigator.clipboard.writeText(code);
          showToast("Copied playlist share code!");
        };
        row.appendChild(shareB);
        plList.appendChild(row);
      });
    }
  }

  studioBtn.onclick = function () {
    drawer.style.display = "flex";
    renderStudioLists();
  };
  drawer.querySelector("#wrldify-studio-close").onclick = function () { drawer.style.display = "none"; };
  drawer.onclick = function (e) { if (e.target === drawer) drawer.style.display = "none"; };

  drawer.querySelector("#wrldify-toggle-slowed").onclick = function () {
    state.slowed = !state.slowed;
    this.textContent = "Slowed Mode: " + (state.slowed ? "ON (0.86x)" : "OFF");
    this.style.background = state.slowed ? "rgba(168,85,247,0.25)" : "rgba(255,255,255,0.06)";
    applyAudioEffects(state.activeAudio);
    updateStudioBadge();
    showToast(state.slowed ? "Slowed + pitched mode enabled" : "Normal playback speed restored");
  };

  drawer.querySelector("#wrldify-toggle-xfade").onclick = function () {
    state.crossfade = !state.crossfade;
    this.textContent = "Crossfade: " + (state.crossfade ? "ON" : "OFF");
    this.style.background = state.crossfade ? "rgba(168,85,247,0.2)" : "rgba(255,255,255,0.06)";
  };

  Array.from(drawer.querySelectorAll(".wrldify-sleep-btn")).forEach(function (b) {
    b.onclick = function () {
      var mins = parseInt(b.getAttribute("data-sleep"), 10);
      state.sleepEnd = mins > 0 ? Date.now() + mins * 60000 : 0;
      if (!mins && state.activeAudio) state.activeAudio.volume = 1.0;
      updateStudioBadge();
      showToast(mins > 0 ? "Sleep timer set for " + mins + " mins" : "Sleep timer turned off");
    };
  });

  drawer.querySelector("#wrldify-save-offline-btn").onclick = async function () {
    var cur = getCurrentTrack();
    if (!cur.url) {
      showToast("Play a song first to cache it offline");
      return;
    }
    this.textContent = "Saving...";
    var ok = await saveTrackOffline(cur.title, cur.url, cur.art);
    this.textContent = "+ Save Current Song";
    showToast(ok ? "Saved offline: " + cur.title : "Could not cache stream (CORS restricted)");
    renderStudioLists();
  };

  drawer.querySelector("#wrldify-add-pl-btn").onclick = function () {
    var cur = getCurrentTrack();
    var plName = prompt("Playlist name:", Object.keys(state.playlists)[0] || "999 Favorites");
    if (!plName) return;
    if (!state.playlists[plName]) state.playlists[plName] = [];
    if (!state.playlists[plName].some(function (t) { return t.title === cur.title; })) {
      state.playlists[plName].push({ title: cur.title, url: cur.url });
      savePlaylists();
    }
    showToast("Added " + cur.title + " to " + plName);
    renderStudioLists();
  };

  drawer.querySelector("#wrldify-import-pl-btn").onclick = function () {
    var raw = prompt("Paste wrldify:// share code:");
    if (!raw || raw.indexOf("wrldify://") !== 0) return;
    try {
      var parsed = JSON.parse(decodeURIComponent(escape(atob(raw.replace("wrldify://", "")))));
      if (parsed && parsed.name && Array.isArray(parsed.tracks)) {
        state.playlists[parsed.name] = parsed.tracks;
        savePlaylists();
        renderStudioLists();
        showToast("Imported playlist: " + parsed.name);
      }
    } catch (e) {
      showToast("Invalid playlist share code");
    }
  };

  document.body.appendChild(studioBtn);
  document.body.appendChild(drawer);
})();
