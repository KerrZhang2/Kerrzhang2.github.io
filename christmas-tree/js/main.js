// Main mobile app controller: IndexedDB photo vault, 100+ batch importer,
// Polaroid lightbox with swipe & caption editing, Album & Settings bottom sheets.

import { ChristmasTreeScene, INTRO_DURATION } from './treeScene.js';
import { ChristmasAudioEngine } from './audioEngine.js';
import { HandGestureEngine } from './handGestureEngine.js';
import { createDemoPhotos } from './demoPhotos.js';
import { processUploadedFile, ATLAS_CAPACITY, MAX_ATLAS_COUNT } from './imageProcessor.js';
import {
  getAllPhotoMeta,
  getPhotoFullBlob,
  savePhotosBatch,
  updatePhotoCaption,
  deletePhotoById,
  clearAllPhotos,
  getSetting,
  setSetting
} from './storage.js';

const MAX_3D_PHOTOS = ATLAS_CAPACITY * MAX_ATLAS_COUNT; // 320 photos

// DOM Elements
const canvas = document.getElementById('sceneCanvas');
const topYearLabel = document.getElementById('topYearLabel');
const countdownText = document.getElementById('countdownText');
const skipIntroBtn = document.getElementById('skipIntroBtn');
const gestureToggleBtn = document.getElementById('gestureToggleBtn');
const gesturePip = document.getElementById('gesturePip');
const gestureSkeletonCanvas = document.getElementById('gestureSkeletonCanvas');
const gesturePipStatus = document.getElementById('gesturePipStatus');
const gestureSwitch = document.getElementById('gestureSwitch');
const replayIntroBtn = document.getElementById('replayIntroBtn');
const introStageBar = document.getElementById('introStageBar');
const introStageText = document.getElementById('introStageText');
const introProgressFill = document.getElementById('introProgressFill');
const bottomHud = document.getElementById('bottomHud');
const pauseRotateBtn = document.getElementById('pauseRotateBtn');
const pauseIcon = document.getElementById('pauseIcon');
const playIcon = document.getElementById('playIcon');
const greetingSub = document.getElementById('greetingSub');
const gestureHint = document.getElementById('gestureHint');
const settingsReplayBtn = document.getElementById('settingsReplayBtn');

const modeBtn = document.getElementById('modeBtn');
const modeBtnLabel = document.getElementById('modeBtnLabel');
const modeIconScatter = document.getElementById('modeIconScatter');
const modeIconTree = document.getElementById('modeIconTree');
const uploadBtn = document.getElementById('uploadBtn');
const albumBtn = document.getElementById('albumBtn');
const albumBtnLabel = document.getElementById('albumBtnLabel');
const musicBtn = document.getElementById('musicBtn');
const musicBtnLabel = document.getElementById('musicBtnLabel');
const musicOffIcon = document.getElementById('musicOffIcon');
const musicOnIcon = document.getElementById('musicOnIcon');
const settingsBtn = document.getElementById('settingsBtn');

const photoInput = document.getElementById('photoInput');
const audioInput = document.getElementById('audioInput');
const progressPill = document.getElementById('progressPill');
const progressText = document.getElementById('progressText');

// Lightbox
const lightbox = document.getElementById('lightbox');
const lightboxCounter = document.getElementById('lightboxCounter');
const closeLightboxBtn = document.getElementById('closeLightboxBtn');
const polaroidCard = document.getElementById('polaroidCard');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxCaption = document.getElementById('lightboxCaption');
const prevPhotoBtn = document.getElementById('prevPhotoBtn');
const nextPhotoBtn = document.getElementById('nextPhotoBtn');
const captionForm = document.getElementById('captionForm');
const captionInput = document.getElementById('captionInput');
const deleteSingleBtn = document.getElementById('deleteSingleBtn');

// Album Sheet
const albumSheet = document.getElementById('albumSheet');
const closeAlbumBtn = document.getElementById('closeAlbumBtn');
const albumSheetSubtitle = document.getElementById('albumSheetSubtitle');
const demoBanner = document.getElementById('demoBanner');
const albumAddBtn = document.getElementById('albumAddBtn');
const clearAllBtn = document.getElementById('clearAllBtn');
const albumGrid = document.getElementById('albumGrid');

// Settings Sheet
const settingsSheet = document.getElementById('settingsSheet');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const greetingInput = document.getElementById('greetingInput');
const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
const autoRotateSwitch = document.getElementById('autoRotateSwitch');
const snowSwitch = document.getElementById('snowSwitch');
const meteorSwitch = document.getElementById('meteorSwitch');
const uploadBgmBtn = document.getElementById('uploadBgmBtn');
const resetBgmBtn = document.getElementById('resetBgmBtn');
const bgmStatusDesc = document.getElementById('bgmStatusDesc');

// App State
const audio = new ChristmasAudioEngine();
const demoPhotos = createDemoPhotos();
let userPhotos = []; // Persisted in IndexedDB
let activePhotos = demoPhotos; // Either userPhotos or demoPhotos
let currentLightboxIdx = 0;
let currentLightboxUrl = null;
let albumThumbUrls = [];
let clearConfirmArmed = false;
let clearConfirmTimer = null;
let isImporting = false;
let gestureEnabled = false;
let gestureBusy = false;
let openedByPinch = false;

const settings = {
  greeting: '致最珍贵的回忆，圣诞快乐',
  palette: 'aurora',
  autoRotate: true,
  showSnow: true,
  showMeteors: true,
  bgmName: ''
};

let lastStageLabel = '';
function getIntroStageLabel(t) {
  if (t < 2.3) return 'To кимчи';
  if (t < 4.2) return '星尘起风';
  if (t < 6.4) return '银霜成枝';
  if (t < 8.4) return '金穗、蓝灯与红宝石挂饰';
  if (t < 10.2) return '星辰落顶';
  if (t < 11.8) return '极光苏醒';
  return '点亮圣诞记忆';
}

function setIntroActiveUI(active) {
  skipIntroBtn.hidden = !active;
  replayIntroBtn.hidden = active;
  introStageBar.classList.toggle('is-done', !active);
  bottomHud.classList.toggle('is-intro', active);
}

// Update dynamic Christmas countdown based on device date
function updateCountdown() {
  const now = new Date();
  const year = now.getFullYear();
  topYearLabel.textContent = `${year} 圣诞夜`;

  const today = new Date(year, now.getMonth(), now.getDate());
  let xmas = new Date(year, 11, 25);
  if (today > xmas) {
    xmas = new Date(year + 1, 11, 25);
  }
  const diffDays = Math.round((xmas - today) / 86400000);
  if (diffDays === 0) {
    countdownText.textContent = '12.25 圣诞快乐';
  } else {
    countdownText.textContent = `12.25 还有 ${diffDays} 天`;
  }
}

function showProgress(message) {
  progressText.textContent = message;
  progressPill.classList.add('is-visible');
}

function hideProgress() {
  progressPill.classList.remove('is-visible');
}

function updatePhotoCountUI() {
  const isUserMode = userPhotos.length > 0;
  activePhotos = isUserMode ? userPhotos : demoPhotos;

  albumBtnLabel.textContent = isUserMode ? `相册 ${userPhotos.length}` : '相册';
  demoBanner.hidden = isUserMode;
  clearAllBtn.hidden = !isUserMode;

  if (isUserMode) {
    const shown3D = Math.min(userPhotos.length, MAX_3D_PHOTOS);
    albumSheetSubtitle.textContent = userPhotos.length > MAX_3D_PHOTOS
      ? `共 ${userPhotos.length} 张，三维树中展示前 ${shown3D} 张`
      : `已珍藏 ${userPhotos.length} 张照片`;
  } else {
    albumSheetSubtitle.textContent = '当前展示 16 张氛围示例，上传后自动替换';
  }
}

function syncRotateUI() {
  pauseRotateBtn.setAttribute('aria-pressed', String(!settings.autoRotate));
  pauseIcon.toggleAttribute('hidden', !settings.autoRotate);
  playIcon.toggleAttribute('hidden', settings.autoRotate);
  autoRotateSwitch.setAttribute('aria-checked', String(settings.autoRotate));
}

function syncModeUI(isGalaxy) {
  modeBtn.setAttribute('aria-pressed', String(isGalaxy));
  modeBtnLabel.textContent = isGalaxy ? '聚合' : '散开';
  modeIconScatter.toggleAttribute('hidden', isGalaxy);
  modeIconTree.toggleAttribute('hidden', !isGalaxy);
}

function syncMusicUI(playing) {
  musicBtn.setAttribute('aria-pressed', String(playing));
  musicBtn.classList.toggle('dock-btn--active', playing);
  musicOffIcon.toggleAttribute('hidden', playing);
  musicOnIcon.toggleAttribute('hidden', !playing);
  musicBtnLabel.textContent = playing ? '播放中' : '音乐';
}

// Initialize 3D Scene
const scene = new ChristmasTreeScene(canvas, {
  onPhotoTap(photoIndex) {
    openLightbox(photoIndex);
  },
  onModeChange(isGalaxy) {
    syncModeUI(isGalaxy);
  },
  onFirstInteract() {
    gestureHint.classList.add('is-hidden');
  },
  onIntroProgress(t, total) {
    const ratio = Math.min(1, Math.max(0, t / total));
    introProgressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    const label = getIntroStageLabel(t);
    if (label !== lastStageLabel) {
      lastStageLabel = label;
      introStageText.textContent = label;
    }
    // Reveal calligraphic greeting smoothly as stardust completes the aurora finale
    if (t >= 11.7 && bottomHud.classList.contains('is-intro')) {
      bottomHud.classList.remove('is-intro');
    }
  },
  onIntroComplete() {
    setIntroActiveUI(false);
  }
});

// Low-latency 30Hz camera -> 120Hz Three.js air hand-gesture engine
const handEngine = new HandGestureEngine(gestureSkeletonCanvas, {
  onStatus(msg) {
    gesturePipStatus.textContent = msg;
  },
  onStateChange(state, label) {
    gesturePipStatus.textContent = label;
    gesturePip.classList.toggle('is-active-gesture', state === 'pinch' || state === 'open' || state === 'fist');
  },
  onOpenPalm() {
    gestureHint.classList.add('is-hidden');
    if (!lightbox.hidden) {
      openedByPinch = false;
      closeLightbox();
    }
    if (!scene.introDone) scene.skipIntro();
    if (!scene.isGalaxy) scene.setMode(true);
  },
  onFist() {
    gestureHint.classList.add('is-hidden');
    if (!lightbox.hidden) {
      openedByPinch = false;
      closeLightbox();
    }
    if (!scene.introDone) scene.skipIntro();
    if (scene.isGalaxy) scene.setMode(false);
  },
  onPinchStart() {
    gestureHint.classList.add('is-hidden');
    if (!scene.introDone) scene.skipIntro();
    if (lightbox.hidden && activePhotos.length) {
      openedByPinch = true;
      const targetIdx = scene.getCenterMostPhotoIndex();
      openLightbox(targetIdx);
    }
  },
  onPinchSwipe(dir) {
    if (!lightbox.hidden && activePhotos.length > 1) {
      renderLightboxPhoto(currentLightboxIdx + dir, dir);
    }
  },
  onPinchRelease() {
    if (openedByPinch && !lightbox.hidden) {
      openedByPinch = false;
      closeLightbox();
    }
  },
  onPalmMove(dx, dy) {
    if (lightbox.hidden) {
      scene.applyGestureOrbit(dx, dy);
    }
  }
});

function syncGestureUI(on) {
  gestureEnabled = Boolean(on);
  gestureToggleBtn.setAttribute('aria-pressed', String(gestureEnabled));
  gestureSwitch.setAttribute('aria-checked', String(gestureEnabled));
  gesturePip.hidden = !gestureEnabled;
}

async function toggleHandGesture() {
  if (gestureBusy) return;
  if (gestureEnabled) {
    handEngine.stop();
    syncGestureUI(false);
    return;
  }
  gestureBusy = true;
  gestureToggleBtn.disabled = true;
  gesturePip.hidden = false;
  gesturePipStatus.textContent = '载入手势中';
  try {
    const ok = await handEngine.start();
    if (ok) {
      syncGestureUI(true);
    } else {
      gestureEnabled = false;
      gestureToggleBtn.setAttribute('aria-pressed', 'false');
      gestureSwitch.setAttribute('aria-checked', 'false');
      window.setTimeout(() => {
        if (!gestureEnabled) gesturePip.hidden = true;
      }, 2800);
    }
  } finally {
    gestureBusy = false;
    gestureToggleBtn.disabled = false;
  }
}

// Rebuild 3D Polaroid Atlases cleanly
async function refreshScenePhotos() {
  updatePhotoCountUI();
  await scene.setPhotos(activePhotos);
}

// Load saved settings & 100+ photos from IndexedDB on launch
async function hydrateFromStorage() {
  updateCountdown();

  try {
    const savedSettings = await getSetting('appSettingsV2', null);
    if (savedSettings) {
      // Upgrade legacy 'silver' key to default 'aurora' cleanly
      if (savedSettings.palette === 'silver') savedSettings.palette = 'aurora';
      Object.assign(settings, savedSettings);
    }
    const savedBgm = await getSetting('customBgmBlob', null);
    if (savedBgm) {
      audio.setCustomAudioBlob(savedBgm);
      bgmStatusDesc.textContent = settings.bgmName ? `已载入：${settings.bgmName}` : '已载入自定义音乐';
      resetBgmBtn.hidden = false;
    }

    // Apply loaded settings
    greetingSub.textContent = settings.greeting;
    greetingInput.value = settings.greeting;
    scene.setPalette(settings.palette);
    presetBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.palette === settings.palette));
    });
    scene.setAutoRotate(settings.autoRotate);
    syncRotateUI();
    scene.setShowSnow(settings.showSnow);
    snowSwitch.setAttribute('aria-checked', String(settings.showSnow));
    scene.setShowMeteors(settings.showMeteors);
    meteorSwitch.setAttribute('aria-checked', String(settings.showMeteors));

    userPhotos = await getAllPhotoMeta();
  } catch (err) {
    console.warn('IndexedDB unavailable, running in session mode:', err);
  }

  await refreshScenePhotos();
}

async function persistSettings() {
  try {
    await setSetting('appSettingsV2', settings);
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

// Batch Upload Handler built for 100-300+ mobile photos without freezing UI
async function handlePhotoFiles(fileList) {
  if (isImporting) return;
  const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif|avif)$/i.test(f.name));
  if (!files.length) return;

  isImporting = true;
  uploadBtn.disabled = true;
  albumAddBtn.disabled = true;

  const total = files.length;
  const newRecords = [];
  const chunkSize = 4;
  let processed = 0;

  try {
    showProgress(`正在导入 0 / ${total}`);

    for (let i = 0; i < total; i += chunkSize) {
      const chunk = files.slice(i, i + chunkSize);
      const batch = [];
      for (let j = 0; j < chunk.length; j++) {
        try {
          const rec = await processUploadedFile(chunk[j], i + j);
          batch.push(rec);
        } catch {
          // Skip unreadable files gracefully
        }
        processed++;
        showProgress(`正在导入 ${processed} / ${total}`);
      }

      if (batch.length) {
        try {
          await savePhotosBatch(batch);
        } catch (err) {
          console.warn('IndexedDB batch save warning:', err);
        }
        // Keep lightweight metadata + thumbBlob in memory (fullBlob lives in IndexedDB)
        for (const rec of batch) {
          newRecords.push({
            id: rec.id,
            caption: rec.caption,
            createdAt: rec.createdAt,
            thumbBlob: rec.thumbBlob,
            _memFullBlob: rec.fullBlob // Fallback if IndexedDB is blocked in private mode
          });
        }
      }

      // Yield a frame so mobile browser stays responsive and paints progress
      await new Promise((r) => requestAnimationFrame(r));
    }

    if (newRecords.length) {
      userPhotos = userPhotos.concat(newRecords);
      showProgress(`正在生成 ${userPhotos.length} 张星光拍立得`);
      await new Promise((r) => requestAnimationFrame(r));
      await refreshScenePhotos();

      if (!albumSheet.hidden) {
        renderAlbumGrid();
      }
    }
  } finally {
    isImporting = false;
    uploadBtn.disabled = false;
    albumAddBtn.disabled = false;
    photoInput.value = '';
    hideProgress();
  }
}

// Polaroid Lightbox Logic
function revokeLightboxUrl() {
  if (currentLightboxUrl) {
    URL.revokeObjectURL(currentLightboxUrl);
    currentLightboxUrl = null;
  }
}

async function renderLightboxPhoto(index, flipDir = 0) {
  if (!activePhotos.length) {
    closeLightbox();
    return;
  }
  const len = activePhotos.length;
  currentLightboxIdx = ((index % len) + len) % len;
  const photo = activePhotos[currentLightboxIdx];

  if (flipDir !== 0) {
    polaroidCard.classList.remove('is-flip-next', 'is-flip-prev');
    void polaroidCard.offsetWidth;
    polaroidCard.classList.add(flipDir > 0 ? 'is-flip-next' : 'is-flip-prev');
  }

  lightboxCounter.textContent = `${currentLightboxIdx + 1} / ${len}`;
  const defaultCap = photo.isDemo ? photo.caption : (photo.caption || '圣诞夜的珍贵瞬间');
  lightboxCaption.textContent = defaultCap;
  captionInput.value = photo.caption || '';
  deleteSingleBtn.hidden = Boolean(photo.isDemo);

  revokeLightboxUrl();

  if (photo.isDemo) {
    lightboxImg.src = photo.demoUrl;
    return;
  }

  // Show fast thumb immediately, then swap to crisp 1080px photo from IndexedDB
  if (photo.thumbBlob) {
    currentLightboxUrl = URL.createObjectURL(photo.thumbBlob);
    lightboxImg.src = currentLightboxUrl;
  }

  try {
    const fullBlob = (await getPhotoFullBlob(photo.id)) || photo._memFullBlob;
    if (fullBlob && activePhotos[currentLightboxIdx]?.id === photo.id) {
      const hiResUrl = URL.createObjectURL(fullBlob);
      const prevUrl = currentLightboxUrl;
      currentLightboxUrl = hiResUrl;
      lightboxImg.src = hiResUrl;
      if (prevUrl) URL.revokeObjectURL(prevUrl);
    }
  } catch {
    // Keep thumbnail if DB fetch fails
  }
}

function openLightbox(index) {
  lightbox.hidden = false;
  requestAnimationFrame(() => {
    lightbox.classList.add('is-open');
  });
  renderLightboxPhoto(index);
}

function closeLightbox() {
  openedByPinch = false;
  lightbox.classList.remove('is-open');
  window.setTimeout(() => {
    if (!lightbox.classList.contains('is-open')) {
      lightbox.hidden = true;
      revokeLightboxUrl();
    }
  }, 240);
}

// Swipe left/right on Polaroid card to flip through 100+ photos effortlessly
let swipeStartX = 0;
let swipeStartY = 0;
let swipeActive = false;

polaroidCard.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  swipeActive = true;
  swipeStartX = e.clientX;
  swipeStartY = e.clientY;
});

polaroidCard.addEventListener('pointerup', (e) => {
  if (!swipeActive) return;
  swipeActive = false;
  const dx = e.clientX - swipeStartX;
  const dy = e.clientY - swipeStartY;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    const step = dx < 0 ? 1 : -1;
    renderLightboxPhoto(currentLightboxIdx + step, step);
  }
});

// Album Bottom Sheet with efficient thumb rendering
function cleanupAlbumUrls() {
  for (const url of albumThumbUrls) {
    URL.revokeObjectURL(url);
  }
  albumThumbUrls = [];
}

function renderAlbumGrid() {
  cleanupAlbumUrls();
  albumGrid.innerHTML = '';

  const isUserMode = userPhotos.length > 0;
  const list = activePhotos;

  const frag = document.createDocumentFragment();
  list.forEach((photo, idx) => {
    const tile = document.createElement('div');
    tile.className = 'album-tile';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'album-tile__btn';
    openBtn.setAttribute('aria-label', `查看第 ${idx + 1} 张照片`);

    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = photo.caption || `圣诞照片 ${idx + 1}`;

    if (photo.isDemo) {
      img.src = photo.demoUrl;
    } else if (photo.thumbBlob) {
      const url = URL.createObjectURL(photo.thumbBlob);
      albumThumbUrls.push(url);
      img.src = url;
    }

    openBtn.appendChild(img);
    openBtn.addEventListener('click', () => {
      closeSheet(albumSheet);
      openLightbox(idx);
    });
    tile.appendChild(openBtn);

    if (isUserMode) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'album-tile__del';
      delBtn.setAttribute('aria-label', `删除第 ${idx + 1} 张照片`);
      delBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"></line><line x1="18" y1="6" x2="6" y2="18"></line></svg>';
      delBtn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        await removePhotoAt(idx);
      });
      tile.appendChild(delBtn);
    }

    frag.appendChild(tile);
  });

  albumGrid.appendChild(frag);
}

async function removePhotoAt(idx) {
  const target = userPhotos[idx];
  if (!target) return;
  try {
    await deletePhotoById(target.id);
  } catch {
    // Ignore
  }
  userPhotos.splice(idx, 1);
  await refreshScenePhotos();
  if (!albumSheet.hidden) {
    renderAlbumGrid();
  }
}

function openSheet(backdrop) {
  backdrop.hidden = false;
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
  });
}

function closeSheet(backdrop) {
  backdrop.classList.remove('is-open');
  window.setTimeout(() => {
    if (!backdrop.classList.contains('is-open')) {
      backdrop.hidden = true;
      if (backdrop === albumSheet) {
        cleanupAlbumUrls();
        albumGrid.innerHTML = '';
        resetClearConfirm();
      }
    }
  }, 260);
}

function resetClearConfirm() {
  clearConfirmArmed = false;
  clearTimeout(clearConfirmTimer);
  clearAllBtn.textContent = '清空全部';
  clearAllBtn.classList.remove('pill-btn--danger');
  clearAllBtn.classList.add('pill-btn--ghost');
}

// Event Wiring
skipIntroBtn.addEventListener('click', () => {
  scene.skipIntro();
});

gestureToggleBtn.addEventListener('click', toggleHandGesture);
gestureSwitch.addEventListener('click', toggleHandGesture);

// Release camera cleanly when mobile browser moves to background
document.addEventListener('visibilitychange', () => {
  if (document.hidden && gestureEnabled) {
    handEngine.stop();
    syncGestureUI(false);
  }
});

const triggerReplayIntro = () => {
  lastStageLabel = '';
  setIntroActiveUI(true);
  scene.replayIntro();
};

replayIntroBtn.addEventListener('click', triggerReplayIntro);
settingsReplayBtn.addEventListener('click', () => {
  closeSheet(settingsSheet);
  triggerReplayIntro();
});

modeBtn.addEventListener('click', () => {
  gestureHint.classList.add('is-hidden');
  scene.toggleMode();
});

uploadBtn.addEventListener('click', () => photoInput.click());
albumAddBtn.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', (e) => {
  handlePhotoFiles(e.target.files);
});

albumBtn.addEventListener('click', () => {
  updatePhotoCountUI();
  renderAlbumGrid();
  openSheet(albumSheet);
});

closeAlbumBtn.addEventListener('click', () => closeSheet(albumSheet));
albumSheet.addEventListener('click', (e) => {
  if (e.target === albumSheet) closeSheet(albumSheet);
});

clearAllBtn.addEventListener('click', async () => {
  if (!clearConfirmArmed) {
    clearConfirmArmed = true;
    clearAllBtn.textContent = '再点一次确认清空';
    clearAllBtn.classList.remove('pill-btn--ghost');
    clearAllBtn.classList.add('pill-btn--danger');
    clearConfirmTimer = window.setTimeout(resetClearConfirm, 4000);
    return;
  }
  resetClearConfirm();
  try {
    await clearAllPhotos();
  } catch {
    // Ignore
  }
  userPhotos = [];
  await refreshScenePhotos();
  renderAlbumGrid();
});

musicBtn.addEventListener('click', () => {
  const playing = audio.toggle();
  syncMusicUI(playing);
});

pauseRotateBtn.addEventListener('click', () => {
  settings.autoRotate = !settings.autoRotate;
  scene.setAutoRotate(settings.autoRotate);
  syncRotateUI();
  persistSettings();
});

settingsBtn.addEventListener('click', () => openSheet(settingsSheet));
closeSettingsBtn.addEventListener('click', () => closeSheet(settingsSheet));
settingsSheet.addEventListener('click', (e) => {
  if (e.target === settingsSheet) closeSheet(settingsSheet);
});

// Lightbox Controls
closeLightboxBtn.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});

prevPhotoBtn.addEventListener('click', () => renderLightboxPhoto(currentLightboxIdx - 1, -1));
nextPhotoBtn.addEventListener('click', () => renderLightboxPhoto(currentLightboxIdx + 1, 1));

captionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const photo = activePhotos[currentLightboxIdx];
  if (!photo) return;
  const text = captionInput.value.trim();
  photo.caption = text;
  lightboxCaption.textContent = text || '圣诞夜的珍贵瞬间';

  if (!photo.isDemo) {
    try {
      await updatePhotoCaption(photo.id, text);
    } catch {
      // Ignore
    }
  }
  captionInput.blur();
});

deleteSingleBtn.addEventListener('click', async () => {
  const photo = activePhotos[currentLightboxIdx];
  if (!photo || photo.isDemo) return;
  await removePhotoAt(currentLightboxIdx);
  if (userPhotos.length === 0) {
    closeLightbox();
  } else {
    renderLightboxPhoto(Math.min(currentLightboxIdx, userPhotos.length - 1));
  }
});

// Settings Controls
greetingInput.addEventListener('input', () => {
  const val = greetingInput.value.trim() || '致最珍贵的回忆，圣诞快乐';
  settings.greeting = val;
  greetingSub.textContent = val;
  persistSettings();
});

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.palette;
    settings.palette = key;
    scene.setPalette(key);
    presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    persistSettings();
  });
});

autoRotateSwitch.addEventListener('click', () => {
  settings.autoRotate = !settings.autoRotate;
  scene.setAutoRotate(settings.autoRotate);
  syncRotateUI();
  persistSettings();
});

snowSwitch.addEventListener('click', () => {
  settings.showSnow = !settings.showSnow;
  scene.setShowSnow(settings.showSnow);
  snowSwitch.setAttribute('aria-checked', String(settings.showSnow));
  persistSettings();
});

meteorSwitch.addEventListener('click', () => {
  settings.showMeteors = !settings.showMeteors;
  scene.setShowMeteors(settings.showMeteors);
  meteorSwitch.setAttribute('aria-checked', String(settings.showMeteors));
  persistSettings();
});

uploadBgmBtn.addEventListener('click', () => audioInput.click());
audioInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  audio.setCustomAudioBlob(file);
  settings.bgmName = file.name.replace(/\.[^.]+$/, '');
  bgmStatusDesc.textContent = `已载入：${settings.bgmName}`;
  resetBgmBtn.hidden = false;
  if (!audio.isPlaying) {
    audio.start();
    syncMusicUI(true);
  }
  try {
    await setSetting('customBgmBlob', file);
    await persistSettings();
  } catch {
    // Ignore
  }
  audioInput.value = '';
});

resetBgmBtn.addEventListener('click', async () => {
  audio.setCustomAudioBlob(null);
  settings.bgmName = '';
  bgmStatusDesc.textContent = '当前使用内置八音盒旋律';
  resetBgmBtn.hidden = true;
  try {
    await setSetting('customBgmBlob', null);
    await persistSettings();
  } catch {
    // Ignore
  }
});

// Keyboard Escape closes overlays cleanly
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!lightbox.hidden) closeLightbox();
    else if (!albumSheet.hidden) closeSheet(albumSheet);
    else if (!settingsSheet.hidden) closeSheet(settingsSheet);
  }
});

hydrateFromStorage();
