(function(){if(window.__wrldifyProLoaded)return;window.__wrldifyProLoaded=true;
var D=document,W=window,$=function(s,r){return(r||D).querySelector(s)},$$=function(s,r){return Array.from((r||D).querySelectorAll(s))};
function mk(t,c,h){var e=D.createElement(t);if(c)e.style.cssText=c;if(h!==undefined)e.innerHTML=h;return e}
var PILL="background:rgba(255,255,255,0.08);border:none;color:#fff;font-size:12px;font-weight:500;padding:6px 12px;border-radius:9999px;cursor:pointer;font-family:inherit;";

var DB_NAME="wrldify_offline_vault",STORE="tracks",dbP=new Promise(function(res){if(!W.indexedDB)return res(null);var r=indexedDB.open(DB_NAME,2);r.onupgradeneeded=function(e){var d=e.target.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"title"})};r.onsuccess=function(e){res(e.target.result)};r.onerror=function(){res(null)}});
async function saveTrackOffline(title,url,art,album){var db=await dbP;if(!db||!url)return false;try{var r=await fetch(url);if(!r.ok)return false;var blob=await r.blob();if(!blob||blob.size<1024)return false;return await new Promise(function(res){var tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put({title:title,album:album||"",url:url,art:art||"/wrldify-logo.jpg",blob:blob,savedAt:Date.now()});tx.oncomplete=function(){res(true)};tx.onerror=function(){res(false)}})}catch(e){return false}}
async function getOfflineTracks(){var db=await dbP;if(!db)return[];return await new Promise(function(res){var req=db.transaction(STORE,"readonly").objectStore(STORE).getAll();req.onsuccess=function(){res(req.result||[])};req.onerror=function(){res([])}})}
async function deleteOfflineTrack(t){var db=await dbP;if(db)db.transaction(STORE,"readwrite").objectStore(STORE).delete(t)}
async function deleteOfflineAlbum(a){var all=await getOfflineTracks();for(var i=0;i<all.length;i++)if(all[i].album===a)await deleteOfflineTrack(all[i].title)}

var trackIndex=JSON.parse(localStorage.getItem("wrldify_url_cache")||"{}");
function saveTrackIndex(){try{var k=Object.keys(trackIndex);if(k.length>3500)k.slice(0,k.length-3000).forEach(function(x){delete trackIndex[x]});localStorage.setItem("wrldify_url_cache",JSON.stringify(trackIndex))}catch(e){}}
function recordTrackMeta(t,u,a,al){if(!t||!u||u.indexOf("blob:")===0)return;var k=t.trim().toLowerCase(),p=trackIndex[k]||{};trackIndex[k]={title:t.trim(),url:u,art:a||p.art||"",album:al||p.album||""}}
function indexJsonNode(n,d){if(!n||d>6)return;if(Array.isArray(n)){for(var i=0;i<n.length;i++)indexJsonNode(n[i],d+1);return}if(typeof n==="object"){var t=n.title||n.name||n.track_name||n.song_name,u=n.audio_url||n.audioUrl||n.stream_url||n.streamUrl||n.mp3||n.file_url||n.url||n.src;if(typeof t==="string"&&typeof u==="string"&&/^https?:\/\/|^\//.test(u)&&(/\.(mp3|m4a|wav|ogg|flac|aac)(\?|$)/i.test(u)||/audio|stream|media|track|song|file|cdn|r2|s3/i.test(u)))recordTrackMeta(t,u,n.cover||n.cover_url||n.artwork||n.image||n.thumbnail||"",(typeof n.album==="string"?n.album:n.album&&n.album.title)||n.era||"");Object.keys(n).forEach(function(k){indexJsonNode(n[k],d+1)})}}
var origFetch=W.fetch;W.fetch=function(){var p=origFetch.apply(this,arguments);p.then(function(r){try{if(((r.headers&&r.headers.get("content-type"))||"").indexOf("application/json")!==-1)r.clone().json().then(function(d){indexJsonNode(d,0);saveTrackIndex()}).catch(function(){})}catch(e){}}).catch(function(){});return p};

var stats=JSON.parse(localStorage.getItem("wrldify_stats")||'{"totalSec":0,"totalPlays":0,"tracks":{},"recent":[]}');
function saveStats(){try{localStorage.setItem("wrldify_stats",JSON.stringify(stats))}catch(e){}}
var lastLogged="";function logTrackPlay(t,a,u){if(!t||t==="Unknown Track"||lastLogged===t)return;lastLogged=t;stats.totalPlays=(stats.totalPlays||0)+1;if(!stats.tracks[t])stats.tracks[t]={count:0,art:a||"/wrldify-logo.jpg",url:u||""};stats.tracks[t].count++;if(a)stats.tracks[t].art=a;if(u)stats.tracks[t].url=u;stats.recent=(stats.recent||[]).filter(function(r){return r.title!==t});stats.recent.unshift({title:t,art:a||"/wrldify-logo.jpg",url:u||"",ts:Date.now()});if(stats.recent.length>25)stats.recent=stats.recent.slice(0,25);saveStats()}

var AUDIO_MODES={normal:{label:"Normal",rate:1.0,pitchShift:false},slowed:{label:"Slowed",rate:0.88,pitchShift:true},deep:{label:"Deep",rate:0.78,pitchShift:true},nightcore:{label:"Nightcore",rate:1.24,pitchShift:true},spedup:{label:"Sped Up",rate:1.14,pitchShift:true}},AUDIO_KEYS=["normal","slowed","deep","nightcore","spedup"];
var CANVAS_MODES={cover:"Cover Art",dark:"Dark",off:"Off"},CANVAS_KEYS=["cover","dark","off"];
var state={audioMode:"normal",canvasMode:localStorage.getItem("wrldify_canvas_mode")||"cover",crossfade:true,fadeInUntil:0,sleepEnd:0,playlists:JSON.parse(localStorage.getItem("wrldify_custom_playlists")||"{}"),queue:[],activeAudio:null,currentUrl:"",captureMode:false,capturedUrl:"",batchDownloading:false,batchCancelled:false,offlineQueue:[],offlineQueueIdx:0};
function savePlaylists(){localStorage.setItem("wrldify_custom_playlists",JSON.stringify(state.playlists))}
function applyAudioEffects(a){if(!a)return;var c=AUDIO_MODES[state.audioMode]||AUDIO_MODES.normal,p=!c.pitchShift;a.preservesPitch=p;a.mozPreservesPitch=p;a.webkitPreservesPitch=p;a.playbackRate=c.rate}

var preloaderAudio=new Audio();preloaderAudio.preload="auto";preloaderAudio.muted=true;
function findNextTrackCandidate(){if(state.queue.length>0)return state.queue[0];if(state.offlineQueue.length>0&&state.offlineQueueIdx+1<state.offlineQueue.length)return state.offlineQueue[state.offlineQueueIdx+1];var cur=getCurrentTrack();if(!cur.title||cur.title==="Unknown Track")return null;var rows=$$("div,li,button").filter(function(el){var r=el.getBoundingClientRect();return r.height>=36&&r.height<=88&&r.width>W.innerWidth*0.55});for(var i=0;i<rows.length-1;i++)if((rows[i].innerText||"").indexOf(cur.title)!==-1){var nl=(rows[i+1].innerText||"").split("\n").map(function(s){return s.trim()}).filter(Boolean),ct=nl[0];if(/^\d+$/.test(ct)&&nl[1])ct=nl[1];if(ct&&trackIndex[ct.toLowerCase()])return trackIndex[ct.toLowerCase()]}return null}
function getActivePlayBtn(){var btns=$$("button");return btns.find(function(b){var r=b.getBoundingClientRect();return r.width>=48&&r.height>=48&&Math.abs(r.width-r.height)<12&&r.top>250})||btns.find(function(b){var r=b.getBoundingClientRect();return r.top>W.innerHeight-150&&r.bottom<W.innerHeight-40&&r.width>=26&&r.width<=46})}
function hasNextControl(){if(state.queue.length>0||(state.offlineQueue.length>0&&state.offlineQueueIdx+1<state.offlineQueue.length))return true;var p=getActivePlayBtn();return!!(p&&p.nextElementSibling&&p.nextElementSibling.tagName==="BUTTON")}
function triggerTransport(dir){var p=getActivePlayBtn();if(dir==="next"){if(state.queue.length>0){playQueuedOrDirect(state.queue.shift());return true}if(state.offlineQueue.length>0&&state.offlineQueueIdx+1<state.offlineQueue.length){state.offlineQueueIdx++;playOfflineItem(state.offlineQueue[state.offlineQueueIdx],true);return true}if(p&&p.nextElementSibling&&p.nextElementSibling.tagName==="BUTTON"){p.nextElementSibling.click();return true}}else if(dir==="prev"){if(state.activeAudio&&state.activeAudio.currentTime>3){state.activeAudio.currentTime=0;return true}if(p&&p.previousElementSibling&&p.previousElementSibling.tagName==="BUTTON"){p.previousElementSibling.click();return true}}return false}

function startDualCrossfade(audio){if(!audio||!audio.src||!hasNextControl())return;try{var tail=new Audio(audio.src);tail.__isFadeTail=true;tail.crossOrigin=audio.crossOrigin||null;tail.currentTime=audio.currentTime;var c=AUDIO_MODES[state.audioMode]||AUDIO_MODES.normal,p=!c.pitchShift;tail.preservesPitch=p;tail.mozPreservesPitch=p;tail.webkitPreservesPitch=p;tail.playbackRate=c.rate;tail.volume=audio.volume||1;tail.play().then(function(){var st=Date.now(),iv=setInterval(function(){var f=(Date.now()-st)/3000;if(f>=1||tail.paused){clearInterval(iv);try{tail.pause();tail.src=""}catch(e){}}else tail.volume=Math.max(0,1-f)},50)}).catch(function(){})}catch(e){}state.fadeInUntil=Date.now()+2600;triggerTransport("next")}

async function playQueuedOrDirect(item){var saved=await getOfflineTracks(),m=saved.find(function(s){return s.title===item.title});if(m)return playOfflineItem(m,false);var u=item.url||(trackIndex[item.title.toLowerCase()]&&trackIndex[item.title.toLowerCase()].url);if(u){if(state.activeAudio){state.activeAudio.src=u;state.activeAudio.play().catch(function(){})}else new Audio(u).play().catch(function(){});showToast("Up next: "+item.title);return}var el=$$("div,li,button").find(function(n){return n.children.length<=4&&(n.innerText||"").indexOf(item.title)!==-1&&n.getBoundingClientRect().height>32});if(el)el.click()}

var lastMetaKey="";function syncBrowserMediaSession(){try{if(!("mediaSession" in navigator))return;var cur=getCurrentTrack(),pl=state.activeAudio?!state.activeAudio.paused:false;navigator.mediaSession.playbackState=pl?"playing":"paused";var k=cur.title+"|"+cur.art;if(cur.title&&cur.title!=="Unknown Track"&&k!==lastMetaKey){lastMetaKey=k;var a=cur.art.indexOf("http")===0?cur.art:W.location.origin+(cur.art.indexOf("/")===0?"":"/")+cur.art;navigator.mediaSession.metadata=new MediaMetadata({title:cur.title,artist:cur.artist||"Juice WRLD",album:"Wrldify",artwork:[{src:a,sizes:"192x192",type:"image/jpeg"},{src:a,sizes:"512x512",type:"image/jpeg"}]})}if(state.activeAudio&&!isNaN(state.activeAudio.duration)&&state.activeAudio.duration>0&&navigator.mediaSession.setPositionState)navigator.mediaSession.setPositionState({duration:state.activeAudio.duration,playbackRate:state.activeAudio.playbackRate||1,position:Math.min(state.activeAudio.currentTime,state.activeAudio.duration)})}catch(e){}}
try{if("mediaSession" in navigator){navigator.mediaSession.setActionHandler("play",function(){if(state.activeAudio)state.activeAudio.play()});navigator.mediaSession.setActionHandler("pause",function(){if(state.activeAudio)state.activeAudio.pause()});navigator.mediaSession.setActionHandler("previoustrack",function(){triggerTransport("prev")});navigator.mediaSession.setActionHandler("nexttrack",function(){triggerTransport("next")});navigator.mediaSession.setActionHandler("seekto",function(d){if(state.activeAudio&&typeof d.seekTime==="number")state.activeAudio.currentTime=d.seekTime})}}catch(e){}

var beatAnalyser=null,beatBins=null;function attachBeatAnalyser(a){if(!a||a.__beatHooked)return;a.__beatHooked=true;try{var s=a.captureStream?a.captureStream():(a.mozCaptureStream?a.mozCaptureStream():null),AC=W.AudioContext||W.webkitAudioContext;if(s&&AC){var ctx=new AC(),src=ctx.createMediaStreamSource(s),an=ctx.createAnalyser();an.fftSize=128;an.smoothingTimeConstant=0.72;src.connect(an);beatAnalyser=an;beatBins=new Uint8Array(an.frequencyBinCount)}}catch(e){}}

var origPlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.__isFadeTail)return origPlay.apply(this,arguments);if(state.captureMode){this.muted=true;this.volume=0;if(this.src&&this.src.indexOf("blob:")!==0)state.capturedUrl=this.src;var sf=this;setTimeout(function(){try{sf.pause()}catch(e){}},30);return Promise.resolve()}this.muted=false;state.activeAudio=this;attachBeatAnalyser(this);if(this.src&&this.src!==state.currentUrl){this.__preloadedNext=false;this.__crossfadeTriggered=false;if(this.src.indexOf("blob:")!==0){state.currentUrl=this.src;var cur=getCurrentTrack();if(cur.title&&cur.title!=="Unknown Track"){recordTrackMeta(cur.title,this.src,cur.art,"");saveTrackIndex()}}}if(state.crossfade&&state.fadeInUntil>Date.now()&&!state.sleepEnd){var inc=this;inc.volume=0.05;var st=Date.now(),dur=Math.max(800,state.fadeInUntil-st);clearInterval(inc.__fadeInIv);inc.__fadeInIv=setInterval(function(){var p=(Date.now()-st)/dur;if(p>=1||inc.paused){clearInterval(inc.__fadeInIv);if(!state.sleepEnd)inc.volume=1}else inc.volume=Math.min(1,0.05+p*0.95)},50)}else if(!state.sleepEnd)this.volume=1;applyAudioEffects(this);setTimeout(syncBrowserMediaSession,120);if(!this.__wrldifyHooked){this.__wrldifyHooked=true;this.addEventListener("timeupdate",function(){if(this.duration>15&&!this.paused){var rem=this.duration-this.currentTime;if(rem<=15&&!this.__preloadedNext){this.__preloadedNext=true;var c=findNextTrackCandidate();if(c&&c.url&&c.url.indexOf("blob:")!==0)try{preloaderAudio.src=c.url;preloaderAudio.load()}catch(e){}}if(state.crossfade&&!this.seeking&&rem<=3&&rem>0.2&&!this.__crossfadeTriggered){this.__crossfadeTriggered=true;startDualCrossfade(this)}}autoScrollLyrics(this.currentTime,this.duration)});this.addEventListener("ended",function(){if(state.queue.length>0)return playQueuedOrDirect(state.queue.shift());if(state.offlineQueue.length>0&&state.offlineQueueIdx+1<state.offlineQueue.length){state.offlineQueueIdx++;playOfflineItem(state.offlineQueue[state.offlineQueueIdx],true)}})}return origPlay.apply(this,arguments)};

setInterval(function(){if(state.activeAudio&&!state.activeAudio.paused){stats.totalSec=(stats.totalSec||0)+1;if(stats.totalSec%15===0)saveStats();if(state.activeAudio.currentTime>=10){var c=getCurrentTrack();logTrackPlay(c.title,c.art,state.currentUrl)}syncBrowserMediaSession()}if(!state.sleepEnd)return;var rem=state.sleepEnd-Date.now();if(rem<=0){state.sleepEnd=0;if(state.activeAudio){state.activeAudio.pause();state.activeAudio.volume=1}showToast("Sleep timer ended")}else if(rem<10000&&state.activeAudio)state.activeAudio.volume=Math.max(0.05,rem/10000)},1000);

var canvasLayer=mk("div","position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;",'<img id="wcanvas-cover-img" src="/wrldify-logo.jpg" style="position:absolute;inset:-22%;width:144%;height:144%;object-fit:cover;filter:blur(40px) saturate(1.6) brightness(0.72);transform-origin:center;will-change:transform,filter;" /><div id="wcanvas-dark-bg" style="display:none;position:absolute;inset:0;background:#07070a;"><div id="wcanvas-orb-1" style="position:absolute;top:-15%;left:-15%;width:95%;height:70%;border-radius:9999px;background:radial-gradient(circle,rgba(88,28,135,0.56) 0%,rgba(15,15,24,0) 70%);filter:blur(36px);will-change:transform,opacity;"></div><div id="wcanvas-orb-2" style="position:absolute;bottom:-10%;right:-15%;width:95%;height:70%;border-radius:9999px;background:radial-gradient(circle,rgba(30,27,75,0.68) 0%,rgba(7,7,10,0) 70%);filter:blur(36px);will-change:transform,opacity;"></div></div><div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.22) 0%,rgba(0,0,0,0.44) 55%,rgba(0,0,0,0.86) 100%);"></div>');
canvasLayer.id="wrldify-canvas-layer";var lastCanvasArt="",smoothEnergy=0,activeCanvasRoot=null;
function findNowPlayingRoot(){var m=$$("p,span,div").find(function(el){if(el.children.length>0)return false;var r=el.getBoundingClientRect();return r.width>0&&r.top<140&&/^PLAYING FROM/i.test((el.textContent||"").trim())});if(!m)return null;var el=m.parentElement,best=null;while(el&&el!==D.body&&el.id!=="root"){var r=el.getBoundingClientRect();if(r.width>=W.innerWidth*0.9&&r.height>=W.innerHeight*0.85)return el;el=el.parentElement}return null}
function restoreCanvasRoot(root){if(!root)return;if(root.__wCanvasStyled){root.style.background=root.__origBg||"";root.style.backgroundColor=root.__origBgColor||"";root.__wCanvasStyled=false}$$( "*",root).forEach(function(n){if(n.__wBgCleared){n.style.background=n.__origBg||"";n.style.backgroundImage=n.__origBgImg||"";n.__wBgCleared=false}})}
function getLiveBeatEnergy(){var a=state.activeAudio;if(!a||a.paused)return 0;if(beatAnalyser&&beatBins)try{beatAnalyser.getByteFrequencyData(beatBins);var s=0;for(var i=0;i<6;i++)s+=beatBins[i];var avg=s/1530;if(avg>0.01)return Math.pow(avg,1.3)}catch(e){}var t=a.currentTime*(a.playbackRate||1),bp=(t*2.33)%1;return Math.min(1,Math.pow(Math.max(0,1-bp*2.4),2.1)*0.75+0.28+0.16*Math.sin(t*1.4))}
function tickCanvasAnimation(){var root=findNowPlayingRoot();if(!root||state.canvasMode==="off"){if(canvasLayer.parentElement)canvasLayer.remove();if(activeCanvasRoot){restoreCanvasRoot(activeCanvasRoot);activeCanvasRoot=null}return requestAnimationFrame(tickCanvasAnimation)}if(activeCanvasRoot&&activeCanvasRoot!==root)restoreCanvasRoot(activeCanvasRoot);activeCanvasRoot=root;if(!root.__wCanvasStyled){root.__origBg=root.style.background;root.__origBgColor=root.style.backgroundColor;root.__wCanvasStyled=true}root.style.setProperty("background","#09090b","important");root.style.setProperty("background-color","#09090b","important");root.style.setProperty("background-image","none","important");if(W.getComputedStyle(root).position==="static")root.style.position="relative";root.style.isolation="isolate";if(canvasLayer.parentElement!==root)root.insertBefore(canvasLayer,root.firstChild);$$("div",root).forEach(function(div){if(div===canvasLayer||canvasLayer.contains(div))return;var r=div.getBoundingClientRect();if(r.width>=W.innerWidth*0.85&&r.height>=W.innerHeight*0.65){if(!div.__wBgCleared){div.__origBg=div.style.background;div.__origBgImg=div.style.backgroundImage;div.__wBgCleared=true}div.style.setProperty("background","transparent","important");div.style.setProperty("background-image","none","important")}});Array.from(root.children).forEach(function(ch){if(ch===canvasLayer)return;if(W.getComputedStyle(ch).position==="static")ch.style.position="relative";if(!ch.style.zIndex||Number(ch.style.zIndex)<1)ch.style.zIndex="1"});var ci=$("#wcanvas-cover-img",canvasLayer),db=$("#wcanvas-dark-bg",canvasLayer);if(state.canvasMode==="dark"){ci.style.display="none";db.style.display="block";db.innerHTML=""}else{db.style.display="none";ci.style.display="block";var cur=getCurrentTrack();if(cur.art&&cur.art!==lastCanvasArt){lastCanvasArt=cur.art;ci.src=cur.art}ci.style.setProperty("opacity","0.88","important");ci.style.transform="scale(1.15)";ci.style.filter="blur(22px) saturate(1.45) brightness(0.8)";var ov=ci.parentElement&&ci.parentElement.lastElementChild;if(ov&&ov!==ci&&ov!==db)ov.style.background="linear-gradient(180deg,rgba(9,9,11,0.25) 0%,rgba(9,9,11,0.42) 55%,rgba(9,9,11,0.86) 100%)"}setTimeout(tickCanvasAnimation,200)}
requestAnimationFrame(tickCanvasAnimation);

function autoScrollLyrics(cur,dur){if(!dur||dur<=0)return;var pct=cur/dur;$$("div").forEach(function(b){if(b.closest&&b.closest("#w-vid-modal"))return;var s=W.getComputedStyle(b);if((s.overflowY==="auto"||s.overflowY==="scroll")&&b.scrollHeight>b.clientHeight+120&&b.clientHeight>220){var t=b.innerText||"";if(t.split("\n").length>8&&t.indexOf("Good evening")===-1){var tg=(b.scrollHeight-b.clientHeight)*pct;if(Math.abs(b.scrollTop-tg)>25)b.scrollTo({top:tg,behavior:"smooth"})}}})}

var FILTERS=[["GB&GR","Goodbye"],["DRFL","Death Race"],["JW3","Outsiders"],["Nick Mira","Nick Mira"],["Maxlord","Maxlord"],["Studio Session","Session"],["OG File","OG"]];
function injectSearchChips(){var inp=$("input[type='search'],input[placeholder*='Search'],input[placeholder*='song'],input[placeholder*='vault']");if(inp&&!$("#wrldify-smart-filters")){var bar=mk("div","display:flex;gap:8px;overflow-x:auto;padding:10px 0 4px;scrollbar-width:none;");bar.id="wrldify-smart-filters";FILTERS.forEach(function(f){var c=mk("button","flex-shrink:0;"+PILL,f[0]);c.onclick=function(){Object.getOwnPropertyDescriptor(W.HTMLInputElement.prototype,"value").set.call(inp,f[1]);inp.dispatchEvent(new Event("input",{bubbles:true}));inp.focus()};bar.appendChild(c)});if(inp.parentElement)inp.parentElement.insertAdjacentElement("afterend",bar)}}

var legacyGetApp=null;function hideFloatingGetApp(){$$("button,a").forEach(function(el){if(el.id==="wrldify-lib-getapp-pill"||el.id==="ws-getapp")return;if((el.textContent||"").trim()==="Get App"){var r=el.getBoundingClientRect(),st=W.getComputedStyle(el);if(st.position==="fixed"||r.bottom>W.innerHeight-160){legacyGetApp=el;el.style.setProperty("display","none","important")}}})}
function triggerGetApp(){if(legacyGetApp){legacyGetApp.style.display="inline-flex";legacyGetApp.click();setTimeout(function(){if(legacyGetApp)legacyGetApp.style.setProperty("display","none","important")},60);return}W.open("https://github.com/trickzzclipzz/Wrldify/releases/latest","_blank")}

function getCurrentTrack(){var title="Unknown Track",artist="Juice WRLD",art="/wrldify-logo.jpg",np=findNowPlayingRoot();if(np){var bi=$$("img",np).find(function(i){if(i.id==="wcanvas-cover-img")return false;var r=i.getBoundingClientRect();return r.width>=140&&r.height>=140&&i.src});if(bi){art=bi.src;var ib=bi.getBoundingClientRect().bottom,mt=$$("h1,h2,h3,p,span,div",np).filter(function(el){if(el.children.length>0)return false;var r=el.getBoundingClientRect(),t=(el.textContent||"").trim();return r.width>0&&r.top>=ib-5&&r.top<=ib+140&&t.length>1&&!/^\d+:\d{2}$/.test(t)&&t!=="Lyrics"&&t!=="Queue"});if(mt[0])title=(mt[0].textContent||"").trim();if(mt[1])artist=(mt[1].textContent||"").trim();return{title:title,artist:artist,art:art,url:state.currentUrl}}}var mi=$$("img").find(function(i){if(i.id==="wcanvas-cover-img")return false;var r=i.getBoundingClientRect();return r.top>W.innerHeight-155&&r.bottom<W.innerHeight-40&&r.width>=30&&r.width<=68&&i.src});if(mi){art=mi.src;var mr=mi.getBoundingClientRect(),mt2=$$("p,span,div").filter(function(el){if(el.children.length>0)return false;var r=el.getBoundingClientRect(),t=(el.textContent||"").trim();return r.width>0&&Math.abs(r.top-mr.top)<42&&r.left>=mr.right-4&&t.length>1});if(mt2[0])title=(mt2[0].textContent||"").trim();if(mt2[1])artist=(mt2[1].textContent||"").trim();return{title:title,artist:artist,art:art,url:state.currentUrl}}var nodes=$$("p,span,h1,h2,h3,div");for(var i=nodes.length-1;i>=0;i--){var el=nodes[i],tx=(el.textContent||"").trim();if(el.children.length===0&&(tx==="Juice WRLD"||tx==="JuiceTheKidd"||tx==="Jarad Higgins")&&el.previousElementSibling&&(el.previousElementSibling.textContent||"").trim().length>1){title=(el.previousElementSibling.textContent||"").trim();artist=tx;break}}var ba=0;$$("img").forEach(function(i){if(i.id==="wcanvas-cover-img")return;var r=i.getBoundingClientRect();if(r.width*r.height>ba&&i.src&&i.src.indexOf("wrldify-logo")===-1){ba=r.width*r.height;art=i.src}});return{title:title,artist:artist,art:art,url:state.currentUrl}}

function findAlbumContext(){var ign=["good evening","search","your library","library","your saved music","wrldify","downloaded & playlists","browse all"],hs=$$("h1,h2").filter(function(h){var r=h.getBoundingClientRect(),t=(h.textContent||"").trim();return r.width>0&&r.top>=30&&r.top<380&&t.length>1&&ign.indexOf(t.toLowerCase())===-1});if(!hs.length)return null;var hEl=hs[0],aTitle=(hEl.textContent||"").trim(),rows=[],seen={};$$("div,li,button").forEach(function(el){var r=el.getBoundingClientRect();if(r.top<140||r.bottom>W.innerHeight-55||r.height<36||r.height>88||r.width<W.innerWidth*0.65)return;var ls=(el.innerText||"").split("\n").map(function(s){return s.trim()}).filter(Boolean);if(ls.length>=2&&ls.length<=5){var c=ls[0];if(/^\d+$/.test(c)&&ls[1])c=ls[1];if(c&&c.length>1&&c!==aTitle&&!/^Juice/i.test(c)&&!/^\d+:\d{2}$/.test(c)&&!seen[c]&&ls.some(function(l){return/Juice/i.test(l)||/^\d+:\d{2}$/.test(l)})){seen[c]=true;rows.push({title:c,el:el})}}});if(rows.length<2)return null;var topImg=$$("img").find(function(i){var r=i.getBoundingClientRect();return r.top>=20&&r.top<320&&r.width>=80&&i.src&&i.src.indexOf("wrldify-logo")===-1}),playBtn=$$("button").find(function(b){var r=b.getBoundingClientRect();return r.top>=150&&r.top<460&&r.width>=40&&r.width<=68&&Math.abs(r.width-r.height)<10});return{albumTitle:aTitle,art:topImg?topImg.src:"/wrldify-logo.jpg",rows:rows,playBtn:playBtn,headerEl:hEl}}

var batchBar=mk("div","display:none;position:fixed;bottom:82px;left:12px;right:12px;max-width:476px;margin:0 auto;z-index:1750000;background:#181818;border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:12px 14px;color:#fff;box-shadow:0 12px 32px rgba(0,0,0,0.85);font-family:inherit;",'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;"><div style="min-width:0;flex:1;padding-right:10px;"><div id="wbatch-title" style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Downloading...</div><div id="wbatch-sub" style="font-size:11px;color:#b3b3b3;margin-top:2px;">Preparing...</div></div><button id="wbatch-cancel" style="background:rgba(255,255,255,0.1);border:none;color:#fff;font-size:11px;font-weight:600;padding:5px 10px;border-radius:9999px;cursor:pointer;">Cancel</button></div><div style="width:100%;height:4px;background:rgba(255,255,255,0.12);border-radius:9999px;overflow:hidden;"><div id="wbatch-fill" style="width:0%;height:100%;background:#1ed760;transition:width 0.25s;"></div></div>');
D.body.appendChild(batchBar);$("#wbatch-cancel",batchBar).onclick=function(){state.batchCancelled=true;batchBar.style.display="none";showToast("Download cancelled")};

async function resolveTrackUrl(row){var k=row.title.toLowerCase();if(trackIndex[k]&&trackIndex[k].url)return trackIndex[k].url;state.captureMode=true;state.capturedUrl="";try{row.el.click()}catch(e){}for(var w=0;w<22;w++){await new Promise(function(r){setTimeout(r,100)});if(state.capturedUrl)break}state.captureMode=false;if(state.capturedUrl){recordTrackMeta(row.title,state.capturedUrl,"","");saveTrackIndex()}return state.capturedUrl}
async function downloadAlbumBatch(ctx){if(state.batchDownloading)return showToast("Already downloading an album");state.batchDownloading=true;state.batchCancelled=false;var wp=state.activeAudio&&!state.activeAudio.paused,ps=state.activeAudio?state.activeAudio.src:"",pt=state.activeAudio?state.activeAudio.currentTime:0,tot=ctx.rows.length,done=0,savedC=0;batchBar.style.display="block";$("#wbatch-title",batchBar).textContent="Downloading "+ctx.albumTitle;$("#wbatch-sub",batchBar).textContent="0 of "+tot+" tracks";$("#wbatch-fill",batchBar).style.width="2%";var ex=await getOfflineTracks(),exM={};ex.forEach(function(x){exM[x.title]=x});for(var i=0;i<tot;i++){if(state.batchCancelled)break;var row=ctx.rows[i];$("#wbatch-sub",batchBar).textContent=(i+1)+" of "+tot+" • "+row.title;if(exM[row.title]){if(!exM[row.title].album){var db=await dbP;if(db){exM[row.title].album=ctx.albumTitle;db.transaction(STORE,"readwrite").objectStore(STORE).put(exM[row.title])}}savedC++}else{var u=await resolveTrackUrl(row);if(u&&await saveTrackOffline(row.title,u,ctx.art,ctx.albumTitle))savedC++}done++;$("#wbatch-fill",batchBar).style.width=Math.round((done/tot)*100)+"%"}if(state.activeAudio&&ps&&state.activeAudio.src!==ps){state.activeAudio.src=ps;state.activeAudio.currentTime=pt;state.activeAudio.muted=false;state.activeAudio.volume=1;if(wp)state.activeAudio.play().catch(function(){})}state.batchDownloading=false;batchBar.style.display="none";if(!state.batchCancelled)showToast("Downloaded "+savedC+"/"+tot+" tracks from "+ctx.albumTitle)}

function showToast(msg){var t=$("#wrldify-pro-toast");if(!t){t=mk("div","position:fixed;bottom:96px;left:50%;transform:translateX(-50%);z-index:2000000;background:#fff;color:#000;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.6);transition:opacity 0.2s;pointer-events:none;font-family:inherit;white-space:nowrap;max-width:90vw;overflow:hidden;text-overflow:ellipsis;");t.id="wrldify-pro-toast";D.body.appendChild(t)}t.textContent=msg;t.style.opacity="1";clearTimeout(t.__timer);t.__timer=setTimeout(function(){t.style.opacity="0"},2400)}

D.head.appendChild(mk("style","",".ws-row{display:flex;align-items:center;gap:14px;width:100%;padding:12px 2px;background:transparent;border:none;color:#fff;font-size:14px;font-weight:500;cursor:pointer;font-family:inherit}.ws-row:active{opacity:0.65}"));
var sheet=mk("div","display:none;position:fixed;inset:0;z-index:1800000;background:rgba(0,0,0,0.65);align-items:flex-end;justify-content:center;font-family:inherit;",'<div style="background:#181818;border-radius:16px 16px 0 0;padding:10px 20px 30px;width:100%;max-width:500px;color:#fff;box-shadow:0 -12px 40px rgba(0,0,0,0.8);max-height:86vh;overflow-y:auto;"><div style="width:36px;height:4px;border-radius:9999px;background:rgba(255,255,255,0.22);margin:0 auto 14px;"></div><div style="display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);margin-bottom:4px;"><img id="ws-art" src="/wrldify-logo.jpg" style="width:46px;height:46px;border-radius:4px;object-fit:cover;" /><div style="min-width:0;flex:1;"><div id="ws-title" style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Track</div><div id="ws-artist" style="font-size:12px;color:#b3b3b3;margin-top:2px;">Juice WRLD</div></div></div><button id="ws-download" class="ws-row"><span id="ws-dl-label" style="flex:1;text-align:left;">Download song</span></button><button id="ws-download-album" class="ws-row" style="display:none;"><span id="ws-dl-album-label" style="flex:1;text-align:left;">Download album</span></button><button id="ws-queue-add" class="ws-row"><span style="flex:1;text-align:left;">Add to queue</span><span id="ws-queue-count" style="font-size:12px;color:#b3b3b3;"></span></button><button id="ws-playlist" class="ws-row"><span style="flex:1;text-align:left;">Add to playlist</span></button><button id="ws-lyric-card" class="ws-row"><span style="flex:1;text-align:left;">Share lyric card</span></button><button id="ws-canvas" class="ws-row"><span style="flex:1;text-align:left;">Canvas backdrop</span><span id="ws-canvas-val" style="font-size:12px;color:#1ed760;">Cover Art</span></button><div id="ws-canvas-chips" style="display:flex;gap:6px;flex-wrap:wrap;padding:0 2px 8px;"></div><button id="ws-speed" class="ws-row"><span style="flex:1;text-align:left;">Audio mode</span><span id="ws-speed-val" style="font-size:12px;color:#b3b3b3;">Normal</span></button><div id="ws-mode-chips" style="display:flex;gap:6px;flex-wrap:wrap;padding:0 2px 8px;"></div><button id="ws-sleep" class="ws-row"><span style="flex:1;text-align:left;">Sleep timer</span><span id="ws-sleep-val" style="font-size:12px;color:#b3b3b3;">Off</span></button><button id="ws-xfade" class="ws-row"><span style="flex:1;text-align:left;">Crossfade</span><span id="ws-xfade-val" style="font-size:12px;color:#1ed760;">On</span></button><button id="ws-library-view" class="ws-row"><span style="flex:1;text-align:left;">Downloads, queue &amp; playlists</span></button><button id="ws-stats-view" class="ws-row"><span style="flex:1;text-align:left;">Listening stats</span></button><button id="ws-getapp" class="ws-row"><span style="flex:1;text-align:left;">Get App</span></button></div>');
sheet.id="wrldify-track-sheet";D.body.appendChild(sheet);

async function openTrackSheet(){var cur=getCurrentTrack(),ht=cur.title&&cur.title!=="Unknown Track";$("#ws-title",sheet).textContent=ht?cur.title:"Playback & Offline Settings";$("#ws-artist",sheet).textContent=cur.artist||"Juice WRLD";$("#ws-art",sheet).src=cur.art;["#ws-download","#ws-queue-add","#ws-playlist","#ws-lyric-card"].forEach(function(id){$(id,sheet).style.display=ht?"flex":"none"});var saved=await getOfflineTracks(),isS=saved.some(function(s){return s.title===cur.title}),dl=$("#ws-dl-label",sheet);dl.textContent=isS?"Downloaded":"Download song";dl.style.color=isS?"#1ed760":"#fff";$("#ws-queue-count",sheet).textContent=state.queue.length?state.queue.length+" in queue":"";var aCtx=findAlbumContext(),da=$("#ws-download-album",sheet);if(aCtx){da.style.display="flex";$("#ws-dl-album-label",sheet).textContent="Download "+aCtx.albumTitle+" ("+aCtx.rows.length+" songs)";da.onclick=function(){sheet.style.display="none";downloadAlbumBatch(aCtx)}}else da.style.display="none";var cv=$("#ws-canvas-val",sheet);cv.textContent=CANVAS_MODES[state.canvasMode]||"Cover Art";cv.style.color=state.canvasMode!=="off"?"#1ed760":"#b3b3b3";var cc=$("#ws-canvas-chips",sheet);cc.innerHTML="";CANVAS_KEYS.forEach(function(k){var on=state.canvasMode===k,b=mk("button","border:none;border-radius:9999px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;"+(on?"background:#1ed760;color:#000;":"background:rgba(255,255,255,0.08);color:#fff;"),CANVAS_MODES[k]);b.onclick=function(){state.canvasMode=k;localStorage.setItem("wrldify_canvas_mode",k);openTrackSheet();showToast("Canvas: "+CANVAS_MODES[k])};cc.appendChild(b)});var cfg=AUDIO_MODES[state.audioMode]||AUDIO_MODES.normal,sv=$("#ws-speed-val",sheet);sv.textContent=state.audioMode==="normal"?"Normal":cfg.label+" ("+cfg.rate+"x)";sv.style.color=state.audioMode!=="normal"?"#1ed760":"#b3b3b3";var mc=$("#ws-mode-chips",sheet);mc.innerHTML="";AUDIO_KEYS.forEach(function(k){var m=AUDIO_MODES[k],on=state.audioMode===k,b=mk("button","border:none;border-radius:9999px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;"+(on?"background:#1ed760;color:#000;":"background:rgba(255,255,255,0.08);color:#fff;"),m.label);b.onclick=function(){state.audioMode=k;applyAudioEffects(state.activeAudio);openTrackSheet();showToast("Audio mode: "+m.label+" ("+m.rate+"x)")};mc.appendChild(b)});var sl=$("#ws-sleep-val",sheet);if(state.sleepEnd>Date.now()){sl.textContent=Math.ceil((state.sleepEnd-Date.now())/60000)+"m";sl.style.color="#1ed760"}else{sl.textContent="Off";sl.style.color="#b3b3b3"}var xf=$("#ws-xfade-val",sheet);xf.textContent=state.crossfade?"On":"Off";xf.style.color=state.crossfade?"#1ed760":"#b3b3b3";sheet.style.display="flex"}

sheet.onclick=function(e){if(e.target===sheet)sheet.style.display="none"};
$("#ws-getapp",sheet).onclick=function(){sheet.style.display="none";triggerGetApp()};
$("#ws-canvas",sheet).onclick=function(){state.canvasMode=CANVAS_KEYS[(CANVAS_KEYS.indexOf(state.canvasMode)+1)%3];localStorage.setItem("wrldify_canvas_mode",state.canvasMode);openTrackSheet();showToast("Canvas: "+CANVAS_MODES[state.canvasMode])};
$("#ws-download",sheet).onclick=async function(){var cur=getCurrentTrack();if(!cur.url)return showToast("Play track first to download");$("#ws-dl-label",sheet).textContent="Downloading...";var ok=await saveTrackOffline(cur.title,cur.url,cur.art,"");sheet.style.display="none";showToast(ok?"Downloaded to Library":"Stream cannot be cached offline")};
$("#ws-queue-add",sheet).onclick=function(){var cur=getCurrentTrack();state.queue.push({title:cur.title,art:cur.art,url:cur.url});sheet.style.display="none";showToast("Added to queue ("+state.queue.length+" up next)")};
$("#ws-playlist",sheet).onclick=function(){var cur=getCurrentTrack(),ex=Object.keys(state.playlists),pn=prompt("Add to playlist"+(ex.length?" ("+ex.join(", ")+")":"")+":",ex[0]||"Liked Leaks");if(!pn)return;if(!state.playlists[pn])state.playlists[pn]=[];if(!state.playlists[pn].some(function(t){return t.title===cur.title})){state.playlists[pn].push({title:cur.title,url:cur.url});savePlaylists()}sheet.style.display="none";showToast("Added to "+pn)};
$("#ws-speed",sheet).onclick=function(){state.audioMode=AUDIO_KEYS[(AUDIO_KEYS.indexOf(state.audioMode)+1)%AUDIO_KEYS.length];var c=AUDIO_MODES[state.audioMode];applyAudioEffects(state.activeAudio);openTrackSheet();showToast("Audio mode: "+c.label+" ("+c.rate+"x)")};
var sleepSteps=[0,15,30,60],sleepIdx=0;$("#ws-sleep",sheet).onclick=function(){sleepIdx=(sleepIdx+1)%4;var m=sleepSteps[sleepIdx];state.sleepEnd=m>0?Date.now()+m*60000:0;if(!m&&state.activeAudio)state.activeAudio.volume=1;openTrackSheet();showToast(m>0?"Sleep timer: "+m+" min":"Sleep timer off")};
$("#ws-xfade",sheet).onclick=function(){state.crossfade=!state.crossfade;openTrackSheet()};

var THEMES=[["Carbon","#18181b","#09090b","#a1a1aa"],["Midnight","#581c87","#1e1b4b","#e9d5ff"],["Cobalt","#1d4ed8","#0f172a","#bfdbfe"],["Ember","#c2410c","#1c1917","#fed7aa"]],aTheme=0;
var cardModal=mk("div","display:none;position:fixed;inset:0;z-index:1950000;background:rgba(0,0,0,0.88);align-items:center;justify-content:center;padding:16px;font-family:inherit;",'<div style="background:#181818;border-radius:16px;padding:18px;width:100%;max-width:400px;color:#fff;"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;"><span style="font-size:16px;font-weight:700;">Share Lyric Card</span><button id="wcard-close" style="background:transparent;border:none;color:#b3b3b3;font-size:18px;cursor:pointer;">✕</button></div><canvas id="wcard-canvas" width="900" height="900" style="width:100%;border-radius:12px;display:block;margin-bottom:12px;"></canvas><textarea id="wcard-text" rows="3" placeholder="Type up to 4 lyric lines..." style="width:100%;box-sizing:border-box;background:#242424;border:1px solid rgba(255,255,255,0.12);border-radius:8px;padding:10px;color:#fff;font-size:13px;font-family:inherit;resize:none;margin-bottom:10px;"></textarea><div id="wcard-themes" style="display:flex;gap:6px;margin-bottom:12px;"></div><button id="wcard-save" style="width:100%;background:#1ed760;color:#000;border:none;border-radius:9999px;padding:11px;font-size:14px;font-weight:700;cursor:pointer;">Save image</button></div>');
D.body.appendChild(cardModal);
function drawLyricCard(){var cv=$("#wcard-canvas",cardModal),ctx=cv.getContext("2d"),th=THEMES[aTheme],cur=getCurrentTrack(),txt=($("#wcard-text",cardModal).value||"").trim()||"Turn a negative into a positive.",g=ctx.createLinearGradient(0,0,900,900);g.addColorStop(0,th[1]);g.addColorStop(1,th[2]);ctx.fillStyle=g;ctx.fillRect(0,0,900,900);ctx.fillStyle="#fff";ctx.font="bold 34px system-ui,sans-serif";ctx.fillText(cur.title.slice(0,32),70,115);ctx.fillStyle=th[3];ctx.font="500 26px system-ui,sans-serif";ctx.fillText(cur.artist||"Juice WRLD",70,155);ctx.fillStyle="#fff";ctx.font="bold 48px system-ui,sans-serif";var y=290;txt.split("\n").slice(0,5).forEach(function(ln){var c="";ln.split(" ").forEach(function(w){var t=c?c+" "+w:w;if(ctx.measureText(t).width>760){ctx.fillText(c,70,y);y+=64;c=w}else c=t});if(c&&y<740){ctx.fillText(c,70,y);y+=68}});ctx.fillStyle=th[3];ctx.font="bold 24px system-ui,sans-serif";ctx.fillText("Wrldify",70,830)}
$("#ws-lyric-card",sheet).onclick=function(){sheet.style.display="none";var tw=$("#wcard-themes",cardModal);tw.innerHTML="";THEMES.forEach(function(t,i){var b=mk("button","flex:1;padding:7px 4px;border-radius:8px;border:none;font-size:11px;font-weight:600;cursor:pointer;background:"+t[1]+";color:#fff;",t[0]);b.onclick=function(){aTheme=i;drawLyricCard()};tw.appendChild(b)});cardModal.style.display="flex";drawLyricCard()};
$("#wcard-text",cardModal).oninput=drawLyricCard;$("#wcard-close",cardModal).onclick=function(){cardModal.style.display="none"};$("#wcard-save",cardModal).onclick=function(){var a=D.createElement("a");a.download="wrldify-lyric-card.png";a.href=$("#wcard-canvas",cardModal).toDataURL("image/png");a.click();showToast("Lyric card saved")};

var libModal=mk("div","display:none;position:fixed;inset:0;z-index:1900000;background:#121212;color:#fff;flex-direction:column;padding:20px 18px 90px;overflow-y:auto;font-family:inherit;",'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;"><div style="display:flex;align-items:center;gap:12px;"><button id="wlib-back" style="background:transparent;border:none;color:#fff;font-size:20px;cursor:pointer;padding:4px;">←</button><h2 style="font-size:20px;font-weight:700;margin:0;">Downloads &amp; Queue</h2></div><button id="wlib-import" style="'+PILL+'">Import code</button></div><div id="wlib-queue-wrap" style="display:none;margin-bottom:22px;"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;"><span style="font-size:13px;font-weight:700;color:#b3b3b3;">Up Next Queue</span><button id="wlib-clear-q" style="background:transparent;border:none;color:#1ed760;font-size:12px;font-weight:600;cursor:pointer;">Clear</button></div><div id="wlib-queue" style="display:flex;flex-direction:column;gap:6px;"></div></div><div id="wlib-albums-wrap" style="display:none;margin-bottom:22px;"><div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Downloaded Albums</div><div id="wlib-albums" style="display:flex;flex-direction:column;gap:10px;"></div></div><div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Offline Songs</div><div id="wlib-offline" style="display:flex;flex-direction:column;gap:8px;margin-bottom:24px;"></div><div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Custom Playlists</div><div id="wlib-playlists" style="display:flex;flex-direction:column;gap:8px;"></div>');
D.body.appendChild(libModal);
function playOfflineItem(item,keep){if(!keep){state.offlineQueue=[];state.offlineQueueIdx=0}var u=URL.createObjectURL(item.blob);if(state.activeAudio){state.activeAudio.src=u;state.activeAudio.play()}else new Audio(u).play();showToast("Playing offline: "+item.title)}
async function openLibraryView(){sheet.style.display="none";libModal.style.display="flex";var qw=$("#wlib-queue-wrap",libModal),qb=$("#wlib-queue",libModal);if(state.queue.length>0){qw.style.display="block";qb.innerHTML="";state.queue.forEach(function(q,i){var r=mk("div","display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.05);padding:8px 12px;border-radius:8px;",'<span style="font-size:13px;font-weight:600;">'+(i+1)+". "+q.title+"</span>"),rm=mk("button","background:transparent;border:none;color:#b3b3b3;cursor:pointer;","✕");rm.onclick=function(){state.queue.splice(i,1);openLibraryView()};r.appendChild(rm);qb.appendChild(r)})}else qw.style.display="none";var saved=await getOfflineTracks(),ag={};saved.forEach(function(x){if(x.album)(ag[x.album]=ag[x.album]||[]).push(x)});var aw=$("#wlib-albums-wrap",libModal),ab=$("#wlib-albums",libModal),an=Object.keys(ag);if(an.length>0){aw.style.display="block";ab.innerHTML="";an.forEach(function(alb){var tr=ag[alb],row=mk("div","display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.05);padding:10px 12px;border-radius:10px;",'<div style="display:flex;align-items:center;gap:12px;min-width:0;"><img src="'+(tr[0].art||"/wrldify-logo.jpg")+'" style="width:48px;height:48px;border-radius:6px;object-fit:cover;" /><div style="min-width:0;"><div style="font-size:15px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+alb+'</div><div style="font-size:12px;color:#1ed760;margin-top:2px;">↓ '+tr.length+" songs downloaded</div></div></div>"),bs=mk("div","display:flex;gap:10px;align-items:center;"),pb=mk("button","background:#1ed760;color:#000;border:none;width:34px;height:34px;border-radius:9999px;font-size:13px;font-weight:700;cursor:pointer;","▶"),db=mk("button","background:transparent;border:none;color:#b3b3b3;font-size:15px;cursor:pointer;","✕");pb.onclick=function(){state.offlineQueue=tr;state.offlineQueueIdx=0;playOfflineItem(tr[0],true);libModal.style.display="none"};db.onclick=async function(){await deleteOfflineAlbum(alb);openLibraryView()};bs.append(pb,db);row.appendChild(bs);ab.appendChild(row)})}else aw.style.display="none";var ob=$("#wlib-offline",libModal);ob.innerHTML=saved.length?"":'<div style="font-size:13px;color:#71717a;">No downloaded songs yet.</div>';saved.forEach(function(it){var row=mk("div","display:flex;align-items:center;justify-content:space-between;padding:8px 0;",'<div style="display:flex;align-items:center;gap:12px;min-width:0;"><img src="'+it.art+'" style="width:44px;height:44px;border-radius:4px;object-fit:cover;" /><div style="min-width:0;"><div style="font-size:14px;font-weight:600;color:#1ed760;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+it.title+'</div><div style="font-size:12px;color:#b3b3b3;">↓ Downloaded'+(it.album?" • "+it.album:"")+"</div></div></div>"),bs=mk("div","display:flex;gap:10px;align-items:center;"),pb=mk("button","background:#1ed760;color:#000;border:none;width:32px;height:32px;border-radius:9999px;font-size:12px;font-weight:700;cursor:pointer;","▶"),db=mk("button","background:transparent;border:none;color:#b3b3b3;font-size:15px;cursor:pointer;","✕");pb.onclick=function(){playOfflineItem(it,false);libModal.style.display="none"};db.onclick=async function(){await deleteOfflineTrack(it.title);openLibraryView()};bs.append(pb,db);row.appendChild(bs);ob.appendChild(row)});var pb2=$("#wlib-playlists",libModal),nms=Object.keys(state.playlists);pb2.innerHTML=nms.length?"":'<div style="font-size:13px;color:#71717a;">No custom playlists yet.</div>';nms.forEach(function(nm){var tr=state.playlists[nm]||[],row=mk("div","display:flex;align-items:center;justify-content:space-between;padding:8px 0;",'<div><div style="font-size:14px;font-weight:600;">'+nm+'</div><div style="font-size:12px;color:#b3b3b3;">Playlist • '+tr.length+" songs</div></div>"),sb=mk("button",PILL,"Share");sb.onclick=function(){navigator.clipboard&&navigator.clipboard.writeText("wrldify://"+btoa(unescape(encodeURIComponent(JSON.stringify({name:nm,tracks:tr})))));showToast("Share code copied")};row.appendChild(sb);pb2.appendChild(row)})}
$("#wlib-clear-q",libModal).onclick=function(){state.queue=[];openLibraryView()};$("#ws-library-view",sheet).onclick=openLibraryView;$("#wlib-back",libModal).onclick=function(){libModal.style.display="none"};$("#wlib-import",libModal).onclick=function(){var raw=prompt("Paste wrldify:// share code:");if(!raw||raw.indexOf("wrldify://")!==0)return;try{var p=JSON.parse(decodeURIComponent(escape(atob(raw.replace("wrldify://","")))));if(p&&p.name&&Array.isArray(p.tracks)){state.playlists[p.name]=p.tracks;savePlaylists();openLibraryView();showToast("Imported "+p.name)}}catch(e){showToast("Invalid code")}};

var statsModal=mk("div","display:none;position:fixed;inset:0;z-index:1900000;background:#121212;color:#fff;flex-direction:column;padding:20px 18px 90px;overflow-y:auto;font-family:inherit;",'<div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;"><button id="wstats-back" style="background:transparent;border:none;color:#fff;font-size:20px;cursor:pointer;padding:4px;">←</button><h2 style="font-size:20px;font-weight:700;margin:0;">Listening Stats</h2></div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:22px;"><div style="background:rgba(255,255,255,0.06);padding:12px;border-radius:10px;"><div id="wst-mins" style="font-size:20px;font-weight:700;color:#1ed760;">0</div><div style="font-size:11px;color:#b3b3b3;margin-top:2px;">Minutes</div></div><div style="background:rgba(255,255,255,0.06);padding:12px;border-radius:10px;"><div id="wst-plays" style="font-size:20px;font-weight:700;">0</div><div style="font-size:11px;color:#b3b3b3;margin-top:2px;">Streams</div></div><div style="background:rgba(255,255,255,0.06);padding:12px;border-radius:10px;"><div id="wst-unique" style="font-size:20px;font-weight:700;">0</div><div style="font-size:11px;color:#b3b3b3;margin-top:2px;">Songs</div></div></div><div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Top Tracks</div><div id="wst-top" style="display:flex;flex-direction:column;gap:8px;margin-bottom:24px;"></div><div style="font-size:13px;font-weight:700;color:#b3b3b3;margin-bottom:10px;">Recently Played</div><div id="wst-recent" style="display:flex;flex-direction:column;gap:8px;"></div>');
D.body.appendChild(statsModal);
function openStatsView(){sheet.style.display="none";statsModal.style.display="flex";var tk=Object.keys(stats.tracks||{});$("#wst-mins",statsModal).textContent=Math.floor((stats.totalSec||0)/60);$("#wst-plays",statsModal).textContent=stats.totalPlays||0;$("#wst-unique",statsModal).textContent=tk.length;var tb=$("#wst-top",statsModal),so=tk.map(function(k){return{title:k,count:stats.tracks[k].count,art:stats.tracks[k].art,url:stats.tracks[k].url}}).sort(function(a,b){return b.count-a.count}).slice(0,8);tb.innerHTML=so.length?"":'<div style="font-size:13px;color:#71717a;">Play a few songs first.</div>';so.forEach(function(it,i){var r=mk("div","display:flex;align-items:center;justify-content:space-between;padding:6px 0;cursor:pointer;",'<div style="display:flex;align-items:center;gap:12px;min-width:0;"><span style="width:18px;font-size:13px;font-weight:700;color:#b3b3b3;">'+(i+1)+'</span><img src="'+(it.art||"/wrldify-logo.jpg")+'" style="width:40px;height:40px;border-radius:4px;object-fit:cover;" /><div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+it.title+'</div></div><span style="font-size:12px;color:#b3b3b3;">'+it.count+" plays</span>");r.onclick=function(){statsModal.style.display="none";playQueuedOrDirect(it)};tb.appendChild(r)});var rb=$("#wst-recent",statsModal),rc=stats.recent||[];rb.innerHTML=rc.length?"":'<div style="font-size:13px;color:#71717a;">No recent tracks yet.</div>';rc.slice(0,12).forEach(function(it){var r=mk("div","display:flex;align-items:center;gap:12px;padding:6px 0;cursor:pointer;",'<img src="'+(it.art||"/wrldify-logo.jpg")+'" style="width:40px;height:40px;border-radius:4px;object-fit:cover;" /><div style="min-width:0;"><div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+it.title+'</div><div style="font-size:12px;color:#b3b3b3;">Juice WRLD</div></div>');r.onclick=function(){statsModal.style.display="none";playQueuedOrDirect(it)};rb.appendChild(r)})}
$("#ws-stats-view",sheet).onclick=openStatsView;$("#wstats-back",statsModal).onclick=function(){statsModal.style.display="none"};

setInterval(function(){hideFloatingGetApp();injectSearchChips();var aCtx=findAlbumContext(),ab=$("#wrldify-album-dl-btn");if(aCtx){if(!ab){ab=mk("button","width:34px;height:34px;border-radius:9999px;background:rgba(255,255,255,0.08);border:1.5px solid rgba(255,255,255,0.45);color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;vertical-align:middle;margin-left:10px;flex-shrink:0;",'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="17"/><polyline points="7 12 12 17 17 12"/><line x1="6" y1="20" x2="18" y2="20"/></svg>');ab.id="wrldify-album-dl-btn";if(aCtx.playBtn&&aCtx.playBtn.parentElement)aCtx.playBtn.parentElement.insertBefore(ab,aCtx.playBtn);else aCtx.headerEl.appendChild(ab)}ab.onclick=function(e){e.stopPropagation();downloadAlbumBatch(aCtx)}}else if(ab)ab.remove();

var np=findNowPlayingRoot(),ed=$("#wrldify-np-dots");if(np){if(!ed){var hb=$$("button",np).find(function(b){var r=b.getBoundingClientRect();return r.top>300&&r.top<W.innerHeight-170&&r.left>W.innerWidth*0.65&&r.width<=54});if(hb&&hb.parentElement){var dt=mk("button","background:transparent;border:none;color:rgba(255,255,255,0.85);padding:6px;margin-right:4px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;",'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>');dt.id="wrldify-np-dots";dt.onclick=function(e){e.stopPropagation();openTrackSheet()};hb.parentElement.insertBefore(dt,hb)}}}else if(ed)ed.remove();

var lh=$$("h1,h2,p").find(function(h){var t=(h.textContent||"").trim().toLowerCase(),r=h.getBoundingClientRect();return r.width>0&&r.top<220&&(t==="your library"||t==="library"||t==="your saved music")});if(lh&&!$("#wrldify-lib-controls")){var wrap=mk("div","display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:10px 0 6px;");wrap.id="wrldify-lib-controls";var p1=mk("button",PILL,"Downloaded");p1.onclick=openLibraryView;var p2=mk("button",PILL,"Stats");p2.onclick=openStatsView;var p3=mk("button",PILL,"Get App");p3.id="wrldify-lib-getapp-pill";p3.onclick=triggerGetApp;var gr=mk("button","background:rgba(255,255,255,0.08);border:none;color:#fff;width:30px;height:30px;border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;","⚙");gr.onclick=openTrackSheet;wrap.append(p1,p2,p3,gr);lh.insertAdjacentElement("afterend",wrap)}},600)})();
/*WRLDIFY_WP_START*/
(function(){
  if(window.__wWpInit)return;window.__wWpInit=true;
  var D=document,W=window,KEY='wrldify_wp_v4',wpUrl='',wpIsVid=false,modalOpen=false,deferredInstall=null;
  var leftCollapsed=false,rightCollapsed=false,prevNonLyricsPath='/';
  var learnedLyricTimes={},activeCtxRow=null,toastTimer=null;
  var cfg={on:true,blur:4,dim:38};
  try{
    var old=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem('wrldify_wp_v3')||'{}');
    if(typeof old.on==='boolean')cfg.on=old.on;
    else if(old.scope)cfg.on=(old.scope!=='off');
    if(typeof old.blur==='number')cfg.blur=old.blur;
    if(typeof old.dim==='number')cfg.dim=old.dim;
  }catch(e){}
  function saveCfg(){try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}}

  function isTypingInField(e){
    var t=e&&e.target;
    var ae=D.activeElement;
    var nodes=[t,ae];
    for(var i=0;i<nodes.length;i++){
      var n=nodes[i];
      if(!n||!n.tagName)continue;
      var tag=n.tagName.toLowerCase();
      if(tag==='input'||tag==='textarea'||tag==='select'||n.isContentEditable)return true;
    }
    return false;
  }

  // Highest-priority capture guard so global Space/shortcut handlers never eat spaces in Search
  if(!W.__wInputSpaceGuard){
    W.__wInputSpaceGuard=true;
    W.addEventListener('keydown',function(e){
      if(!isTypingInField(e))return;
      if(e.key===' '||e.code==='Space'||e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='l'||e.key==='L'||e.key==='m'||e.key==='M'||e.key==='/'){
        e.stopPropagation();
      }
    },true);
  }

  function formatTime(sec){
    if(!isFinite(sec)||sec<0)sec=0;
    var m=Math.floor(sec/60);
    var s=Math.floor(sec%60);
    return m+':'+(s<10?'0':'')+s;
  }

  function showToast(msg){
    var el=D.getElementById('w-wp-toast');
    if(!el){
      el=D.createElement('div');
      el.id='w-wp-toast';
      D.body.appendChild(el);
    }
    el.textContent=msg;
    el.classList.add('show');
    if(toastTimer)clearTimeout(toastTimer);
    toastTimer=setTimeout(function(){el.classList.remove('show');},1900);
  }

  function isRightNpTarget(el){
    if(!el||el.nodeType!==1||W.innerWidth<768)return false;
    if(el.getAttribute&&el.getAttribute('data-w-lyrics-box')==='1')return false;
    if(el.closest&&el.closest('[data-w-lyrics-box="1"]'))return false;
    if(el.closest&&el.closest('[data-w-right-np="1"]'))return true;
    var cur=el;
    while(cur&&cur!==D.body&&cur.id!=='root'){
      if(cur.getAttribute&&cur.getAttribute('data-w-right-np')==='1')return true;
      var r=cur.getBoundingClientRect();
      if(r.left>=W.innerWidth*0.62&&r.width>=220&&r.width<=500&&r.height>=W.innerHeight*0.45&&r.top<=120){
        cur.setAttribute('data-w-right-np','1');
        return true;
      }
      cur=cur.parentElement;
    }
    return false;
  }

  if(!Element.prototype.__wScrollGuard){
    Element.prototype.__wScrollGuard=true;
    var origSIV=Element.prototype.scrollIntoView;
    if(origSIV){
      Element.prototype.scrollIntoView=function(){
        if(isRightNpTarget(this))return;
        return origSIV.apply(this,arguments);
      };
    }
    var origSTo=Element.prototype.scrollTo;
    if(origSTo){
      Element.prototype.scrollTo=function(){
        if(this.getAttribute&&this.getAttribute('data-w-lyrics-box')==='1'){
          return origSTo.apply(this,arguments);
        }
        if(isRightNpTarget(this))return;
        return origSTo.apply(this,arguments);
      };
    }
    var origSBy=Element.prototype.scrollBy;
    if(origSBy){
      Element.prototype.scrollBy=function(){
        if(this.getAttribute&&this.getAttribute('data-w-lyrics-box')==='1'){
          return origSBy.apply(this,arguments);
        }
        if(isRightNpTarget(this))return;
        return origSBy.apply(this,arguments);
      };
    }
    var stDesc=Object.getOwnPropertyDescriptor(Element.prototype,'scrollTop');
    if(stDesc&&stDesc.set&&stDesc.get){
      Object.defineProperty(Element.prototype,'scrollTop',{
        get:function(){return stDesc.get.call(this);},
        set:function(v){
          if(this.getAttribute&&this.getAttribute('data-w-lyrics-box')==='1'){
            return stDesc.set.call(this,v);
          }
          if(isRightNpTarget(this))return;
          return stDesc.set.call(this,v);
        },
        configurable:true
      });
    }
  }

  function scoreSingleNode(el){
    var cs=W.getComputedStyle(el);
    var score=0;
    var cls=(typeof el.className==='string'?el.className:'');
    if(el.getAttribute('aria-current')==='true'||el.getAttribute('data-active')==='true'||/\b(active|current|highlight)\b/i.test(cls))score+=200;
    var col=cs.color||'';
    var m=col.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)/);
    if(m){
      var r=Number(m[1]),g=Number(m[2]),b=Number(m[3]),a=(m[4]!==undefined?Number(m[4]):1);
      var lum=(0.299*r+0.587*g+0.114*b)*a;
      score+=lum;
      if(g>150&&(g-r)>45)score+=60;
    }
    var op=parseFloat(cs.opacity);
    if(!isNaN(op))score*=op;
    var fw=parseInt(cs.fontWeight,10)||400;
    if(fw>=600)score+=18;
    if(cs.transform&&cs.transform!=='none')score+=20;
    return score;
  }

  function parseLineScore(el){
    var s=scoreSingleNode(el);
    if(el.children.length===1){
      var childScore=scoreSingleNode(el.firstElementChild);
      if(childScore>s)s=childScore;
    }
    return s;
  }

  function bindLyricsPause(box){
    if(box.__wPauseBound)return;
    box.__wPauseBound=true;
    var pauseFn=function(){box.__wUserPause=Date.now()+3500;};
    box.addEventListener('touchstart',pauseFn,{passive:true});
    box.addEventListener('wheel',pauseFn,{passive:true});
    box.addEventListener('pointerdown',pauseFn,{passive:true});
  }

  function glideBoxToLine(box,line){
    if(box.__wUserPause&&Date.now()<box.__wUserPause)return;
    var boxRect=box.getBoundingClientRect();
    var lineRect=line.getBoundingClientRect();
    if(boxRect.height<=0||lineRect.height<=0)return;
    var cur=box.scrollTop;
    var lineMid=(lineRect.top-boxRect.top)+cur+(lineRect.height/2);
    var maxScroll=Math.max(0,box.scrollHeight-box.clientHeight);
    if(maxScroll<=4)return;
    var target=Math.max(0,Math.min(maxScroll,lineMid-(box.clientHeight/2)));
    if(Math.abs(target-cur)<4)return;
    if(box.__wAnimId)cancelAnimationFrame(box.__wAnimId);
    var start=cur,diff=target-start,t0=performance.now(),dur=260;
    function step(now){
      if(box.__wUserPause&&Date.now()<box.__wUserPause)return;
      var p=Math.min(1,(now-t0)/dur);
      var ease=1-Math.pow(1-p,3);
      box.scrollTop=start+diff*ease;
      if(p<1)box.__wAnimId=requestAnimationFrame(step);
    }
    box.__wAnimId=requestAnimationFrame(step);
  }

  function getActiveMusicAudio(){
    var auds=D.querySelectorAll('audio');
    for(var i=0;i<auds.length;i++){
      if(auds[i].src||auds[i].currentSrc)return auds[i];
    }
    return auds[0]||null;
  }

  function getSongKey(aud){
    if(!aud)return 'default';
    return (aud.currentSrc||aud.src||'default')+'|'+Math.round(aud.duration||0);
  }

  function parseExplicitLineTime(el){
    var nodes=[el,el.firstElementChild,el.parentElement];
    var attrs=['data-time','data-start','data-start-time','data-timestamp','data-ms','data-sec','data-seconds'];
    for(var i=0;i<nodes.length;i++){
      var n=nodes[i];
      if(!n||!n.getAttribute)continue;
      for(var a=0;a<attrs.length;a++){
        var val=n.getAttribute(attrs[a]);
        if(val!==null&&val!==''){
          var num=parseFloat(val);
          if(!isNaN(num)&&num>=0){
            if(attrs[a]==='data-ms'||num>1800)return num/1000;
            return num;
          }
        }
      }
    }
    return null;
  }

  function estimateLineSeekTime(aud,songKey,idx,total){
    var dur=(aud&&isFinite(aud.duration)&&aud.duration>0)?aud.duration:0;
    if(!dur)return null;
    var map=learnedLyricTimes[songKey]||{};
    if(typeof map[idx]==='number')return map[idx];
    var prevIdx=-1,prevTime=0,nextIdx=total,nextTime=dur*0.94;
    var keys=Object.keys(map);
    for(var i=0;i<keys.length;i++){
      var k=Number(keys[i]);
      if(isNaN(k))continue;
      if(k<idx&&k>prevIdx){prevIdx=k;prevTime=map[k];}
      if(k>idx&&k<nextIdx){nextIdx=k;nextTime=map[k];}
    }
    if(prevIdx===-1){
      prevIdx=0;
      prevTime=Math.min(5,dur*0.035);
    }
    var span=Math.max(1,nextIdx-prevIdx);
    var ratio=Math.max(0,Math.min(1,(idx-prevIdx)/span));
    var est=prevTime+(nextTime-prevTime)*ratio;
    return Math.max(0,Math.min(dur-0.4,est));
  }

  if(!W.__wLyricTapBound){
    W.__wLyricTapBound=true;
    D.addEventListener('click',function(e){
      var line=e.target&&e.target.closest?e.target.closest('[data-w-lyric-line="1"]'):null;
      if(!line)return;
      var box=line.closest('[data-w-lyrics-box="1"]');
      var aud=getActiveMusicAudio();
      if(!aud||!isFinite(aud.duration)||aud.duration<=0)return;
      var before=aud.currentTime;
      var idx=Number(line.getAttribute('data-w-lyric-idx')||0);
      var total=Math.max(1,Number(line.getAttribute('data-w-lyric-total')||1));
      var explicitSec=parseExplicitLineTime(line);
      var sKey=getSongKey(aud);
      line.classList.add('w-lyric-tapped');
      setTimeout(function(){line.classList.remove('w-lyric-tapped');},320);
      setTimeout(function(){
        if(Math.abs(aud.currentTime-before)>=0.35){
          if(box){box.__wUserPause=0;glideBoxToLine(box,line);}
          showToast('Jumped to '+formatTime(aud.currentTime));
          return;
        }
        var targetSec=(explicitSec!==null)?Math.max(0,Math.min(aud.duration-0.4,explicitSec)):estimateLineSeekTime(aud,sKey,idx,total);
        if(targetSec!==null){
          aud.currentTime=targetSec;
          if(aud.paused)aud.play().catch(function(){});
          if(!learnedLyricTimes[sKey])learnedLyricTimes[sKey]={};
          learnedLyricTimes[sKey][idx]=targetSec;
          if(box){box.__wUserPause=0;glideBoxToLine(box,line);}
          showToast('Jumped to '+formatTime(targetSec));
        }
      },45);
    },false);
  }

  function syncLyricsAutoScroll(){var _m=document.getElementById("w-vid-modal");if(_m&&_m.classList.contains("open"))return;return _origSyncLyrics.apply(this,arguments);}function _origSyncLyrics(){
    if(location.pathname.indexOf('/lyrics')===-1){
      prevNonLyricsPath=location.pathname+location.search;
    }
    var candidates=D.querySelectorAll('#root p,#root button,#root div,#root span');
    var groups=[];
    var seenParents=[];
    for(var i=0;i<candidates.length;i++){
      var el=candidates[i];
      if(el.children.length>1)continue;
      var parent=el.parentElement;
      if(!parent||seenParents.indexOf(parent)!==-1)continue;
      seenParents.push(parent);
      if(parent.closest('[data-w-sidebar="1"]'))continue;
      var pr=parent.getBoundingClientRect();
      if(pr.width<180)continue;
      var lines=[];
      var kids=parent.children;
      for(var k=0;k<kids.length;k++){
        var kid=kids[k];
        if(kid.children.length>1)continue;
        var kr=kid.getBoundingClientRect();
        if(kr.height<10||kr.width<40)continue;
        var txt=(kid.textContent||'').replace(/\s+/g,' ').trim();
        if(txt.length<2||txt.length>240)continue;
        if(/^(lyrics|show more|show less|hide|close|popular|credits|about the era|verified vault|good morning|your library|liked songs|sign in|\d+:\d+)$/i.test(txt))continue;
        lines.push(kid);
      }
      if(lines.length>=6){
        var firstR=lines[0].getBoundingClientRect();
        var lastR=lines[lines.length-1].getBoundingClientRect();
        if(lastR.top>firstR.top+80){
          groups.push({list:parent,lines:lines});
        }
      }
    }

    var aud=getActiveMusicAudio();
    var sKey=getSongKey(aud);

    for(var g=0;g<groups.length;g++){
      var list=groups[g].list;
      var lines=groups[g].lines;
      var scrollBox=null;
      var cur=list;
      while(cur&&cur!==D.body&&cur.id!=='root'){
        var cs=W.getComputedStyle(cur);
        if((cs.overflowY==='auto'||cs.overflowY==='scroll')&&cur.scrollHeight>cur.clientHeight+20&&cur.clientHeight>=120){
          scrollBox=cur;
          break;
        }
        cur=cur.parentElement;
      }
      if(!scrollBox&&location.pathname.indexOf('/lyrics')===-1){
        var card=list;
        for(var up=0;up<3&&card&&card!==D.body&&card.id!=='root';up++){
          var cr=card.getBoundingClientRect();
          if(cr.width>=200&&cr.height>250&&/\blyrics\b/i.test(card.textContent||'')){
            card.style.setProperty('max-height',W.innerWidth>=768?'260px':'240px','important');
            card.style.setProperty('overflow-y','auto','important');
            card.style.setProperty('overscroll-behavior','contain','important');
            scrollBox=card;
            break;
          }
          card=card.parentElement;
        }
      }
      if(!scrollBox)continue;
      scrollBox.setAttribute('data-w-lyrics-box','1');
      scrollBox.style.setProperty('scroll-behavior','auto','important');
      bindLyricsPause(scrollBox);

      var scores=[],bestLine=null,bestScore=-1,bestIdx=-1;
      for(var l=0;l<lines.length;l++){
        lines[l].setAttribute('data-w-lyric-line','1');
        lines[l].setAttribute('data-w-lyric-idx',String(l));
        lines[l].setAttribute('data-w-lyric-total',String(lines.length));
        if(!lines[l].title)lines[l].title='Click to jump to this line';
        var sc=parseLineScore(lines[l]);
        scores.push(sc);
        if(sc>bestScore){bestScore=sc;bestLine=lines[l];bestIdx=l;}
      }
      scores.sort(function(x,y){return x-y;});
      var median=scores[Math.floor(scores.length/2)];
      if(bestLine&&bestScore>=median+18){
        if(aud&&!aud.paused&&aud.currentTime>0&&bestIdx>=0){
          if(!learnedLyricTimes[sKey])learnedLyricTimes[sKey]={};
          learnedLyricTimes[sKey][bestIdx]=aud.currentTime;
        }
        glideBoxToLine(scrollBox,bestLine);
      }
    }
  }

  function applySidebarCollapseState(){
    var isDesk=W.innerWidth>=768;
    D.documentElement.classList.toggle('w-left-collapsed',isDesk&&leftCollapsed);
    D.documentElement.classList.toggle('w-right-collapsed',isDesk&&rightCollapsed);
    var sb=D.querySelector('[data-w-sidebar="1"]');
    var rnp=D.querySelector('[data-w-right-np="1"]');
    var parent=(sb&&sb.parentElement)||(rnp&&rnp.parentElement);
    if(parent){
      var cs=W.getComputedStyle(parent);
      if(cs.display==='grid'){
        if(!parent.__wOrigGrid)parent.__wOrigGrid=cs.gridTemplateColumns;
        var cols=(parent.__wOrigGrid||'').trim().split(/\s+/);
        if(cols.length>=3){
          var c0=(isDesk&&leftCollapsed)?'76px':cols[0];
          var c2=(isDesk&&rightCollapsed)?'0px':cols[2];
          parent.style.setProperty('grid-template-columns',c0+' '+cols[1]+' '+c2,'important');
        }
      }
    }
  }

  function setupDesktopFeatures(){
    if(W.innerWidth<768)return;
    var els=D.querySelectorAll('#root div,#root main,#root section,#root header,#root nav,#root footer,#root aside');
    var sb=null,rnp=null,pbar=null;
    for(var i=0;i<els.length;i++){
      var el=els[i];
      var r=el.getBoundingClientRect();
      if(r.width<36||r.height<24)continue;
      if(!sb&&r.left<=32&&r.width>=64&&r.width<=440&&r.height>=W.innerHeight*0.5&&r.top<=120){
        if(/Your Library|Liked Songs/i.test(el.textContent||''))sb=el;
      }
      if(!rnp&&!rightCollapsed&&r.left>=W.innerWidth*0.62&&r.width>=220&&r.width<=500&&r.height>=W.innerHeight*0.45&&r.top<=120){
        rnp=el;
      }
      if(!pbar&&r.width>=W.innerWidth*0.92&&r.bottom>=W.innerHeight-16&&r.top>=W.innerHeight-130&&r.height>=54&&r.height<=125){
        if(/\d+:\d+/.test(el.textContent||''))pbar=el;
      }
    }
    if(sb){
      sb.setAttribute('data-w-sidebar','1');
      var hdrNodes=sb.querySelectorAll('div,button,span');
      for(var h=0;h<hdrNodes.length;h++){
        var hn=hdrNodes[h];
        if((hn.textContent||'').trim()==='Your Library'){
          var row=hn.parentElement||hn;
          var rr=row.getBoundingClientRect();
          if(rr.top<=140&&rr.height<=56){
            row.setAttribute('data-w-lib-header','1');
            row.title='Click to collapse or expand Your Library';
            if(!row.__wColBound){
              row.__wColBound=true;
              row.addEventListener('click',function(e){
                e.preventDefault();e.stopPropagation();
                leftCollapsed=!leftCollapsed;
                applySidebarCollapseState();
                if(modalOpen)renderModal();
              },true);
            }
          }
          break;
        }
      }
      var sbItems=sb.querySelectorAll('div,a,button');
      for(var s=0;s<sbItems.length;s++){
        var item=sbItems[s];
        var ir=item.getBoundingClientRect();
        if(ir.height<44||ir.height>84||ir.width<50)continue;
        var img=item.querySelector('img,svg');
        if(!img)continue;
        var txt=(item.textContent||'').replace(/\s+/g,' ').trim();
        if(!txt||txt==='Your Library'||/^(Albums|Eras|Recents)$/i.test(txt))continue;
        item.setAttribute('data-w-lib-item','1');
        if(!item.title)item.title=txt;
      }
    }
    if(rnp){
      rnp.setAttribute('data-w-right-np','1');
      var rBtns=rnp.querySelectorAll('button,[role="button"],div,span');
      for(var b=0;b<rBtns.length;b++){
        var btn=rBtns[b];
        if(btn.children.length>1)continue;
        var br=btn.getBoundingClientRect();
        if(br.width<=0||br.height<=0||br.width>44||br.height>44||br.top>130||br.left<W.innerWidth-70)continue;
        var btxt=(btn.textContent||'').trim();
        var baria=(btn.getAttribute('aria-label')||'')+' '+(btn.getAttribute('title')||'');
        if(btxt==='×'||btxt==='✕'||btxt==='X'||btxt==='x'||btn.querySelector('svg')||/close|hide/i.test(baria)){
          btn.setAttribute('data-w-rnp-close','1');
          btn.title='Hide Now Playing panel';
          if(!btn.__wCloseBound){
            btn.__wCloseBound=true;
            btn.addEventListener('click',function(e){
              e.preventDefault();e.stopPropagation();
              rightCollapsed=true;
              applySidebarCollapseState();
              if(modalOpen)renderModal();
            },true);
          }
        }
      }
    }
    if(pbar){
      pbar.setAttribute('data-w-player-bar','1');
      var pBtns=pbar.querySelectorAll('button,[role="button"]');
      var rightBarBtns=[];
      for(var p=0;p<pBtns.length;p++){
        var pb=pBtns[p];
        var pbr=pb.getBoundingClientRect();
        if(pbr.width>0&&pbr.height>0&&pbr.left>=W.innerWidth*0.72&&pbr.width<=48){
          rightBarBtns.push({el:pb,left:pbr.left});
        }
      }
      rightBarBtns.sort(function(a,b){return a.left-b.left;});
      if(rightBarBtns.length>=3){
        var npToggleBtn=rightBarBtns[0].el;
        npToggleBtn.setAttribute('data-w-np-toggle','1');
        npToggleBtn.title='Toggle Now Playing panel';
        if(!npToggleBtn.__wNpToggleBound){
          npToggleBtn.__wNpToggleBound=true;
          npToggleBtn.addEventListener('click',function(e){
            e.preventDefault();e.stopPropagation();
            rightCollapsed=!rightCollapsed;
            applySidebarCollapseState();
            if(modalOpen)renderModal();
          },true);
        }
      }
    }

    var headings=D.querySelectorAll('#root h1,#root h2,#root h3,#root div,#root span');
    for(var g=0;g<headings.length;g++){
      var hd=headings[g];
      if(hd.children.length>0)continue;
      if((hd.textContent||'').trim()!=='Good morning')continue;
      var sec=hd.parentElement;
      if(!sec)continue;
      var cards=sec.querySelectorAll('div,button,a');
      for(var c=0;c<cards.length;c++){
        var card=cards[c];
        if(card.getAttribute('data-w-quick-card')==='1')continue;
        var cr=card.getBoundingClientRect();
        if(cr.height<44||cr.height>86||cr.width<140||cr.width>480)continue;
        if(!card.querySelector('img'))continue;
        if((card.textContent||'').trim().length<2)continue;
        card.setAttribute('data-w-quick-card','1');
        if(!card.querySelector('.w-hover-play')){
          var badge=D.createElement('span');
          badge.className='w-hover-play';
          badge.setAttribute('aria-hidden','true');
          badge.innerHTML='<svg viewBox="0 0 24 24" fill="#000" width="16" height="16"><polygon points="6,4 20,12 6,20"></polygon></svg>';
          card.appendChild(badge);
        }
      }
      break;
    }

    var rows=D.querySelectorAll('#root div,#root li,#root tr');
    for(var t=0;t<rows.length;t++){
      var row=rows[t];
      if(row.getAttribute('data-w-track-row')==='1')continue;
      if(row.closest('[data-w-sidebar="1"]')||row.closest('[data-w-right-np="1"]')||row.closest('[data-w-player-bar="1"]'))continue;
      var rr2=row.getBoundingClientRect();
      if(rr2.height<38||rr2.height>78||rr2.width<260)continue;
      var rtxt=(row.textContent||'');
      var timeMatches=rtxt.match(/\b\d{1,2}:\d{2}\b/g);
      if(!timeMatches||timeMatches.length!==1)continue;
      row.setAttribute('data-w-track-row','1');
      var leafNodes=row.querySelectorAll('span,div');
      for(var ln=0;ln<leafNodes.length;ln++){
        var leaf=leafNodes[ln];
        if(leaf.children.length>0)continue;
        var ltxt=(leaf.textContent||'').trim();
        var lr=leaf.getBoundingClientRect();
        if(/^\d{1,3}$/.test(ltxt)&&lr.left<=rr2.left+64&&lr.width<=44){
          leaf.setAttribute('data-w-track-num','1');
          break;
        }
      }
    }
    applySidebarCollapseState();
  }

  // Desktop Right-Click Track Context Menu
  var ctxMenu=D.createElement('div');
  ctxMenu.id='w-ctx-menu';
  ctxMenu.setAttribute('role','menu');
  D.body.appendChild(ctxMenu);

  function closeCtxMenu(){
    ctxMenu.classList.remove('open');
    if(activeCtxRow){
      activeCtxRow.removeAttribute('data-w-ctx-active');
      activeCtxRow=null;
    }
  }

  function findTrackRowFromTarget(target){
    if(!target||!target.closest)return null;
    if(target.closest('#w-ctx-menu')||target.closest('[data-w-sidebar="1"]')||target.closest('[data-w-right-np="1"]')||target.closest('[data-w-player-bar="1"]'))return null;
    var tagged=target.closest('[data-w-track-row="1"]');
    if(tagged)return tagged;
    var cur=target;
    while(cur&&cur!==D.body&&cur.id!=='root'){
      var r=cur.getBoundingClientRect();
      if(r.height>=38&&r.height<=82&&r.width>=240){
        var txt=cur.textContent||'';
        var matches=txt.match(/\b\d{1,2}:\d{2}\b/g);
        if(matches&&matches.length===1){
          cur.setAttribute('data-w-track-row','1');
          return cur;
        }
      }
      cur=cur.parentElement;
    }
    return null;
  }

  function extractTrackMeta(row){
    var texts=[];
    var walker=D.createTreeWalker(row,NodeFilter.SHOW_TEXT,null,false);
    var node;
    while((node=walker.nextNode())){
      var s=(node.nodeValue||'').replace(/\s+/g,' ').trim();
      if(!s||s.length>120)continue;
      if(/^\d{1,3}$/.test(s)||/^\d{1,2}:\d{2}$/.test(s)||/^[E•·▶]$/.test(s))continue;
      if(texts.indexOf(s)===-1)texts.push(s);
    }
    var title=texts[0]||'Track';
    var artist=texts[1]||'Juice WRLD';
    var rowRect=row.getBoundingClientRect();
    var btns=row.querySelectorAll('button,[role="button"]');
    var likeBtn=null;
    for(var i=0;i<btns.length;i++){
      var b=btns[i];
      var br=b.getBoundingClientRect();
      if(br.width<=0||br.height<=0)continue;
      var aria=(b.getAttribute('aria-label')||'')+' '+(b.getAttribute('title')||'');
      if(/like|heart|fav|save/i.test(aria)){likeBtn=b;break;}
      if(!likeBtn&&br.left>=rowRect.left+rowRect.width*0.55&&br.width<=44&&br.height<=44&&b.querySelector('svg')){
        var btxt=(b.textContent||'').trim();
        if(!btxt)likeBtn=b;
      }
    }
    var isLiked=false;
    if(likeBtn){
      var cs=W.getComputedStyle(likeBtn);
      var col=cs.color||'';
      var m=col.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if(likeBtn.getAttribute('aria-pressed')==='true'||likeBtn.getAttribute('aria-checked')==='true')isLiked=true;
      else if(m&&Number(m[2])>150&&(Number(m[2])-Number(m[1]))>45)isLiked=true;
      else{
        var svg=likeBtn.querySelector('svg,path');
        if(svg){
          var fill=(svg.getAttribute('fill')||'').toLowerCase();
          if(fill&&fill!=='none'&&fill!=='transparent'&&fill!=='currentcolor')isLiked=true;
        }
      }
    }
    return {title:title,artist:artist,likeBtn:likeBtn,isLiked:isLiked};
  }

  function copyTextToClipboard(text){
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){
        showToast('Copied "'+text+'"');
      }).catch(function(){
        fallbackCopy(text);
      });
    }else{
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text){
    var ta=D.createElement('textarea');
    ta.value=text;
    ta.style.position='fixed';
    ta.style.opacity='0';
    D.body.appendChild(ta);
    ta.select();
    try{D.execCommand('copy');showToast('Copied "'+text+'"');}catch(e){}
    D.body.removeChild(ta);
  }

  function openTrackCtxMenu(e,row){
    e.preventDefault();
    e.stopPropagation();
    closeCtxMenu();
    activeCtxRow=row;
    row.setAttribute('data-w-ctx-active','1');
    var meta=extractTrackMeta(row);
    var safeTitle=meta.title.replace(/</g,'&lt;').replace(/>/g,'&gt;');
    var safeArtist=meta.artist.replace(/</g,'&lt;').replace(/>/g,'&gt;');
    ctxMenu.innerHTML=[
      '<div class="w-ctx-hdr"><div class="w-ctx-t">'+safeTitle+'</div><div class="w-ctx-s">'+safeArtist+'</div></div>',
      '<button type="button" class="w-ctx-it" data-ctx="play"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"></polygon></svg><span>Play Track</span></button>',
      '<button type="button" class="w-ctx-it" data-ctx="like"><svg width="15" height="15" viewBox="0 0 24 24" fill="'+(meta.isLiked?'#1db954':'none')+'" stroke="'+(meta.isLiked?'#1db954':'currentColor')+'" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg><span>'+(meta.isLiked?'Remove from Liked Songs':'Save to Liked Songs')+'</span></button>',
      '<button type="button" class="w-ctx-it" data-ctx="lyrics"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line></svg><span>Open Synced Lyrics</span></button>',
      '<div class="w-ctx-sep"></div>',
      '<button type="button" class="w-ctx-it" data-ctx="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg><span>Search in Vault</span></button>',
      '<button type="button" class="w-ctx-it" data-ctx="copy"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><span>Copy Song Title</span></button>'
    ].join('');

    ctxMenu.style.left='0px';
    ctxMenu.style.top='0px';
    ctxMenu.classList.add('open');
    var mw=ctxMenu.offsetWidth||228;
    var mh=ctxMenu.offsetHeight||230;
    var x=Math.min(e.clientX,W.innerWidth-mw-10);
    var y=Math.min(e.clientY,W.innerHeight-mh-10);
    ctxMenu.style.left=Math.max(8,x)+'px';
    ctxMenu.style.top=Math.max(8,y)+'px';

    ctxMenu.onclick=function(ev){
      var btn=ev.target.closest('button');
      if(!btn)return;
      var act=btn.getAttribute('data-ctx');
      closeCtxMenu();
      if(act==='play'){
        row.click();
      }else if(act==='like'){
        if(meta.likeBtn){
          meta.likeBtn.click();
          showToast(meta.isLiked?'Removed from Liked Songs':'Saved to Liked Songs');
        }else{
          row.click();
          showToast('Playing track');
        }
      }else if(act==='lyrics'){
        row.click();
        setTimeout(function(){
          if(location.pathname.indexOf('/lyrics')===-1){
            toggleLyricsShortcut();
          }
        },140);
      }else if(act==='search'){
        focusDesktopSearch();
        setTimeout(function(){
          var inp=D.querySelector('#root input');
          if(inp){
            var setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
            if(setter)setter.call(inp,meta.title);
            else inp.value=meta.title;
            inp.dispatchEvent(new Event('input',{bubbles:true}));
          }
        },90);
      }else if(act==='copy'){
        copyTextToClipboard(meta.title+' - '+meta.artist);
      }
    };
  }

  if(!W.__wCtxMenuBound){
    W.__wCtxMenuBound=true;
    D.addEventListener('contextmenu',function(e){
      if(W.innerWidth<768)return;
      var row=findTrackRowFromTarget(e.target);
      if(row){
        openTrackCtxMenu(e,row);
      }else{
        closeCtxMenu();
      }
    },true);
    D.addEventListener('pointerdown',function(e){
      if(ctxMenu.classList.contains('open')&&!ctxMenu.contains(e.target)){
        closeCtxMenu();
      }
    },true);
    W.addEventListener('resize',closeCtxMenu);
    W.addEventListener('scroll',closeCtxMenu,true);
  }

  function focusDesktopSearch(){
    var inp=D.querySelector('#root input[placeholder*="What do you want to play" i],#root input[placeholder*="Search" i],#root input[type="search"]');
    if(inp){
      inp.focus();
      if(inp.select)inp.select();
      return;
    }
    var links=D.querySelectorAll('#root a,#root button,#root [role="button"]');
    for(var i=0;i<links.length;i++){
      if(/search/i.test((links[i].textContent||'')+' '+(links[i].getAttribute('aria-label')||''))){
        links[i].click();
        setTimeout(function(){
          var inp2=D.querySelector('#root input');
          if(inp2)inp2.focus();
        },80);
        return;
      }
    }
  }

  function togglePlayPause(){
    var pbar=D.querySelector('[data-w-player-bar="1"]');
    if(pbar){
      var btns=pbar.querySelectorAll('button,[role="button"]');
      var centerX=W.innerWidth/2,bestBtn=null,bestDist=9999;
      for(var i=0;i<btns.length;i++){
        var b=btns[i];
        var r=b.getBoundingClientRect();
        if(r.width<28||r.height<28)continue;
        var aria=(b.getAttribute('aria-label')||'')+' '+(b.getAttribute('title')||'');
        if(/play|pause/i.test(aria)){bestBtn=b;break;}
        var d=Math.abs((r.left+r.width/2)-centerX);
        if(d<60&&d<bestDist){bestDist=d;bestBtn=b;}
      }
      if(bestBtn){bestBtn.click();return;}
    }
    var aud=getActiveMusicAudio();
    if(aud){
      if(aud.paused)aud.play().catch(function(){});
      else aud.pause();
    }
  }

  function toggleLyricsShortcut(){
    var pbar=D.querySelector('[data-w-player-bar="1"]');
    if(pbar){
      var btns=pbar.querySelectorAll('button,[role="button"]');
      var rightBarBtns=[];
      for(var i=0;i<btns.length;i++){
        var r=btns[i].getBoundingClientRect();
        if(r.width>0&&r.height>0&&r.left>=W.innerWidth*0.72&&r.width<=48){
          rightBarBtns.push({el:btns[i],left:r.left});
        }
      }
      rightBarBtns.sort(function(a,b){return a.left-b.left;});
      if(rightBarBtns.length>=3){
        rightBarBtns[1].el.click();
        return;
      }
    }
    if(location.pathname.indexOf('/lyrics')!==-1){
      W.history.back();
    }else{
      W.history.pushState({},'','/lyrics');
      W.dispatchEvent(new PopStateEvent('popstate'));
    }
  }

  if(!W.__wKeyShortcutsBound){
    W.__wKeyShortcutsBound=true;
    D.addEventListener('keydown',function(e){
      var inField=isTypingInField(e);
      if(e.key==='Escape'){
        if(ctxMenu.classList.contains('open')){closeCtxMenu();return;}
        if(modalOpen){modalOpen=false;ov.classList.remove('open');return;}
        if(inField){
          var ae=D.activeElement;
          if(ae&&ae.blur)ae.blur();
          return;
        }
      }
      if(W.innerWidth<768)return;
      if((e.ctrlKey||e.metaKey)&&e.key&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        focusDesktopSearch();
        return;
      }
      if(inField||modalOpen||e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key==='/'){
        e.preventDefault();
        focusDesktopSearch();
      }else if(e.code==='Space'||e.key===' '){
        e.preventDefault();
        var t=e.target;
        if(t&&t.blur&&t!==D.body)t.blur();
        togglePlayPause();
      }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        var aud=getActiveMusicAudio();
        if(aud&&isFinite(aud.duration)){
          e.preventDefault();
          var delta=(e.key==='ArrowRight'?5:-5);
          aud.currentTime=Math.max(0,Math.min(aud.duration,aud.currentTime+delta));
        }
      }else if(e.key==='m'||e.key==='M'){
        var aud2=getActiveMusicAudio();
        if(aud2){
          e.preventDefault();
          aud2.muted=!aud2.muted;
        }
      }else if(e.key==='l'||e.key==='L'){
        e.preventDefault();
        toggleLyricsShortcut();
      }
    },true);
  }

  W.addEventListener('beforeinstallprompt',function(e){
    e.preventDefault();
    deferredInstall=e;
    if(modalOpen)renderModal();
  });

  function detectVideo(blob){
    if(!blob)return false;
    if(blob.type&&blob.type.indexOf('video/')===0)return true;
    if(blob.name&&/\.(mp4|webm|mov|m4v|ogv)$/i.test(blob.name))return true;
    return false;
  }

  function openDB(cb){
    var r=indexedDB.open('wrldify_wp_db',1);
    r.onupgradeneeded=function(){r.result.createObjectStore('wp')};
    r.onsuccess=function(){cb(r.result)};
  }
  function loadBlob(){
    openDB(function(db){
      var tx=db.transaction('wp','readonly').objectStore('wp').get('bg');
      tx.onsuccess=function(){
        if(tx.result){
          if(wpUrl)URL.revokeObjectURL(wpUrl);
          wpIsVid=detectVideo(tx.result);
          wpUrl=URL.createObjectURL(tx.result);
          applyAll();renderModal();
        }
      };
    });
  }
  function saveBlob(file){
    openDB(function(db){
      var tx=db.transaction('wp','readwrite');
      tx.objectStore('wp').put(file,'bg');
      tx.oncomplete=function(){
        if(wpUrl)URL.revokeObjectURL(wpUrl);
        wpIsVid=detectVideo(file);
        wpUrl=URL.createObjectURL(file);
        cfg.on=true;
        saveCfg();applyAll();renderModal();
      };
    });
  }
  function clearBlob(){
    openDB(function(db){
      var tx=db.transaction('wp','readwrite');
      tx.objectStore('wp').delete('bg');
      tx.oncomplete=function(){
        if(wpUrl)URL.revokeObjectURL(wpUrl);
        wpUrl='';wpIsVid=false;applyAll();renderModal();
      };
    });
  }

  var st=D.createElement('style');
  st.textContent=[
    ':root{--w-wp-blur:4px;--w-wp-dim:0.38}',
    '#w-wp-g{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;display:none}',
    '#w-wp-g img,#w-wp-g video{width:100%;height:100%;object-fit:cover;transform:scale(1.08);filter:blur(var(--w-wp-blur))}',
    '#w-wp-g i{position:absolute;inset:0;background:rgba(9,9,11,var(--w-dim));display:block}',
    'html.w-wp-full body{background:#09090b!important}',
    'html.w-wp-full #root,html.w-wp-full #root>div:not([data-w-np="1"]),html.w-wp-full #root main,html.w-wp-full [data-w-base="1"]{background:transparent!important;background-color:transparent!important;background-image:none!important}',
    'html.w-wp-full #root{position:relative!important;z-index:1!important}',
    'html.w-wp-full [data-w-sidebar="1"],html.w-wp-full [data-w-right-np="1"]{background:rgba(12,12,16,0.58)!important;background-color:rgba(12,12,16,0.58)!important;background-image:none!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important}',
    'html.w-wp-full [data-w-player-bar="1"]{background:rgba(12,12,16,0.62)!important;background-color:rgba(12,12,16,0.62)!important;background-image:none!important;backdrop-filter:blur(14px)!important;-webkit-backdrop-filter:blur(14px)!important;border-top:1px solid rgba(255,255,255,0.1)!important}',
    '[data-w-right-np="1"],[data-w-right-np="1"] *{overflow-anchor:none!important}',
    'html.w-right-collapsed [data-w-right-np="1"]{display:none!important}',
    'html.w-right-collapsed [data-w-np-toggle="1"]{opacity:0.55!important}',
    '[data-w-np-toggle="1"]{color:#1db954!important}',
    '[data-w-lib-header="1"]{cursor:pointer!important;user-select:none!important}',
    'html.w-left-collapsed [data-w-sidebar="1"]{width:76px!important;min-width:76px!important;max-width:76px!important;flex:0 0 76px!important;padding-left:8px!important;padding-right:8px!important;overflow-x:hidden!important}',
    'html.w-left-collapsed [data-w-sidebar="1"] input,html.w-left-collapsed [data-w-sidebar="1"] [data-w-lib-header="1"] span{display:none!important}',
    'html.w-left-collapsed [data-w-sidebar="1"] [data-w-lib-header="1"]{justify-content:center!important;padding:8px 0!important}',
    'html.w-left-collapsed [data-w-sidebar="1"] button:not([data-w-lib-item="1"]){display:none!important}',
    'html.w-left-collapsed [data-w-lib-item="1"]{justify-content:center!important;padding:6px 0!important}',
    'html.w-left-collapsed [data-w-lib-item="1"]>div:not(:first-child),html.w-left-collapsed [data-w-lib-item="1"] p,html.w-left-collapsed [data-w-lib-item="1"] span{display:none!important}',
    '[data-w-quick-card="1"]{position:relative!important;overflow:hidden!important;transition:background-color 0.18s ease!important}',
    '[data-w-quick-card="1"] .w-hover-play{position:absolute;right:10px;top:50%;width:36px;height:36px;border-radius:9999px;background:#1db954;display:none;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.45);opacity:0;transform:translateY(calc(-50% + 4px)) scale(0.94);transition:opacity 0.16s ease,transform 0.16s ease;pointer-events:none;z-index:5}',
    '@media(min-width:768px) and (hover:hover){[data-w-quick-card="1"] .w-hover-play{display:flex}[data-w-quick-card="1"]:hover .w-hover-play{opacity:1;transform:translateY(-50%) scale(1)}[data-w-track-row="1"]{border-radius:8px!important;transition:background-color 0.12s ease!important}[data-w-track-row="1"]:hover{background-color:rgba(255,255,255,0.08)!important}[data-w-track-row="1"] [data-w-track-num="1"]{position:relative!important}[data-w-track-row="1"]:hover [data-w-track-num="1"]{color:transparent!important}[data-w-track-row="1"]:hover [data-w-track-num="1"]::after{content:"▶";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px}}',
    '[data-w-ctx-active="1"]{background-color:rgba(255,255,255,0.13)!important;border-radius:8px!important}',
    '#w-ctx-menu{position:fixed;z-index:2147483647;min-width:224px;max-width:265px;padding:6px;border-radius:12px;background:rgba(24,24,29,0.96);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,0.14);box-shadow:0 16px 40px rgba(0,0,0,0.75);display:none;flex-direction:column;gap:2px;font-family:inherit;color:#fff}',
    '#w-ctx-menu.open{display:flex}',
    '.w-ctx-hdr{padding:7px 10px 8px;border-bottom:1px solid rgba(255,255,255,0.08);margin-bottom:3px}',
    '.w-ctx-t{font-size:13px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.w-ctx-s{font-size:11px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}',
    '.w-ctx-it{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:none;border-radius:8px;background:transparent;color:#f4f4f5;font-family:inherit;font-size:13px;font-weight:500;text-align:left;cursor:pointer;transition:background 0.12s}',
    '.w-ctx-it:hover{background:rgba(255,255,255,0.11);color:#fff}',
    '.w-ctx-sep{height:1px;background:rgba(255,255,255,0.08);margin:3px 6px}',
    '[data-w-lyric-line="1"]{cursor:pointer!important;border-radius:8px;transition:opacity 0.15s,transform 0.15s,color 0.15s}',
    '@media(hover:hover){[data-w-lyric-line="1"]:hover{opacity:1!important;color:#fff!important}}',
    '[data-w-lyric-line="1"].w-lyric-tapped{color:#1db954!important;transform:scale(1.01)}',
    '#w-wp-toast{position:fixed;bottom:96px;left:50%;transform:translateX(-50%) translateY(8px);z-index:2147483647;padding:8px 16px;border-radius:999px;background:rgba(24,24,29,0.94);border:1px solid rgba(255,255,255,0.16);color:#fff;font-family:inherit;font-size:12px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.55);opacity:0;pointer-events:none;transition:opacity 0.18s ease,transform 0.18s ease;white-space:nowrap}',
    '#w-wp-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}',
    '[data-w-lyrics-box="1"]{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,0.22) transparent}',
    '[data-w-lyrics-box="1"]::-webkit-scrollbar{width:4px}',
    '[data-w-lyrics-box="1"]::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.22);border-radius:999px}',
    '[data-w-np-bg="1"]{background-position:center center!important;background-size:cover!important;transform-origin:center center!important}',
    'img[data-w-np-bg="1"],[data-w-np-bg="1"] img{left:0!important;top:0!important;right:0!important;bottom:0!important;width:100%!important;height:100%!important;object-fit:cover!important;object-position:center center!important;transform-origin:center center!important}',
    'html.w-wp-full [data-w-card="1"],html.w-wp-full [data-w-card="1"]:hover,html.w-wp-full [data-w-card="1"]:active{background-color:rgba(16,16,20,0.52)!important;background-image:none!important}',
    'html.w-wp-full [data-w-hero="1"],html.w-wp-full [data-w-hero="1"]:hover,html.w-wp-full [data-w-hero="1"]:active,html.w-wp-full [data-w-hero="1"]:focus-within{background-color:rgba(12,12,16,0.68)!important;background-image:linear-gradient(180deg,rgba(10,10,14,0.78) 0%,rgba(12,12,16,0.56) 100%)!important}',
    'html.w-wp-full [data-w-hero-tint="1"],html.w-wp-full [data-w-hero="1"]:hover [data-w-hero-tint="1"],html.w-wp-full [data-w-hero="1"]:active [data-w-hero-tint="1"]{background:rgba(10,10,14,0.55)!important;opacity:1!important}',
    '[data-w-hide-chips="1"]{display:none!important;visibility:hidden!important;height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;pointer-events:none!important}',
    '[data-w-search-top="1"]{padding-top:0!important;margin-top:0!important}',
    '[data-w-search-hdr="1"]{top:0!important;padding-top:8px!important;padding-bottom:8px!important;margin-top:0!important}',
    '[data-w-search-pill="1"]{border-radius:9999px!important;overflow:hidden!important}',
    '[data-w-search-pill="1"] input{border:none!important;outline:none!important;box-shadow:none!important;border-radius:9999px!important}',
    'html.w-wp-full [data-w-search-hdr="1"],html.w-wp-full [data-w-search-hdr-inner="1"]{background:transparent!important;background-color:transparent!important;background-image:none!important;border-bottom:none!important;box-shadow:none!important}',
    'html.w-wp-full [data-w-search-pill="1"]{background:rgba(255,255,255,0.14)!important;background-color:rgba(255,255,255,0.14)!important;backdrop-filter:blur(14px)!important;-webkit-backdrop-filter:blur(14px)!important;border:1px solid rgba(255,255,255,0.22)!important;box-shadow:0 4px 16px rgba(0,0,0,0.22)!important}',
    'html.w-wp-full [data-w-search-pill="1"]:focus-within{border-color:rgba(255,255,255,0.55)!important;background:rgba(255,255,255,0.18)!important}',
    'html.w-wp-full [data-w-search-pill="1"] input{background:transparent!important;background-color:transparent!important;color:#fff!important}',
    'html.w-wp-full [data-w-search-pill="1"] input::placeholder{color:rgba(255,255,255,0.75)!important}',
    '[data-w-hide-dots="1"]{display:none!important;visibility:hidden!important;pointer-events:none!important}',
    '.w-wp-lib-btn{display:inline-flex!important;align-items:center;gap:5px;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.09);color:#fff;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}',
    '.w-wp-lib-btn span{width:6px;height:6px;border-radius:50%;background:#1db954;display:inline-block}',
    '#w-wp-desk-gear{display:none;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.09);color:#fff;cursor:pointer;margin-right:8px;flex-shrink:0;transition:background 0.15s,transform 0.15s}',
    '#w-wp-desk-gear:hover{background:rgba(255,255,255,0.18);transform:scale(1.04)}',
    '#w-wp-desk-gear.w-gear-float{position:fixed;top:12px;right:155px;z-index:950;margin-right:0}',
    '@media(min-width:768px){#w-wp-desk-gear{display:inline-flex}}',
    '#w-wp-pill{position:fixed;top:14px;right:14px;z-index:2147483646;display:none;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.2);background:rgba(18,18,22,0.95);color:#fff;font-family:inherit;font-size:13px;font-weight:700;box-shadow:0 6px 22px rgba(0,0,0,0.55);cursor:pointer}',
    '#w-wp-pill span{width:8px;height:8px;border-radius:50%;background:#1db954;display:inline-block}',
    '#w-wp-ov{position:fixed;inset:0;z-index:2147483647;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,0.6)}',
    '#w-wp-ov.open{display:flex}',
    '#w-wp-card{width:100%;max-width:480px;padding:18px 16px 26px;border-radius:20px 20px 0 0;background:#141418;border-top:1px solid rgba(255,255,255,0.14);color:#fff;font-family:inherit;box-sizing:border-box}',
    '@media(min-width:640px){#w-wp-ov{align-items:center;padding:20px}#w-wp-card{border-radius:20px;border:1px solid rgba(255,255,255,0.14);box-shadow:0 20px 50px rgba(0,0,0,0.7)}}',
    '.w-wph{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}',
    '.w-wph h4{margin:0;font-size:15px;font-weight:700;color:#fff}',
    '.w-wpdone{padding:6px 14px;border-radius:999px;border:none;background:#1db954;color:#000;font-size:12px;font-weight:700;cursor:pointer}',
    '.w-wpsec{font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#a1a1aa;margin:14px 0 8px}',
    '.w-wpr{display:flex;gap:8px;align-items:center;margin-bottom:12px}',
    '.w-wpb{flex:1;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.08);color:#fff;font-size:13px;font-weight:600;cursor:pointer;text-align:center}',
    '.w-wpb.on{background:#1db954;color:#000;border-color:#1db954}',
    '.w-wpsl{width:100%;accent-color:#1db954;margin:6px 0 14px}',
    '.w-wplb{display:flex;justify-content:space-between;font-size:13px;color:#d4d4d8}',
    '.w-wpnote{font-size:12px;color:#a1a1aa;margin-top:6px;line-height:1.4}',
    '.w-wpkeys{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:12px;color:#a1a1aa;background:rgba(255,255,255,0.04);padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.08)}',
    '.w-wpkeys b{color:#fff;font-weight:600}'
  ].join('');
  D.head.appendChild(st);

  var gWrap=D.createElement('div');
  gWrap.id='w-wp-g';
  gWrap.innerHTML='<img alt=""><video id="w-wp-vid" muted loop playsinline autoplay preload="auto"></video><i></i>';
  D.body.insertBefore(gWrap,D.body.firstChild);
  var gi=gWrap.querySelector('img');
  var gv=gWrap.querySelector('video');

  var mutedDesc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'muted');
  var volDesc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'volume');
  function forceMuteVid(){
    try{if(mutedDesc&&mutedDesc.set)mutedDesc.set.call(gv,true);}catch(e){}
    try{if(volDesc&&volDesc.set)volDesc.set.call(gv,0);}catch(e){}
    gv.defaultMuted=true;
    gv.setAttribute('muted','');
    try{
      if(gv.audioTracks){
        for(var i=0;i<gv.audioTracks.length;i++)gv.audioTracks[i].enabled=false;
      }
    }catch(e){}
  }
  forceMuteVid();
  gv.loop=true;
  gv.playsInline=true;
  gv.disableRemotePlayback=true;
  try{
    Object.defineProperty(gv,'muted',{get:function(){return true;},set:function(){forceMuteVid();},configurable:true});
    Object.defineProperty(gv,'volume',{get:function(){return 0;},set:function(){forceMuteVid();},configurable:true});
  }catch(e){}

  ['AudioContext','webkitAudioContext'].forEach(function(ctxName){
    var Ctx=W[ctxName];
    if(Ctx&&Ctx.prototype&&Ctx.prototype.createMediaElementSource&&!Ctx.prototype.__wMutedPatch){
      Ctx.prototype.__wMutedPatch=true;
      var origCreate=Ctx.prototype.createMediaElementSource;
      Ctx.prototype.createMediaElementSource=function(el){
        if(el===gv||(el&&el.id==='w-wp-vid')){
          var g=this.createGain();
          g.gain.value=0;
          return g;
        }
        return origCreate.apply(this,arguments);
      };
    }
  });

  ['loadstart','loadedmetadata','loadeddata','canplay','play','playing','volumechange'].forEach(function(ev){
    W.addEventListener(ev,function(e){
      if(e.target===gv){
        forceMuteVid();
        e.stopImmediatePropagation();
      }
    },true);
  });

  function styleSearchBar(){
    var isMobile=W.innerWidth<768;
    var inputs=D.querySelectorAll('#root input');
    for(var i=0;i<inputs.length;i++){
      var inp=inputs[i];
      var ph=(inp.getAttribute('placeholder')||'').trim();
      var r=inp.getBoundingClientRect();
      if(r.width<=0||r.height<=0||r.top>180)continue;
      if(!/what do you want to play|search/i.test(ph)&&inp.type!=='search')continue;
      var maxPillW=isMobile?W.innerWidth*0.96:Math.min(W.innerWidth*0.55,680);
      var pillEl=inp.parentElement;
      var matchedPill=null;
      while(pillEl&&pillEl!==D.body&&pillEl.id!=='root'){
        var pr=pillEl.getBoundingClientRect();
        if(pr.width>=220&&pr.width<=maxPillW&&pr.height>=34&&pr.height<=56){
          if(!pillEl.querySelector('a,img,[aria-label*="Home"]')){
            matchedPill=pillEl;
          }
        }
        pillEl=pillEl.parentElement;
      }
      if(matchedPill)matchedPill.setAttribute('data-w-search-pill','1');

      if(isMobile&&matchedPill){
        var hdr=matchedPill.parentElement;
        while(hdr&&hdr!==D.body&&hdr.id!=='root'){
          var hr=hdr.getBoundingClientRect();
          if(hr.width>=W.innerWidth*0.92&&hr.top<=50&&hr.height>=44&&hr.height<=210){
            hdr.setAttribute('data-w-search-hdr','1');
            var kids=hdr.children;
            for(var k=0;k<kids.length;k++){
              var kid=kids[k];
              if(kid.contains(inp)){
                if(kid!==matchedPill)kid.setAttribute('data-w-search-hdr-inner','1');
              }else if(kid.querySelector('button,[role="button"],a')){
                kid.setAttribute('data-w-hide-chips','1');
              }
            }
            var topWrap=hdr.parentElement;
            while(topWrap&&topWrap!==D.body&&topWrap.id!=='root'){
              var tr=topWrap.getBoundingClientRect();
              if(tr.width>=W.innerWidth*0.92&&tr.top<=40){
                topWrap.setAttribute('data-w-search-top','1');
              }
              topWrap=topWrap.parentElement;
            }
            break;
          }
          hdr=hdr.parentElement;
        }
      }
    }
    if(isMobile){
      var rows=D.querySelectorAll('#root div');
      for(var j=0;j<rows.length;j++){
        var row=rows[j];
        if(row.querySelector('input'))continue;
        var rr=row.getBoundingClientRect();
        if(rr.width<=0||rr.height<=0||rr.top<35||rr.top>210||rr.height>64)continue;
        var txt=(row.textContent||'');
        if(/GB&GR/.test(txt)&&(/DRFL/.test(txt)||/JW3/.test(txt)||/Nick Mira/.test(txt))){
          row.setAttribute('data-w-hide-chips','1');
        }
      }
    }
  }

  function lockHeroCard(){
    var nodes=D.querySelectorAll('#root span,#root p,#root div');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.children.length>1)continue;
      var txt=(el.textContent||'').trim();
      if(txt!=='Verified vault')continue;
      var p=el.parentElement;
      while(p&&p!==D.body&&p.id!=='root'){
        var pr=p.getBoundingClientRect();
        if(pr.width>=300&&pr.height>=150&&pr.height<=440&&/Shuffle/i.test(p.textContent||'')){
          p.setAttribute('data-w-hero','1');
          p.removeAttribute('data-w-base');
          p.removeAttribute('data-w-card');
          var divs=p.querySelectorAll('div');
          for(var j=0;j<divs.length;j++){
            var d=divs[j];
            d.removeAttribute('data-w-base');
            d.removeAttribute('data-w-card');
            if((d.textContent||'').trim().length>0)continue;
            var dr=d.getBoundingClientRect();
            var dcs=W.getComputedStyle(d);
            if(dcs.position==='absolute'&&dr.width>=pr.width*0.85&&dr.height>=pr.height*0.85){
              d.setAttribute('data-w-hero-tint','1');
            }
          }
          break;
        }
        p=p.parentElement;
      }
    }
  }

  D.addEventListener('visibilitychange',function(){
    if(!D.hidden&&wpUrl&&cfg.on&&wpIsVid){
      forceMuteVid();
      if(gv.paused)gv.play().catch(function(){});
    }
  });
  D.addEventListener('touchstart',function(){
    lockHeroCard();
    if(wpUrl&&cfg.on&&wpIsVid){
      forceMuteVid();
      if(gv.paused)gv.play().catch(function(){});
    }
  },{capture:true,passive:true});

  var fInp=D.createElement('input');
  fInp.type='file';
  fInp.accept='image/*,video/*,.mp4,.webm,.mov,.m4v';
  fInp.style.display='none';
  fInp.onchange=function(){if(fInp.files&&fInp.files[0])saveBlob(fInp.files[0]);fInp.value=''};
  D.body.appendChild(fInp);

  function openWpModal(e){
    if(e){e.preventDefault();e.stopPropagation();}
    modalOpen=true;
    renderModal();
    ov.classList.add('open');
  }

  var deskGear=D.createElement('button');
  deskGear.id='w-wp-desk-gear';
  deskGear.type='button';
  deskGear.title='Settings';
  deskGear.setAttribute('aria-label','Settings');
  deskGear.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>';
  deskGear.onclick=function(e){
    e.preventDefault();e.stopPropagation();
    var nativeBtn=D.querySelector('#root button[aria-label*="setting" i],#root button[title*="setting" i]');
    if(nativeBtn&&nativeBtn!==deskGear){
      nativeBtn.click();
      setTimeout(function(){
        if(!checkMenuOpen())openWpModal();
      },70);
      return;
    }
    openWpModal();
  };

  function placeDesktopGear(){
    if(W.innerWidth<768)return;
    var els=D.querySelectorAll('#root button,#root a,#root [role="button"],#root div,#root span');
    var anchor=null;
    for(var i=0;i<els.length;i++){
      var el=els[i];
      if(el===deskGear||el.children.length>2)continue;
      var r=el.getBoundingClientRect();
      if(r.width<24||r.width>180||r.height<20||r.height>52||r.top>64||r.left<W.innerWidth*0.75)continue;
      var txt=(el.textContent||'').trim();
      if(/sign in|trickzify/i.test(txt)){
        anchor=el;
        while(anchor.parentElement&&anchor.parentElement.getBoundingClientRect().width<=180&&anchor.parentElement.getBoundingClientRect().height<=52){
          anchor=anchor.parentElement;
        }
        break;
      }
    }
    if(anchor&&anchor.parentElement){
      var parent=anchor.parentElement;
      if(deskGear.parentElement!==parent){
        deskGear.classList.remove('w-gear-float');
        parent.style.display='flex';
        parent.style.alignItems='center';
        parent.insertBefore(deskGear,anchor);
      }
    }else if(!deskGear.parentElement){
      deskGear.classList.add('w-gear-float');
      D.body.appendChild(deskGear);
    }
  }

  var pill=D.createElement('button');
  pill.id='w-wp-pill';
  pill.type='button';
  pill.innerHTML='<span></span>Wallpaper';
  pill.onclick=openWpModal;
  D.body.appendChild(pill);

  var ov=D.createElement('div');
  ov.id='w-wp-ov';
  ov.innerHTML='<div id="w-wp-card"></div>';
  ov.onclick=function(e){
    if(e.target===ov){
      modalOpen=false;
      ov.classList.remove('open');
    }
  };
  D.body.appendChild(ov);

  function renderModal(){
    var card=D.getElementById('w-wp-card');
    if(!card)return;
    var isDesk=W.innerWidth>=768;
    card.innerHTML=[
      '<div class="w-wph"><h4>'+(isDesk?'Settings':'Main Wallpaper')+'</h4><button type="button" class="w-wpdone" data-act="close">Done</button></div>',
      (isDesk?'<div class="w-wpsec">Main Wallpaper</div>':''),
      '<div class="w-wpr">',
        '<button type="button" class="w-wpb" data-act="pick">'+(wpUrl?'Change Photo / GIF / Video':'Choose Photo / GIF / Video')+'</button>',
        (wpUrl?'<button type="button" class="w-wpb" data-act="clear">Remove</button>':''),
      '</div>',
      '<div class="w-wpr">',
        '<button type="button" class="w-wpb'+(cfg.on?' on':'')+'" data-on="1">On</button>',
        '<button type="button" class="w-wpb'+(!cfg.on?' on':'')+'" data-on="0">Off</button>',
      '</div>',
      '<div class="w-wplb"><span>Wallpaper Blur</span><b data-v="blur">'+cfg.blur+'px</b></div>',
      '<input class="w-wpsl" type="range" min="0" max="30" value="'+cfg.blur+'" data-sl="blur">',
      '<div class="w-wplb"><span>Darkness Dim</span><b data-v="dim">'+cfg.dim+'%</b></div>',
      '<input class="w-wpsl" type="range" min="0" max="90" value="'+cfg.dim+'" data-sl="dim">',
      (isDesk?[
        '<div class="w-wpsec">Desktop Panels</div>',
        '<div class="w-wpr">',
          '<button type="button" class="w-wpb'+(leftCollapsed?' on':'')+'" data-act="toggle-left">'+(leftCollapsed?'Expand Library':'Compact Library')+'</button>',
          '<button type="button" class="w-wpb'+(!rightCollapsed?' on':'')+'" data-act="toggle-right">'+(rightCollapsed?'Show Right Panel':'Hide Right Panel')+'</button>',
        '</div>',
        '<div class="w-wpsec">App & Quick Access</div>',
        '<div class="w-wpr">',
          '<button type="button" class="w-wpb" data-act="install">Install Desktop App</button>',
          '<button type="button" class="w-wpb" data-act="liked">Liked Songs</button>',
        '</div>',
        '<div id="w-wp-inst-note" class="w-wpnote" style="display:none;margin-bottom:10px"></div>',
        '<div class="w-wpsec">PC Controls & Shortcuts</div>',
        '<div class="w-wpkeys">',
          '<div><b>Space</b> Play / Pause</div>',
          '<div><b>/ or Ctrl+K</b> Search</div>',
          '<div><b>← / →</b> Seek 5s</div>',
          '<div><b>L</b> Toggle Lyrics</div>',
          '<div><b>M</b> Mute Audio</div>',
          '<div><b>Right-Click</b> Track Menu</div>',
        '</div>'
      ].join(''):'')
    ].join('');
    card.onclick=function(e){
      var t=e.target.closest('button');if(!t)return;
      var act=t.getAttribute('data-act'),onVal=t.getAttribute('data-on');
      if(act==='pick')fInp.click();
      else if(act==='clear')clearBlob();
      else if(act==='close'){modalOpen=false;ov.classList.remove('open');}
      else if(act==='toggle-left'){leftCollapsed=!leftCollapsed;applySidebarCollapseState();renderModal();}
      else if(act==='toggle-right'){rightCollapsed=!rightCollapsed;applySidebarCollapseState();renderModal();}
      else if(act==='install'){
        if(deferredInstall){
          deferredInstall.prompt();
          deferredInstall=null;
        }else{
          var note=D.getElementById('w-wp-inst-note');
          if(note){
            note.style.display='block';
            note.textContent='Click the Install icon on the right side of your browser address bar to install Wrldify as a desktop app.';
          }
        }
      }else if(act==='liked'){
        modalOpen=false;ov.classList.remove('open');
        var items=D.querySelectorAll('#root div,#root a,#root button');
        for(var i=0;i<items.length;i++){
          if((items[i].textContent||'').trim()==='Liked Songs'){items[i].click();break;}
        }
      }else if(onVal!==null){cfg.on=(onVal==='1');saveCfg();applyAll();renderModal();}
    };
    card.oninput=function(e){
      var sl=e.target.getAttribute('data-sl');if(!sl)return;
      cfg[sl]=Number(e.target.value);
      var lbl=card.querySelector('[data-v="'+sl+'"]');
      if(lbl)lbl.textContent=cfg[sl]+(sl==='blur'?'px':'%');
      saveCfg();applyAll();
    };
  }
  renderModal();

  function keepBottomNav(){
    if(W.innerWidth>=768)return;
    var all=D.querySelectorAll('nav,footer,div');
    var nav=null;
    for(var i=0;i<all.length;i++){
      var el=all[i];
      var txt=(el.textContent||'').replace(/\s+/g,' ').trim();
      if(txt.length<60&&/\bHome\b/i.test(txt)&&/\bSearch\b/i.test(txt)&&/\b(Library|Vault)\b/i.test(txt)){
        nav=el;
      }
    }
    if(!nav)return;
    nav.setAttribute('data-w-nav','1');
    if(nav.getAttribute('data-w-nav-pinned')==='1')return;
    nav.setAttribute('data-w-nav-pinned','1');
    nav.style.setProperty('position','fixed','important');
    nav.style.setProperty('bottom','0','important');
    nav.style.setProperty('left','0','important');
    nav.style.setProperty('right','0','important');
    nav.style.setProperty('width','100%','important');
    nav.style.setProperty('min-height','58px','important');
    nav.style.setProperty('display','flex','important');
    nav.style.setProperty('justify-content','space-around','important');
    nav.style.setProperty('align-items','center','important');
    nav.style.setProperty('visibility','visible','important');
    nav.style.setProperty('opacity','1','important');
    nav.style.setProperty('transform','none','important');
    nav.style.setProperty('z-index','900','important');
    nav.style.setProperty('background','rgba(9,9,11,0.88)','important');
    nav.style.setProperty('border-top','1px solid rgba(255,255,255,0.08)','important');
  }

  function hideNpThreeDots(np){
    if(!np)return;
    var btns=np.querySelectorAll('button,[role="button"]');
    var rowBtns=[];
    for(var i=0;i<btns.length;i++){
      var b=btns[i];
      var r=b.getBoundingClientRect();
      if(r.width<=0||r.height<=0)continue;
      var txt=(b.textContent||'').replace(/\s+/g,'').trim();
      var aria=(b.getAttribute('aria-label')||'')+' '+(b.getAttribute('title')||'');
      var circles=b.querySelectorAll('circle').length;
      var isTopRight=(r.top<150&&r.left>W.innerWidth*0.68&&r.width<72&&r.height<72);
      var isDots=(txt==='...'||txt==='•••'||txt==='⋯'||txt==='⋮'||circles>=3||/more|options|menu|dots/i.test(aria));
      if(isTopRight||isDots){
        b.setAttribute('data-w-hide-dots','1');
        continue;
      }
      if(r.top>W.innerHeight*0.48&&r.top<W.innerHeight*0.76&&r.left>W.innerWidth*0.55&&r.width<64&&r.height<64){
        rowBtns.push({el:b,left:r.left,aria:aria});
      }
    }
    if(rowBtns.length>=2){
      rowBtns.sort(function(a,b){return a.left-b.left;});
      for(var k=0;k<rowBtns.length-1;k++){
        if(!/like|heart|fav|save/i.test(rowBtns[k].aria)){
          rowBtns[k].el.setAttribute('data-w-hide-dots','1');
        }
      }
    }
  }

  function centerNpArtBg(np){
    if(!np)return;
    var nodes=np.querySelectorAll('div,img');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      var r=el.getBoundingClientRect();
      var cs=W.getComputedStyle(el);
      var hasBlur=/blur\(/i.test(cs.filter||'');
      var isFull=(r.width>=W.innerWidth*0.85&&r.height>=W.innerHeight*0.72);
      var hasBgImg=(el.tagName==='DIV'&&(el.textContent||'').trim().length===0&&(cs.backgroundImage||'').indexOf('url(')!==-1);
      if((isFull&&(hasBlur||hasBgImg||el.tagName==='IMG'))||(hasBlur&&el.tagName==='IMG'&&r.height>=W.innerHeight*0.55)){
        el.setAttribute('data-w-np-bg','1');
      }
    }
  }

  function findNp(){
    var nodes=D.querySelectorAll('p,span,div');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.children.length>1)continue;
      var txt=(el.textContent||'').trim();
      if(txt.length>42||!/PLAYING FROM/i.test(txt))continue;
      var r=el.getBoundingClientRect();
      if(r.width<=0||r.height<=0||r.top>=W.innerHeight*0.85||r.bottom<=0)continue;
      var p=el.parentElement,best=null;
      while(p&&p!==D.body&&p.id!=='root'){
        if(p.querySelector('[data-w-nav="1"]'))break;
        var pr=p.getBoundingClientRect();
        if(pr.width>=W.innerWidth*0.85&&pr.height>=W.innerHeight*0.45)best=p;
        p=p.parentElement;
      }
      if(best){
        best.setAttribute('data-w-np','1');
        hideNpThreeDots(best);
        centerNpArtBg(best);
        return best;
      }
    }
    return null;
  }

  function injectLibraryBtn(){
    if(W.innerWidth>=768)return;
    W.__wOpenWpModal=openWpModal;
    if(D.querySelector('.w-wp-lib-btn'))return;
    var els=D.querySelectorAll('button,a,[role="button"],div,span');
    for(var i=0;i<els.length;i++){
      var b=els[i];
      if(b.children.length>1)continue;
      if((b.textContent||'').trim()!=='Get App')continue;
      var r=b.getBoundingClientRect();
      if(r.width<=0||r.height<=0||r.top>260)continue;
      var row=b.parentElement;
      while(row&&row!==D.body){
        var rt=row.textContent||'';
        if(/Downloaded/i.test(rt)&&/Stats/i.test(rt))break;
        row=row.parentElement;
      }
      if(!row||row===D.body)continue;
      row.style.flexWrap='wrap';
      var wb=D.createElement('button');
      wb.type='button';
      wb.className='w-wp-lib-btn';
      wb.innerHTML='<span></span>Wallpaper';
      wb.onclick=openWpModal;
      row.appendChild(wb);
      return;
    }
  }

  function checkMenuOpen(){
    var nodes=D.querySelectorAll('div,span,p,h3,h4,label');
    var found=false;
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.children.length>0)continue;
      var txt=(el.textContent||'').trim();
      if(txt==='Canvas backdrop'||txt==='Audio mode'||txt==='Crossfade'){
        var r=el.getBoundingClientRect();
        if(r.width>0&&r.height>0){found=true;break;}
      }
    }
    pill.style.display=found?'inline-flex':'none';
    return found;
  }

  function scanSurfaces(){
    styleSearchBar();
    placeDesktopGear();
    setupDesktopFeatures();
    if(!(wpUrl&&cfg.on))return;
    if(checkMenuOpen())return;
    lockHeroCard();
    var np=findNp();
    var isDesktop=W.innerWidth>=768;
    var els=D.querySelectorAll('#root div,#root main,#root section,#root header,#root nav,#root footer,#root aside');
    for(var i=0;i<els.length;i++){
      var el=els[i];
      if(el===np||(np&&np.contains(el))||el.closest('[data-w-hero="1"]')||el.closest('[data-w-search-hdr="1"]')||el.closest('[data-w-right-np="1"]')||el.closest('[data-w-player-bar="1"]')||el.getAttribute('data-w-base')==='1'||el.getAttribute('data-w-nav')==='1'||el.getAttribute('data-w-hero')==='1'||el.getAttribute('data-w-hero-tint')==='1'||el.getAttribute('data-w-sidebar')==='1'||el.getAttribute('data-w-right-np')==='1'||el.getAttribute('data-w-player-bar')==='1')continue;
      var r=el.getBoundingClientRect();
      if(r.width<32||r.height<20)continue;
      var cs=W.getComputedStyle(el);
      if(cs.position==='fixed'||Number(cs.zIndex)>=30)continue;
      var bg=cs.backgroundColor,bi=cs.backgroundImage||'';
      var isDark=/rgba?\(\s*([0-5]?\d)\s*,\s*([0-5]?\d)\s*,\s*([0-6]?\d)(?:\s*,\s*(0\.[3-9]\d*|1))?\s*\)/.test(bg);
      var hasGrad=bi.indexOf('gradient')!==-1;
      var isSidebar=isDesktop&&r.left<=32&&r.width>=64&&r.width<=440&&r.height>=W.innerHeight*0.5&&isDark;
      var isRightNp=isDesktop&&!rightCollapsed&&r.left>=W.innerWidth*0.62&&r.width>=220&&r.width<=500&&r.height>=W.innerHeight*0.45&&r.top<=120;
      var isPage=(r.width>=W.innerWidth*0.86&&r.height>=W.innerHeight*0.5)||(isDesktop&&r.left>=64&&r.width>=W.innerWidth*0.42&&r.height>=W.innerHeight*0.5&&!isRightNp);
      var isTopGrad=r.top>=-8&&r.top<=90&&r.height<240&&hasGrad&&((!isDesktop&&r.width>=W.innerWidth*0.86)||(isDesktop&&r.left>=64&&r.width>=W.innerWidth*0.42&&!isRightNp));
      if(isRightNp){
        el.setAttribute('data-w-right-np','1');
      }else if(isSidebar){
        el.setAttribute('data-w-sidebar','1');
      }else if((isPage||isTopGrad)&&(isDark||hasGrad)){
        el.setAttribute('data-w-base','1');
      }else if(!isPage&&isDark&&r.height<260&&el.getAttribute('data-w-card')!=='1'){
        el.setAttribute('data-w-card','1');
      }
    }
  }

  function applyAll(){
    D.documentElement.style.setProperty('--w-wp-blur',cfg.blur+'px');
    D.documentElement.style.setProperty('--w-wp-dim',(cfg.dim/100).toFixed(2));
    var active=!!(wpUrl&&cfg.on);
    D.documentElement.classList.toggle('w-wp-full',active);
    if(active){
      gWrap.style.display='block';
      if(wpIsVid){
        forceMuteVid();
        gi.style.display='none';
        if(gi.src)gi.removeAttribute('src');
        gv.style.display='block';
        if(gv.src!==wpUrl){
          gv.src=wpUrl;
          gv.load();
          forceMuteVid();
        }
        if(gv.paused)gv.play().catch(function(){});
      }else{
        gv.pause();
        gv.style.display='none';
        if(gv.src)gv.removeAttribute('src');
        gi.style.display='block';
        if(gi.src!==wpUrl)gi.src=wpUrl;
      }
    }else{
      gv.pause();
      gWrap.style.display='none';
    }
    placeDesktopGear();
    styleSearchBar();
    keepBottomNav();
    findNp();
    injectLibraryBtn();
    checkMenuOpen();
    scanSurfaces();
    syncLyricsAutoScroll();
  }

  var deb=null;
  if(W.MutationObserver){
    new MutationObserver(function(){
      placeDesktopGear();
      styleSearchBar();
      lockHeroCard();
      if(deb)return;
      deb=setTimeout(function(){deb=null;keepBottomNav();findNp();injectLibraryBtn();checkMenuOpen();scanSurfaces();syncLyricsAutoScroll();},150);
    }).observe(D.body,{childList:true,subtree:true});
  }
  W.addEventListener('timeupdate',syncLyricsAutoScroll,true);
  loadBlob();
  applyAll();
  setInterval(function(){if(wpIsVid)forceMuteVid();placeDesktopGear();styleSearchBar();lockHeroCard();keepBottomNav();findNp();injectLibraryBtn();checkMenuOpen();scanSurfaces();syncLyricsAutoScroll();},250);
})();
/*WRLDIFY_WP_END*/
/*WRLDIFY_EXTRA_START*/
(function(){
  if(window.__wExtraInit)return;window.__wExtraInit=true;
  var D=document,W=window;
  function getField(e){
    var nodes=[e&&e.target,D.activeElement];
    for(var i=0;i<nodes.length;i++){
      var n=nodes[i];
      if(!n||!n.tagName)continue;
      var t=n.tagName.toLowerCase();
      if(t==='input'||t==='textarea'||t==='select'||n.isContentEditable)return n;
    }
    return null;
  }
  function isSpace(e){
    if(!e)return false;
    if(e.key===' '||e.code==='Space'||e.keyCode===32||e.which===32)return true;
    return typeof e.data==='string'&&e.data.length>0&&e.data.slice(-1)===' ';
  }
  var valDesc=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  function insertSpaceIfMissing(inp,bVal,bPos){
    if(!inp||inp.tagName!=='INPUT')return;
    var cur=inp.value||'',pos=(typeof inp.selectionStart==='number')?inp.selectionStart:cur.length;
    if(cur.length>bVal.length&&pos>0&&cur.charAt(pos-1)===' ')return;
    var at=(typeof bPos==='number'&&bPos<=cur.length)?bPos:cur.length;
    var next=cur.slice(0,at)+' '+cur.slice(at);
    inp.__wSpVal=next;inp.__wSpAt=Date.now();
    if(valDesc&&valDesc.set)valDesc.set.call(inp,next);else inp.value=next;
    try{if(inp._valueTracker&&inp._valueTracker.setValue)inp._valueTracker.setValue(cur);}catch(err){}
    try{inp.setSelectionRange(at+1,at+1);}catch(err){}
    inp.dispatchEvent(new Event('input',{bubbles:true}));
  }
  var origPD=Event.prototype.preventDefault;
  Event.prototype.preventDefault=function(){
    if((this.type==='keydown'||this.type==='keypress'||this.type==='beforeinput')&&getField(this)&&isSpace(this))return;
    return origPD.apply(this,arguments);
  };
  if(valDesc&&valDesc.set&&valDesc.get){
    Object.defineProperty(HTMLInputElement.prototype,'value',{
      get:function(){return valDesc.get.call(this);},
      set:function(v){
        if(this.__wSpAt&&(Date.now()-this.__wSpAt)<280&&typeof v==='string'&&this.__wSpVal===v+' ')v=this.__wSpVal;
        return valDesc.set.call(this,v);
      },configurable:true
    });
  }
  ['keydown','keypress','keyup','beforeinput'].forEach(function(ev){
    W.addEventListener(ev,function(e){
      var f=getField(e);if(!f)return;
      if(isSpace(e)||e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='l'||e.key==='L'||e.key==='m'||e.key==='M'||e.key==='/')e.stopPropagation();
      if((ev==='keydown'||ev==='beforeinput')&&isSpace(e)&&f.tagName==='INPUT'){
        var bv=f.value||'',bp=(typeof f.selectionStart==='number')?f.selectionStart:bv.length;
        setTimeout(function(){insertSpaceIfMissing(f,bv,bp);},18);
      }
    },true);
  });
})();
/*WRLDIFY_EXTRA_END*/


/*WRLDIFY_VIDEOS_START*/
(function(){
  if(window.__wVaultVideos)return;
  window.__wVaultVideos=true;
  var D=document,W=window,STORE='wrldify_custom_vids_v1';
  var BASE_VIDEOS=[
    {id:'MVAr4hYG7oE',title:'Off The Rip (Studio Session)',cat:'Studio Sessions',sub:'Feb 12, 2019 • Beverly Hills Studio'},
    {id:'GNCOvFhAfRQ',title:'Rental (Studio Session)',cat:'Studio Sessions',sub:'ChrisLongFilms • Nov 10, 2018 Hollywood, CA'},
    {id:'MjI3jTocOa8',title:'Sometimes (Studio Session)',cat:'Studio Sessions',sub:'ChrisLongFilms • Dec 3, 2018 Los Angeles, CA'},
    {id:'LEsI74jNAVE',title:'Party By Myself (RAW Studio Video)',cat:'Studio Sessions',sub:'ChrisLongFilms • Uncut Studio Footage'},
    {id:'RUSupfc9dj4',title:'RUN (Studio Session)',cat:'Studio Sessions',sub:'ChrisLongFilms • Uncut Studio Vault'},
    {id:'wDZCmLZrVzk',title:'Murder Rate (Studio Session) [Part 1]',cat:'Studio Sessions',sub:'ChrisLongFilms • Encino, CA (Prod. Wheezy)'},
    {id:'3Vm6XrFtmFc',title:'Condone It (Studio Session) [Part 1]',cat:'Studio Sessions',sub:'ChrisLongFilms • Hollywood, CA'},
    {id:'5VmwRdGLzUE',title:'Extra (Studio Session)',cat:'Studio Sessions',sub:'ChrisLongFilms • Sept 26, 2019 Encino, CA'},
    {id:'33y8W6yWUnM',title:'Rich Off Rap (Studio Session)',cat:'Studio Sessions',sub:'ChrisLongFilms • Studio Vault'},
    {id:'y-9TG7SRxJI',title:'Time (Studio Session)',cat:'Studio Sessions',sub:'ChrisLongFilms • Encino Studio Vault'},
    {id:'jUi12pP_NGA',title:'Seezyn Studio Interview & Session',cat:'Studio Sessions',sub:'ChrisLongFilms • Behind The Boards'},
    {id:'igc1wYW448w',title:'Spits Fire OVER AN HOUR! (Tim Westwood)',cat:'Freestyles',sub:'TimWestwoodTV • Capital XTRA Full Session'},
    {id:'fSoT13msPe4',title:'Hour of Fire Over Eminem Beats! (Tim Westwood)',cat:'Freestyles',sub:'TimWestwoodTV • Full 1-Hour Session'},
    {id:'QVK5ea5taNk',title:'Best of Tim Westwood 1-Hour Freestyles',cat:'Freestyles',sub:'TimWestwoodTV • Legendary Vault'},
    {id:'sFCd6fzkHZY',title:'Chasethemoney Freestyle',cat:'Freestyles',sub:'ChrisLongFilms • Sept 23, 2019 Encino House'},
    {id:'gM-rEBd7o3o',title:'Insane 21 Minute Freestyle (G Herbo & Hit-Boy)',cat:'Freestyles',sub:'No Jumper • Filmed by Chris Long'},
    {id:'HNnhDkX-ZSE',title:'Outcast Freestyle',cat:'Freestyles',sub:'ChrisLongFilms • July 16, 2019 Encino Vault'},
    {id:'ySO4m7WNXDY',title:'Funk Flex Freestyle #101',cat:'Freestyles',sub:'HOT 97 • Classic Radio Freestyle'},
    {id:'WTDuXSyINLo',title:'Funk Flex Freestyle #127',cat:'Freestyles',sub:'HOT 97 • Extended Off-Top'},
    {id:'t-kwJJl3hB0',title:'Funk Flex Freestyle #134',cat:'Freestyles',sub:'HOT 97 • Studio Session'},
    {id:'r7xYF-4W8zU',title:'Fire In The Booth (Full EP)',cat:'Freestyles',sub:'Charlie Sloth • BBC Radio 1Xtra'},
    {id:'wft5qQVL6LI',title:'Eminem Beats Freestyle (Tim Westwood)',cat:'Freestyles',sub:'TimWestwoodTV • Just Lose It Beat'},
    {id:'mzB1VGEGcSU',title:'Lucid Dreams (Official Music Video)',cat:'Music Videos',sub:'Lyrical Lemonade • Dir. Cole Bennett'},
    {id:'ffErPokdSWA',title:'Lucid Dreams (Behind The Scenes)',cat:'Music Videos',sub:'Lyrical Lemonade • On-Set Footage'},
    {id:'5SejM_hBvMM',title:'Lean Wit Me (Official Music Video)',cat:'Music Videos',sub:'Grade A • Goodbye & Good Riddance'},
    {id:'RRl_C73vFtQ',title:'Black & White (Official Music Video)',cat:'Music Videos',sub:'Grade A • Goodbye & Good Riddance'},
    {id:'JdXubSf5YUc',title:'Doomsday (with Cordae) [Official Music Video]',cat:'Music Videos',sub:'Lyrical Lemonade • Dir. Cole Bennett'},
    {id:'ddoFu4sDXpU',title:'Tell Me U Luv Me (ft. Trippie Redd) [Official Video]',cat:'Music Videos',sub:'Lyrical Lemonade • Dir. Cole Bennett'},
    {id:'QurRU2tyOFA',title:'No Issue (with Future) [Official Music Video]',cat:'Music Videos',sub:'Lyrical Lemonade • WRLD ON DRUGS'},
    {id:'BoKlbFPIAPs',title:'All Girls Are The Same (Official Visualizer)',cat:'Music Videos',sub:'Grade A • Goodbye & Good Riddance'},
    {id:'bUfaMXQdun0',title:'Armed & Dangerous (Official Visualizer)',cat:'Music Videos',sub:'Grade A • Goodbye & Good Riddance'},
    {id:'FAaCA2EYgmI',title:'Europe With Juice WRLD (Tour Documentary)',cat:'Music Videos',sub:'ChrisLongFilms • Greece, London & Leeds 2019'}
  ];

  function getCustom(){
    try{return JSON.parse(localStorage.getItem(STORE)||'[]');}catch(e){return[];}
  }
  function saveCustom(arr){
    try{localStorage.setItem(STORE,JSON.stringify(arr));}catch(e){}
  }
  function allVideos(){return getCustom().concat(BASE_VIDEOS);}
  function parseYtId(raw){
    if(!raw)return '';
    raw=raw.trim();
    if(/^[a-zA-Z0-9_-]{11}$/.test(raw))return raw;
    var m=raw.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return m?m[1]:'';
  }
  function pauseVaultAudio(){
    D.querySelectorAll('audio').forEach(function(a){try{if(!a.paused)a.pause();}catch(e){}});
  }

  var css=D.createElement('style');
  css.textContent=[
    '.w-vid-card{position:relative;overflow:hidden;border-radius:10px;min-height:110px;padding:16px;cursor:pointer;background:linear-gradient(135deg,#be185d 0%,#4c0519 100%);display:flex;flex-direction:column;justify-content:space-between;transition:transform .18s ease,filter .18s ease;user-select:none}',
    '.w-vid-card:hover{transform:translateY(-2px);filter:brightness(1.08)}',
    '.w-vid-card-title{font-size:18px;font-weight:800;color:#fff;letter-spacing:-0.02em;z-index:2;line-height:1.2}',
    '.w-vid-card-sub{font-size:11px;font-weight:700;color:rgba(255,255,255,0.78);z-index:2;margin-top:4px}',
    '.w-vid-card-thumb{position:absolute;right:-8px;bottom:-10px;width:78px;height:78px;border-radius:8px;object-fit:cover;transform:rotate(22deg);box-shadow:0 8px 20px rgba(0,0,0,0.5);pointer-events:none}',
    '#w-vid-modal{position:fixed;inset:0;z-index:99999;background:rgba(8,8,12,0.84);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);display:none;align-items:center;justify-content:center;padding:14px}',
    '#w-vid-modal.open{display:flex}',
    '#w-vid-modal .w-vid-body>:not(.w-vid-stage):not(.w-vid-now):not(.w-vid-tabs):not(.w-vid-grid):not(.w-vid-add),#w-vid-modal .w-vid-sbox>:not(input){display:none!important}',
    '.w-vid-box{width:100%;max-width:960px;max-height:90vh;background:rgba(20,20,28,0.94);border:1px solid rgba(255,255,255,0.12);border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,0.7);display:flex;flex-direction:column;overflow:hidden;color:#fff}',
    '.w-vid-hdr{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid rgba(255,255,255,0.08);gap:10px}',
    '.w-vid-close{background:rgba(255,255,255,0.1);border:none;color:#fff;width:32px;height:32px;border-radius:50%;font-size:16px;cursor:pointer}',
    '.w-vid-body{overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:14px}',
    '.w-vid-stage{position:relative;flex:0 0 auto;width:100%;height:0;padding-top:56.25%;background:#000;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,0.1)}',
    '.w-vid-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}',
    '.w-vid-now{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
    '.w-vid-ytbtn{background:#ff0033;color:#fff;text-decoration:none;font-size:12px;font-weight:700;padding:7px 12px;border-radius:999px;white-space:nowrap}',
    '.w-vid-tabs{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.w-vid-sbox{flex:1;min-width:160px;display:flex}',
    '.w-vid-tab{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.1);color:#ddd;padding:6px 13px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer}',
    '.w-vid-tab.active{background:#fff;color:#111;border-color:#fff}',
    '.w-vid-search{width:100%;flex:1;min-width:150px;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.12);border-radius:999px;padding:7px 13px;color:#fff;font-size:12px;outline:none}',
    '.w-vid-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}',
    '.w-vid-item{background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);border-radius:12px;overflow:hidden;cursor:pointer;transition:transform .15s,background .15s}',
    '.w-vid-item:hover,.w-vid-item.playing{background:rgba(255,255,255,0.13);border-color:#f43f5e;transform:translateY(-2px)}',
    '.w-vid-thumbwrap{position:relative;aspect-ratio:16/9;background:#111}',
    '.w-vid-thumbwrap img{width:100%;height:100%;object-fit:cover;display:block}',
    '.w-vid-badge{position:absolute;bottom:6px;left:6px;background:rgba(0,0,0,0.78);color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:5px}',
    '.w-vid-meta{padding:10px}',
    '.w-vid-ititle{font-size:13px;font-weight:700;color:#fff;line-height:1.3;margin-bottom:3px}',
    '.w-vid-isub{font-size:11px;color:rgba(255,255,255,0.6)}',
    '.w-vid-add{display:flex;gap:8px;flex-wrap:wrap;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08)}'
  ].join('\n');
  D.head.appendChild(css);

  var modal=D.createElement('div');
  modal.id='w-vid-modal';
  modal.innerHTML=[
    '<div class="w-vid-box">',
    '  <div class="w-vid-hdr">',
    '    <div><div style="font-size:16px;font-weight:800">Juice WRLD • Videos &amp; Studio Sessions</div><div id="w-vid-count" style="font-size:11px;color:rgba(255,255,255,0.6)">32+ videos • Freestyles, raw studio footage &amp; official visuals</div></div>',
    '    <button class="w-vid-close" id="w-vid-close" aria-label="Close">✕</button>',
    '  </div>',
    '  <div class="w-vid-body">',
    '    <div class="w-vid-stage"><iframe id="w-vid-frame" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>',
    '    <div class="w-vid-now">',
    '      <div><div id="w-vid-cur-title" style="font-size:15px;font-weight:800"></div><div id="w-vid-cur-sub" style="font-size:12px;color:rgba(255,255,255,0.65)"></div></div>',
    '      <a id="w-vid-ytlink" class="w-vid-ytbtn" target="_blank" rel="noopener">Open on YouTube ↗</a>',
    '    </div>',
    '    <div class="w-vid-tabs" id="w-vid-tabs">',
    '      <button class="w-vid-tab active" data-cat="All">All</button>',
    '      <button class="w-vid-tab" data-cat="Studio Sessions">Studio Sessions</button>',
    '      <button class="w-vid-tab" data-cat="Freestyles">Freestyles</button>',
    '      <button class="w-vid-tab" data-cat="Music Videos">Music Videos</button>',
    '      <span class="w-vid-sbox"><input id="w-vid-search" class="w-vid-search" placeholder="Filter titles, eras, freestyles..." /></span>',
    '    </div>',
    '    <div class="w-vid-grid" id="w-vid-grid"></div>',
    '    <div class="w-vid-add">',
    '      <input id="w-vid-url" class="w-vid-search" placeholder="Paste YouTube URL or ID to save..." />',
    '      <input id="w-vid-name" class="w-vid-search" placeholder="Title (e.g. Rental Studio Session)" />',
    '      <button id="w-vid-save" class="w-vid-tab active">+ Add Video</button>',
    '    </div>',
    '  </div>',
    '</div>'
  ].join('');
  D.body.appendChild(modal);

  new MutationObserver(function(muts){
    muts.forEach(function(m){
      m.addedNodes.forEach(function(n){
        if(n.nodeType===1&&!(n.className&&String(n.className).indexOf('w-vid-')!==-1)){
          try{n.remove();}catch(e){}
        }
      });
    });
  }).observe(modal,{childList:true,subtree:true});

  var curCat='All',curQuery='',curId=BASE_VIDEOS[0].id;
  function playVideo(v){
    curId=v.id;
    pauseVaultAudio();var b=D.querySelector('.w-vid-body');if(b)b.scrollTo({top:0,behavior:'smooth'});
    D.getElementById('w-vid-frame').src='https://www.youtube-nocookie.com/embed/'+v.id+'?autoplay=1&rel=0';
    D.getElementById('w-vid-cur-title').textContent=v.title;
    D.getElementById('w-vid-cur-sub').textContent=v.sub;
    D.getElementById('w-vid-ytlink').href='https://www.youtube.com/watch?v='+v.id;
    renderGrid();
  }
  function renderGrid(){
    var grid=D.getElementById('w-vid-grid');
    if(!grid)return;
    var q=curQuery.toLowerCase();
    var all=allVideos();
    var list=all.filter(function(v){
      var okCat=(curCat==='All'||v.cat===curCat);
      var okQ=(!q||v.title.toLowerCase().indexOf(q)!==-1||v.sub.toLowerCase().indexOf(q)!==-1);
      return okCat&&okQ;
    });
    var cnt=D.getElementById('w-vid-count');
    if(cnt)cnt.textContent=list.length+' videos showing ('+all.length+' total) • Freestyles, studio sessions & visuals';
    grid.innerHTML=list.map(function(v){
      var cls=v.id===curId?'w-vid-item playing':'w-vid-item';
      return '<div class="'+cls+'" data-vid="'+v.id+'">'+
        '<div class="w-vid-thumbwrap"><img loading="lazy" src="https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg" alt=""><span class="w-vid-badge">'+v.cat+'</span></div>'+
        '<div class="w-vid-meta"><div class="w-vid-ititle">'+v.title+'</div><div class="w-vid-isub">'+v.sub+'</div></div>'+
      '</div>';
    }).join('');
    grid.querySelectorAll('.w-vid-item').forEach(function(el){
      el.onclick=function(){
        var found=allVideos().find(function(x){return x.id===el.getAttribute('data-vid');});
        if(found)playVideo(found);
      };
    });
  }
  function openTheater(cat){
    curCat=cat||'All';
    D.querySelectorAll('#w-vid-tabs .w-vid-tab').forEach(function(b){
      b.classList.toggle('active',b.getAttribute('data-cat')===curCat);
    });
    modal.classList.add('open');
    var first=allVideos().find(function(v){return curCat==='All'||v.cat===curCat;})||BASE_VIDEOS[0];
    playVideo(first);
  }
  function closeTheater(){
    modal.classList.remove('open');
    D.getElementById('w-vid-frame').src='';
  }

  D.getElementById('w-vid-close').onclick=closeTheater;
  modal.onclick=function(e){if(e.target===modal)closeTheater();};
  W.addEventListener('keydown',function(e){if(e.key==='Escape'&&modal.classList.contains('open'))closeTheater();});
  D.querySelectorAll('#w-vid-tabs .w-vid-tab').forEach(function(b){
    b.onclick=function(){
      curCat=b.getAttribute('data-cat');
      D.querySelectorAll('#w-vid-tabs .w-vid-tab').forEach(function(x){x.classList.toggle('active',x===b);});
      renderGrid();
    };
  });
  D.getElementById('w-vid-search').oninput=function(e){curQuery=e.target.value||'';renderGrid();};
  D.getElementById('w-vid-save').onclick=function(){
    var id=parseYtId(D.getElementById('w-vid-url').value);
    var title=(D.getElementById('w-vid-name').value||'').trim()||'Custom Juice WRLD Video';
    if(!id){alert('Paste a valid YouTube video URL or 11-character video ID.');return;}
    var list=getCustom();
    list.unshift({id:id,title:title,cat:'Studio Sessions',sub:'Custom Vault Addition'});
    saveCustom(list);
    D.getElementById('w-vid-url').value='';
    D.getElementById('w-vid-name').value='';
    playVideo(list[0]);
  };

  function injectCard(){
    if(D.getElementById('w-browse-videos-card'))return;
    var headings=D.querySelectorAll('h1,h2,h3,div,span');
    var browseGrid=null;
    for(var i=0;i<headings.length;i++){
      if((headings[i].textContent||'').trim()==='Browse the vault'){
        var sib=headings[i].nextElementSibling;
        if(sib&&sib.children&&sib.children.length>=3){browseGrid=sib;break;}
      }
    }
    if(browseGrid){
      var card=D.createElement('div');
      card.id='w-browse-videos-card';
      card.className='w-vid-card';
      card.innerHTML='<div><div class="w-vid-card-title">Videos &amp; Sessions</div><div class="w-vid-card-sub">32+ Freestyles • Studio • MVs</div></div><img class="w-vid-card-thumb" src="https://i.ytimg.com/vi/GNCOvFhAfRQ/hqdefault.jpg" alt="">';
      card.onclick=function(){openTheater('All');};
      browseGrid.appendChild(card);
    }
    var pills=D.querySelectorAll('button');
    for(var j=0;j<pills.length;j++){
      if((pills[j].textContent||'').trim()==='Recording Sessions'&&pills[j].parentElement&&!D.getElementById('w-pill-videos')){
        var p=pills[j].cloneNode(true);
        p.id='w-pill-videos';
        p.textContent='Videos & Sessions';
        p.onclick=function(e){e.preventDefault();e.stopPropagation();openTheater('All');};
        pills[j].parentElement.appendChild(p);
        break;
      }
    }
  }
  setInterval(injectCard,1200);
  injectCard();
})();
/*WRLDIFY_VIDEOS_END*/


/*WRLDIFY_DIMFIX_START*/
(function(){
  if(window.__wDimFix)return;
  window.__wDimFix=true;
  var D=document,W=window,KEY='wrldify_wp_v4';
  function getCfg(){try{return JSON.parse(localStorage.getItem(KEY)||'{}');}catch(e){return{};}}
  function saveDim(v){
    try{
      var c=getCfg();
      c.dim=v;
      if('darkness' in c)c.darkness=v;
      if('dimPct' in c)c.dimPct=v;
      localStorage.setItem(KEY,JSON.stringify(c));
    }catch(e){}
  }
  function findDimSlider(){
    var sliders=D.querySelectorAll('input[type="range"]');
    for(var i=0;i<sliders.length;i++){
      var sl=sliders[i];
      var prev=sl.previousElementSibling;
      if(prev&&/Darkness\s*Dim/i.test(prev.textContent||''))return sl;
      var wrap=sl.parentElement;
      if(wrap&&wrap.querySelectorAll('input[type="range"]').length===1&&/Darkness\s*Dim/i.test(wrap.textContent||''))return sl;
    }
    return sliders.length>=2?sliders[sliders.length-1]:null;
  }
  function findWallpaperMedia(){
    var known=D.querySelector('#w-wp-bg,#w-wp-wrap,#w-wp-vid,#w-wp-img,[id*="wp-bg"],[id*="wp-wrap"]');
    if(known)return known;
    var els=D.querySelectorAll('video,img,div');
    var best=null,bestArea=0;
    for(var i=0;i<els.length;i++){
      var el=els[i];
      if(el.id==='w-wp-dim-fix'||el.id==='root'||el.closest('#w-vid-modal'))continue;
      if(el.closest('#root')&&el.tagName==='DIV'&&!el.style.backgroundImage)continue;
      var st=W.getComputedStyle(el);
      if((st.position==='fixed'||st.position==='absolute')&&st.display!=='none'&&st.visibility!=='hidden'&&parseFloat(st.opacity||'1')>0){
        if(el.tagName==='DIV'&&(st.backgroundImage==='none'||!st.backgroundImage))continue;
        var r=el.getBoundingClientRect();
        var area=r.width*r.height;
        if(r.width>=W.innerWidth*0.85&&r.height>=W.innerHeight*0.85&&area>=bestArea){
          best=el;bestArea=area;
        }
      }
    }
    return best;
  }
  function syncDim(){
    var sl=findDimSlider();
    var cfg=getCfg();
    var raw=sl?Number(sl.value):(cfg.dim!==undefined?Number(cfg.dim):(cfg.darkness!==undefined?Number(cfg.darkness):(cfg.dimPct!==undefined?Number(cfg.dimPct):38)));
    if(isNaN(raw))raw=38;
    var alpha=raw>1?Math.min(0.95,Math.max(0,raw/100)):Math.min(0.95,Math.max(0,raw));
    var wp=findWallpaperMedia();
    var ov=D.getElementById('w-wp-dim-fix');
    if(!wp||cfg.enabled===false||cfg.on===false){
      if(ov)ov.style.display='none';
      return;
    }
    if(!ov){
      ov=D.createElement('div');
      ov.id='w-wp-dim-fix';
      ov.style.cssText='position:fixed;inset:0;pointer-events:none;background:#000;transform:translateZ(0);transition:opacity .06s linear';
    }
    var z=W.getComputedStyle(wp).zIndex;
    ov.style.zIndex=(z&&z!=='auto')?z:'0';
    ov.style.display='block';
    ov.style.opacity=String(alpha);
    if(ov.previousElementSibling!==wp)wp.insertAdjacentElement('afterend',ov);
  }
  D.addEventListener('input',function(e){
    if(e.target&&e.target.type==='range'){
      var sl=findDimSlider();
      if(sl===e.target){saveDim(Number(sl.value));syncDim();}
    }
  },true);
  D.addEventListener('change',function(e){
    if(e.target&&e.target.type==='range'){
      var sl=findDimSlider();
      if(sl===e.target){saveDim(Number(sl.value));syncDim();}
    }
  },true);
  D.addEventListener('click',function(){setTimeout(syncDim,40);},true);
  setInterval(syncDim,250);
  syncDim();
})();
/*WRLDIFY_DIMFIX_END*/



/*WRLDIFY_VIDSCROLL_START*/
(function(){
  if(window.__wVidScrollFix)return;
  window.__wVidScrollFix=true;
  var D=document,W=window;
  var st=D.createElement('style');
  st.textContent=[
    'html.w-vid-lock,body.w-vid-lock{overflow:hidden!important;overscroll-behavior:none!important}',
    '#w-vid-modal{position:fixed!important;inset:0!important;background:rgba(8,8,12,0.95)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;overflow:hidden!important;overscroll-behavior:none!important;z-index:2147483646!important}',
    '#w-vid-modal .w-vid-box{background:#14141c!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;max-height:90%!important;overflow:hidden!important}',
    '#w-vid-modal .w-vid-body{overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch!important;overscroll-behavior:contain!important;overflow-anchor:none!important}',
    '#w-vid-modal .w-vid-item{background:#1e1e28!important;transform:none!important;transition:none!important;overflow-anchor:none!important}',
    '#w-vid-modal .w-vid-item.playing{background:#2d1620!important;border-color:#f43f5e!important}'
  ].join('\n');
  D.head.appendChild(st);
  function syncLock(){
    var m=D.getElementById('w-vid-modal');
    var open=!!(m&&m.classList.contains('open'));
    D.documentElement.classList.toggle('w-vid-lock',open);
    if(D.body)D.body.classList.toggle('w-vid-lock',open);
  }
  setInterval(syncLock,150);
  D.addEventListener('click',function(){setTimeout(syncLock,10);},true);
  W.addEventListener('keydown',function(){setTimeout(syncLock,10);},true);
})();
/*WRLDIFY_VIDSCROLL_END*/






/*WRLDIFY_HEROFIX_START*/
(function(){
  if(window.__wHeroFix)return;
  window.__wHeroFix=true;
  var D=document,W=window;

  function hasCustomWp(){
    try{
      var raw=localStorage.getItem('wrldify_wp_v4');
      if(!raw)return false;
      var cfg=JSON.parse(raw);
      return !!(cfg&&(cfg.enabled!==false)&&(cfg.url||cfg.type||cfg.active));
    }catch(e){
      return !!D.querySelector('#w-wp-vid,#w-wp-img,[data-w-wp]');
    }
  }

  function fixTopHeaderTint(){
    var wpOn=hasCustomWp()||!!D.querySelector('#w-wp-vid,#w-wp-img');
    if(!wpOn)return;
    var vh=W.innerHeight||800;
    var vw=W.innerWidth||400;
    var divs=D.querySelectorAll('div,section,header,main');
    for(var i=0;i<divs.length;i++){
      var el=divs[i];
      if(!el||el.id==='w-vid-modal'||el.closest('#w-vid-modal')||el.id==='w-failover-badge')continue;
      var r=el.getBoundingClientRect();
      if(r.left>2||r.width<vw-4||r.top>2||r.height<100||r.bottom>=vh*0.95)continue;
      var cs=W.getComputedStyle(el);
      var bgImg=cs.backgroundImage||'';
      var bgCol=cs.backgroundColor||'';
      var rad=parseFloat(cs.borderRadius)||0;
      if(rad<=2&&(bgImg.indexOf('gradient')!==-1||(bgCol&&bgCol!=='rgba(0, 0, 0, 0)'&&bgCol!=='transparent'))){
        el.style.setProperty('background','transparent','important');
        el.style.setProperty('background-image','none','important');
      }
    }
  }

  setInterval(fixTopHeaderTint,250);
  D.addEventListener('click',function(){
    setTimeout(fixTopHeaderTint,30);
    setTimeout(fixTopHeaderTint,200);
  },true);
  W.addEventListener('popstate',function(){setTimeout(fixTopHeaderTint,50);});
})();
/*WRLDIFY_HEROFIX_END*/



/*WRLDIFY_FAILOVER_START*/
(function(){
  if(window.__wApiFailover)return;
  window.__wApiFailover=true;
  var D=document,W=window,DB_NAME='wrldify_vault_cache_db',STORE='api_cache_v3';
  var JWV_PROXY='/api/jwv';
  var JWV_CDN='https://media.juicewrldvault.com';
  var CATALOG_CACHE_KEY='__jwv_catalog_cache_v4__';
  var CATALOG_TTL=6*60*60*1000;
  var lastTitle='',isOffline=false,pollTimer=null;
  var urlTitleMap={},streamMap={},fallbackStreamMap={},songById={},cachedVaultPromise=null;
  var coverPool=[],eraCoverMap={};
  var origFetch=W.fetch?W.fetch.bind(W):null;

  var COVERS={
    GBGR:JWV_CDN+'/images/juice-wrld-live-covers/76740d3ad1dfd053cdb5d693d7679e0e15860e246480d1537592369bc0a30ac0.png',
    DRFL:JWV_CDN+'/images/staff-edits/death-race-v2-4873bbb9-5469-45f8-8374-2fbd30463c43.webp',
    DRFL_TV:JWV_CDN+'/images/staff-edits/show-stopper-b193f955-ea39-490e-977e-b0cd74fb4d27.webp',
    WOD:JWV_CDN+'/images/juice-wrld-live-covers/f30f025c5e51abbe0a7c32174508cf2541c74208c572bc9c935c216fdcbcfcf5.png',
    LND:JWV_CDN+'/images/juice-wrld-live-covers/7c47b3862bcef30c4608da08ca3c31b57076563ddaed65c0ff74b81c4bedce4e.png',
    FD:JWV_CDN+'/images/staff-edits/fighting-demons-v1-ec315899-14c4-41a8-8add-152ecadd8887.webp',
    TPNE:JWV_CDN+'/images/juice-wrld-live-covers/da2870782f306812cfad7ceaf53aad5981e0834cfd22838f489031c0f5c4f3fc.png',
    OUT:JWV_CDN+'/images/staff-edits/abyss-c90f6533-b814-48e6-948f-40d9792fa1a0.webp',
    EP999:JWV_CDN+'/images/staff-edits/999-36bb352e-95d1-4736-90f4-02ab62c6b78b.webp',
    HIH999:JWV_CDN+'/images/uploads/no-love-no-trust-999-v2-aa56c148-eeda-4cdf-b7cd-065349410963.webp',
    SC:JWV_CDN+'/images/staff-edits/triple-9-ac24790c-60e4-470c-b2fe-fdbefb9f18bb.webp',
    JUTE:JWV_CDN+'/images/uploads/faded-6f29775d-c2bc-4d9c-8ce0-c24ff6c4cbd7.webp',
    AFF:JWV_CDN+'/images/uploads/poltergeist-6f1bbb2a-a118-4732-99ef-b6e7ffa915b0.webp',
    BDM:JWV_CDN+'/images/uploads/repo-v1-d8fe1df7-fe8e-4f01-9d0a-44297d5af89c.webp',
    SMULE:JWV_CDN+'/images/staff-edits/star-of-the-show-115e4a1d-28f6-44e5-b731-f938df496a63.webp',
    KILLS:JWV_CDN+'/images/uploads/cavalier-v1-546c2091-644a-4af8-adc1-0b46f99568d5.webp',
    YT:JWV_CDN+'/images/staff-edits/bandit-v1-16ad73b7-e92f-4d22-90c9-e21579c6bcfa.webp',
    MAIN:JWV_CDN+'/images/staff-edits/bandit-with-youngboy-never-broke-again-v1-a6e97af7-2862-43f9-b195-72f2f05cf3e3.webp',
    SESS:JWV_CDN+'/images/uploads/fighting-demons-sessions-5f0173a9-10a6-4800-b7b3-1e10bfb5d8bc.webp'
  };

  var ASSET_REMAP={
    '/assets/gbgr.webp':COVERS.GBGR,
    '/assets/drfl.webp':COVERS.DRFL,
    '/assets/drfl_tv.webp':COVERS.DRFL_TV,
    '/assets/wod.webp':COVERS.WOD,
    '/assets/posthumous.webp':COVERS.LND,
    '/assets/outsiderz.webp':COVERS.OUT,
    '/assets/999.webp':COVERS.EP999,
    '/assets/hih_999.webp':COVERS.HIH999,
    '/assets/soundcloud.webp':COVERS.SC,
    '/assets/jute.webp':COVERS.JUTE,
    '/assets/aff.webp':COVERS.AFF,
    '/assets/bdm.webp':COVERS.BDM,
    '/assets/smule.webp':COVERS.SMULE,
    '/assets/kills.webp':COVERS.KILLS,
    '/assets/youtube.webp':COVERS.YT
  };

  eraCoverMap={
    'Smule':COVERS.SMULE,
    'jute':COVERS.JUTE,
    'SoundCloud':COVERS.SC,
    'afflictions':COVERS.AFF,
    'HIH 999':COVERS.HIH999,
    'jw 999':COVERS.EP999,
    'bdm':COVERS.BDM,
    'ND':COVERS.HIH999,
    'GB&GR':COVERS.GBGR,
    'Mainstream':COVERS.MAIN,
    "KILL'S WRLD":COVERS.KILLS,
    'WOD':COVERS.WOD,
    'DRFL':COVERS.DRFL,
    'DRFL (TV)':COVERS.DRFL_TV,
    'OUT':COVERS.OUT,
    'POST':COVERS.LND,
    'YouTube':COVERS.YT
  };

  var EXACT_ERAS=[
    {id:1,name:'Smule',description:'Early Smule vocal recordings',time_frame:'2015',play_count:120},
    {id:2,name:'jute',description:'JUICED UP THE EP sessions',time_frame:'2016',play_count:180},
    {id:3,name:'SoundCloud',description:'Early SoundCloud uploads & loosies',time_frame:'2016-2017',play_count:340},
    {id:4,name:'TTZ',description:'The Twilight Zone EP sessions',time_frame:'2016',play_count:150},
    {id:5,name:'afflictions',description:'Affliction era recordings',time_frame:'2017',play_count:160},
    {id:6,name:'HIH 999',description:'Heartbroken In Hollywood 9 9 9',time_frame:'2017',play_count:220},
    {id:7,name:'jw 999',description:'JuiceWRLD 9 9 9 EP sessions',time_frame:'2017',play_count:490},
    {id:8,name:'bdm',description:'BINGEDRINKINGMUSIC sessions',time_frame:'2017',play_count:210},
    {id:9,name:'ND',description:"NOTHING'S DIFFERENT </3",time_frame:'2017',play_count:310},
    {id:10,name:'GB&GR',description:'Goodbye & Good Riddance sessions',time_frame:'2018',play_count:980},
    {id:11,name:'Mainstream',description:'Mainstream Singles & Features',time_frame:'2018-2019',play_count:850},
    {id:12,name:"KILL'S WRLD",description:"KILL'S WRLD era sessions",time_frame:'2018',play_count:290},
    {id:13,name:'WOD',description:'WRLD ON DRUGS sessions',time_frame:'2018',play_count:620},
    {id:14,name:'DRFL',description:'Death Race For Love sessions',time_frame:'2019',play_count:940},
    {id:15,name:'DRFL (TV)',description:'Death Race For Love (TV Mixes)',time_frame:'2019',play_count:330},
    {id:16,name:'OUT',description:'Outsiders (JW3) studio sessions',time_frame:'2019',play_count:960},
    {id:17,name:'POST',description:'Posthumous vault & Legends Never Die',time_frame:'2020-2024',play_count:880},
    {id:18,name:'YouTube',description:'YouTube freestyles & exclusives',time_frame:'2017-2019',play_count:410}
  ];

  var VAULT_SPECS=[
    {q:'lucid',p:1},{q:'robbery',p:1},{q:'legends',p:1},{q:'wishing',p:1},
    {q:'bandit',p:1},{q:'righteous',p:1},{q:'empty',p:1},{q:'all girls',p:1},
    {q:'hear me',p:1},{q:'conversations',p:1},{q:'already dead',p:1},{q:'black',p:1},
    {q:'fine china',p:1},{q:'smile',p:1},{q:'armed',p:1},{q:'come',p:1},
    {q:'wrld',p:1},{q:'wrld',p:2},{q:'999',p:1},{q:'999',p:2},
    {q:'love',p:1},{q:'love',p:2},{q:'heart',p:1},{q:'night',p:1},
    {q:'life',p:1},{q:'life',p:2},{q:'feel',p:1},{q:'time',p:1},
    {q:'dead',p:1},{q:'star',p:1},{q:'high',p:1},{q:'perc',p:1},
    {q:'session',p:1},{q:'session',p:2},{q:'freestyle',p:1},{q:'remix',p:1}
  ];

  function buildJwvCdnUrl(kind,rawPath){
    if(!rawPath)return null;
    var p=String(rawPath).trim();
    if(!p)return null;
    if(/^https?:\/\//i.test(p))return p;
    p=p.replace(/^\/+/,'');
    return JWV_CDN+'/'+kind+'/'+p;
  }

  function mapStaticAssetUrl(u){
    if(!u||typeof u!=='string')return u;
    if(u.indexOf('media.juicewrldvault.com')!==-1&&u.indexOf('juicewrldapi.com')!==-1){
      var m=u.match(/[?&]path=([^&]+)/i);
      if(m&&m[1]){
        try{return decodeURIComponent(m[1]);}catch(e){}
      }
      var idx=u.indexOf('https://media.juicewrldvault.com');
      if(idx!==-1)return u.slice(idx);
    }
    for(var assetPath in ASSET_REMAP){
      if(u.indexOf(assetPath)!==-1)return ASSET_REMAP[assetPath];
    }
    if(u.indexOf('NOTHINGS%20DIFFERENT')!==-1||u.indexOf('NOTHINGS DIFFERENT')!==-1)return COVERS.HIH999;
    if(u.indexOf('Love%20Letter%20To%20You')!==-1||u.indexOf('Love Letter To You')!==-1)return COVERS.MAIN;
    return u;
  }

  function hashIdx(str,mod){
    if(!mod)return 0;
    var h=0,s=String(str||'');
    for(var i=0;i<s.length;i++)h=((h<<5)-h)+s.charCodeAt(i);
    return Math.abs(h)%mod;
  }

  function pickCoverForElement(img){
    var key=(img.alt||img.getAttribute('src')||img.baseURI||'wrld').toLowerCase();
    for(var eraName in eraCoverMap){
      if(eraCoverMap[eraName]&&key.indexOf(eraName.toLowerCase())!==-1){
        return eraCoverMap[eraName];
      }
    }
    var pool=coverPool.length?coverPool:[COVERS.GBGR,COVERS.DRFL,COVERS.LND,COVERS.WOD,COVERS.OUT,COVERS.FD,COVERS.TPNE,COVERS.EP999];
    return pool[hashIdx(key,pool.length)];
  }

  var imgSrcDesc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  if(imgSrcDesc&&imgSrcDesc.set){
    Object.defineProperty(HTMLImageElement.prototype,'src',{
      get:imgSrcDesc.get,
      set:function(v){
        if(typeof v==='string'){
          if(v.indexOf('media.juicewrldvault.com')!==-1&&v.indexOf('juicewrldapi.com')!==-1){v=mapStaticAssetUrl(v);}else if(isOffline){v=mapStaticAssetUrl(v);}
          if(isOffline&&v.indexOf('juicewrldapi.com')!==-1){
            v=pickCoverForElement(this);
          }
        }
        return imgSrcDesc.set.call(this,v);
      },
      configurable:true
    });
  }

  D.addEventListener('error',function(e){
    var el=e.target;
    if(!el)return;
    if(el.tagName==='IMG'){
      var cur=el.getAttribute('src')||'';
      if(cur&&cur.indexOf('media.juicewrldvault.com')===-1&&!el._wImgFixed){
        el._wImgFixed=true;
        e.stopImmediatePropagation();
        var mapped=mapStaticAssetUrl(cur);el.src=(mapped&&mapped!==cur)?mapped:pickCoverForElement(el);
      }
      return;
    }
    if(el.tagName==='AUDIO')triggerAudioFailover(el);
  },true);

  function openCacheDb(){
    return new Promise(function(resolve){
      if(!W.indexedDB)return resolve(null);
      try{
        var req=indexedDB.open(DB_NAME,2);
        req.onupgradeneeded=function(e){
          var db=e.target.result;
          if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);
        };
        req.onsuccess=function(e){resolve(e.target.result);};
        req.onerror=function(){resolve(null);};
      }catch(e){resolve(null);}
    });
  }

  function idbGet(key){
    return openCacheDb().then(function(db){
      if(!db)return null;
      return new Promise(function(resolve){
        try{
          var tx=db.transaction(STORE,'readonly');
          var req=tx.objectStore(STORE).get(key);
          req.onsuccess=function(){
            var val=req.result||null;
            if(val&&typeof val==='string'&&val.indexOf('wbackup://audius/')!==-1){
              idbDel(key);
              return resolve(null);
            }
            resolve(val);
          };
          req.onerror=function(){resolve(null);};
        }catch(e){resolve(null);}
      });
    });
  }

  function idbPut(key,val){
    if(!val||typeof val!=='string'||val.indexOf('wbackup://audius/')!==-1)return;
    openCacheDb().then(function(db){
      if(!db)return;
      try{
        var tx=db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).put(val,key);
      }catch(e){}
    });
  }

  function idbDel(key){
    openCacheDb().then(function(db){
      if(!db)return;
      try{
        var tx=db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).delete(key);
      }catch(e){}
    });
  }

  function showBadge(msg,mode){
    try{
      var el=D.getElementById('w-vault-status-pill');
      if(!el){
        el=D.createElement('div');
        el.id='w-vault-status-pill';
        el.style.cssText='position:fixed;top:10px;right:14px;z-index:99998;padding:5px 11px;border-radius:999px;font-size:11px;font-weight:600;letter-spacing:0.2px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);pointer-events:none;transition:opacity .25s ease;box-shadow:0 4px 14px rgba(0,0,0,0.35);';
        D.body.appendChild(el);
      }
      el.textContent=msg;
      if(mode==='online'){
        el.style.background='rgba(29,185,84,0.22)';
        el.style.border='1px solid rgba(29,185,84,0.5)';
        el.style.color='#9ef5be';
        el.style.opacity='1';
        clearTimeout(el._hideT);
        el._hideT=setTimeout(function(){el.style.opacity='0';},3500);
      }else{
        el.style.background='rgba(168,85,247,0.22)';
        el.style.border='1px solid rgba(192,132,252,0.45)';
        el.style.color='#e9d5ff';
        el.style.opacity='1';
      }
    }catch(e){}
  }

  function fetchWithTimeout(input,init,ms){
    if(!origFetch)return Promise.reject(new Error('no fetch'));
    if(typeof AbortController==='undefined')return origFetch(input,init);
    var ctrl=new AbortController();
    var timer=setTimeout(function(){try{ctrl.abort();}catch(e){}},ms||2200);
    var opts=Object.assign({},init||{},{signal:ctrl.signal});
    return origFetch(input,opts).finally(function(){clearTimeout(timer);});
  }

  function startAutoRecovery(){
    if(pollTimer||!origFetch)return;
    pollTimer=setInterval(function(){
      fetchWithTimeout('https://juicewrldapi.com/juicewrld/stats/?_t='+Date.now(),null,3000)
        .then(function(r){
          if(r&&r.ok){
            isOffline=false;
            clearInterval(pollTimer);
            pollTimer=null;
            showBadge('Vault API Back Online','online');
          }
        }).catch(function(){});
    },20000);
  }

  function formatDuration(sec){
    var s=Math.max(0,Math.floor(Number(sec)||0));
    if(!s)return '3:15';
    var m=Math.floor(s/60);
    var r=s%60;
    return m+':'+(r<10?'0':'')+r;
  }

  function matchVaultEra(rawEra,title,category){
    var e=String(rawEra||'').toLowerCase().trim();
    var t=String(title||'').toLowerCase();
    if(e){
      if(e.indexOf('goodbye')!==-1||e==='gb&gr'||e==='gbgr')return EXACT_ERAS[9];
      if(e.indexOf('tv')!==-1&&e.indexOf('death race')!==-1)return EXACT_ERAS[14];
      if(e.indexOf('death race')!==-1||e==='drfl')return EXACT_ERAS[13];
      if(e.indexOf('outsider')!==-1||e.indexOf('jw3')!==-1||e==='out')return EXACT_ERAS[15];
      if(e.indexOf('wrld on drugs')!==-1||e==='wod')return EXACT_ERAS[12];
      if(e.indexOf('legends never die')!==-1||e.indexOf('fighting demons')!==-1||e.indexOf('party never ends')!==-1||e.indexOf('post')!==-1)return EXACT_ERAS[16];
      if(e.indexOf('9 9 9')!==-1||e.indexOf('999')!==-1)return EXACT_ERAS[6];
      if(e.indexOf('soundcloud')!==-1)return EXACT_ERAS[2];
      if(e.indexOf('smule')!==-1)return EXACT_ERAS[0];
      if(e.indexOf('juiced up')!==-1||e==='jute')return EXACT_ERAS[1];
      if(e.indexOf('twilight')!==-1||e==='ttz')return EXACT_ERAS[3];
      if(e.indexOf('affliction')!==-1)return EXACT_ERAS[4];
      if(e.indexOf('heartbroken')!==-1||e.indexOf('hih')!==-1)return EXACT_ERAS[5];
      if(e.indexOf('binge')!==-1||e==='bdm')return EXACT_ERAS[7];
      if(e.indexOf('nothing')!==-1||e==='nd')return EXACT_ERAS[8];
      if(e.indexOf('mainstream')!==-1)return EXACT_ERAS[10];
      if(e.indexOf('kill')!==-1)return EXACT_ERAS[11];
      if(e.indexOf('youtube')!==-1)return EXACT_ERAS[17];
      for(var i=0;i<EXACT_ERAS.length;i++){
        if(EXACT_ERAS[i].name.toLowerCase()===e)return EXACT_ERAS[i];
      }
    }
    if(category==='released')return EXACT_ERAS[9];
    if(category==='recording_session')return EXACT_ERAS[15];
    if(t.indexOf('freestyle')!==-1)return EXACT_ERAS[17];
    return EXACT_ERAS[15];
  }

  function normalizeCategory(rawCat,title){
    var c=String(rawCat||'').toLowerCase().trim();
    var t=String(title||'').toLowerCase();
    if(c==='released'||c==='official')return 'released';
    if(c.indexOf('session')!==-1||t.indexOf('session')!==-1||t.indexOf('studio')!==-1)return 'recording_session';
    if(c==='unsurfaced'||c==='snippet')return 'unsurfaced';
    return 'unreleased';
  }

  function registerMappedSongs(list){
    var seenCover={};
    for(var k=0;k<coverPool.length;k++)seenCover[coverPool[k]]=true;
    for(var i=0;i<list.length;i++){
      var r=list[i];
      if(!r)continue;
      songById[r.id]=r;
      if(r._cdnStream)streamMap[r.path]=r._cdnStream;
      if(r._proxyStream)fallbackStreamMap[r.path]=r._proxyStream;
      urlTitleMap[r.path]=r.name;
      if(r._cdnStream)urlTitleMap[r._cdnStream]=r.name;
      if(r.image_url&&!seenCover[r.image_url]){
        seenCover[r.image_url]=true;
        coverPool.push(r.image_url);
      }
    }
  }

  function searchJwvSongs(query,page){
    if(!origFetch)return Promise.resolve([]);
    var q=String(query||'').trim();
    if(!q)return Promise.resolve([]);
    var u=JWV_PROXY+'?action=search&q='+encodeURIComponent(q)+'&page='+(page||1);
    return origFetch(u)
      .then(function(r){return r&&r.ok?r.json():null;})
      .then(function(data){
        return (data&&Array.isArray(data.songs))?data.songs:[];
      })
      .catch(function(){return [];});
  }

  function mapJwvToRawSongs(songs){
    var mapped=[];
    for(var i=0;i<songs.length;i++){
      var s=songs[i];
      if(!s||!s.id||!(s.title||s.name))continue;
      var sid=String(s.id);
      var numId=Number(sid)||Math.abs(sid.split('').reduce(function(a,c){return ((a<<5)-a)+c.charCodeAt(0);},0));
      var title=String(s.title||s.name).trim();
      var rawEra=(s.source_metadata&&s.source_metadata.era)||s.era||'';
      var cat=normalizeCategory(s.source_category||s.category,title);
      var eraObj=matchVaultEra(rawEra,title,cat);
      var bPath='wbackup://jwv/'+sid;
      var proxyStream=JWV_PROXY+'?action=stream&id='+encodeURIComponent(sid);
      var cdnStream=buildJwvCdnUrl('songs',s.song_path)||proxyStream;
      var coverUrl=buildJwvCdnUrl('images',s.image_path)||(eraCoverMap[eraObj.name]||COVERS.OUT);

      var raw={
        id:numId,
        name:title,
        category:cat,
        era:eraObj,
        path:bPath,
        length:s.length||formatDuration(s.duration_seconds),
        image_url:coverUrl,
        album:rawEra||eraObj.description,
        credited_artists:s.author||'Juice WRLD',
        producers:(s.source_metadata&&s.source_metadata.producers)||'',
        lyrics:s.lyrics||'',
        synced_lyrics:'',
        _cdnStream:cdnStream,
        _proxyStream:proxyStream
      };
      mapped.push(raw);
    }
    registerMappedSongs(mapped);
    return mapped;
  }

  function indexSongTitles(txt){
    try{
      var j=JSON.parse(txt);
      var arr=Array.isArray(j)?j:(j.results||j.songs||[]);
      for(var i=0;i<arr.length;i++){
        var s=arr[i];
        if(!s)continue;
        var title=s.name||s.title||'';
        if(!title)continue;
        if(s.path)urlTitleMap[s.path]=title;
        if(s.id)urlTitleMap[String(s.id)]=title;
      }
    }catch(e){}
  }

  function runWithConcurrency(items,limit,worker){
    var results=new Array(items.length);
    var idx=0;
    function next(){
      var i=idx++;
      if(i>=items.length)return Promise.resolve();
      return worker(items[i],i).then(function(res){
        results[i]=res;
        return next();
      }).catch(function(){
        results[i]=[];
        return next();
      });
    }
    var workers=[];
    for(var w=0;w<Math.min(limit,items.length);w++)workers.push(next());
    return Promise.all(workers).then(function(){return results;});
  }

  function getExpandedBackupCatalog(){
    if(cachedVaultPromise)return cachedVaultPromise;
    cachedVaultPromise=idbGet(CATALOG_CACHE_KEY).then(function(cachedStr){
      if(cachedStr){
        try{
          var parsed=JSON.parse(cachedStr);
          if(parsed&&Array.isArray(parsed.songs)&&parsed.songs.length>150&&(Date.now()-(parsed.ts||0))<CATALOG_TTL){
            registerMappedSongs(parsed.songs);
            return parsed.songs;
          }
        }catch(e){}
      }
      return runWithConcurrency(VAULT_SPECS,6,function(spec){
        return searchJwvSongs(spec.q,spec.p).then(mapJwvToRawSongs);
      }).then(function(batches){
        var seenIds={},seenPaths={},all=[];
        for(var b=0;b<batches.length;b++){
          var list=batches[b]||[];
          for(var i=0;i<list.length;i++){
            var item=list[i];
            if(seenIds[item.id]||seenPaths[item.path])continue;
            seenIds[item.id]=true;
            seenPaths[item.path]=true;
            all.push(item);
          }
        }
        if(all.length){
          idbPut(CATALOG_CACHE_KEY,JSON.stringify({ts:Date.now(),songs:all}));
        }else{
          cachedVaultPromise=null;
        }
        return all;
      });
    });
    return cachedVaultPromise;
  }

  function buildAlbumsFromCatalog(songs){
    var byEra={};
    for(var i=0;i<songs.length;i++){
      var en=(songs[i].era&&songs[i].era.name)||'OUT';
      if(!byEra[en])byEra[en]=[];
      byEra[en].push(songs[i]);
    }
    var groups=[
      {id:1,title:'Goodbye & Good Riddance',type:'Album',date:'2018-05-23',cover:COVERS.GBGR,desc:'Breakout melodic emo-rap album & sessions',items:(byEra['GB&GR']||[]).concat(byEra['ND']||[])},
      {id:2,title:'Death Race for Love',type:'Album',date:'2019-03-08',cover:COVERS.DRFL,desc:'2019 Los Angeles freestyle album sessions',items:(byEra['DRFL']||[]).concat(byEra['DRFL (TV)']||[])},
      {id:3,title:'Outsiders (JW3 Vault)',type:'Album',date:'2019-12-01',cover:COVERS.OUT,desc:'Late-2019 JW3 unreleased album sessions',items:byEra['OUT']||[]},
      {id:4,title:'Legends Never Die',type:'Album',date:'2020-07-10',cover:COVERS.LND,desc:'Posthumous fan-favorite vault selections',items:(byEra['POST']||[]).slice(0,30)},
      {id:5,title:'WRLD On Drugs',type:'Album',date:'2018-10-19',cover:COVERS.WOD,desc:'Collaborative Future & Juice WRLD sessions',items:byEra['WOD']||[]},
      {id:6,title:'Fighting Demons',type:'Album',date:'2021-12-10',cover:COVERS.FD,desc:'Documentary era grails & emotional vault cuts',items:(byEra['POST']||[]).slice(30,60)},
      {id:7,title:'The Party Never Ends',type:'Album',date:'2024-11-29',cover:COVERS.TPNE,desc:'High-energy hype anthems & late vault hits',items:(byEra['Mainstream']||[]).concat((byEra['POST']||[]).slice(60))},
      {id:8,title:'JuiceWRLD 9 9 9',type:'EP',date:'2017-06-15',cover:COVERS.EP999,desc:'Classic 2017 SoundCloud EP sessions',items:(byEra['jw 999']||[]).concat(byEra['SoundCloud']||[])},
      {id:9,title:'Studio Sessions & Freestyles',type:'EP',date:'2018-08-01',cover:COVERS.SESS,desc:'Uncut booth sessions, alternate takes & freestyles',items:(byEra['YouTube']||[]).concat(songs.filter(function(s){return s.category==='recording_session';}))}
    ];
    var albums=[];
    for(var g=0;g<groups.length;g++){
      var grp=groups[g];
      var sliceStart=(g*20)%Math.max(1,songs.length);
      var items=grp.items&&grp.items.length?grp.items:songs.slice(sliceStart,sliceStart+20);
      if(!items.length)continue;
      albums.push({
        id:grp.id,
        title:grp.title,
        type:grp.type,
        release_date:grp.date,
        description:grp.desc,
        cover_url:grp.cover,
        songs:items.map(function(s,idx){
          return {
            order:idx+1,
            path:s.path,
            song:{
              id:s.id,
              name:s.name,
              category:s.category,
              length:s.length,
              image_url:s.image_url||grp.cover
            }
          };
        })
      });
    }
    return albums;
  }

  function buildSchemaBackupResponse(u){
    if(/\/eras\/?/i.test(u)){
      return Promise.resolve(new Response(JSON.stringify({
        count:EXACT_ERAS.length,
        next:null,
        results:EXACT_ERAS
      }),{status:200,headers:{'Content-Type':'application/json'}}));
    }
    var singleMatch=u.match(/\/songs\/(\d+)\/?/i);
    if(singleMatch){
      var found=songById[Number(singleMatch[1])];
      if(found){
        return Promise.resolve(new Response(JSON.stringify(found),{status:200,headers:{'Content-Type':'application/json'}}));
      }
    }

    var m=u.match(/[?&](?:search|q)=([^&]+)/i);
    var rawQ=m&&m[1]?decodeURIComponent(m[1].replace(/\+/g,' ')).trim():'';

    if(rawQ){
      return searchJwvSongs(rawQ,1).then(function(songs){
        var mapped=mapJwvToRawSongs(songs);
        showBadge('JuiceWRLD Vault • '+mapped.length+' results for "'+rawQ+'"','offline');
        return new Response(JSON.stringify({
          count:mapped.length,
          next:null,
          results:mapped
        }),{status:200,headers:{'Content-Type':'application/json'}});
      });
    }

    return getExpandedBackupCatalog().then(function(allSongs){
      if(/\/stats\/?/i.test(u)){
        var catStats={released:0,unreleased:0,unsurfaced:0,recording_session:0};
        var eraStats={};
        for(var e=0;e<EXACT_ERAS.length;e++)eraStats[EXACT_ERAS[e].name]=EXACT_ERAS[e].play_count;
        for(var i=0;i<allSongs.length;i++){
          var c=allSongs[i].category||'unreleased';
          catStats[c]=(catStats[c]||0)+1;
          var en=(allSongs[i].era&&allSongs[i].era.name)||'OUT';
          eraStats[en]=(eraStats[en]||0)+1;
        }
        return new Response(JSON.stringify({
          total_songs:allSongs.length,
          category_stats:catStats,
          era_stats:eraStats
        }),{status:200,headers:{'Content-Type':'application/json'}});
      }
      if(/\/albums\/?/i.test(u)){
        var albums=buildAlbumsFromCatalog(allSongs);
        showBadge('Vault Backup • '+allSongs.length+' Juice WRLD Tracks','offline');
        return new Response(JSON.stringify({
          count:albums.length,
          next:null,
          results:albums
        }),{status:200,headers:{'Content-Type':'application/json'}});
      }

      var list=allSongs.slice();
      var catMatch=u.match(/[?&]category=([^&]+)/i);
      if(catMatch&&catMatch[1]){
        var wantCat=decodeURIComponent(catMatch[1]);
        var byCat=list.filter(function(s){return s.category===wantCat;});
        if(byCat.length)list=byCat;
      }
      var eraMatch=u.match(/[?&]era=([^&]+)/i);
      if(eraMatch&&eraMatch[1]){
        var wantEra=decodeURIComponent(eraMatch[1].replace(/\+/g,' ')).toLowerCase();
        var byEra=list.filter(function(s){
          return s.era&&(String(s.era.id)===wantEra||s.era.name.toLowerCase()===wantEra);
        });
        if(byEra.length)list=byEra;
      }
      showBadge('Vault Backup • '+allSongs.length+' Juice WRLD Tracks','offline');
      return new Response(JSON.stringify({
        count:list.length,
        next:null,
        results:list
      }),{status:200,headers:{'Content-Type':'application/json'}});
    });
  }

  if(origFetch){
    W.fetch=function(input,init){
      var u=(typeof input==='string')?input:(input&&input.url)||'';
      var isVaultApi=u.indexOf('juicewrldapi.com')!==-1&&u.indexOf('/files/download/')===-1;
      if(!isVaultApi)return origFetch.apply(this,arguments);

      function handleFailure(){
        isOffline=true;
        startAutoRecovery();
        return idbGet(u).then(function(cached){
          if(cached){
            try{
              var parsed=JSON.parse(cached);
              var valid=(parsed&&Array.isArray(parsed.results)&&parsed.results.length>0)||(parsed&&typeof parsed.total_songs==='number'&&parsed.total_songs>0)||(parsed&&parsed.id);
              if(valid){
                indexSongTitles(cached);
                showBadge('Vault API Offline • Loaded Cached Catalog','offline');
                return new Response(cached,{status:200,headers:{'Content-Type':'application/json'}});
              }
            }catch(e){}
          }
          return buildSchemaBackupResponse(u);
        });
      }

      if(isOffline){
        return handleFailure();
      }

      return fetchWithTimeout(input,init,2200).then(function(res){
        if(res&&res.ok){
          if(isOffline){
            isOffline=false;
            if(pollTimer){clearInterval(pollTimer);pollTimer=null;}
            showBadge('Vault API Back Online','online');
          }
          res.clone().text().then(function(txt){
            if(txt){idbPut(u,txt);indexSongTitles(txt);}
          }).catch(function(){});
          return res;
        }
        return handleFailure();
      }).catch(function(){
        return handleFailure();
      });
    };
  }

  D.addEventListener('click',function(e){
    var row=e.target&&e.target.closest('[data-testid*="track"],[class*="track"],[class*="song"],tr,li,button');
    if(!row||row.closest('#w-vid-modal'))return;
    var lines=(row.innerText||'').split('\n').map(function(s){return s.trim();}).filter(Boolean);
    for(var i=0;i<lines.length;i++){
      if(!/^\d+$/.test(lines[i])&&!/^\d+:\d{2}$/.test(lines[i])&&lines[i].length>1&&lines[i].length<90){
        lastTitle=lines[i];
        break;
      }
    }
  },true);

  function resolveMappedBackupUrl(src){
    if(!src)return null;
    try{
      var dec=decodeURIComponent(src);
      var pm=dec.match(/wbackup:\/\/jwv\/([a-zA-Z0-9_-]+)/);
      if(pm&&pm[1]){
        var key='wbackup://jwv/'+pm[1];
        return streamMap[key]||fallbackStreamMap[key]||(JWV_PROXY+'?action=stream&id='+encodeURIComponent(pm[1]));
      }
    }catch(e){}
    return null;
  }

  function extractTitleFromSrc(src){
    if(urlTitleMap[src])return urlTitleMap[src];
    try{
      var dec=decodeURIComponent(src);
      for(var k in urlTitleMap){
        if(dec.indexOf(k)!==-1)return urlTitleMap[k];
      }
      var pm=dec.match(/[?&]path=([^&]+)/i);
      var target=pm?pm[1]:dec;
      var m=target.match(/\/([^\/?#]+)\.(mp3|wav|m4a|flac|ogg)/i);
      if(m)return m[1].replace(/[_-]+/g,' ').trim();
    }catch(ex){}
    return lastTitle;
  }

  function findBackupStream(title){
    var q=String(title||'').replace(/\(feat\.[^)]+\)/ig,'').replace(/\[[^\]]+\]/g,'').trim();
    if(!q)return Promise.resolve(null);
    return searchJwvSongs(q,1).then(function(songs){
      if(!songs||!songs.length)return null;
      var mapped=mapJwvToRawSongs(songs);
      return (mapped[0]&&mapped[0]._cdnStream)||(JWV_PROXY+'?action=stream&id='+encodeURIComponent(String(songs[0].id)));
    });
  }

  function triggerAudioFailover(el){
    if(!el||el.id==='w-wp-vid')return;
    var src=el.currentSrc||el.src||'';
    if(!src||el._wLastFail===src)return;

    if(src.indexOf('media.juicewrldvault.com')!==-1){
      el._wLastFail=src;
      for(var k in streamMap){
        if(streamMap[k]===src&&fallbackStreamMap[k]){
          el.src=fallbackStreamMap[k];
          origPlay.call(el).catch(function(){});
          return;
        }
      }
      return;
    }

    if(src.indexOf('juicewrldapi.com')===-1)return;
    el._wLastFail=src;
    isOffline=true;
    startAutoRecovery();
    var qTitle=extractTitleFromSrc(src)||'Lucid Dreams';
    var mappedUrl=resolveMappedBackupUrl(src);
    if(mappedUrl){
      el.removeAttribute('crossorigin');
      el.preload='metadata';
      el.src=mappedUrl;
      origPlay.call(el).then(function(){
        showBadge('Streaming Vault Backup: '+qTitle,'offline');
      }).catch(function(){});
      return;
    }
    showBadge('Vault Stream Down • Switching to Backup...','offline');
    findBackupStream(qTitle).then(function(backupUrl){
      if(backupUrl){
        el.removeAttribute('crossorigin');
        el.preload='metadata';
        el.src=backupUrl;
        origPlay.call(el).then(function(){
          showBadge('Streaming Vault Backup: '+qTitle,'offline');
        }).catch(function(){
          showBadge('Backup stream unavailable for '+qTitle,'offline');
        });
      }else{
        showBadge('No vault backup found for '+qTitle,'offline');
      }
    });
  }

  var srcDesc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
  if(srcDesc&&srcDesc.set){
    Object.defineProperty(HTMLMediaElement.prototype,'src',{
      get:srcDesc.get,
      set:function(v){
        if(this.tagName==='AUDIO'&&this.id!=='w-wp-vid'&&typeof v==='string'){
          var mapped=resolveMappedBackupUrl(v);
          if(mapped)v=mapped;
          if(v.indexOf('media.juicewrldvault.com')!==-1){
            this.removeAttribute('crossorigin');
            this.preload='metadata';
          }
        }
        return srcDesc.set.call(this,v);
      },
      configurable:true
    });
  }

  var origPlay=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
    var self=this;
    if(self.tagName==='AUDIO'&&self.id!=='w-wp-vid'){
      var curS=self.currentSrc||self.src||'';
      var mapped=resolveMappedBackupUrl(curS);
      if(mapped&&curS!==mapped){
        self.removeAttribute('crossorigin');
        self.preload='metadata';
        self.src=mapped;
      }
      if(!self._wErrHooked){
        self._wErrHooked=true;
        self.addEventListener('error',function(){triggerAudioFailover(self);});
      }
    }
    var p=origPlay.apply(this,arguments);
    if(p&&typeof p.catch==='function'){
      return p.catch(function(err){
        var s=self.currentSrc||self.src||'';
        if(self.tagName==='AUDIO'&&(s.indexOf('juicewrldapi.com')!==-1||s.indexOf('media.juicewrldvault.com')!==-1)){
          triggerAudioFailover(self);
        }
        throw err;
      });
    }
    return p;
  };
})();
/*WRLDIFY_FAILOVER_END*/

/*WRLDIFY_SETTINGS_LAUNCHER_START*/
(function(){
  if(window.__wSettingsLauncher)return;
  window.__wSettingsLauncher=true;
  var D=document,W=window;

  function openSettings(e){
    if(e){e.preventDefault();e.stopPropagation();}
    if(typeof W.__wOpenWpModal==='function'){W.__wOpenWpModal(e);return;}
    var b=D.querySelector('.w-wp-lib-btn');
    if(b)b.click();
  }

  function ensureLaunchers(){
    if(!D.body)return;
    var oldMobG=D.getElementById('w-mob-gear-btn');
    if(oldMobG)oldMobG.remove();
    var oldDeskG=D.getElementById('w-desk-gear-btn');
    if(oldDeskG)oldDeskG.remove();

    if(W.innerWidth>=768){
      var mobW=D.getElementById('w-mob-lib-wp');
      if(mobW)mobW.remove();

      if(!D.getElementById('w-desk-lib-wp')){
        var chips=D.querySelectorAll('button,[role="button"]');
        for(var k=0;k<chips.length;k++){
          var c=chips[k];
          if((c.textContent||'').trim()!=='Eras')continue;
          var cr=c.getBoundingClientRect();
          if(cr.width<=0||cr.height<=0||cr.left>340||cr.top>240)continue;
          if(c.parentElement){
            var wp=D.createElement('button');
            wp.id='w-desk-lib-wp';
            wp.type='button';
            wp.textContent='Wallpaper';
            wp.style.cssText='padding:6px 12px;border-radius:999px;border:1px solid rgba(168,85,247,0.5);background:rgba(168,85,247,0.22);color:#e9d5ff;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;';
            wp.onclick=openSettings;
            c.parentElement.style.flexWrap='wrap';
            c.parentElement.appendChild(wp);
            break;
          }
        }
      }
    }else{
      var deskW=D.getElementById('w-desk-lib-wp');
      if(deskW)deskW.remove();

      if(!D.getElementById('w-mob-lib-wp')){
        var hdrs=D.querySelectorAll('h1,h2');
        for(var j=0;j<hdrs.length;j++){
          var h=hdrs[j];
          if((h.textContent||'').trim()!=='Your Library')continue;
          var hr=h.getBoundingClientRect();
          if(hr.width<=0||hr.height<=0||hr.top>260)continue;
          var box=h.parentElement&&h.parentElement.parentElement?h.parentElement.parentElement:h.parentElement;
          if(box){
            box.style.display='flex';
            box.style.alignItems='center';
            box.style.justifyContent='space-between';
            box.style.flexWrap='wrap';
            box.style.gap='10px';
            var mb=D.createElement('button');
            mb.id='w-mob-lib-wp';
            mb.type='button';
            mb.className='w-wp-lib-btn';
            mb.textContent='Wallpaper';
            mb.style.cssText='margin-left:auto;padding:7px 14px;border-radius:999px;border:1px solid rgba(168,85,247,0.5);background:rgba(168,85,247,0.24);color:#e9d5ff;font-size:12px;font-weight:600;cursor:pointer;';
            mb.onclick=openSettings;
            box.appendChild(mb);
            break;
          }
        }
      }
    }
  }

  D.addEventListener('keydown',function(e){
    if((e.ctrlKey||e.metaKey)&&e.key===',')openSettings(e);
  });
  setInterval(ensureLaunchers,600);
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',ensureLaunchers);
  else ensureLaunchers();
})();
/*WRLDIFY_SETTINGS_LAUNCHER_END*/
/*WRLDIFY_VISIT_COUNTER_START*/
(function(){
  if(window.__wVisitCounterInit)return;
  window.__wVisitCounterInit=true;
  var D=document,W=window;
  var totalVisits=null;
  var initialPosted=false;
  var inFlight=false;

  function formatVisits(n){
    return Number(n||0).toLocaleString('en-US');
  }

  function renderCounter(){
    if(totalVisits===null)return;
    var nodes=D.querySelectorAll('p,span,div');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.children.length>2)continue;
      var txt=(el.textContent||'').trim();
      if(txt.length>90||!/songs in the vault/i.test(txt))continue;
      var r=el.getBoundingClientRect();
      if(r.width<=0||r.height<=0)continue;

      var badge=D.getElementById('w-vault-visit-counter');
      if(!badge){
        badge=D.createElement('div');
        badge.id='w-vault-visit-counter';
        badge.style.cssText='margin-top:6px;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;color:rgba(255,255,255,0.78);letter-spacing:0.01em;transition:transform 0.25s ease,color 0.25s ease;';
        el.insertAdjacentElement('afterend',badge);
      }else if(badge.previousElementSibling!==el){
        el.insertAdjacentElement('afterend',badge);
      }

      var label=formatVisits(totalVisits)+(totalVisits===1?' visit':' visits');
      var nextHtml='<span style="width:7px;height:7px;border-radius:999px;background:#a855f7;box-shadow:0 0 8px rgba(168,85,247,0.85);display:inline-block;flex-shrink:0;"></span><span>'+label+'</span>';
      if(badge.innerHTML!==nextHtml){
        badge.innerHTML=nextHtml;
        badge.style.color='#e9d5ff';
        badge.style.transform='scale(1.04)';
        setTimeout(function(){
          var b=D.getElementById('w-vault-visit-counter');
          if(b){b.style.color='rgba(255,255,255,0.78)';b.style.transform='scale(1)';}
        },450);
      }
      break;
    }
  }

  function syncVisits(isInitial){
    if(inFlight)return;
    if(!isInitial&&D.hidden)return;
    inFlight=true;
    var alreadyCounted=false;
    try{alreadyCounted=!!sessionStorage.getItem('w_visit_counted_v1');}catch(e){}
    var shouldPost=isInitial&&!initialPosted&&!alreadyCounted;
    if(isInitial)initialPosted=true;
    var method=shouldPost?'POST':'GET';
    fetch('/api/visits?t='+Date.now(),{method:method,cache:'no-store',headers:{'accept':'application/json'}})
      .then(function(res){return res.ok?res.json():null;})
      .then(function(data){
        inFlight=false;
        if(data&&typeof data.visits==='number'){
          if(totalVisits===null||data.visits>=totalVisits){
            totalVisits=data.visits;
          }
          try{
            localStorage.setItem('w_last_visits',String(totalVisits));
            if(shouldPost)sessionStorage.setItem('w_visit_counted_v1','1');
          }catch(e){}
          renderCounter();
        }
      })
      .catch(function(){
        inFlight=false;
        if(totalVisits===null){
          try{
            var cached=localStorage.getItem('w_last_visits');
            if(cached!==null){
              totalVisits=Number(cached)||0;
              renderCounter();
            }
          }catch(e){}
        }
      });
  }

  syncVisits(true);
  setInterval(function(){syncVisits(false);},5000);
  D.addEventListener('visibilitychange',function(){
    if(!D.hidden)syncVisits(false);
  });
  setInterval(renderCounter,700);
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',renderCounter);
  else renderCounter();
})();
/*WRLDIFY_VISIT_COUNTER_END*/
/*WRLDIFY_HERO_CLEANUP_START*/
(function(){
  if(window.__wHeroCleanupInit)return;
  window.__wHeroCleanupInit=true;
  var D=document;

  function strip999FromNode(el){
    if(!el)return;
    var walker=D.createTreeWalker(el,NodeFilter.SHOW_TEXT,null,false);
    var n;
    while((n=walker.nextNode())){
      if(n.nodeValue&&/999/.test(n.nodeValue)){
        var next=n.nodeValue.replace(/\s*[•·\-]\s*999(?:\s*forever)?\b/gi,'').replace(/\b999\s*forever\b/gi,'').trimEnd();
        if(next!==n.nodeValue)n.nodeValue=next;
      }
    }
  }

  function cleanVerifiedBlock(){
    var nodes=D.querySelectorAll('p,span,div');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.children.length>2)continue;
      var txt=(el.textContent||'').trim();
      if(txt.length>120||!/songs in the vault/i.test(txt))continue;
      if(/999/i.test(txt))strip999FromNode(el);

      var card=el.closest('[data-w-hero="1"]')||el.parentElement;
      if(card){
        var badges=card.querySelectorAll('span,div,p');
        for(var j=0;j<badges.length;j++){
          var b=badges[j];
          if(b.id==='w-vault-visit-counter'||b.closest('#w-vault-visit-counter'))continue;
          if(b.children.length===0){
            var bt=(b.textContent||'').trim();
            if(/^999(?:\s*forever)?$/i.test(bt))b.style.display='none';
          }
        }
      }
    }
  }

  cleanVerifiedBlock();
  setInterval(cleanVerifiedBlock,300);
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',cleanVerifiedBlock);
})();
/*WRLDIFY_HERO_CLEANUP_END*/
/*WRLDIFY_JW_TRIBUTE_START*/
(function(){
  if(window.__wJwTributeInit)return;
  window.__wJwTributeInit=true;
  var D=document,W=window;
  var lastKey='';

  function getTributeState(){
    var now=new Date();
    var m=now.getMonth();
    var d=now.getDate();
    if(m===11&&d===1){
      return {
        mode:'early',
        eyebrow:'999 \u2022 ARTIST TRIBUTE',
        title:'Happy Early Birthday, Juice WRLD',
        sub:'Jarad Anthony Higgins \u2022 Dec 2, 1998 \u2013 Dec 8, 2019'
      };
    }
    if(m===11&&d===2){
      return {
        mode:'bday',
        eyebrow:'DECEMBER 2 \u2022 999',
        title:'Happy Birthday, Juice WRLD',
        sub:'Jarad Anthony Higgins \u2022 Dec 2, 1998 \u2013 Dec 8, 2019'
      };
    }
    if(m===11&&d>=3&&d<=8){
      return {
        mode:'memorial',
        eyebrow:'999 FOREVER \u2022 IN LOVING MEMORY',
        title:'Remembering Juice WRLD',
        sub:'Jarad Anthony Higgins \u2022 Dec 2, 1998 \u2013 Dec 8, 2019'
      };
    }
    return null;
  }

  function findAnchor(){
    var headings=D.querySelectorAll('h1,h2,h3,div,p');
    for(var i=0;i<headings.length;i++){
      var el=headings[i];
      if(el.children.length>1)continue;
      var txt=(el.textContent||'').trim();
      if(/^(Good morning|Good afternoon|Good evening)(?:,\s*.+)?$/i.test(txt)){
        var r=el.getBoundingClientRect();
        if(r.width>0&&r.height>0)return {el:el,pos:'beforebegin'};
      }
    }
    var nodes=D.querySelectorAll('p,span,div');
    for(var j=0;j<nodes.length;j++){
      var v=nodes[j];
      if(v.children.length>1)continue;
      if((v.textContent||'').trim()==='Verified vault'){
        var vr=v.getBoundingClientRect();
        if(vr.width>0&&vr.height>0){
          var card=v.closest('[data-w-hero="1"]')||v.parentElement;
          if(card)return {el:card,pos:'beforebegin'};
        }
      }
    }
    return null;
  }

  function updateTribute(){
    var state=getTributeState();
    var banner=D.getElementById('w-jw-tribute-banner');
    if(!state){
      if(banner)banner.remove();
      lastKey='';
      return;
    }

    var anchor=findAnchor();
    if(!anchor)return;

    var isDesk=W.innerWidth>=768;
    var px=isDesk?68:60;

    if(!banner){
      banner=D.createElement('div');
      banner.id='w-jw-tribute-banner';
      banner.setAttribute('data-w-tribute','1');
      banner.style.cssText='width:100%;height:'+px+'px;box-sizing:border-box;margin:4px 0 18px 0;padding:0;border-radius:6px;background:rgba(255,255,255,0.08);overflow:hidden;display:flex;align-items:center;justify-content:space-between;transition:background 0.2s ease;';
      banner.onmouseenter=function(){banner.style.background='rgba(255,255,255,0.13)';};
      banner.onmouseleave=function(){banner.style.background='rgba(255,255,255,0.08)';};

      var left=D.createElement('div');
      left.style.cssText='display:flex;align-items:center;min-width:0;flex:1;height:100%;';

      var img=D.createElement('img');
      img.id='w-jw-tribute-img';
      img.src='/juicewrld-tribute.jpg';
      img.alt='Juice WRLD';
      img.setAttribute('data-w-fixed','1');
      img.style.cssText='width:'+px+'px;min-width:'+px+'px;height:'+px+'px;flex:0 0 '+px+'px;object-fit:cover;object-position:center 22%;display:block;box-shadow:4px 0 14px rgba(0,0,0,0.35);';

      var info=D.createElement('div');
      info.style.cssText='padding:0 14px;display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:0;flex:1;';

      var eye=D.createElement('div');
      eye.id='w-jw-tribute-eye';
      eye.style.cssText='font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

      var title=D.createElement('div');
      title.id='w-jw-tribute-title';
      title.style.cssText='font-weight:700;color:#ffffff;letter-spacing:-0.015em;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

      var sub=D.createElement('div');
      sub.id='w-jw-tribute-sub';
      sub.style.cssText='font-weight:500;color:rgba(255,255,255,0.66);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

      info.appendChild(eye);
      info.appendChild(title);
      info.appendChild(sub);
      left.appendChild(img);
      left.appendChild(info);
      banner.appendChild(left);

      var tag=D.createElement('span');
      tag.id='w-jw-tribute-tag';
      tag.textContent='999';
      tag.style.cssText='padding-right:18px;font-size:12px;font-weight:700;letter-spacing:0.08em;color:rgba(255,255,255,0.38);flex-shrink:0;';
      banner.appendChild(tag);

      anchor.el.insertAdjacentElement(anchor.pos,banner);
      lastKey='';
    }else if(!D.body.contains(banner)||banner.nextElementSibling!==anchor.el){
      anchor.el.insertAdjacentElement(anchor.pos,banner);
    }

    var key=state.mode+'|'+(isDesk?'1':'0');
    if(lastKey===key)return;
    lastKey=key;

    banner.style.height=px+'px';
    var imgEl=D.getElementById('w-jw-tribute-img');
    if(imgEl){
      imgEl.style.width=px+'px';
      imgEl.style.minWidth=px+'px';
      imgEl.style.height=px+'px';
      imgEl.style.flex='0 0 '+px+'px';
    }
    var eyeEl=D.getElementById('w-jw-tribute-eye');
    if(eyeEl){
      eyeEl.textContent=state.eyebrow;
      eyeEl.style.color=state.mode==='bday'?'#1ed760':'rgba(255,255,255,0.62)';
    }
    var titleEl=D.getElementById('w-jw-tribute-title');
    if(titleEl){
      titleEl.textContent=state.title;
      titleEl.style.fontSize=isDesk?'15.5px':'13.5px';
    }
    var subEl=D.getElementById('w-jw-tribute-sub');
    if(subEl){
      subEl.textContent=state.sub;
      subEl.style.fontSize=isDesk?'12.5px':'11.5px';
    }
    var tagEl=D.getElementById('w-jw-tribute-tag');
    if(tagEl){
      tagEl.style.display=isDesk?'inline':'none';
    }
  }

  setInterval(updateTribute,400);
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',updateTribute);
  else updateTribute();
})();
/*WRLDIFY_JW_TRIBUTE_END*/
/*WRLDIFY_FAVICON_FIX_START*/
(function(){
  if(window.__wFaviconFixInit)return;
  window.__wFaviconFixInit=true;
  var D=document;
  var cleanDataUrl='';
  var applying=false;

  function applyIcon(url){
    if(!url||applying)return;
    applying=true;
    try{
      var head=D.head||D.getElementsByTagName('head')[0];
      if(!head)return;
      var links=head.querySelectorAll('link[rel~="icon"]');
      if(!links.length){
        var ln=D.createElement('link');
        ln.rel='icon';
        ln.type='image/png';
        ln.href=url;
        head.appendChild(ln);
      }else{
        for(var i=0;i<links.length;i++){
          if(links[i].getAttribute('href')!==url){
            links[i].type='image/png';
            links[i].href=url;
          }
        }
      }
    }finally{
      applying=false;
    }
  }

  function buildCleanFavicon(){
    var img=new Image();
    img.crossOrigin='anonymous';
    img.onload=function(){
      var w=img.naturalWidth||img.width;
      var h=img.naturalHeight||img.height;
      if(!w||!h)return;
      var size=128;
      var c=D.createElement('canvas');
      c.width=size;
      c.height=size;
      var ctx=c.getContext('2d');
      if(!ctx)return;

      ctx.clearRect(0,0,size,size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(size/2,size/2,(size/2)-2,0,Math.PI*2);
      ctx.closePath();
      ctx.clip();

      var side=Math.min(w,h);
      var trimTop=Math.round(side*0.07);
      var trimSide=Math.round(side*0.04);
      var sx=Math.max(0,Math.floor((w-side)/2)+trimSide);
      var sy=Math.max(0,Math.floor((h-side)/2)+trimTop);
      var sSize=Math.max(1,side-trimSide*2);
      if(sy+sSize>h)sSize=h-sy;

      ctx.drawImage(img,sx,sy,sSize,sSize,0,0,size,size);
      ctx.restore();

      try{
        cleanDataUrl=c.toDataURL('image/png');
        applyIcon(cleanDataUrl);
      }catch(e){}
    };
    img.src='/wrldify-logo.jpg?v=2';
  }

  function startObserver(){
    var head=D.head||D.getElementsByTagName('head')[0];
    if(!head)return;
    var obs=new MutationObserver(function(){
      if(cleanDataUrl)applyIcon(cleanDataUrl);
    });
    obs.observe(head,{childList:true,subtree:true,attributes:true,attributeFilter:['href','rel']});
  }

  if(D.readyState==='loading'){
    D.addEventListener('DOMContentLoaded',function(){
      buildCleanFavicon();
      startObserver();
    });
  }else{
    buildCleanFavicon();
    startObserver();
  }
})();
/*WRLDIFY_FAVICON_FIX_END*/
/*WRLDIFY_GREETING_USER_START*/
(function(){
  if(window.__wGreetingUserInit)return;
  window.__wGreetingUserInit=true;
  var D=document,W=window;

  function detectSignedInUser(){
    var headerEls=D.querySelectorAll('#root div,#root span,#root button,#root a,#root p');
    var sawSignIn=false;
    var pillUser='';
    for(var i=0;i<headerEls.length;i++){
      var el=headerEls[i];
      if(el.closest('#w-jw-tribute-banner'))continue;
      if(el.id==='w-wp-desk-gear'||el.id==='w-desk-gear-btn'||el.id==='w-mob-gear-btn')continue;
      var r=el.getBoundingClientRect();
      if(r.width<24||r.width>260||r.height<18||r.height>56||r.top<0||r.top>78)continue;
      if(r.right<W.innerWidth-360)continue;
      var txt=(el.textContent||'').replace(/\s+/g,' ').trim();
      if(!txt)continue;
      if(/^(sign in|log in|login|create account)$/i.test(txt)){
        sawSignIn=true;
        continue;
      }
      if(/^(settings|search|home|library|install|get app|wrldify)$/i.test(txt))continue;
      var parentWithSvg=el.querySelector('svg')?el:(el.parentElement&&el.parentElement.querySelector('svg')?el.parentElement:null);
      if(parentWithSvg&&txt.length>=1&&txt.length<=32&&!/\s{2,}/.test(txt)){
        var pr=parentWithSvg.getBoundingClientRect();
        if(pr.top>=0&&pr.top<=78&&pr.width<=260){
          pillUser=txt;
          break;
        }
      }
    }
    if(sawSignIn)return '';
    if(pillUser)return pillUser;

    try{
      for(var k=0;k<localStorage.length;k++){
        var key=localStorage.key(k)||'';
        if(!/user|account|auth|session|profile|wrldify/i.test(key))continue;
        if(/wp|extra|cache|visit|persist/i.test(key))continue;
        var raw=(localStorage.getItem(key)||'').trim();
        if(!raw||raw==='null'||raw==='undefined')continue;
        if(raw[0]==='{'){
          var obj=JSON.parse(raw);
          var u=(obj&&(obj.username||obj.displayName||obj.name))||(obj&&obj.user&&(obj.user.username||obj.user.displayName||obj.user.name));
          if(typeof u==='string'&&u.trim().length>=1&&u.trim().length<=32)return u.trim();
        }else if(raw[0]==='"'){
          var str=JSON.parse(raw);
          if(typeof str==='string'&&str.trim().length>=1&&str.trim().length<=32&&!/\s/.test(str.trim()))return str.trim();
        }else if(raw.length>=1&&raw.length<=32&&!/\s/.test(raw)){
          return raw;
        }
      }
    }catch(e){}
    return '';
  }

  function syncGreeting(){
    var user=detectSignedInUser();
    var nodes=D.querySelectorAll('#root h1,#root h2,#root h3,#root div,#root p,#root span');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.children.length>0)continue;
      if(el.closest('#w-jw-tribute-banner'))continue;
      var txt=(el.textContent||'').trim();
      var m=txt.match(/^(Good morning|Good afternoon|Good evening)(?:,\s*(.+))?$/i);
      if(!m)continue;
      var r=el.getBoundingClientRect();
      if(r.width<=0||r.height<=0)continue;
      var base=m[1];
      var target=user?(base+', '+user):base;
      if(txt!==target){
        el.textContent=target;
      }
    }
  }

  function startGreetingObserver(){
    var root=D.getElementById('root')||D.body;
    if(!root)return;
    var obs=new MutationObserver(syncGreeting);
    obs.observe(root,{childList:true,subtree:true,characterData:true});
  }

  syncGreeting();
  setInterval(syncGreeting,150);
  D.addEventListener('click',function(){
    setTimeout(syncGreeting,20);
    setTimeout(syncGreeting,150);
  },true);
  if(D.readyState==='loading'){
    D.addEventListener('DOMContentLoaded',function(){
      syncGreeting();
      startGreetingObserver();
    });
  }else{
    startGreetingObserver();
  }
})();
/*WRLDIFY_GREETING_USER_END*/

/*WRLDIFY_PLAYER_PERSIST_START*/
(function(){
  if(window.__wPlayerPersistInit)return;
  window.__wPlayerPersistInit=true;
  var D=document,W=window;
  var STORE_KEY='wrldify_player_persist_v1';
  var didRestore=false;
  var restoringUntil=0;
  var userInteracted=false;
  var lastSaveAt=0;

  var origPlay=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
    if(Date.now()<restoringUntil){
      try{this.pause();}catch(e){}
      return Promise.resolve();
    }
    return origPlay.apply(this,arguments);
  };

  function getPlayerContext(){
    var root=D.getElementById('root');
    if(!root)return null;
    var startFiber=null;
    var keys=Object.keys(root);
    for(var i=0;i<keys.length;i++){
      if(keys[i].indexOf('__reactFiber$')===0||keys[i].indexOf('__reactContainer$')===0){
        startFiber=root[keys[i]];
        break;
      }
    }
    if(!startFiber&&root.firstElementChild){
      var cKeys=Object.keys(root.firstElementChild);
      for(var j=0;j<cKeys.length;j++){
        if(cKeys[j].indexOf('__reactFiber$')===0){
          startFiber=root.firstElementChild[cKeys[j]];
          break;
        }
      }
    }
    if(!startFiber)return null;
    var stack=[startFiber];
    var visited=0;
    while(stack.length&&visited<300){
      var f=stack.shift();
      visited++;
      if(!f)continue;
      var val=f.memoizedProps&&f.memoizedProps.value;
      if(val&&typeof val==='object'){
        if(Array.isArray(val.queue)||typeof val.playTrack==='function'||typeof val.setQueue==='function'||'currentTrack' in val){
          return val;
        }
      }
      if(f.child)stack.push(f.child);
      if(f.sibling)stack.push(f.sibling);
    }
    return null;
  }

  function cloneSafe(obj){
    try{return JSON.parse(JSON.stringify(obj));}catch(e){return null;}
  }

  function saveState(force){
    var now=Date.now();
    if(!force&&now-lastSaveAt<900)return;
    if(now<restoringUntil)return;
    var ctx=getPlayerContext();
    var audio=D.querySelector('audio');
    var track=(ctx&&(ctx.currentTrack||ctx.track||ctx.activeTrack))||null;
    var queue=(ctx&&Array.isArray(ctx.queue))?ctx.queue:[];
    var curTime=audio&&isFinite(audio.currentTime)?audio.currentTime:0;
    var dur=audio&&isFinite(audio.duration)?audio.duration:0;
    var src=(audio&&(audio.currentSrc||audio.src))||'';

    if(!track&&!src)return;
    if(dur>5&&curTime>=dur-2)curTime=0;

    var payload={
      track:track?cloneSafe(track):null,
      queue:queue.length?cloneSafe(queue.slice(0,250)):[],
      time:curTime,
      duration:dur,
      src:src,
      savedAt:now
    };
    try{
      localStorage.setItem(STORE_KEY,JSON.stringify(payload));
      lastSaveAt=now;
    }catch(e){}
  }

  function bindAudioListeners(){
    var audio=D.querySelector('audio');
    if(!audio||audio.__wPersistBound)return;
    audio.__wPersistBound=true;
    audio.addEventListener('timeupdate',function(){saveState(false);});
    audio.addEventListener('pause',function(){saveState(true);});
    audio.addEventListener('seeked',function(){saveState(true);});
    audio.addEventListener('loadedmetadata',function(){saveState(true);});
  }

  function applySavedSeek(targetTime){
    if(!targetTime||targetTime<=0.5)return;
    var attempts=0;
    var iv=setInterval(function(){
      attempts++;
      var audio=D.querySelector('audio');
      var ctx=getPlayerContext();
      if(audio&&audio.readyState>=1){
        try{
          if(Math.abs((audio.currentTime||0)-targetTime)>1){
            audio.currentTime=targetTime;
          }
          audio.pause();
        }catch(e){}
        if(ctx&&typeof ctx.seek==='function'){
          try{ctx.seek(targetTime);}catch(e){}
        }
        if(attempts>=6)clearInterval(iv);
      }
      if(attempts>35)clearInterval(iv);
    },150);
  }

  function tryRestore(){
    if(didRestore||userInteracted)return;
    var raw=null;
    try{raw=localStorage.getItem(STORE_KEY);}catch(e){}
    if(!raw)return;
    var saved=null;
    try{saved=JSON.parse(raw);}catch(e){}
    if(!saved||(!saved.track&&!saved.src))return;

    var ctx=getPlayerContext();
    if(!ctx)return;

    var existingTrack=ctx.currentTrack||ctx.track||ctx.activeTrack;
    if(existingTrack){
      didRestore=true;
      return;
    }

    didRestore=true;
    restoringUntil=Date.now()+1800;

    try{
      if(Array.isArray(saved.queue)&&saved.queue.length){
        if(typeof ctx.setQueue==='function')ctx.setQueue(saved.queue);
        else if(typeof ctx.replaceQueue==='function')ctx.replaceQueue(saved.queue);
      }
      if(saved.track){
        if(typeof ctx.playTrack==='function')ctx.playTrack(saved.track,saved.queue&&saved.queue.length?saved.queue:undefined);
        else if(typeof ctx.loadTrack==='function')ctx.loadTrack(saved.track);
        else if(typeof ctx.selectTrack==='function')ctx.selectTrack(saved.track);
        else if(typeof ctx.setCurrentTrack==='function')ctx.setCurrentTrack(saved.track);
      }
    }catch(e){}

    setTimeout(function(){
      var audio=D.querySelector('audio');
      if(audio&&saved.src&&!audio.src){
        try{audio.src=saved.src;}catch(e){}
      }
      applySavedSeek(saved.time||0);
    },120);
  }

  D.addEventListener('pointerdown',function(e){
    if(Date.now()>restoringUntil)userInteracted=true;
    setTimeout(function(){saveState(true);},250);
  },true);

  W.addEventListener('beforeunload',function(){saveState(true);});
  W.addEventListener('pagehide',function(){saveState(true);});
  D.addEventListener('visibilitychange',function(){
    if(D.visibilityState==='hidden')saveState(true);
  });

  setInterval(function(){
    bindAudioListeners();
    if(!didRestore)tryRestore();
    else saveState(false);
  },300);
})();
/*WRLDIFY_PLAYER_PERSIST_END*/
