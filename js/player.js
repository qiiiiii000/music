/* ===================================================
   player.js  —  星音乐播放器核心逻辑
   功能：播放/暂停、上下曲、列表、进度拖拽、音量、
         播放模式切换、MV弹窗、移动端抽屉、键盘控制
=================================================== */

// ---------- 曲库数据 ----------
const trackData = [
  { title: '起风了',   author: '买辣椒也用券', audio: 'mp3/music0.mp3', thumb: 'img/record0.jpg', wall: 'img/bg0.png', clip: 'mp4/video0.mp4' },
  { title: '光年之外', author: '邓紫棋',       audio: 'mp3/music1.mp3', thumb: 'img/record1.jpg', wall: 'img/bg1.png', clip: 'mp4/video1.mp4' },
  { title: '晴天',     author: '周杰伦',       audio: 'mp3/music2.mp3', thumb: 'img/record2.jpg', wall: 'img/bg2.png', clip: 'mp4/video2.mp4' },
  { title: '平凡之路', author: '朴树',         audio: 'mp3/music3.mp3', thumb: 'img/record3.jpg', wall: 'img/bg3.png', clip: 'mp4/video3.mp4' }
];

// ---------- 播放模式 ----------
const PlayMode = Object.freeze({ ORDER: 1, REPEAT_ONE: 2, RANDOM: 3 });

// ---------- 状态变量 ----------
let activeIdx   = 0;
let running     = false;
let curMode     = PlayMode.ORDER;
let volLevel    = 0.75;
let silenced    = false;

// ---------- 获取 DOM ----------
const playerEl      = document.getElementById('player');
const wallpaperEl   = document.getElementById('wallpaper');
const plateEl       = document.getElementById('plate');
const armEl         = document.getElementById('arm');
const coverImgEl    = document.getElementById('cover-img');
const trackNameEl   = document.getElementById('track-name');
const trackSingerEl = document.getElementById('track-singer');
const toggleIconEl  = document.getElementById('toggle-icon');
const btnToggle     = document.getElementById('btn-toggle');
const btnBack       = document.getElementById('btn-back');
const btnForward    = document.getElementById('btn-forward');
const btnOrder      = document.getElementById('btn-order');
const btnQueue      = document.getElementById('btn-queue');
const btnMute       = document.getElementById('btn-mute');
const muteIconEl    = document.getElementById('mute-icon');
const curTimeEl     = document.getElementById('cur-time');
const durTimeEl     = document.getElementById('dur-time');
const seekTrackEl   = document.getElementById('seek-track');
const seekPlayedEl  = document.getElementById('seek-played');
const seekLoadedEl  = document.getElementById('seek-loaded');
const volTrackEl    = document.getElementById('vol-track');
const volFillEl     = document.getElementById('vol-fill');
const trackListEl   = document.getElementById('track-list');
const videoGridEl   = document.getElementById('video-grid');
const videoPopupEl  = document.getElementById('video-popup');
const popupVideoEl  = document.getElementById('popup-video');
const popupLabelEl  = document.getElementById('popup-label');
const popupCloseEl  = document.getElementById('popup-close');
const queueDrawer   = document.getElementById('queue-drawer');
const queueListEl   = document.getElementById('queue-list');
const drawerCloseEl = document.getElementById('drawer-close');
const drawerShadeEl = document.getElementById('drawer-shade');

// 标签页
const ptabs       = document.querySelectorAll('.ptab');
const panelBodies = document.querySelectorAll('.panel-body');

// =============================================
//  工具函数
// =============================================

/** 秒数 → mm:ss 字符串 */
function secondsToStamp(sec) {
  if (!isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

/** 生成不等于 exclude 的随机下标 */
function pickRandom(total, exclude) {
  if (total <= 1) return 0;
  let idx;
  do { idx = Math.floor(Math.random() * total); } while (idx === exclude);
  return idx;
}

/** 求下一曲下标 */
function calcNextIdx(direction) {
  // direction: +1 下一首  -1 上一首
  if (curMode === PlayMode.RANDOM) return pickRandom(trackData.length, activeIdx);
  const len = trackData.length;
  return (activeIdx + direction + len) % len;
}

// =============================================
//  渲染函数
// =============================================

function buildTrackList() {
  let markup = '';
  trackData.forEach((t, i) => {
    markup += `<li data-idx="${i}" class="${i === activeIdx ? 'current' : ''}">
      <div class="tl-num"><span>${i + 1}</span></div>
      <div class="tl-info">
        <div class="tl-name">${t.title}</div>
        <div class="tl-artist">${t.author}</div>
      </div>
    </li>`;
  });
  trackListEl.innerHTML = markup;
  queueListEl.innerHTML = markup;   // 移动端抽屉同步
}

function buildVideoGrid() {
  let markup = '';
  trackData.forEach((t, i) => {
    markup += `<div class="vg-item" data-idx="${i}">
      <div class="vg-thumb"><img src="${t.thumb}" alt="${t.title}" /></div>
      <div class="vg-label">${t.title} · ${t.author}</div>
    </div>`;
  });
  videoGridEl.innerHTML = markup;
}

function refreshListHighlight() {
  document.querySelectorAll('.tl-num span').forEach((sp, i) => {
    sp.closest('li').classList.toggle('current', i === activeIdx);
  });
}

// =============================================
//  加载歌曲
// =============================================

function loadTrack(idx) {
  activeIdx = idx;
  const track = trackData[idx];

  playerEl.src           = track.audio;
  coverImgEl.src         = track.thumb;
  wallpaperEl.style.backgroundImage = `url(${track.wall})`;
  trackNameEl.textContent   = track.title;
  trackSingerEl.textContent = track.author;

  // 重置进度
  seekPlayedEl.style.width = '0%';
  seekLoadedEl.style.width = '0%';
  curTimeEl.textContent = '00:00';
  durTimeEl.textContent = '00:00';

  refreshListHighlight();

  if (running) playerEl.play().catch(() => {});
}

// =============================================
//  播放控制
// =============================================

function startPlayback() {
  running = true;
  playerEl.play().catch(() => {});
  toggleIconEl.src = 'img/暂停.png';
  plateEl.classList.remove('frozen');
  plateEl.classList.add('spinning');
  armEl.classList.replace('arm-off', 'arm-on');
  btnToggle.classList.add('active');
}

function stopPlayback() {
  running = false;
  playerEl.pause();
  toggleIconEl.src = 'img/继续播放.png';
  plateEl.classList.remove('spinning');
  plateEl.classList.add('frozen');
  armEl.classList.replace('arm-on', 'arm-off');
  btnToggle.classList.remove('active');
}

function flipPlayState() {
  running ? stopPlayback() : startPlayback();
}

function jumpToPrev() {
  loadTrack(calcNextIdx(-1));
  if (running) startPlayback();
}

function jumpToNext() {
  loadTrack(calcNextIdx(+1));
  if (running) startPlayback();
}

// =============================================
//  播放模式
// =============================================

function switchMode() {
  curMode = curMode % 3 + 1;
  const modeImgs  = { [PlayMode.ORDER]: 'img/mode1.png', [PlayMode.REPEAT_ONE]: 'img/mode2.png', [PlayMode.RANDOM]: 'img/mode3.png' };
  const modeTips  = { [PlayMode.ORDER]: '顺序播放',      [PlayMode.REPEAT_ONE]: '单曲循环',      [PlayMode.RANDOM]: '随机播放'   };
  btnOrder.querySelector('img').src = modeImgs[curMode];
  btnOrder.title = modeTips[curMode];
}

// =============================================
//  进度条
// =============================================

function refreshProgress() {
  if (!playerEl.duration) return;
  const ratio = playerEl.currentTime / playerEl.duration;
  seekPlayedEl.style.width = (ratio * 100) + '%';
  curTimeEl.textContent = secondsToStamp(playerEl.currentTime);
}

function seekTo(evt) {
  const box    = seekTrackEl.getBoundingClientRect();
  const ratio  = Math.max(0, Math.min((evt.clientX - box.left) / box.width, 1));
  if (playerEl.duration) {
    playerEl.currentTime = ratio * playerEl.duration;
  }
}

// =============================================
//  音量
// =============================================

function adjustVolume(evt) {
  const box   = volTrackEl.getBoundingClientRect();
  const ratio = Math.max(0, Math.min((evt.clientX - box.left) / box.width, 1));
  volLevel    = ratio;
  silenced    = (ratio === 0);
  playerEl.volume = volLevel;
  playerEl.muted  = false;
  refreshVolumeUI();
}

function flipMute() {
  silenced    = !silenced;
  playerEl.muted = silenced;
  refreshVolumeUI();
}

function refreshVolumeUI() {
  const shown = silenced ? 0 : volLevel;
  volFillEl.style.width = (shown * 100) + '%';
  muteIconEl.src = (silenced || shown === 0) ? 'img/静音.png' : 'img/音量.png';
}

// =============================================
//  MV 弹窗
// =============================================

function openVideoPopup(idx) {
  const track = trackData[idx];
  if (running) stopPlayback();
  popupLabelEl.textContent = track.title + '  MV';
  popupVideoEl.src          = track.clip;
  videoPopupEl.classList.remove('closed');
  popupVideoEl.play().catch(() => {});
}

function closeVideoPopup() {
  popupVideoEl.pause();
  popupVideoEl.src = '';
  videoPopupEl.classList.add('closed');
}

// =============================================
//  移动端抽屉
// =============================================

function openQueueDrawer() {
  queueDrawer.classList.remove('closed');
  drawerShadeEl.classList.remove('closed');
}

function closeQueueDrawer() {
  queueDrawer.classList.add('closed');
  drawerShadeEl.classList.add('closed');
}

// =============================================
//  事件绑定
// =============================================

function attachEvents() {

  // 主控按钮
  btnToggle.addEventListener('click', flipPlayState);
  btnBack.addEventListener('click', jumpToPrev);
  btnForward.addEventListener('click', jumpToNext);
  btnOrder.addEventListener('click', switchMode);
  btnMute.addEventListener('click', flipMute);
  btnQueue.addEventListener('click', openQueueDrawer);

  // 音频事件
  playerEl.addEventListener('timeupdate', refreshProgress);
  playerEl.addEventListener('loadedmetadata', () => {
    durTimeEl.textContent = secondsToStamp(playerEl.duration);
  });
  playerEl.addEventListener('progress', () => {
    if (playerEl.buffered.length && playerEl.duration) {
      const buffEnd = playerEl.buffered.end(playerEl.buffered.length - 1);
      seekLoadedEl.style.width = (buffEnd / playerEl.duration * 100) + '%';
    }
  });
  playerEl.addEventListener('ended', () => {
    if (curMode === PlayMode.REPEAT_ONE) {
      playerEl.currentTime = 0;
      playerEl.play().catch(() => {});
    } else {
      jumpToNext();
      startPlayback();
    }
  });

  // 进度条拖拽
  let seekDrag = false;
  seekTrackEl.addEventListener('mousedown', e => { seekDrag = true; seekTo(e); });
  document.addEventListener('mousemove',   e => { if (seekDrag) seekTo(e); });
  document.addEventListener('mouseup',     ()  => { seekDrag = false; });
  seekTrackEl.addEventListener('touchstart', e => { seekDrag = true; seekTo(e.touches[0]); });
  document.addEventListener('touchmove',    e => { if (seekDrag) seekTo(e.touches[0]); });
  document.addEventListener('touchend',     ()  => { seekDrag = false; });

  // 音量拖拽
  let volDrag = false;
  volTrackEl.addEventListener('mousedown', e => { volDrag = true; adjustVolume(e); });
  document.addEventListener('mousemove',  e => { if (volDrag) adjustVolume(e); });
  document.addEventListener('mouseup',    ()  => { volDrag = false; });
  volTrackEl.addEventListener('touchstart', e => { volDrag = true; adjustVolume(e.touches[0]); });
  document.addEventListener('touchmove',   e => { if (volDrag) adjustVolume(e.touches[0]); });
  document.addEventListener('touchend',    ()  => { volDrag = false; });

  // 歌曲列表点击
  trackListEl.addEventListener('click', e => {
    const li = e.target.closest('li[data-idx]');
    if (li) { loadTrack(Number(li.dataset.idx)); startPlayback(); }
  });

  // 移动端队列点击
  queueListEl.addEventListener('click', e => {
    const li = e.target.closest('li[data-idx]');
    if (li) { loadTrack(Number(li.dataset.idx)); startPlayback(); closeQueueDrawer(); }
  });

  // MV网格点击
  videoGridEl.addEventListener('click', e => {
    const item = e.target.closest('.vg-item');
    if (item) openVideoPopup(Number(item.dataset.idx));
  });

  // 关闭 MV 弹窗
  popupCloseEl.addEventListener('click', closeVideoPopup);
  videoPopupEl.addEventListener('click', e => {
    if (e.target === videoPopupEl) closeVideoPopup();
  });

  // 移动端抽屉
  drawerCloseEl.addEventListener('click', closeQueueDrawer);
  drawerShadeEl.addEventListener('click', closeQueueDrawer);

  // 标签页切换
  ptabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.panel;
      ptabs.forEach(t => t.classList.remove('ptab-on'));
      tab.classList.add('ptab-on');
      panelBodies.forEach(b => b.classList.remove('show'));
      document.getElementById(target + '-panel').classList.add('show');
    });
  });

  // 键盘快捷键
  document.addEventListener('keydown', e => {
    // 焦点在输入框内不响应
    if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

    if (e.key === ' ') { e.preventDefault(); flipPlayState(); }
    else if (e.key === 'ArrowLeft')  { if (playerEl.duration) playerEl.currentTime = Math.max(0, playerEl.currentTime - 5); }
    else if (e.key === 'ArrowRight') { if (playerEl.duration) playerEl.currentTime = Math.min(playerEl.duration, playerEl.currentTime + 5); }
    else if (e.key === 'ArrowUp')    { e.preventDefault(); volLevel = Math.min(1, volLevel + 0.08); silenced = false; playerEl.volume = volLevel; playerEl.muted = false; refreshVolumeUI(); }
    else if (e.key === 'ArrowDown')  { e.preventDefault(); volLevel = Math.max(0, volLevel - 0.08); playerEl.volume = volLevel; refreshVolumeUI(); }
    else if (e.key === 'n' || e.key === 'N') jumpToNext();
    else if (e.key === 'p' || e.key === 'P') jumpToPrev();
    else if (e.key === 'Escape') {
      if (!videoPopupEl.classList.contains('closed')) closeVideoPopup();
      if (!queueDrawer.classList.contains('closed'))  closeQueueDrawer();
    }
  });
}

// =============================================
//  初始化入口
// =============================================

function bootstrap() {
  playerEl.volume = volLevel;
  refreshVolumeUI();
  buildTrackList();
  buildVideoGrid();
  loadTrack(0);
  attachEvents();
}

document.addEventListener('DOMContentLoaded', bootstrap);
