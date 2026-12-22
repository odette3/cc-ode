// 首屏的黑胶音乐组件:本地选歌、播放/暂停、上一首/下一首、循环方式、拖动进度。
// 版式和工艺移植自 InternalBeyond-Mobile 的黑胶播放器(见 THIRD-PARTY-NOTICES.md),
// 播放逻辑是这里自己写的 —— 不接音乐 MCP,也不引入 IB 的运行逻辑。
//
// ★ 播放器是**模块级的一个 Audio**,不在 #app 里。壳每次 render() 都会整块重写
//   #app 的 innerHTML,audio 要是住在里面,切一次页歌就断了。它住在这里,
//   页面怎么换都不停;回到首屏时组件只是重新读一遍这里的状态。
// ★ 歌存在浏览器的 IndexedDB 里(只在这台设备上),不上传到服务端:
//   音频动辄十几 MB,走 /api/uploads 既慢又会把用户的库撑大。
// ★ 进度和时间每秒变好几次,只改那几个节点(syncMusicWidget),不触发整页重绘。
import { esc, escAttr } from './util.js';

const DB_NAME = 'cc-ode-music';
const STORE = 'tracks';
const PREF_KEY = 'cc_music_pref';
const MODES = ['all', 'one', 'shuffle'];
const MODE_LABEL = { all: '列表循环', one: '单曲循环', shuffle: '随机播放' };

const hasDom = typeof window !== 'undefined' && typeof document !== 'undefined';
const audio = hasDom && typeof Audio === 'function' ? new Audio() : null;

const music = {
  ready: false,
  tracks: [],        // [{ id, name, blob }]
  currentId: null,
  mode: 'all',
  listOpen: false,
  error: '',
};
let objectUrl = '';
let onChange = () => {};
let seeking = false;

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const PW_ICONS = {
  all: svg('<path d="M17 2.8l3.4 3.4L17 9.6"/><path d="M3.6 11.2V9.4a3.2 3.2 0 0 1 3.2-3.2h13.6"/><path d="M7 21.2l-3.4-3.4L7 14.4"/><path d="M20.4 12.8v1.8a3.2 3.2 0 0 1-3.2 3.2H3.6"/>'),
  one: svg('<path d="M17 2.8l3.4 3.4L17 9.6"/><path d="M3.6 11.2V9.4a3.2 3.2 0 0 1 3.2-3.2h13.6"/><path d="M7 21.2l-3.4-3.4L7 14.4"/><path d="M20.4 12.8v1.8a3.2 3.2 0 0 1-3.2 3.2H3.6"/><path d="M11.3 10.6l1.2-.8v4.6"/>'),
  shuffle: svg('<path d="M16.6 3.6l3.6 3.4-3.6 3.4"/><path d="M3.8 7h3a4 4 0 0 1 3.3 1.8l3.8 6.4a4 4 0 0 0 3.3 1.8h3"/><path d="M16.6 13.6l3.6 3.4-3.6 3.4"/><path d="M3.8 17h3a4 4 0 0 0 2.6-1M13.6 8.2A4 4 0 0 1 17.2 7h3"/>'),
  prev: svg('<path d="M17.5 6.2v11.6L9 12z" fill="currentColor"/><path d="M7 6.4v11.2"/>'),
  next: svg('<path d="M6.5 6.2v11.6L15 12z" fill="currentColor"/><path d="M17 6.4v11.2"/>'),
  play: svg('<path d="M8.2 5.4v13.2L19 12z" fill="currentColor"/>'),
  pause: svg('<path d="M8.4 5.6v12.8M15.6 5.6v12.8" stroke-width="2.4"/>'),
  add: svg('<path d="M12 5v14M5 12h14"/>'),
};

function fmtTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 「歌手 - 歌名.mp3」拆成两行;拆不出来就整个当歌名。
function trackLabel(name) {
  const base = String(name || '').replace(/\.[a-z0-9]{2,5}$/i, '').trim() || '未命名';
  const cut = base.split(/\s+[-–—]\s+/);
  if (cut.length >= 2) return { title: cut.slice(1).join(' - '), artist: cut[0] };
  return { title: base, artist: '' };
}

function currentTrack() {
  return music.tracks.find((t) => t.id === music.currentId) || null;
}

function isPlaying() {
  return Boolean(audio && !audio.paused && !audio.ended && audio.src);
}

function savePref() {
  try { localStorage.setItem(PREF_KEY, JSON.stringify({ mode: music.mode, currentId: music.currentId })); } catch { /* 私密模式存不了就算了 */ }
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (!hasDom || !window.indexedDB) return reject(new Error('这个浏览器不支持本地存歌'));
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打不开本地曲库'));
  });
}

async function dbRun(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('写入被中止(空间不足?)'));
    });
  } finally { db.close(); }
}

function loadTrack(track, autoplay) {
  if (!audio) return;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = '';
  music.currentId = track ? track.id : null;
  savePref();
  if (!track) { audio.removeAttribute('src'); audio.load(); onChange(); return; }
  objectUrl = URL.createObjectURL(track.blob);
  audio.src = objectUrl;
  audio.loop = music.mode === 'one';
  if ('mediaSession' in navigator && typeof window.MediaMetadata === 'function') {
    const label = trackLabel(track.name);
    navigator.mediaSession.metadata = new window.MediaMetadata({ title: label.title, artist: label.artist });
  }
  if (autoplay) audio.play().catch((err) => { music.error = err && err.name === 'NotSupportedError' ? '这个文件放不了' : ''; onChange(); });
  onChange();
}

function step(delta, auto = false) {
  const list = music.tracks;
  if (!list.length) return;
  const index = Math.max(0, list.findIndex((t) => t.id === music.currentId));
  let next = (index + delta + list.length) % list.length;
  if (music.mode === 'shuffle' && list.length > 1) {
    do { next = Math.floor(Math.random() * list.length); } while (next === index);
  }
  loadTrack(list[next], auto || isPlaying() || delta !== 0);
}

async function initMusic(notify) {
  if (typeof notify === 'function') onChange = notify;
  if (music.ready || !audio) return;
  music.ready = true;
  try {
    const pref = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    if (MODES.includes(pref.mode)) music.mode = pref.mode;
    music.currentId = pref.currentId ?? null;
  } catch { /* 偏好坏了按默认 */ }
  audio.preload = 'metadata';
  for (const type of ['play', 'pause', 'loadedmetadata', 'durationchange', 'timeupdate', 'emptied']) {
    audio.addEventListener(type, () => syncMusicWidget());
  }
  audio.addEventListener('ended', () => { if (music.mode !== 'one') step(1, true); });
  audio.addEventListener('error', () => { if (audio.src) { music.error = '这个文件放不了'; onChange(); } });
  if ('mediaSession' in navigator) {
    const bind = (name, fn) => { try { navigator.mediaSession.setActionHandler(name, fn); } catch { /* 这个动作不支持 */ } };
    bind('play', () => musicAction('music-toggle'));
    bind('pause', () => musicAction('music-toggle'));
    bind('previoustrack', () => musicAction('music-prev'));
    bind('nexttrack', () => musicAction('music-next'));
  }
  bindSeek();
  try {
    const rows = await dbRun('readonly', (store) => store.getAll());
    music.tracks = (rows || []).filter((r) => r && r.blob).map((r) => ({ id: r.id, name: r.name, blob: r.blob }));
  } catch (err) {
    music.error = err && err.message ? err.message : '打不开本地曲库';
  }
  // 恢复上次那首(只装载不自动播 —— 浏览器也不许没有手势就出声)。
  const last = currentTrack() || music.tracks[0] || null;
  if (last) loadTrack(last, false); else { music.currentId = null; onChange(); }
}

async function addFiles(files) {
  const picked = Array.from(files || []).filter((f) => f && (String(f.type).startsWith('audio/') || /\.(mp3|m4a|aac|flac|wav|ogg|opus|weba)$/i.test(f.name || '')));
  if (!picked.length) { music.error = files && files.length ? '选的不是音频文件' : ''; onChange(); return; }
  music.error = '';
  let first = null;
  for (const file of picked) {
    try {
      const id = await dbRun('readwrite', (store) => store.add({ name: file.name, type: file.type, blob: file, added_at: Date.now() }));
      const track = { id, name: file.name, blob: file };
      music.tracks.push(track);
      first = first || track;
    } catch (err) {
      music.error = `存不下「${file.name}」:${err && err.message ? err.message : '空间不足'}`;
    }
  }
  // 原来没在放东西:装上第一首新歌并开始放(这是在「选文件」这个手势里)。
  if (first && !isPlaying()) loadTrack(first, true);
  else onChange();
}

function pickFiles() {
  if (!hasDom) return;
  // 文件框挂在 body 上而不是 #app 里:壳重绘 #app 时它不能跟着消失(见 app.js 的 pickAttachments)。
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus';
  input.multiple = true;
  input.hidden = true;
  document.body.appendChild(input);
  const done = () => { const files = Array.from(input.files || []); input.remove(); if (files.length) addFiles(files); };
  input.addEventListener('change', done, { once: true });
  input.addEventListener('cancel', () => input.remove(), { once: true });
  input.click();
}

async function removeTrack(id) {
  const index = music.tracks.findIndex((t) => t.id === id);
  if (index < 0) return;
  const wasCurrent = music.currentId === id;
  const wasPlaying = isPlaying();
  music.tracks.splice(index, 1);
  try { await dbRun('readwrite', (store) => store.delete(id)); } catch { /* 删不掉下次开机还会回来,不挡界面 */ }
  if (wasCurrent) loadTrack(music.tracks[index] || music.tracks[0] || null, wasPlaying && music.tracks.length > 0);
  else onChange();
}

// 壳的点击委托把 music-* 动作转到这里。返回 true 表示处理了。
function musicAction(name, dataset = {}) {
  if (!audio || !String(name).startsWith('music-')) return false;
  if (name === 'music-add') { pickFiles(); return true; }
  if (name === 'music-list') { music.listOpen = !music.listOpen; onChange(); return true; }
  if (name === 'music-mode') {
    music.mode = MODES[(MODES.indexOf(music.mode) + 1) % MODES.length];
    audio.loop = music.mode === 'one';
    savePref();
    onChange();
    return true;
  }
  if (name === 'music-remove') { removeTrack(Number(dataset.id)); return true; }
  if (name === 'music-pick') {
    const track = music.tracks.find((t) => t.id === Number(dataset.id));
    if (track) loadTrack(track, true);
    return true;
  }
  if (!music.tracks.length) { pickFiles(); return true; }   // 还没有歌:任何播放键都是「去选歌」
  if (name === 'music-toggle') {
    if (!currentTrack()) loadTrack(music.tracks[0], true);
    else if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    return true;
  }
  if (name === 'music-prev') {
    // 放过 3 秒再按「上一首」= 回到这首开头,和常见播放器一致。
    if (audio.currentTime > 3 && music.mode !== 'shuffle') { audio.currentTime = 0; syncMusicWidget(); } else step(-1);
    return true;
  }
  if (name === 'music-next') { step(1); return true; }
  return false;
}

function seekTo(bar, clientX) {
  const rect = bar.getBoundingClientRect();
  if (!rect.width || !Number.isFinite(audio.duration)) return;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  audio.currentTime = ratio * audio.duration;
  syncMusicWidget();
}

function bindSeek() {
  document.addEventListener('pointerdown', (event) => {
    const bar = event.target.closest && event.target.closest('[data-music-bar]');
    if (!bar) return;
    seeking = true;
    seekTo(bar, event.clientX);
  });
  document.addEventListener('pointermove', (event) => {
    if (!seeking) return;
    const bar = document.querySelector('[data-music-bar]');
    if (bar) seekTo(bar, event.clientX);
  });
  const end = () => { seeking = false; };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener('keydown', (event) => {
    const bar = event.target.closest && event.target.closest('[data-music-bar]');
    if (!bar || !Number.isFinite(audio.duration)) return;
    if (event.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
    else if (event.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    else return;
    event.preventDefault();
    syncMusicWidget();
  });
}

// 只改会跳动的那几个节点。组件不在页面上(别的页)时什么都不做。
function syncMusicWidget(root = hasDom ? document : null) {
  if (!root || !audio) return;
  const widget = root.querySelector('[data-music-widget]');
  if (!widget) return;
  const playing = isPlaying();
  widget.classList.toggle('playing', playing);
  const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
  const ratio = duration ? Math.min(1, audio.currentTime / duration) : 0;
  const fill = widget.querySelector('[data-music-fill]');
  if (fill) fill.style.width = `${(ratio * 100).toFixed(2)}%`;
  const bar = widget.querySelector('[data-music-bar]');
  if (bar) bar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  const now = widget.querySelector('[data-music-now]');
  const total = widget.querySelector('[data-music-total]');
  const has = Boolean(currentTrack());
  if (now) now.textContent = has ? fmtTime(audio.currentTime) : '--:--';
  if (total) total.textContent = has && duration ? fmtTime(duration) : '--:--';
  const play = widget.querySelector('[data-music-play]');
  if (play && play.dataset.state !== (playing ? 'pause' : 'play')) {
    play.dataset.state = playing ? 'pause' : 'play';
    play.innerHTML = playing ? PW_ICONS.pause : PW_ICONS.play;
    play.setAttribute('aria-label', playing ? '暂停' : '播放');
  }
}

function renderMusicWidget() {
  const track = currentTrack();
  const label = track ? trackLabel(track.name) : { title: 'Music', artist: '' };
  const playing = isPlaying();
  const duration = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
  const ratio = duration ? Math.min(1, audio.currentTime / duration) : 0;
  const sub = music.error || (track ? (label.artist || `${music.tracks.findIndex((t) => t.id === track.id) + 1} / ${music.tracks.length}`) : '尚未添加音乐');
  return `
    <section class="wgt player-w${playing ? ' playing' : ''}" data-music-widget aria-label="音乐">
      <div class="pw-core">
        <button type="button" class="pw-stack" data-action="music-list" aria-label="歌单(${music.tracks.length} 首)" aria-expanded="${music.listOpen}">
          <i class="pw-vinyl"><i class="pw-vlabel"></i></i><span class="pw-sleeve"></span>
        </button>
        <div class="pw-info">
          <div class="pw-t">${esc(label.title)}</div>
          <div class="pw-s${music.error ? ' pw-err' : ''}">${esc(sub)}</div>
          <div class="pw-bar" data-music-bar role="slider" tabindex="0" aria-label="播放进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ratio * 100)}"><i data-music-fill style="width:${(ratio * 100).toFixed(2)}%"></i></div>
          <div class="pw-time"><span data-music-now>${track ? fmtTime(audio.currentTime) : '--:--'}</span><span data-music-total>${track && duration ? fmtTime(duration) : '--:--'}</span></div>
        </div>
      </div>
      <div class="pw-ctl">
        <button type="button" class="pw-btn${music.mode !== 'all' ? ' on' : ''}" data-action="music-mode" aria-label="${MODE_LABEL[music.mode]}" title="${MODE_LABEL[music.mode]}">${PW_ICONS[music.mode]}</button>
        <button type="button" class="pw-btn" data-action="music-prev" aria-label="上一首">${PW_ICONS.prev}</button>
        <button type="button" class="pw-btn pw-big" data-action="music-toggle" data-music-play data-state="${playing ? 'pause' : 'play'}" aria-label="${playing ? '暂停' : '播放'}">${playing ? PW_ICONS.pause : PW_ICONS.play}</button>
        <button type="button" class="pw-btn" data-action="music-next" aria-label="下一首">${PW_ICONS.next}</button>
        <button type="button" class="pw-btn" data-action="music-add" aria-label="添加本地音乐">${PW_ICONS.add}</button>
      </div>
    </section>`;
}

// 歌单:点黑胶打开。只有「放这首」和「移除」两件事。
function renderMusicList() {
  if (!music.listOpen) return '';
  return `
    <button type="button" class="sheet-backdrop" data-action="music-list" aria-label="关闭歌单"></button>
    <section class="sheet music-sheet" role="dialog" aria-label="歌单">
      <header class="sheet-head"><span class="sec-label">Playlist — 歌单</span>
        <button type="button" class="btn mini" data-action="music-add">添加</button></header>
      ${music.tracks.length ? `<ul class="music-list">${music.tracks.map((t) => {
        const label = trackLabel(t.name);
        return `<li class="${t.id === music.currentId ? 'on' : ''}">
          <button type="button" class="music-row" data-action="music-pick" data-id="${escAttr(String(t.id))}">
            <b>${esc(label.title)}</b>${label.artist ? `<small>${esc(label.artist)}</small>` : ''}</button>
          <button type="button" class="music-del" data-action="music-remove" data-id="${escAttr(String(t.id))}" aria-label="移除 ${escAttr(label.title)}">×</button>
        </li>`;
      }).join('')}</ul>` : '<p class="hint">还没有歌。点「添加」从这台设备里选音频文件,歌只存在本机。</p>'}
    </section>`;
}

export {
  music, initMusic, musicAction, renderMusicWidget, renderMusicList, syncMusicWidget,
  trackLabel, fmtTime, MODES,
};
