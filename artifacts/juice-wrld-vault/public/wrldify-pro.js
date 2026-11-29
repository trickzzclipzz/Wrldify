(function () {
  if (window.__wrldifyProLoaded) return;
  window.__wrldifyProLoaded = true;

  // ==========================================
  // 1. INDEXEDDB OFFLINE STORAGE (SONGS & ALBUMS)
  // ==========================================
  var DB_NAME = "wrldify_offline_vault";
  var STORE_NAME = "tracks";
  var dbPromise = new Promise(function (resolve) {
    if (!window.indexedDB) return resolve(null);
    var req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = function (e) {
      var db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "title" });
      }
    };
    req.onsuccess = function (e) { resolve(e.target.result); };
    req.onerror = function () { resolve(null); };
  });

  async function saveTrackOffline(title, url, art, album) {
    var db = await dbPromise;
    if (!db || !url) return false;
    try {
      var res = await fetch(url);
      if (!res.ok) return false;
      var blob = await res.blob();
      if (!blob || blob.size < 1024) return false;
      return await new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({
          title: title,
          album: album || "",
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

  async function deleteOfflineAlbum(albumName) {
    var all = await getOfflineTracks();
    for (var i = 0; i < all.length; i++) {
      if (all[i].album === albumName) {
        await deleteOfflineTrack(all[i].title);
      }
    }
  }

  // ==========================================
  // 2. PASSIVE TRACK INDEXER & LISTENING STATS
  // ==========================================
  var trackIndex = JSON.parse(localStorage.getItem("wrldify_url_cache") || "{}");
  function saveTrackIndex() {
    try {
      var keys = Object.keys(trackIndex);
      if (keys.length > 3500) {
        keys.slice(0, keys.length - 3000).forEach(function (k) { delete trackIndex[k]; });
      }
      localStorage.setItem("wrldify_url_cache", JSON.stringify(trackIndex));
    } catch (e) {}
  }

  function recordTrackMeta(title, url, art, album) {
    if (!title || !url || url.indexOf("blob:") === 0) return;
    var key = title.trim().toLowerCase();
    var prev = trackIndex[key] || {};
    trackIndex[key] = {
      title: title.trim(),
      url: url,
      art: art || prev.art || "",
      album: album || prev.album || ""
    };
  }

  function indexJsonNode(node, depth) {
    if (!node || depth > 6) return;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) indexJsonNode(node[i], depth + 1);
      return;
    }
    if (typeof node === "object") {
      var title = node.title || node.name || node.track_name || node.song_name;
      var url = node.audio_url || node.audioUrl || node.stream_url || node.streamUrl || node.mp3 || node.file_url || node.url || node.src;
      if (typeof title === "string" && typeof url === "string" && /^https?:\/\/|^\//.test(url)) {
        if (/\.(mp3|m4a|wav|ogg|flac|aac)(\?|$)/i.test(url) || /audio|stream|media|track|song|file|cdn|r2|s3/i.test(url)) {
          var art = node.cover || node.cover_url || node.artwork || node.image || node.thumbnail || "";
          var album = (typeof node.album === "string" ? node.album : (node.album && node.album.title)) || node.era || "";
          recordTrackMeta(title, url, art, album);
        }
      }
      var keys = Object.keys(node);
      for (var j = 0; j < keys.length; j++) {
        indexJsonNode(node[keys[j]], depth + 1);
      }
    }
  }

  var origFetch = window.fetch;
  window.fetch = function () {
    var p = origFetch.apply(this, arguments);
    p.then(function (res) {
      try {
        var ct = (res.headers && res.headers.get("content-type")) || "";
        if (ct.indexOf("application/json") !== -1) {
          res.clone().json().then(function (data) {
            indexJsonNode(data, 0);
            saveTrackIndex();
          }).catch(function () {});
        }
      } catch (e) {}
    }).catch(function () {});
    return p;
  };

  var stats = JSON.parse(localStorage.getItem("wrldify_stats") || '{"totalSec":0,"totalPlays":0,"tracks":{},"recent":[]}');
  function saveStats() {
    try { localStorage.setItem("wrldify_stats", JSON.stringify(stats)); } catch (e) {}
  }

  var lastLoggedTrack = "";
  function logTrackPlay(title, art, url) {
    if (!title || title === "Unknown Track" || lastLoggedTrack === title) return;
    lastLoggedTrack = title;
    stats.totalPlays = (stats.totalPlays || 0) + 1;
    if (!stats.tracks[title]) stats.tracks[title] = { count: 0, art: art || "/wrldify-logo.jpg", url: url || "" };
    stats.tracks[title].count += 1;
    if (art) stats.tracks[title].art = art;
    if (url) stats.tracks[title].url = url;
    stats.recent = (stats.recent || []).filter(function (r) { return r.title !== title; });
    stats.recent.unshift({ title: title, art: art || "/wrldify-logo.jpg", url: url || "", ts: Date.now() });
    if (stats.recent.length > 25) stats.recent = stats.recent.slice(0, 25);
    saveStats();
  }

  // ==========================================
  // 3. AUDIO ENGINE, PRELOADER, CROSSFADE & MEDIA SESSION
  // ==========================================
  var AUDIO_MODES = {
    normal:    { label: "Normal",    rate: 1.0,  pitchShift: false },
    slowed:    { label: "Slowed",    rate: 0.88, pitchShift: true },
    deep:      { label: "Deep",      rate: 0.78, pitchShift: true },
    nightcore: { label: "Nightcore", rate: 1.24, pitchShift: true },
    spedup:    { label: "Sped Up",   rate: 1.14, pitchShift: true }
  };
  var AUDIO_MODE_KEYS = ["normal", "slowed", "deep", "nightcore", "spedup"];

  var CANVAS_MODES = {
    cover: "Cover Beat",
    dark:  "Dark Aesthetic",
    off:   "Off"
  };
  var CANVAS_MODE_KEYS = ["cover", "dark", "off"];

  var state = {
    audioMode: "normal",
    canvasMode: localStorage.getItem("wrldify_canvas_mode") || "cover",
    crossfade: true,
    fadeInUntil: 0,
    sleepEnd: 0,
    playlists: JSON.parse(localStorage.getItem("wrldify_custom_playlists") || "{}"),
    queue: [],
    activeAudio: null,
    currentUrl: "",
    captureMode: false,
    capturedUrl: "",
    batchDownloading: false,
    batchCancelled: false,
    offlineQueue: [],
    offlineQueueIdx: 0
  };

  function savePlaylists() {
    localStorage.setItem("wrldify_custom_playlists", JSON.stringify(state.playlists));
  }

  function applyAudioEffects(audio) {
    if (!audio) return;
    var cfg = AUDIO_MODES[state.audioMode] || AUDIO_MODES.normal;
    var preserve = !cfg.pitchShift;
    audio.preservesPitch = preserve;
    audio.mozPreservesPitch = preserve;
    audio.webkitPreservesPitch = preserve;
    audio.playbackRate = cfg.rate;
  }

  var preloaderAudio = new Audio();
  preloaderAudio.preload = "auto";
  preloaderAudio.muted = true;

  function findNextTrackCandidate() {
    if (state.queue.length > 0) return state.queue[0];
    if (state.offlineQueue.length > 0 && state.offlineQueueIdx + 1 < state.offlineQueue.length) {
      return state.offlineQueue[state.offlineQueueIdx + 1];
    }
    var cur = getCurrentTrack();
    if (!cur.title || cur.title === "Unknown Track") return null;
    var rows = Array.from(document.querySelectorAll("div, li, button")).filter(function (el) {
      var r = el.getBoundingClientRect();
      return r.height >= 36 && r.height <= 88 && r.width > window.innerWidth * 0.55;
    });
    for (var i = 0; i < rows.length - 1; i++) {
      var txt = (rows[i].innerText || "");
      if (txt.indexOf(cur.title) !== -1) {
        var nextLines = (rows[i + 1].innerText || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
        var candidateTitle = nextLines[0];
        if (/^\d+$/.test(candidateTitle) && nextLines[1]) candidateTitle = nextLines[1];
        if (candidateTitle && trackIndex[candidateTitle.toLowerCase()]) {
          return trackIndex[candidateTitle.toLowerCase()];
        }
      }
    }
    return null;
  }

  function hasNextControl() {
    if (state.queue.length > 0) return true;
    if (state.offlineQueue.length > 0 && state.offlineQueueIdx + 1 < state.offlineQueue.length) return true;
    var btns = Array.from(document.querySelectorAll("button"));
    var bigPlay = btns.find(function (b) {
      var r = b.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && Math.abs(r.width - r.height) < 12 && r.top > 200;
    });
    if (bigPlay && bigPlay.nextElementSibling && bigPlay.nextElementSibling.tagName === "BUTTON") return true;
    var miniPlay = btns.find(function (b) {
      var r = b.getBoundingClientRect();
      return r.top > window.innerHeight - 145 && r.bottom < window.innerHeight - 40 && r.width >= 26 && r.width <= 46;
    });
    if (miniPlay && miniPlay.nextElementSibling && miniPlay.nextElementSibling.tagName === "BUTTON") return true;
    return false;
  }

  function triggerTransport(dir) {
    var btns = Array.from(document.querySelectorAll("button"));
    var bigPlay = btns.find(function (b) {
      var r = b.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && Math.abs(r.width - r.height) < 12 && r.top > 200;
    });
    var miniPlay = !bigPlay ? btns.find(function (b) {
      var r = b.getBoundingClientRect();
      return r.top > window.innerHeight - 145 && r.bottom < window.innerHeight - 40 && r.width >= 26 && r.width <= 46;
    }) : null;
    var activePlay = bigPlay || miniPlay;

    if (dir === "next") {
      if (state.queue.length > 0) {
        var nextItem = state.queue.shift();
        playQueuedOrDirect(nextItem);
        return true;
      }
      if (state.offlineQueue.length > 0 && state.offlineQueueIdx + 1 < state.offlineQueue.length) {
        state.offlineQueueIdx++;
        playOfflineItem(state.offlineQueue[state.offlineQueueIdx], true);
        return true;
      }
      if (activePlay && activePlay.nextElementSibling && activePlay.nextElementSibling.tagName === "BUTTON") {
        activePlay.nextElementSibling.click();
        return true;
      }
      return false;
    } else if (dir === "prev") {
      if (state.activeAudio && state.activeAudio.currentTime > 3) {
        state.activeAudio.currentTime = 0;
        return true;
      }
      if (activePlay && activePlay.previousElementSibling && activePlay.previousElementSibling.tagName === "BUTTON") {
        activePlay.previousElementSibling.click();
        return true;
      }
      return false;
    }
    return false;
  }

  function startDualCrossfade(audio) {
    if (!audio || !audio.src || !hasNextControl()) return;
    try {
      var tail = new Audio(audio.src);
      tail.__isFadeTail = true;
      tail.crossOrigin = audio.crossOrigin || null;
      tail.currentTime = audio.currentTime;
      var cfg = AUDIO_MODES[state.audioMode] || AUDIO_MODES.normal;
      var preserve = !cfg.pitchShift;
      tail.preservesPitch = preserve;
      tail.mozPreservesPitch = preserve;
      tail.webkitPreservesPitch = preserve;
      tail.playbackRate = cfg.rate;
      tail.volume = audio.volume || 1.0;

      tail.play().then(function () {
        var fadeStart = Date.now();
        var fadeDur = 3000;
        var iv = setInterval(function () {
          var p = (Date.now() - fadeStart) / fadeDur;
          if (p >= 1 || tail.paused) {
            clearInterval(iv);
            try { tail.pause(); tail.src = ""; } catch (e) {}
          } else {
            tail.volume = Math.max(0, 1 - p);
          }
        }, 50);
      }).catch(function () {});
    } catch (e) {}

    state.fadeInUntil = Date.now() + 2600;
    triggerTransport("next");
  }

  async function playQueuedOrDirect(item) {
    var saved = await getOfflineTracks();
    var match = saved.find(function (s) { return s.title === item.title; });
    if (match) {
      playOfflineItem(match, false);
      return;
    }
    var url = item.url || (trackIndex[item.title.toLowerCase()] && trackIndex[item.title.toLowerCase()].url);
    if (url) {
      if (state.activeAudio) {
        state.activeAudio.src = url;
        state.activeAudio.play().catch(function () {});
      } else {
        new Audio(url).play().catch(function () {});
      }
      showToast("Up next: " + item.title);
      return;
    }
    var el = Array.from(document.querySelectorAll("div, li, button")).find(function (node) {
      return node.children.length <= 4 && (node.innerText || "").indexOf(item.title) !== -1 && node.getBoundingClientRect().height > 32;
    });
    if (el) el.click();
  }

  // Standard Browser / iOS Lock Screen / Car Bluetooth MediaSession
  var lastMetaKey = "";
  function syncBrowserMediaSession() {
    try {
      if (!("mediaSession" in navigator)) return;
      var cur = getCurrentTrack();
      var playing = state.activeAudio ? !state.activeAudio.paused : false;
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";

      var key = cur.title + "|" + cur.art;
      if (cur.title && cur.title !== "Unknown Track" && key !== lastMetaKey) {
        lastMetaKey = key;
        var absArt = cur.art.indexOf("http") === 0 ? cur.art : (window.location.origin + (cur.art.indexOf("/") === 0 ? "" : "/") + cur.art);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: cur.title,
          artist: "Juice WRLD",
          album: "Wrldify",
          artwork: [
            { src: absArt, sizes: "192x192", type: "image/jpeg" },
            { src: absArt, sizes: "512x512", type: "image/jpeg" }
          ]
        });
      }

      if (state.activeAudio && !isNaN(state.activeAudio.duration) && state.activeAudio.duration > 0 && navigator.mediaSession.setPositionState) {
        navigator.mediaSession.setPositionState({
          duration: state.activeAudio.duration,
          playbackRate: state.activeAudio.playbackRate || 1.0,
          position: Math.min(state.activeAudio.currentTime, state.activeAudio.duration)
        });
      }
    } catch (e) {}
  }

  try {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.setActionHandler("play", function () { if (state.activeAudio) state.activeAudio.play(); });
      navigator.mediaSession.setActionHandler("pause", function () { if (state.activeAudio) state.activeAudio.pause(); });
      navigator.mediaSession.setActionHandler("previoustrack", function () { triggerTransport("prev"); });
      navigator.mediaSession.setActionHandler("nexttrack", function () { triggerTransport("next"); });
      navigator.mediaSession.setActionHandler("seekto", function (d) {
        if (state.activeAudio && typeof d.seekTime === "number") state.activeAudio.currentTime = d.seekTime;
      });
    }
  } catch (e) {}

  var beatAnalyser = null;
  var beatBins = null;
  function attachBeatAnalyser(audio) {
    if (!audio || audio.__beatHooked) return;
    audio.__beatHooked = true;
    try {
      var stream = audio.captureStream ? audio.captureStream() : (audio.mozCaptureStream ? audio.mozCaptureStream() : null);
      if (stream) {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          var ctx = new AudioCtx();
          var src = ctx.createMediaStreamSource(stream);
          var analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.72;
          src.connect(analyser);
          beatAnalyser = analyser;
          beatBins = new Uint8Array(analyser.frequencyBinCount);
        }
      }
    } catch (e) {}
  }

  var origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.__isFadeTail) {
      return origPlay.apply(this, arguments);
    }

    if (state.captureMode) {
      this.muted = true;
      this.volume = 0;
      if (this.src && this.src.indexOf("blob:") !== 0) state.capturedUrl = this.src;
      var self = this;
      setTimeout(function () { try { self.pause(); } catch (e) {} }, 30);
      return Promise.resolve();
    }

    this.muted = false;
    state.activeAudio = this;
    attachBeatAnalyser(this);

    if (this.src && this.src !== state.currentUrl) {
      this.__preloadedNext = false;
      this.__crossfadeTriggered = false;
      if (this.src.indexOf("blob:") !== 0) {
        state.currentUrl = this.src;
        var cur = getCurrentTrack();
        if (cur.title && cur.title !== "Unknown Track") {
          recordTrackMeta(cur.title, this.src, cur.art, "");
          saveTrackIndex();
        }
      }
    }

    if (state.crossfade && state.fadeInUntil > Date.now() && !state.sleepEnd) {
      var incoming = this;
      incoming.volume = 0.05;
      var inStart = Date.now();
      var inDur = Math.max(800, state.fadeInUntil - inStart);
      clearInterval(incoming.__fadeInIv);
      incoming.__fadeInIv = setInterval(function () {
        var p = (Date.now() - inStart) / inDur;
        if (p >= 1 || incoming.paused) {
          clearInterval(incoming.__fadeInIv);
          if (!state.sleepEnd) incoming.volume = 1.0;
        } else {
          incoming.volume = Math.min(1.0, 0.05 + p * 0.95);
        }
      }, 50);
    } else if (!state.sleepEnd) {
      this.volume = 1.0;
    }

    applyAudioEffects(this);
    setTimeout(syncBrowserMediaSession, 120);

    if (!this.__wrldifyHooked) {
      this.__wrldifyHooked = true;
      this.addEventListener("timeupdate", function () {
        if (this.duration > 15 && !this.paused) {
          var rem = this.duration - this.currentTime;
          if (rem <= 15 && !this.__preloadedNext) {
            this.__preloadedNext = true;
            var cand = findNextTrackCandidate();
            if (cand && cand.url && cand.url.indexOf("blob:") !== 0) {
              try {
                preloaderAudio.src = cand.url;
                preloaderAudio.load();
              } catch (e) {}
            }
          }
          if (state.crossfade && !this.seeking && rem <= 3.0 && rem > 0.2 && !this.__crossfadeTriggered) {
            this.__crossfadeTriggered = true;
            startDualCrossfade(this);
          }
        }
        autoScrollLyrics(this.currentTime, this.duration);
      });

      this.addEventListener("ended", function () {
        if (state.queue.length > 0) {
          var nextUp = state.queue.shift();
          playQueuedOrDirect(nextUp);
          return;
        }
        if (state.offlineQueue.length > 0 && state.offlineQueueIdx + 1 < state.offlineQueue.length) {
          state.offlineQueueIdx++;
          playOfflineItem(state.offlineQueue[state.offlineQueueIdx], true);
        }
      });
    }
    return origPlay.apply(this, arguments);
  };

  setInterval(function () {
    if (state.activeAudio && !state.activeAudio.paused) {
      stats.totalSec = (stats.totalSec || 0) + 1;
      if (stats.totalSec % 15 === 0) saveStats();
      if (state.activeAudio.currentTime >= 10) {
        var cur = getCurrentTrack();
        logTrackPlay(cur.title, cur.art, state.currentUrl);
      }
      syncBrowserMediaSession();
    }

    if (!state.sleepEnd) return;
    var remMs = state.sleepEnd - Date.now();
    if (remMs <= 0) {
      state.sleepEnd = 0;
      if (state.activeAudio) {
        state.activeAudio.pause();
        state.activeAudio.volume = 1.0;
      }
      showToast("Sleep timer ended");
    } else if (remMs < 10000 && state.activeAudio) {
      state.activeAudio.volume = Math.max(0.05, remMs / 10000);
    }
  }, 1000);

  // ==========================================
  // 4. BEAT-REACTIVE SPOTIFY CANVAS BACKDROP
  // ==========================================
  var canvasLayer = document.createElement("div");
  canvasLayer.id = "wrldify-canvas-layer";
  canvasLayer.style.cssText = "position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;";
  canvasLayer.innerHTML =
    '<img id="wcanvas-cover-img" src="/wrldify-logo.jpg" style="position:absolute;inset:-20%;width:140%;height:140%;object-fit:cover;filter:blur(42px) saturate(1.55) brightness(0.68);transform-origin:center;will-change:transform,filter;" />' +
    '<div id="wcanvas-dark-bg" style="display:none;position:absolute;inset:0;background:#07070a;">' +
      '<div id="wcanvas-orb-1" style="position:absolute;top:-15%;left:-15%;width:95%;height:70%;border-radius:9999px;background:radial-gradient(circle, rgba(88,28,135,0.52) 0%, rgba(15,15,24,0) 70%);filter:blur(36px);will-change:transform,opacity;"></div>' +
      '<div id="wcanvas-orb-2" style="position:absolute;bottom:-10%;right:-15%;width:95%;height:70%;border-radius:9999px;background:radial-gradient(circle, rgba(30,27,75,0.64) 0%, rgba(7,7,10,0) 70%);filter:blur(36px);will-change:transform,opacity;"></div>' +
    '</div>' +
    '<div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.48) 55%, rgba(0,0,0,0.88) 100%);"></div>';

  var lastCanvasArt = "";
  var smoothEnergy = 0;
  var activeCanvasRoot = null;

  function findNowPlayingRoot() {
    var scrubber = document.querySelector("input[type='range']");
    if (!scrubber) return null;
    var el = scrubber.parentElement;
    while (el && el !== document.body) {
      var st = window.getComputedStyle(el);
      var r = el.getBoundingClientRect();
      if ((st.position === "fixed" || st.position === "absolute") && r.height >= window.innerHeight * 0.8 && r.width >= window.innerWidth * 0.8) {
        return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  function restoreCanvasRoot(root) {
    if (!root) return;
    if (root.__wCanvasStyled) {
      root.style.background = root.__origBg || "";
      root.style.backgroundColor = root.__origBgColor || "";
      root.__wCanvasStyled = false;
    }
  }

  function getLiveBeatEnergy() {
    var audio = state.activeAudio;
    if (!audio || audio.paused) return 0;

    if (beatAnalyser && beatBins) {
      try {
        beatAnalyser.getByteFrequencyData(beatBins);
        var sum = 0;
        for (var i = 0; i < 6; i++) sum += beatBins[i];
        var avg = sum / (6 * 255);
        if (avg > 0.01) return Math.pow(avg, 1.3);
      } catch (e) {}
    }

    var t = audio.currentTime * (audio.playbackRate || 1.0);
    var beatPhase = (t * 2.33) % 1;
    var kick = Math.pow(Math.max(0, 1 - beatPhase * 2.4), 2.1);
    var sway = 0.28 + 0.16 * Math.sin(t * 1.4);
    return Math.min(1, kick * 0.75 + sway);
  }

  function tickCanvasAnimation() {
    var root = findNowPlayingRoot();
    if (!root || state.canvasMode === "off") {
      if (canvasLayer.parentElement) canvasLayer.remove();
      if (activeCanvasRoot) {
        restoreCanvasRoot(activeCanvasRoot);
        activeCanvasRoot = null;
      }
      requestAnimationFrame(tickCanvasAnimation);
      return;
    }

    if (activeCanvasRoot && activeCanvasRoot !== root) {
      restoreCanvasRoot(activeCanvasRoot);
    }
    activeCanvasRoot = root;

    if (!root.__wCanvasStyled) {
      root.__origBg = root.style.background;
      root.__origBgColor = root.style.backgroundColor;
      root.__wCanvasStyled = true;
    }
    root.style.setProperty("background", "#09090b", "important");
    root.style.setProperty("background-color", "#09090b", "important");
    root.style.isolation = "isolate";

    if (canvasLayer.parentElement !== root) {
      root.insertBefore(canvasLayer, root.firstChild);
    }

    // Ensure all Now Playing UI children render cleanly above canvasLayer (z-index: 0)
    Array.from(root.children).forEach(function (child) {
      if (child === canvasLayer) return;
      var cst = window.getComputedStyle(child);
      if (cst.position === "static") child.style.position = "relative";
      if (!child.style.zIndex || Number(child.style.zIndex) < 1) child.style.zIndex = "1";
    });

    var coverImg = canvasLayer.querySelector("#wcanvas-cover-img");
    var darkBg = canvasLayer.querySelector("#wcanvas-dark-bg");
    var targetEnergy = getLiveBeatEnergy();
    smoothEnergy += (targetEnergy - smoothEnergy) * 0.18;

    var now = Date.now() * 0.001;
    var driftX = Math.sin(now * 0.45) * 18;
    var driftY = Math.cos(now * 0.35) * 15;

    if (state.canvasMode === "dark") {
      coverImg.style.display = "none";
      darkBg.style.display = "block";
      var orb1 = canvasLayer.querySelector("#wcanvas-orb-1");
      var orb2 = canvasLayer.querySelector("#wcanvas-orb-2");
      var s1 = 1 + smoothEnergy * 0.24;
      var s2 = 1 + smoothEnergy * 0.2;
      orb1.style.transform = "translate3d(" + driftX.toFixed(1) + "px," + driftY.toFixed(1) + "px,0) scale(" + s1.toFixed(3) + ")";
      orb1.style.opacity = (0.58 + smoothEnergy * 0.42).toFixed(2);
      orb2.style.transform = "translate3d(" + (-driftX).toFixed(1) + "px," + (-driftY).toFixed(1) + "px,0) scale(" + s2.toFixed(3) + ")";
      orb2.style.opacity = (0.52 + smoothEnergy * 0.45).toFixed(2);
    } else {
      darkBg.style.display = "none";
      coverImg.style.display = "block";
      var cur = getCurrentTrack();
      if (cur.art && cur.art !== lastCanvasArt) {
        lastCanvasArt = cur.art;
        coverImg.src = cur.art;
      }
      var scale = 1.06 + smoothEnergy * 0.16;
      var rot = Math.sin(now * 0.25) * 4.0;
      var bright = 0.62 + smoothEnergy * 0.26;
      coverImg.style.transform = "translate3d(" + driftX.toFixed(1) + "px," + driftY.toFixed(1) + "px,0) scale(" + scale.toFixed(3) + ") rotate(" + rot.toFixed(2) + "deg)";
      coverImg.style.filter = "blur(42px) saturate(1.55) brightness(" + bright.toFixed(2) + ")";
    }

    requestAnimationFrame(tickCanvasAnimation);
  }
  requestAnimationFrame(tickCanvasAnimation);

  function autoScrollLyrics(cur, dur) {
    if (!dur || dur <= 0) return;
    var pct = cur / dur;
    Array.from(document.querySelectorAll("div")).forEach(function (box) {
      var s = window.getComputedStyle(box);
      if ((s.overflowY === "auto" || s.overflowY === "scroll") && box.scrollHeight > box.clientHeight + 120 && box.clientHeight > 220) {
        var txt = box.innerText || "";
        if (txt.split("\n").length > 8 && txt.indexOf("Good evening") === -1) {
          var target = (box.scrollHeight - box.clientHeight) * pct;
          if (Math.abs(box.scrollTop - target) > 25) {
            box.scrollTo({ top: target, behavior: "smooth" });
          }
        }
      }
    });
  }

  // ==========================================
  // 5. SMART SEARCH FILTER CHIPS
  // ==========================================
  var SMART_FILTERS = [
    { label: "GB&GR", query: "Goodbye" },
    { label: "DRFL", query: "Death Race" },
    { label: "JW3", query: "Outsiders" },
    { label: "Nick Mira", query: "Nick Mira" },
    { label: "Maxlord", query: "Maxlord" },
    { label: "Studio Session", query: "Session" },
    { label: "OG File", query: "OG" }
  ];

  function injectSearchChips() {
    var searchInput = document.querySelector("input[type='search'], input[placeholder*='Search'], input[placeholder*='song'], input[placeholder*='vault']");
    if (searchInput && !document.getElementById("wrldify-smart-filters")) {
      var bar = document.createElement("div");
      bar.id = "wrldify-smart-filters";
      bar.style.cssText = "display:flex;gap:8px;overflow-x:auto;padding:10px 0 4px;scrollbar-width:none;";
      SMART_FILTERS.forEach(function (f) {
        var chip = document.createElement("button");
        chip.textContent = f.label;
        chip.style.cssText = "flex-shrink:0;background:rgba(255,255,255,0.08);border:none;color:#ffffff;font-size:12px;font-weight:500;padding:7px 14px;border-radius:9999px;cursor:pointer;font-family:inherit;";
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
  }

  // ==========================================
  // 6. CAPTURE FLOATING GET APP & OPEN FROM LIBRARY
  // ==========================================
  var legacyGetAppTrigger = null;
  function captureAndHideFloatingGetApp() {
    Array.from(document.querySelectorAll("button, a")).forEach(function (el) {
      if (el.id === "wrldify-lib-getapp-pill" || el.id === "ws-getapp") return;
      var txt = (el.textContent || "").trim();
      if (txt === "Get App") {
        var r = el.getBoundingClientRect();
        var st = window.getComputedStyle(el);
        if (st.position === "fixed" || r.bottom > window.innerHeight - 160) {
          legacyGetAppTrigger = el;
          el.style.setProperty("display", "none", "important");
        }
      }
    });
  }

  function triggerGetApp() {
    if (legacyGetAppTrigger) {
      legacyGetAppTrigger.style.display = "inline-flex";
      legacyGetAppTrigger.click();
      setTimeout(function () {
        if (legacyGetAppTrigger) legacyGetAppTrigger.style.setProperty("display", "none", "important");
      }, 60);
      return;
    }
    window.open("https://github.com/trickzzclipzz/Wrldify/releases/latest", "_blank");
  }

  // ==========================================
  // 7. CURRENT TRACK, ALBUM CONTEXT & BATCH DOWNLOADER
  // ==========================================
  function getCurrentTrack() {
    var title = "Unknown Track";
    var nodes = Array.from(document.querySelectorAll("p, span, h1, h2, h3, div"));
    for (var i = nodes.length - 1; i >= 0; i--) {
      var el = nodes[i];
      if (el.children.length === 0 && (el.textContent || "").trim() === "Juice WRLD") {
        var prev = el.previousElementSibling;
        if (prev && (prev.textContent || "").trim().length > 1) {
          var clone = prev.cloneNode(true);
          var btnInside = clone.querySelector("button");
          if (btnInside) btnInside.remove();
          title = (clone.textContent || "").trim();
          break;
        }
      }
    }
    var art = "/wrldify-logo.jpg";
    var bestArea = 0;
    Array.from(document.querySelectorAll("img")).forEach(function (img) {
      if (img.id === "wcanvas-cover-img") return;
      var r = img.getBoundingClientRect();
      if (r.width * r.height > bestArea && img.src && img.src.indexOf("wrldify-logo") === -1) {
        bestArea = r.width * r.height;
        art = img.src;
      }
    });
    return { title: title, art: art, url: state.currentUrl };
  }

  function findAlbumContext() {
    var ignored = ["good evening", "search", "your library", "wrldify", "downloaded & playlists", "browse all"];
    var headings = Array.from(document.querySelectorAll("h1, h2")).filter(function (h) {
      var r = h.getBoundingClientRect();
      var txt = (h.textContent || "").trim();
      return r.width > 0 && r.top >= 30 && r.top < 380 && txt.length > 1 && ignored.indexOf(txt.toLowerCase()) === -1;
    });
    if (!headings.length) return null;
    var headerEl = headings[0];
    var albumTitle = (headerEl.textContent || "").trim();

    var rows = [];
    var seenTitles = {};
    Array.from(document.querySelectorAll("div, li, button")).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < 140 || r.bottom > window.innerHeight - 55 || r.height < 36 || r.height > 88 || r.width < window.innerWidth * 0.65) return;
      var lines = (el.innerText || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.length >= 2 && lines.length <= 5) {
        var candidate = lines[0];
        if (/^\d+$/.test(candidate) && lines[1]) candidate = lines[1];
        if (candidate && candidate.length > 1 && candidate !== albumTitle && candidate !== "Juice WRLD" && !/^\d+:\d{2}$/.test(candidate) && !seenTitles[candidate]) {
          var hasJuiceOrTime = lines.some(function (l) { return l.indexOf("Juice WRLD") !== -1 || /^\d+:\d{2}$/.test(l); });
          if (hasJuiceOrTime) {
            seenTitles[candidate] = true;
            rows.push({ title: candidate, el: el });
          }
        }
      }
    });

    if (rows.length < 2) return null;

    var art = "/wrldify-logo.jpg";
    var topImgs = Array.from(document.querySelectorAll("img")).filter(function (img) {
      var r = img.getBoundingClientRect();
      return r.top >= 20 && r.top < 320 && r.width >= 80 && img.src && img.src.indexOf("wrldify-logo") === -1;
    });
    if (topImgs.length) art = topImgs[0].src;

    var playBtn = Array.from(document.querySelectorAll("button")).find(function (b) {
      var r = b.getBoundingClientRect();
      return r.top >= 150 && r.top < 460 && r.width >= 40 && r.width <= 68 && Math.abs(r.width - r.height) < 10;
    });

    return { albumTitle: albumTitle, art: art, rows: rows, playBtn: playBtn, headerEl: headerEl };
  }

  var batchBar = document.createElement("div");
  batchBar.style.cssText = "display:none;position:fixed;bottom:82px;left:12px;right:12px;max-width:476px;margin:0 auto;z-index:1750000;background:#181818;border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:12px 14px;color:#fff;box-shadow:0 12px 32px rgba(0,0,0,0.85);font-family:inherit;";
  batchBar.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
      '<div style="min-width:0;flex:1;padding-right:10px;">' +
        '<div id="wbatch-title" style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Downloading album...</div>' +
        '<div id="wbatch-sub" style="font-size:11px;color:#b3b3b3;margin-top:2px;">Preparing tracks...</div>' +
      '</div>' +
      '<button id="wbatch-cancel" style="background:rgba(255,255,255,0.1);border:none;color:#fff;font-size:11px;font-weight:600;padding:5px 10px;border-radius:9999px;cursor:pointer;">Cancel</button>' +
    '</div>' +
    '<div style="width:100%;height:4px;background:rgba(255,255,255,0.12);border-radius:9999px;overflow:hidden;">' +
      '<div id="wbatch-fill" style="width:0%;height:100%;background:#1ed760;transition:width 0.25s;"></div>' +
    '</div>';
  document.body.appendChild(batchBar);

  batchBar.querySelector("#wbatch-cancel").onclick = function () {
    state.batchCancelled = true;
    batchBar.style.display = "none";
    showToast("Download cancelled");
  };

  async function resolveTrackUrl(row) {
    var key = row.title.toLowerCase();
    if (trackIndex[key] && trackIndex[key].url) return trackIndex[key].url;
    state.captureMode = true;
    state.capturedUrl = "";
    try { row.el.click(); } catch (e) {}
    for (var w = 0; w < 22; w++) {
      await new Promise(function (r) { setTimeout(r, 100); });
      if (state.capturedUrl) break;
    }
    state.captureMode = false;
    if (state.capturedUrl) {
      recordTrackMeta(row.title, state.capturedUrl, "", "");
      saveTrackIndex();
    }
    return state.capturedUrl;
  }

  async function downloadAlbumBatch(ctx) {
    if (state.batchDownloading) {
      showToast("Already downloading an album");
      return;
    }
    state.batchDownloading = true;
    state.batchCancelled = false;

    var wasPlaying = state.activeAudio && !state.activeAudio.paused;
    var prevSrc = state.activeAudio ? state.activeAudio.src : "";
    var prevTime = state.activeAudio ? state.activeAudio.currentTime : 0;

    var total = ctx.rows.length;
    var done = 0;
    var savedCount = 0;

    batchBar.style.display = "block";
    batchBar.querySelector("#wbatch-title").textContent = "Downloading " + ctx.albumTitle;
    batchBar.querySelector("#wbatch-sub").textContent = "0 of " + total + " tracks";
    batchBar.querySelector("#wbatch-fill").style.width = "2%";

    var existing = await getOfflineTracks();
    var existingMap = {};
    existing.forEach(function (item) { existingMap[item.title] = item; });

    for (var i = 0; i < total; i++) {
      if (state.batchCancelled) break;
      var row = ctx.rows[i];
      batchBar.querySelector("#wbatch-sub").textContent = (i + 1) + " of " + total + " • " + row.title;

      if (existingMap[row.title]) {
        if (!existingMap[row.title].album) {
          var db = await dbPromise;
          if (db) {
            var tx = db.transaction(STORE_NAME, "readwrite");
            existingMap[row.title].album = ctx.albumTitle;
            tx.objectStore(STORE_NAME).put(existingMap[row.title]);
          }
        }
        savedCount++;
      } else {
        var url = await resolveTrackUrl(row);
        if (url) {
          var ok = await saveTrackOffline(row.title, url, ctx.art, ctx.albumTitle);
          if (ok) savedCount++;
        }
      }
      done++;
      batchBar.querySelector("#wbatch-fill").style.width = Math.round((done / total) * 100) + "%";
    }

    if (state.activeAudio && prevSrc && state.activeAudio.src !== prevSrc) {
      state.activeAudio.src = prevSrc;
      state.activeAudio.currentTime = prevTime;
      state.activeAudio.muted = false;
      state.activeAudio.volume = 1.0;
      if (wasPlaying) state.activeAudio.play().catch(function () {});
    }

    state.batchDownloading = false;
    batchBar.style.display = "none";
    if (!state.batchCancelled) {
      showToast("Downloaded " + savedCount + "/" + total + " tracks from " + ctx.albumTitle);
    }
  }

  function showToast(msg) {
    var t = document.getElementById("wrldify-pro-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "wrldify-pro-toast";
      t.style.cssText = "position:fixed;bottom:96px;left:50%;transform:translateX(-50%);z-index:2000000;background:#ffffff;color:#000000;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.6);transition:opacity 0.2s;pointer-events:none;font-family:inherit;white-space:nowrap;max-width:90vw;overflow:hidden;text-overflow:ellipsis;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t.__timer);
    t.__timer = setTimeout(function () { t.style.opacity = "0"; }, 2400);
  }

  // ==========================================
  // 8. SPOTIFY-NATIVE TRACK & SETTINGS SHEET (••• / ⚙)
  // ==========================================
  var sheet = document.createElement("div");
  sheet.id = "wrldify-track-sheet";
  sheet.style.cssText = "display:none;position:fixed;inset:0;z-index:1800000;background:rgba(0,0,0,0.65);align-items:flex-end;justify-content:center;font-family:inherit;";
  sheet.innerHTML =
    '<div style="background:#181818;border-radius:16px 16px 0 0;padding:10px 20px 30px;width:100%;max-width:500px;color:#fff;box-shadow:0 -12px 40px rgba(0,0,0,0.8);max-height:86vh;overflow-y:auto;">' +
      '<div style="width:36px;height:4px;border-radius:9999px;background:rgba(255,255,255,0.22);margin:0 auto 14px;"></div>' +
      '<div style="display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);margin-bottom:4px;">' +
        '<img id="ws-art" src="/wrldify-logo.jpg" style="width:46px;height:46px;border-radius:4px;object-fit:cover;" />' +
        '<div style="min-width:0;flex:1;">' +
          '<div id="ws-title" style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Track</div>' +
          '<div style="font-size:12px;color:#b3b3b3;margin-top:2px;">Juice WRLD</div>' +
        '</div>' +
      '</div>' +

      '<button id="ws-download" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="8 12 12 16 16 12"/><line x1="12" y1="8" x2="12" y2="16"/></svg><span id="ws-dl-label" style="flex:1;text-align:left;">Download song</span></button>' +

      '<button id="ws-download-album" class="ws-row" style="display:none;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span id="ws-dl-album-label" style="flex:1;text-align:left;">Download album</span></button>' +

      '<button id="ws-queue-add" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg><span style="flex:1;text-align:left;">Add to queue</span><span id="ws-queue-count" style="font-size:12px;color:#b3b3b3;"></span></button>' +

      '<button id="ws-playlist" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg><span style="flex:1;text-align:left;">Add to playlist</span></button>' +

      '<button id="ws-lyric-card" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="7" y1="8" x2="17" y2="8"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="13" y2="16"/></svg><span style="flex:1;text-align:left;">Share lyric card</span></button>' +

      '<button id="ws-canvas" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg><span style="flex:1;text-align:left;">Canvas backdrop</span><span id="ws-canvas-val" style="font-size:12px;color:#1ed760;">Cover Beat</span></button>' +
      '<div id="ws-canvas-chips" style="display:flex;gap:6px;flex-wrap:wrap;padding:0 2px 8px;"></div>' +

      '<button id="ws-speed" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><span style="flex:1;text-align:left;">Audio mode</span><span id="ws-speed-val" style="font-size:12px;color:#b3b3b3;">Normal</span></button>' +
      '<div id="ws-mode-chips" style="display:flex;gap:6px;flex-wrap:wrap;padding:0 2px 8px;"></div>' +

      '<button id="ws-sleep" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><span style="flex:1;text-align:left;">Sleep timer</span><span id="ws-sleep-val" style="font-size:12px;color:#b3b3b3;">Off</span></button>' +

      '<button id="ws-xfade" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg><span style="flex:1;text-align:left;">Crossfade</span><span id="ws-xfade-val" style="font-size:12px;color:#1ed760;">On</span></button>' +

      '<button id="ws-library-view" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg><span style="flex:1;text-align:left;">Downloads, queue &amp; playlists</span></button>' +

      '<button id="ws-stats-view" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><span style="flex:1;text-align:left;">Listening stats</span></button>' +

      '<button id="ws-getapp" class="ws-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span style="flex:1;text-align:left;">Get App</span></button>' +
    '</div>';

  var styleEl = document.createElement("style");
  styleEl.textContent = ".ws-row{display:flex;align-items:center;gap:14px;width:100%;padding:12px 2px;background:transparent;border:none;color:#ffffff;font-size:14px;font-weight:500;cursor:pointer;font-family:inherit;}.ws-row:active{opacity:0.65;}";
  document.head.appendChild(styleEl);
  document.body.appendChild(sheet);

  async function openTrackSheet() {
    var cur = getCurrentTrack();
    var hasTrack = cur.title && cur.title !== "Unknown Track";
    sheet.querySelector("#ws-title").textContent = hasTrack ? cur.title : "Playback & Offline Settings";
    sheet.querySelector("#ws-art").src = cur.art;
    sheet.querySelector("#ws-download").style.display = hasTrack ? "flex" : "none";
    sheet.querySelector("#ws-queue-add").style.display = hasTrack ? "flex" : "none";
    sheet.querySelector("#ws-playlist").style.display = hasTrack ? "flex" : "none";
    sheet.querySelector("#ws-lyric-card").style.display = hasTrack ? "flex" : "none";

    var saved = await getOfflineTracks();
    var isSaved = saved.some(function (s) { return s.title === cur.title; });
    var dlLabel = sheet.querySelector("#ws-dl-label");
    dlLabel.textContent = isSaved ? "Downloaded" : "Download song";
    dlLabel.style.color = isSaved ? "#1ed760" : "#ffffff";

    sheet.querySelector("#ws-queue-count").textContent = state.queue.length ? state.queue.length + " in queue" : "";

    var albumCtx = findAlbumContext();
    var dlAlbumRow = sheet.querySelector("#ws-download-album");
    if (albumCtx) {
      dlAlbumRow.style.display = "flex";
      sheet.querySelector("#ws-dl-album-label").textContent = "Download " + albumCtx.albumTitle + " (" + albumCtx.rows.length + " songs)";
      dlAlbumRow.onclick = function () {
        sheet.style.display = "none";
        downloadAlbumBatch(albumCtx);
      };
    } else {
      dlAlbumRow.style.display = "none";
    }

    var canvasLabel = CANVAS_MODES[state.canvasMode] || "Cover Beat";
    var canvasVal = sheet.querySelector("#ws-canvas-val");
    canvasVal.textContent = canvasLabel;
    canvasVal.style.color = state.canvasMode !== "off" ? "#1ed760" : "#b3b3b3";

    var canvasChipWrap = sheet.querySelector("#ws-canvas-chips");
    canvasChipWrap.innerHTML = "";
    CANVAS_MODE_KEYS.forEach(function (ck) {
      var isOn = state.canvasMode === ck;
      var chip = document.createElement("button");
      chip.textContent = CANVAS_MODES[ck];
      chip.style.cssText = "border:none;border-radius:9999px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;" +
        (isOn ? "background:#1ed760;color:#000000;" : "background:rgba(255,255,255,0.08);color:#ffffff;");
      chip.onclick = function () {
        state.canvasMode = ck;
        localStorage.setItem("wrldify_canvas_mode", ck);
        openTrackSheet();
        showToast("Canvas: " + CANVAS_MODES[ck]);
      };
      canvasChipWrap.appendChild(chip);
    });

    var activeCfg = AUDIO_MODES[state.audioMode] || AUDIO_MODES.normal;
    sheet.querySelector("#ws-speed-val").textContent = state.audioMode === "normal" ? "Normal" : activeCfg.label + " (" + activeCfg.rate + "x)";
    sheet.querySelector("#ws-speed-val").style.color = state.audioMode !== "normal" ? "#1ed760" : "#b3b3b3";

    var chipWrap = sheet.querySelector("#ws-mode-chips");
    chipWrap.innerHTML = "";
    AUDIO_MODE_KEYS.forEach(function (k) {
      var m = AUDIO_MODES[k];
      var isOn = state.audioMode === k;
      var chip = document.createElement("button");
      chip.textContent = m.label;
      chip.style.cssText = "border:none;border-radius:9999px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;" +
        (isOn ? "background:#1ed760;color:#000000;" : "background:rgba(255,255,255,0.08);color:#ffffff;");
      chip.onclick = function () {
        state.audioMode = k;
        applyAudioEffects(state.activeAudio);
        openTrackSheet();
        showToast("Audio mode: " + m.label + " (" + m.rate + "x)");
      };
      chipWrap.appendChild(chip);
    });

    if (state.sleepEnd > Date.now()) {
      var minsLeft = Math.ceil((state.sleepEnd - Date.now()) / 60000);
      sheet.querySelector("#ws-sleep-val").textContent = minsLeft + "m";
      sheet.querySelector("#ws-sleep-val").style.color = "#1ed760";
    } else {
      sheet.querySelector("#ws-sleep-val").textContent = "Off";
      sheet.querySelector("#ws-sleep-val").style.color = "#b3b3b3";
    }

    sheet.querySelector("#ws-xfade-val").textContent = state.crossfade ? "On" : "Off";
    sheet.querySelector("#ws-xfade-val").style.color = state.crossfade ? "#1ed760" : "#b3b3b3";

    sheet.style.display = "flex";
  }

  sheet.onclick = function (e) { if (e.target === sheet) sheet.style.display = "none"; };

  sheet.querySelector("#ws-getapp").onclick = function () {
    sheet.style.display = "none";
    triggerGetApp();
  };

  sheet.querySelector("#ws-canvas").onclick = function () {
    var idx = (CANVAS_MODE_KEYS.indexOf(state.canvasMode) + 1) % CANVAS_MODE_KEYS.length;
    state.canvasMode = CANVAS_MODE_KEYS[idx];
    localStorage.setItem("wrldify_canvas_mode", state.canvasMode);
    openTrackSheet();
    showToast("Canvas: " + CANVAS_MODES[state.canvasMode]);
  };

  sheet.querySelector("#ws-download").onclick = async function () {
    var cur = getCurrentTrack();
    if (!cur.url) { showToast("Play track first to download"); return; }
    sheet.querySelector("#ws-dl-label").textContent = "Downloading...";
    var ok = await saveTrackOffline(cur.title, cur.url, cur.art, "");
    sheet.style.display = "none";
    showToast(ok ? "Downloaded to Library" : "Stream cannot be cached offline");
  };

  sheet.querySelector("#ws-queue-add").onclick = function () {
    var cur = getCurrentTrack();
    state.queue.push({ title: cur.title, art: cur.art, url: cur.url });
    sheet.style.display = "none";
    showToast("Added to queue (" + state.queue.length + " up next)");
  };

  sheet.querySelector("#ws-playlist").onclick = function () {
    var cur = getCurrentTrack();
    var existing = Object.keys(state.playlists);
    var plName = prompt("Add to playlist" + (existing.length ? " (" + existing.join(", ") + ")" : "") + ":", existing[0] || "Liked Leaks");
    if (!plName) return;
    if (!state.playlists[plName]) state.playlists[plName] = [];
    if (!state.playlists[plName].some(function (t) { return t.title === cur.title; })) {
      state.playlists[plName].push({ title: cur.title, url: cur.url });
      savePlaylists();
    }
    sheet.style.display = "none";
    showToast("Added to " + plName);
  };

  sheet.querySelector("#ws-speed").onclick = function () {
    var idx = (AUDIO_MODE_KEYS.indexOf(state.audioMode) + 1) % AUDIO_MODE_KEYS.length;
    state.audioMode = AUDIO_MODE_KEYS[idx];
    var cfg = AUDIO_MODES[state.audioMode];
    applyAudioEffects(state.activeAudio);
    openTrackSheet();
    showToast("Audio mode: " + cfg.label + " (" + cfg.rate + "x)");
  };

  var sleepSteps = [0, 15, 30, 60];
  var sleepIdx = 0;
  sheet.querySelector("#ws-sleep").onclick = function () {
    sleepIdx = (sleepIdx + 1) % sleepSteps.length;
    var mins = sleepSteps[sleepIdx];
    state.sleepEnd = mins > 0 ? Date.now() + mins * 60000 : 0;
    if (!mins && state.activeAudio) state.activeAudio.volume = 1.0;
    openTrackSheet();
    showToast(mins > 0 ? "Sleep timer: " + mins + " min" : "Sleep timer off");
  };

  sheet.querySelector("#ws-xfade").onclick = function () {
    state.crossfade = !state.crossfade;
    openTrackSheet();
  };

  // ==========================================
  // 9. SPOTIFY-STYLE LYRIC CARD GENERATOR
  // ==========================================
  var CARD_THEMES = [
    { name: "Carbon", bg1: "#18181b", bg2: "#09090b", text: "#ffffff", sub: "#a1a1aa" },
    { name: "Midnight", bg1: "#581c87", bg2: "#1e1b4b", text: "#ffffff", sub: "#e9d5ff" },
    { name: "Cobalt", bg1: "#1d4ed8", bg2: "#0f172a", text: "#ffffff", sub: "#bfdbfe" },
    { name: "Ember", bg1: "#c2410c", bg2: "#1c1917", text: "#ffffff", sub: "#fed7aa" }
  ];
  var activeCardTheme = 0;

  var cardModal = document.createElement("div");
  cardModal.style.cssText = "display:none;position:fixed;inset:0;z-index:1950000;background:rgba(0,0,0,0.88);align-items:center;justify-content:center;padding:16px;font-family:inherit;";
  cardModal.innerHTML =
    '<div style="background:#181818;border-radius:16px;padding:18px;width:100%;max-width:400px;color:#fff;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">' +
        '<span style="font-size:16px;font-weight:700;">Share Lyric Card</span>' +
        '<button id="wcard-close" style="background:transparent;border:none;color:#b3b3b3;font-size:18px;cursor:pointer;">✕</button>' +
      '</div>' +
      '<canvas id="wcard-canvas" width="900" height="900" style="width:100%;border-radius:12px;display:block;margin-bottom:12px;"></canvas>' +
      '<textarea id="wcard-text" rows="3" placeholder="Type up to 4 lyric lines..." style="width:100%;box-sizing:border-box;background:#242424;border:1px solid rgba(255,255,255,0.12);border-radius:8px;padding:10px;color:#fff;font-size:13px;font-family:inherit;resize:none;margin-bottom:10px;"></textarea>' +
      '<div id="wcard-themes" style="display:flex;gap:6px;margin-bottom:12px;"></div>' +
      '<button id="wcard-save" style="width:100%;background:#1ed760;color:#000;border:none;border-radius:9999px;padding:11px;font-size:14px;font-weight:700;cursor:pointer;">Save image</button>' +
    '</div>';
  document.body.appendChild(cardModal);

  function drawLyricCard() {
    var canvas = cardModal.querySelector("#wcard-canvas");
    var ctx = canvas.getContext("2d");
    var theme = CARD_THEMES[activeCardTheme];
    var cur = getCurrentTrack();
    var text = (cardModal.querySelector("#wcard-text").value || "").trim() || "Turn a negative into a positive.";

    var grad = ctx.createLinearGradient(0, 0, 900, 900);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 900);

    ctx.fillStyle = theme.text;
    ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
    ctx.fillText(cur.title.slice(0, 32), 70, 115);
    ctx.fillStyle = theme.sub;
    ctx.font = "500 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("Juice WRLD", 70, 155);

    ctx.fillStyle = theme.text;
    ctx.font = "bold 48px system-ui, -apple-system, sans-serif";
    var rawLines = text.split("\n").slice(0, 5);
    var y = 290;
    rawLines.forEach(function (line) {
      var words = line.split(" ");
      var current = "";
      words.forEach(function (w) {
        var test = current ? current + " " + w : w;
        if (ctx.measureText(test).width > 760) {
          ctx.fillText(current, 70, y);
          y += 64;
          current = w;
        } else {
          current = test;
        }
      });
      if (current && y < 740) {
        ctx.fillText(current, 70, y);
        y += 68;
      }
    });

    ctx.fillStyle = theme.sub;
    ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("Wrldify", 70, 830);
  }

  sheet.querySelector("#ws-lyric-card").onclick = function () {
    sheet.style.display = "none";
    var themeWrap = cardModal.querySelector("#wcard-themes");
    themeWrap.innerHTML = "";
    CARD_THEMES.forEach(function (t, idx) {
      var b = document.createElement("button");
      b.textContent = t.name;
      b.style.cssText = "flex:1;padding:7px 4px;border-radius:8px;border:none;font-size:11px;font-weight:600;cursor:pointer;background:" + t.bg1 + ";color:#fff;";
      b.onclick = function () { activeCardTheme = idx; drawLyricCard(); };
      themeWrap.appendChild(b);
    });
    cardModal.style.display = "flex";
    drawLyricCard();
  };

  cardModal.querySelector("#wcard-text").oninput = drawLyricCard;
  cardModal.querySelector("#wcard-close").onclick = function () { cardModal.style.display = "none"; };
  cardModal.querySelector("#wcard-save").onclick = function () {
    var canvas = cardModal.querySelector("#wcard-canvas");
    var a = document.createElement("a");
    a.download = "wrldify-lyric-card.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    showToast("Lyric card saved");
  };

  // ==========================================
  // 10. DOWNLOADED, QUEUE & PLAYLISTS LIBRARY VIEW
  // ==========================================
  var libModal = document.createElement("div");
  libModal.style.cssText = "display:none;position:fixed;inset:0;z-index:1900000;background:#121212;color:#fff;flex-direction:column;padding:20px 18px 90px;overflow-y:auto;font-family:inherit;";
  libModal.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;">' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
        '<button id="wlib-back" style="background:transparent;border:none;color:#fff;font-size:20px;cursor:pointer;padding:4px;">←</button>' +
        '<h2 style="font-size:20px;font-weight:700;margin:0;">Downloads &amp; Queue</h2>' +
      '</div>' +
      '<button id="wlib-import" style="background:rgba(255,255,255,0.08);border:none;color:#fff;font-size:12px;font-weight:600;padding:7px 12px;border-radius:9999px;cursor:pointer;">Import code</button>' +
    '</div>' +
    '<div id="wlib-queue-wrap" style="display:none;margin-bottom:22px;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
        '<span style="font-size:13px;font-weight:700;color:#b3b3b3;">Up Next Queue</span>' +
        '<button id="wlib-clear-q" style="background:transparent;border:none;color:#1ed760;font-size:12px;font-weight:600;cursor:pointer;">Clear</button>' +
      '</div>' +
      '<div id="wlib-queue" style="display:flex;flex-direction:column;gap:6px;"></div>' +
    '</div>' +
    '<div id="wlib-albums-wrap" style="display:none;margin-bottom:22px;">' +
      '<div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Downloaded Albums</div>' +
      '<div id="wlib-albums" style="display:flex;flex-direction:column;gap:10px;"></div>' +
    '</div>' +
    '<div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Offline Songs</div>' +
    '<div id="wlib-offline" style="display:flex;flex-direction:column;gap:8px;margin-bottom:24px;"></div>' +
    '<div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Custom Playlists</div>' +
    '<div id="wlib-playlists" style="display:flex;flex-direction:column;gap:8px;"></div>';
  document.body.appendChild(libModal);

  function playOfflineItem(item, keepQueue) {
    if (!keepQueue) {
      state.offlineQueue = [];
      state.offlineQueueIdx = 0;
    }
    var blobUrl = URL.createObjectURL(item.blob);
    if (state.activeAudio) {
      state.activeAudio.src = blobUrl;
      state.activeAudio.play();
    } else {
      new Audio(blobUrl).play();
    }
    showToast("Playing offline: " + item.title);
  }

  async function openLibraryView() {
    sheet.style.display = "none";
    libModal.style.display = "flex";

    var qWrap = libModal.querySelector("#wlib-queue-wrap");
    var qBox = libModal.querySelector("#wlib-queue");
    if (state.queue.length > 0) {
      qWrap.style.display = "block";
      qBox.innerHTML = "";
      state.queue.forEach(function (qItem, idx) {
        var r = document.createElement("div");
        r.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.05);padding:8px 12px;border-radius:8px;";
        r.innerHTML = '<span style="font-size:13px;font-weight:600;">' + (idx + 1) + '. ' + qItem.title + '</span>';
        var rm = document.createElement("button");
        rm.textContent = "✕";
        rm.style.cssText = "background:transparent;border:none;color:#b3b3b3;cursor:pointer;";
        rm.onclick = function () { state.queue.splice(idx, 1); openLibraryView(); };
        r.appendChild(rm);
        qBox.appendChild(r);
      });
    } else {
      qWrap.style.display = "none";
    }

    var saved = await getOfflineTracks();

    var albumGroups = {};
    saved.forEach(function (item) {
      if (item.album) {
        if (!albumGroups[item.album]) albumGroups[item.album] = [];
        albumGroups[item.album].push(item);
      }
    });

    var albumNames = Object.keys(albumGroups);
    var albumsWrap = libModal.querySelector("#wlib-albums-wrap");
    var albumsBox = libModal.querySelector("#wlib-albums");
    if (albumNames.length > 0) {
      albumsWrap.style.display = "block";
      albumsBox.innerHTML = "";
      albumNames.forEach(function (alb) {
        var tracks = albumGroups[alb];
        var row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.05);padding:10px 12px;border-radius:10px;";
        row.innerHTML =
          '<div style="display:flex;align-items:center;gap:12px;min-width:0;">' +
            '<img src="' + (tracks[0].art || "/wrldify-logo.jpg") + '" style="width:48px;height:48px;border-radius:6px;object-fit:cover;" />' +
            '<div style="min-width:0;">' +
              '<div style="font-size:15px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + alb + '</div>' +
              '<div style="font-size:12px;color:#1ed760;margin-top:2px;">↓ ' + tracks.length + ' songs downloaded</div>' +
            '</div>' +
          '</div>';
        var btns = document.createElement("div");
        btns.style.cssText = "display:flex;gap:10px;align-items:center;";
        var playB = document.createElement("button");
        playB.textContent = "▶";
        playB.style.cssText = "background:#1ed760;color:#000;border:none;width:34px;height:34px;border-radius:9999px;font-size:13px;font-weight:700;cursor:pointer;";
        playB.onclick = function () {
          state.offlineQueue = tracks;
          state.offlineQueueIdx = 0;
          playOfflineItem(tracks[0], true);
          libModal.style.display = "none";
        };
        var delB = document.createElement("button");
        delB.textContent = "✕";
        delB.style.cssText = "background:transparent;border:none;color:#b3b3b3;font-size:15px;cursor:pointer;";
        delB.onclick = async function () {
          await deleteOfflineAlbum(alb);
          openLibraryView();
        };
        btns.appendChild(playB);
        btns.appendChild(delB);
        row.appendChild(btns);
        albumsBox.appendChild(row);
      });
    } else {
      albumsWrap.style.display = "none";
    }

    var offBox = libModal.querySelector("#wlib-offline");
    offBox.innerHTML = saved.length ? "" : '<div style="font-size:13px;color:#71717a;">No downloaded songs yet. Open any album and tap ↓ or use Now Playing → •••.</div>';
    saved.forEach(function (item) {
      var row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 0;";
      row.innerHTML =
        '<div style="display:flex;align-items:center;gap:12px;min-width:0;">' +
          '<img src="' + item.art + '" style="width:44px;height:44px;border-radius:4px;object-fit:cover;" />' +
          '<div style="min-width:0;">' +
            '<div style="font-size:14px;font-weight:600;color:#1ed760;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + item.title + '</div>' +
            '<div style="font-size:12px;color:#b3b3b3;">↓ Downloaded' + (item.album ? ' • ' + item.album : '') + '</div>' +
          '</div>' +
        '</div>';
      var btns = document.createElement("div");
      btns.style.cssText = "display:flex;gap:10px;align-items:center;";
      var playB = document.createElement("button");
      playB.textContent = "▶";
      playB.style.cssText = "background:#1ed760;color:#000;border:none;width:32px;height:32px;border-radius:9999px;font-size:12px;font-weight:700;cursor:pointer;";
      playB.onclick = function () {
        playOfflineItem(item, false);
        libModal.style.display = "none";
      };
      var delB = document.createElement("button");
      delB.textContent = "✕";
      delB.style.cssText = "background:transparent;border:none;color:#b3b3b3;font-size:15px;cursor:pointer;";
      delB.onclick = async function () {
        await deleteOfflineTrack(item.title);
        openLibraryView();
      };
      btns.appendChild(playB);
      btns.appendChild(delB);
      row.appendChild(btns);
      offBox.appendChild(row);
    });

    var plBox = libModal.querySelector("#wlib-playlists");
    var names = Object.keys(state.playlists);
    plBox.innerHTML = names.length ? "" : '<div style="font-size:13px;color:#71717a;">No custom playlists yet.</div>';
    names.forEach(function (name) {
      var tracks = state.playlists[name] || [];
      var row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 0;";
      row.innerHTML = '<div><div style="font-size:14px;font-weight:600;">' + name + '</div><div style="font-size:12px;color:#b3b3b3;">Playlist • ' + tracks.length + ' songs</div></div>';
      var shareB = document.createElement("button");
      shareB.textContent = "Share";
      shareB.style.cssText = "background:rgba(255,255,255,0.08);color:#fff;border:none;border-radius:9999px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;";
      shareB.onclick = function () {
        var code = "wrldify://" + btoa(unescape(encodeURIComponent(JSON.stringify({ name: name, tracks: tracks }))));
        navigator.clipboard && navigator.clipboard.writeText(code);
        showToast("Share code copied");
      };
      row.appendChild(shareB);
      plBox.appendChild(row);
    });
  }

  libModal.querySelector("#wlib-clear-q").onclick = function () { state.queue = []; openLibraryView(); };
  sheet.querySelector("#ws-library-view").onclick = openLibraryView;
  libModal.querySelector("#wlib-back").onclick = function () { libModal.style.display = "none"; };
  libModal.querySelector("#wlib-import").onclick = function () {
    var raw = prompt("Paste wrldify:// share code:");
    if (!raw || raw.indexOf("wrldify://") !== 0) return;
    try {
      var parsed = JSON.parse(decodeURIComponent(escape(atob(raw.replace("wrldify://", "")))));
      if (parsed && parsed.name && Array.isArray(parsed.tracks)) {
        state.playlists[parsed.name] = parsed.tracks;
        savePlaylists();
        openLibraryView();
        showToast("Imported " + parsed.name);
      }
    } catch (e) {
      showToast("Invalid code");
    }
  };

  // ==========================================
  // 11. LISTENING STATS & HISTORY VIEW
  // ==========================================
  var statsModal = document.createElement("div");
  statsModal.style.cssText = "display:none;position:fixed;inset:0;z-index:1900000;background:#121212;color:#fff;flex-direction:column;padding:20px 18px 90px;overflow-y:auto;font-family:inherit;";
  statsModal.innerHTML =
    '<div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">' +
      '<button id="wstats-back" style="background:transparent;border:none;color:#fff;font-size:20px;cursor:pointer;padding:4px;">←</button>' +
      '<h2 style="font-size:20px;font-weight:700;margin:0;">Listening Stats</h2>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:22px;">' +
      '<div style="background:rgba(255,255,255,0.06);padding:12px;border-radius:10px;"><div id="wst-mins" style="font-size:20px;font-weight:700;color:#1ed760;">0</div><div style="font-size:11px;color:#b3b3b3;margin-top:2px;">Minutes</div></div>' +
      '<div style="background:rgba(255,255,255,0.06);padding:12px;border-radius:10px;"><div id="wst-plays" style="font-size:20px;font-weight:700;">0</div><div style="font-size:11px;color:#b3b3b3;margin-top:2px;">Streams</div></div>' +
      '<div style="background:rgba(255,255,255,0.06);padding:12px;border-radius:10px;"><div id="wst-unique" style="font-size:20px;font-weight:700;">0</div><div style="font-size:11px;color:#b3b3b3;margin-top:2px;">Songs</div></div>' +
    '</div>' +
    '<div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Top Tracks</div>' +
    '<div id="wst-top" style="display:flex;flex-direction:column;gap:8px;margin-bottom:24px;"></div>' +
    '<div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Recently Played</div>' +
    '<div id="wst-recent" style="display:flex;flex-direction:column;gap:8px;"></div>';
  document.body.appendChild(statsModal);

  function openStatsView() {
    sheet.style.display = "none";
    statsModal.style.display = "flex";
    var mins = Math.floor((stats.totalSec || 0) / 60);
    var plays = stats.totalPlays || 0;
    var trackKeys = Object.keys(stats.tracks || {});
    statsModal.querySelector("#wst-mins").textContent = mins;
    statsModal.querySelector("#wst-plays").textContent = plays;
    statsModal.querySelector("#wst-unique").textContent = trackKeys.length;

    var topBox = statsModal.querySelector("#wst-top");
    var sorted = trackKeys.map(function (k) {
      return { title: k, count: stats.tracks[k].count, art: stats.tracks[k].art, url: stats.tracks[k].url };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 8);

    topBox.innerHTML = sorted.length ? "" : '<div style="font-size:13px;color:#71717a;">Play a few songs to build your top tracks list.</div>';
    sorted.forEach(function (item, idx) {
      var row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:6px 0;cursor:pointer;";
      row.innerHTML =
        '<div style="display:flex;align-items:center;gap:12px;min-width:0;">' +
          '<span style="width:18px;font-size:13px;font-weight:700;color:#b3b3b3;">' + (idx + 1) + '</span>' +
          '<img src="' + (item.art || "/wrldify-logo.jpg") + '" style="width:40px;height:40px;border-radius:4px;object-fit:cover;" />' +
          '<div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + item.title + '</div>' +
        '</div>' +
        '<span style="font-size:12px;color:#b3b3b3;">' + item.count + ' plays</span>';
      row.onclick = function () { statsModal.style.display = "none"; playQueuedOrDirect(item); };
      topBox.appendChild(row);
    });

    var recBox = statsModal.querySelector("#wst-recent");
    var recent = stats.recent || [];
    recBox.innerHTML = recent.length ? "" : '<div style="font-size:13px;color:#71717a;">No recently played tracks yet.</div>';
    recent.slice(0, 12).forEach(function (item) {
      var row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:12px;padding:6px 0;cursor:pointer;";
      row.innerHTML =
        '<img src="' + (item.art || "/wrldify-logo.jpg") + '" style="width:40px;height:40px;border-radius:4px;object-fit:cover;" />' +
        '<div style="min-width:0;"><div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + item.title + '</div><div style="font-size:12px;color:#b3b3b3;">Juice WRLD</div></div>';
      row.onclick = function () { statsModal.style.display = "none"; playQueuedOrDirect(item); };
      recBox.appendChild(row);
    });
  }

  sheet.querySelector("#ws-stats-view").onclick = openStatsView;
  statsModal.querySelector("#wstats-back").onclick = function () { statsModal.style.display = "none"; };

  // ==========================================
  // 12. INJECT ALBUM DOWNLOAD ICON, INLINE ••• & LIBRARY PILLS
  // ==========================================
  setInterval(function () {
    captureAndHideFloatingGetApp();
    injectSearchChips();

    var albumCtx = findAlbumContext();
    var existingAlbBtn = document.getElementById("wrldify-album-dl-btn");
    if (albumCtx) {
      if (!existingAlbBtn) {
        existingAlbBtn = document.createElement("button");
        existingAlbBtn.id = "wrldify-album-dl-btn";
        existingAlbBtn.title = "Download album";
        existingAlbBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="17"/><polyline points="7 12 12 17 17 12"/><line x1="6" y1="20" x2="18" y2="20"/></svg>';
        existingAlbBtn.style.cssText = "width:34px;height:34px;border-radius:9999px;background:rgba(255,255,255,0.08);border:1.5px solid rgba(255,255,255,0.45);color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;vertical-align:middle;margin-left:10px;flex-shrink:0;";
        if (albumCtx.playBtn && albumCtx.playBtn.parentElement) {
          albumCtx.playBtn.parentElement.insertBefore(existingAlbBtn, albumCtx.playBtn);
        } else {
          albumCtx.headerEl.appendChild(existingAlbBtn);
        }
      }
      existingAlbBtn.onclick = function (e) {
        e.stopPropagation();
        downloadAlbumBatch(albumCtx);
      };
    } else if (existingAlbBtn) {
      existingAlbBtn.remove();
    }

    var hasScrubber = !!document.querySelector("input[type='range']");
    var existingDots = document.getElementById("wrldify-np-dots");
    if (hasScrubber) {
      if (!existingDots) {
        var nodes = Array.from(document.querySelectorAll("p, span, h1, h2, h3, div"));
        for (var k = nodes.length - 1; k >= 0; k--) {
          var artistEl = nodes[k];
          if (artistEl.children.length === 0 && (artistEl.textContent || "").trim() === "Juice WRLD" && artistEl.getBoundingClientRect().top > 180) {
            var titleEl = artistEl.previousElementSibling;
            if (titleEl && (titleEl.textContent || "").trim().length > 1) {
              titleEl.style.display = "flex";
              titleEl.style.alignItems = "center";
              titleEl.style.justifyContent = "space-between";
              titleEl.style.width = "100%";
              titleEl.style.gap = "8px";
              var dots = document.createElement("button");
              dots.id = "wrldify-np-dots";
              dots.title = "Track & audio options";
              dots.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
              dots.style.cssText = "background:transparent;border:none;color:rgba(255,255,255,0.8);padding:4px 6px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;";
              dots.onclick = function (e) {
                e.stopPropagation();
                openTrackSheet();
              };
              titleEl.appendChild(dots);
              break;
            }
          }
        }
      }
    } else if (existingDots) {
      existingDots.remove();
    }

    var libHeader = Array.from(document.querySelectorAll("h1, h2")).find(function (h) {
      return (h.textContent || "").trim().indexOf("Your Library") === 0 && h.getBoundingClientRect().width > 0;
    });
    if (libHeader && !document.getElementById("wrldify-lib-controls")) {
      var wrap = document.createElement("div");
      wrap.id = "wrldify-lib-controls";
      wrap.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:10px;";

      var pill = document.createElement("button");
      pill.id = "wrldify-lib-dl-pill";
      pill.textContent = "Downloaded";
      pill.style.cssText = "background:rgba(255,255,255,0.08);border:none;color:#fff;font-size:12px;font-weight:500;padding:6px 12px;border-radius:9999px;cursor:pointer;font-family:inherit;";
      pill.onclick = openLibraryView;

      var statsPill = document.createElement("button");
      statsPill.id = "wrldify-lib-stats-pill";
      statsPill.textContent = "Stats";
      statsPill.style.cssText = "background:rgba(255,255,255,0.08);border:none;color:#fff;font-size:12px;font-weight:500;padding:6px 12px;border-radius:9999px;cursor:pointer;font-family:inherit;";
      statsPill.onclick = openStatsView;

      var getAppPill = document.createElement("button");
      getAppPill.id = "wrldify-lib-getapp-pill";
      getAppPill.textContent = "Get App";
      getAppPill.style.cssText = "background:rgba(255,255,255,0.08);border:none;color:#fff;font-size:12px;font-weight:500;padding:6px 12px;border-radius:9999px;cursor:pointer;font-family:inherit;";
      getAppPill.onclick = triggerGetApp;

      var gear = document.createElement("button");
      gear.id = "wrldify-lib-settings-btn";
      gear.title = "Settings";
      gear.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
      gear.style.cssText = "background:rgba(255,255,255,0.08);border:none;color:#fff;width:30px;height:30px;border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;";
      gear.onclick = openTrackSheet;

      wrap.appendChild(pill);
      wrap.appendChild(statsPill);
      wrap.appendChild(getAppPill);
      wrap.appendChild(gear);
      libHeader.insertAdjacentElement("afterend", wrap);
    }
  }, 600);
})();
