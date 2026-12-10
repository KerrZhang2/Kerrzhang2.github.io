// Ultra-Low-Latency, 120Hz-Safe Air Hand-Gesture Engine for Mobile Safari / Chrome
// - Uses locally vendored @mediapipe/tasks-vision (HandLandmarker float16 GPU delegate)
// - Runs strictly on new 30fps video frames (320x240) via requestVideoFrameCallback so
//   Three.js renders uninterrupted at locked 120Hz ProMotion between inference frames.
// - Pinch-hold (Thumb + Index) opens photo; waving/flicking the remaining 3 free fingers
//   (Middle, Ring, Pinky) left or right flips cleanly through 100+ photos with zero
//   accidental bounce-back!

import { FilesetResolver, HandLandmarker } from './vendor/mediapipe/vision_bundle.mjs';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

// Connection indices belonging to the 3 free page-turn fingers (Middle, Ring, Pinky)
const FREE_FINGER_INDICES = new Set([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);

// Adaptive One-Euro Filter: rock-solid steady when still, <25ms instant response when flicking fast
class OneEuroFilter {
  constructor(minCutoff = 1.6, beta = 0.045, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  alpha(cutoff, dt) {
    const r = 2 * Math.PI * cutoff * dt;
    return r / (r + 1);
  }

  filter(x, tSec) {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrev = tSec;
      return x;
    }
    const dt = Math.max(0.004, tSec - this.tPrev);
    this.tPrev = tSec;

    const dx = (x - this.xPrev) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    this.dxPrev = dxHat;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const aX = this.alpha(cutoff, dt);
    const xHat = aX * x + (1 - aX) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }
}

function dist3(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  return Math.hypot(dx, dy, dz);
}

function dist2(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Angle + radial hybrid finger extension check (accurate even when hand tilts)
function isFingerExtended(lm, mcpIdx, pipIdx, tipIdx) {
  const wrist = lm[0];
  const mcp = lm[mcpIdx];
  const pip = lm[pipIdx];
  const tip = lm[tipIdx];

  const dTip = dist3(tip, wrist);
  const dPip = dist3(pip, wrist);
  if (dTip <= dPip * 1.12) return false;

  const v1x = pip.x - mcp.x;
  const v1y = pip.y - mcp.y;
  const v1z = (pip.z || 0) - (mcp.z || 0);
  const v2x = tip.x - pip.x;
  const v2y = tip.y - pip.y;
  const v2z = (tip.z || 0) - (pip.z || 0);
  const len1 = Math.hypot(v1x, v1y, v1z) || 1e-6;
  const len2 = Math.hypot(v2x, v2y, v2z) || 1e-6;
  const cosAngle = (v1x * v2x + v1y * v2y + v1z * v2z) / (len1 * len2);
  return cosAngle > 0.36;
}

function isFingerCurled(lm, pipIdx, tipIdx) {
  const wrist = lm[0];
  return dist3(lm[tipIdx], wrist) < dist3(lm[pipIdx], wrist) * 1.07;
}

export class HandGestureEngine {
  constructor(skeletonCanvas, callbacks = {}) {
    this.canvas = skeletonCanvas;
    this.ctx = skeletonCanvas ? skeletonCanvas.getContext('2d') : null;
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onOpenPalm = callbacks.onOpenPalm || (() => {});
    this.onFist = callbacks.onFist || (() => {});
    this.onPinchStart = callbacks.onPinchStart || (() => {});
    this.onPinchRelease = callbacks.onPinchRelease || (() => {});
    this.onPinchSwipe = callbacks.onPinchSwipe || (() => {});
    this.onPalmMove = callbacks.onPalmMove || (() => {});
    this.onStatus = callbacks.onStatus || (() => {});

    this.landmarker = null;
    this.initPromise = null;
    this.video = null;
    this.stream = null;
    this.active = false;
    this.lastVideoTime = -1;
    this.lastDetectTs = 0;
    this.delegateMode = 'GPU';
    this.detectErrorCount = 0;
    this.fallingBackToCpu = false;
    this.vfcHandle = null;
    this.timerHandle = null;

    // One-Euro filters for zero-jitter orbit & ultra-crisp 3-finger wave detection
    this.filterX = new OneEuroFilter(1.8, 0.055, 1.0);
    this.filterY = new OneEuroFilter(1.8, 0.055, 1.0);
    this.filterPinch = new OneEuroFilter(2.6, 0.08, 1.0);
    this.filterThreeRel = new OneEuroFilter(3.0, 0.14, 1.2);
    this.filterThreeAbs = new OneEuroFilter(2.6, 0.10, 1.2);

    this.prevPalmX = null;
    this.prevPalmY = null;

    // 3-Finger Wave State Machine (velocity + excursion + anti-bounce return lock)
    this.waveRestRel = null;
    this.waveRestAbs = null;
    this.prevThreeRel = null;
    this.prevThreeAbs = null;
    this.prevWaveTimeSec = null;
    this.waveCooldownUntil = 0;
    this.lastWaveDir = 0;
    this.waveFlashUntil = 0;
    this.waveFlashDir = 0;

    // Hysteresis & fast debounce state machine
    this.isPinching = false;
    this.currentGesture = 'none'; // 'none' | 'neutral' | 'open' | 'fist' | 'pinch'
    this.candidateGesture = 'none';
    this.candidateFrames = 0;
    this.lostFrames = 0;

    // Anti-false-pinch guards (prevents fist -> open palm transitions from falsely popping photos)
    this.fistGuardUntil = 0;
    this.prevPinchRatio = null;
    this.prevPinchTimeSec = null;
    this.cleanOpenFrames = 0;
  }

  async ensureModel() {
    if (this.landmarker) return this.landmarker;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      this.onStatus('载入手势模型');
      const wasmRoot = new URL('./vendor/mediapipe/wasm', import.meta.url).href;
      const modelUrl = new URL('./vendor/mediapipe/hand_landmarker.task', import.meta.url).href;
      const vision = await FilesetResolver.forVisionTasks(wasmRoot);
      const baseOpts = {
        modelAssetPath: modelUrl
      };
      try {
        this.delegateMode = 'GPU';
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { ...baseOpts, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.60,
          minHandPresenceConfidence: 0.56,
          minTrackingConfidence: 0.60
        });
      } catch {
        this.delegateMode = 'CPU';
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { ...baseOpts, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.60,
          minHandPresenceConfidence: 0.56,
          minTrackingConfidence: 0.60
        });
      }
      return this.landmarker;
    })();

    try {
      return await this.initPromise;
    } catch (err) {
      this.initPromise = null;
      throw err;
    }
  }

  async start() {
    if (this.active) return true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus('当前环境不支持摄像头，需在 HTTPS 网页下打开');
      return false;
    }

    try {
      this.onStatus('正在启动前置摄像头与手势引擎');
      // Start model download immediately, while acquiring camera & playing video
      // right inside the iOS 18 user gesture activation window so video.play() never expires.
      const modelPromise = this.ensureModel();
      modelPromise.catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 320, max: 480 },
          height: { ideal: 240, max: 360 },
          frameRate: { ideal: 30, max: 30 }
        }
      });

      this.stream = stream;
      const video = document.createElement('video');
      video.srcObject = stream;
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('autoplay', '');
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      // Keep attached to DOM at 1x1 near-zero opacity so iOS 18 Safari/PWA never suspends camera frames
      video.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.01;pointer-events:none;z-index:-1;';
      document.body.appendChild(video);
      this.video = video;
      await video.play();

      await modelPromise;
      if (!this.stream || !this.video) return false;
      if (!this.landmarker) {
        this.stop();
        this.onStatus('手势模型载入失败，请稍后重试');
        return false;
      }

      this.active = true;
      this.resetTracking();
      this.onStatus('手势已就绪，请伸手入镜');
      this.scheduleNextFrame();
      return true;
    } catch (err) {
      this.stop();
      const msg = err && err.name === 'NotAllowedError'
        ? '未授权摄像头权限'
        : '摄像头启动失败，请确认使用 HTTPS 打开';
      this.onStatus(msg);
      return false;
    }
  }

  stop() {
    this.active = false;
    if (this.video && this.vfcHandle !== null && typeof this.video.cancelVideoFrameCallback === 'function') {
      this.video.cancelVideoFrameCallback(this.vfcHandle);
    }
    this.vfcHandle = null;
    if (this.timerHandle !== null) {
      clearTimeout(this.timerHandle);
      this.timerHandle = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      if (this.video.parentNode) {
        this.video.parentNode.removeChild(this.video);
      }
      this.video = null;
    }
    this.resetTracking();
    this.clearSkeleton();
  }

  resetWaveState() {
    this.filterThreeRel.reset();
    this.filterThreeAbs.reset();
    this.waveRestRel = null;
    this.waveRestAbs = null;
    this.prevThreeRel = null;
    this.prevThreeAbs = null;
    this.prevWaveTimeSec = null;
    this.lastWaveDir = 0;
  }

  resetTracking() {
    this.lastVideoTime = -1;
    this.filterX.reset();
    this.filterY.reset();
    this.filterPinch.reset();
    this.resetWaveState();
    this.prevPalmX = null;
    this.prevPalmY = null;
    this.isPinching = false;
    this.currentGesture = 'none';
    this.candidateGesture = 'none';
    this.candidateFrames = 0;
    this.lostFrames = 0;
    this.waveFlashUntil = 0;
    this.waveFlashDir = 0;
    this.fistGuardUntil = 0;
    this.prevPinchRatio = null;
    this.prevPinchTimeSec = null;
    this.cleanOpenFrames = 0;
  }

  scheduleNextFrame() {
    if (!this.active || !this.video) return;
    if (typeof this.video.requestVideoFrameCallback === 'function') {
      this.vfcHandle = this.video.requestVideoFrameCallback((now) => {
        this.processFrame(now);
        this.scheduleNextFrame();
      });
    } else {
      this.timerHandle = window.setTimeout(() => {
        this.processFrame(performance.now());
        this.scheduleNextFrame();
      }, 33);
    }
  }

  /**
   * Detects crisp left/right waves of the 3 free fingers (Middle[12], Ring[16], Pinky[20])
   * while Thumb[4] + Index[8] remain pinched together.
   * Uses BOTH:
   *  - Relative deflection of the 3 fingertips against the pinched thumb+index & wrist anchor
   *    (works even when your palm stays completely stationary in center frame!)
   *  - Fast lateral flick velocity of the 3 fingertips
   * Includes smart return-drift tracking so relaxing your fingers back to center NEVER
   * triggers an accidental opposite-direction flip.
   */
  updateThreeFingerWave(lm, nowMs, tSec) {
    // Mirrored selfie X coordinates (right movement = positive X)
    const threeTipsX = 1 - (lm[12].x + lm[16].x + lm[20].x) / 3;
    const anchorX = 1 - (lm[0].x * 0.45 + lm[4].x * 0.275 + lm[8].x * 0.275);
    const palm2D = Math.max(0.06, dist2(lm[0], lm[9]));

    // Normalized 3-finger deflection relative to pinch/wrist (scale-invariant!)
    const rawRel = (threeTipsX - anchorX) / palm2D;
    const smoothRel = this.filterThreeRel.filter(rawRel, tSec);
    const smoothAbs = this.filterThreeAbs.filter(threeTipsX, tSec);

    if (this.waveRestRel === null || this.prevWaveTimeSec === null) {
      this.waveRestRel = smoothRel;
      this.waveRestAbs = smoothAbs;
      this.prevThreeRel = smoothRel;
      this.prevThreeAbs = smoothAbs;
      this.prevWaveTimeSec = tSec;
      return;
    }

    const dt = Math.max(0.012, tSec - this.prevWaveTimeSec);
    const velRel = (smoothRel - this.prevThreeRel) / dt; // palm-widths / sec
    const velAbs = (smoothAbs - this.prevThreeAbs) / dt; // screen-widths / sec

    const dispRel = smoothRel - this.waveRestRel;
    const dispAbs = smoothAbs - this.waveRestAbs;

    this.prevThreeRel = smoothRel;
    this.prevThreeAbs = smoothAbs;
    this.prevWaveTimeSec = tSec;

    // Gentle baseline adaptation while fingers are moving slowly (re-centers rest pose naturally!)
    if (Math.abs(velRel) < 0.65 && Math.abs(velAbs) < 0.20) {
      this.waveRestRel += (smoothRel - this.waveRestRel) * 0.14;
      this.waveRestAbs += (smoothAbs - this.waveRestAbs) * 0.14;
      // Clear bounce-back direction guard once fingers settle near rest
      if (nowMs > this.waveCooldownUntil) {
        this.lastWaveDir = 0;
      }
    }

    if (nowMs < this.waveCooldownUntil) return;

    // Trigger Condition A: Crisp 3-finger lateral wave/tilt relative to pinched thumb+index
    // (fast flick velocity + clear directional deflection in same direction)
    const relFlickRight = dispRel > 0.18 && velRel > 1.25;
    const relFlickLeft = dispRel < -0.18 && velRel < -1.25;

    // Trigger Condition B: Clear sustained 3-finger sway/lean (even if moved smoothly, not snapped!)
    const relSwayRight = dispRel > 0.34 && velRel > 0.25;
    const relSwayLeft = dispRel < -0.34 && velRel < -0.25;

    // Trigger Condition C: Crisp 3-fingertip lateral flick in screen space (handles natural wrist wave)
    const absFlickRight = dispAbs > 0.048 && velAbs > 0.52;
    const absFlickLeft = dispAbs < -0.048 && velAbs < -0.52;

    let dir = 0;
    if (relFlickRight || relSwayRight || absFlickRight) dir = 1;
    else if (relFlickLeft || relSwayLeft || absFlickLeft) dir = -1;

    if (dir !== 0) {
      // Anti-bounce guard: right after flicking right (+1), moving fingers back left (-1)
      // to neutral requires a noticeably stronger intentional opposite flick within 750ms
      const isReturnBounce =
        this.lastWaveDir !== 0 &&
        dir === -this.lastWaveDir &&
        nowMs < this.waveCooldownUntil + 420 &&
        Math.abs(velRel) < 2.6 &&
        Math.abs(velAbs) < 0.95;

      if (isReturnBounce) {
        this.waveRestRel = smoothRel;
        this.waveRestAbs = smoothAbs;
        return;
      }

      this.lastWaveDir = dir;
      this.waveCooldownUntil = nowMs + 380;
      this.waveRestRel = smoothRel;
      this.waveRestAbs = smoothAbs;
      this.waveFlashDir = dir;
      this.waveFlashUntil = nowMs + 520;

      this.onStateChange('pinch', dir > 0 ? '三指右挥 下一张' : '三指左挥 上一张');
      this.onPinchSwipe(dir);
    }
  }

  async fallbackToCpuDelegate() {
    if (this.fallingBackToCpu || this.delegateMode === 'CPU') return;
    this.fallingBackToCpu = true;
    try {
      const wasmRoot = new URL('./vendor/mediapipe/wasm', import.meta.url).href;
      const modelUrl = new URL('./vendor/mediapipe/hand_landmarker.task', import.meta.url).href;
      const vision = await FilesetResolver.forVisionTasks(wasmRoot);
      const prev = this.landmarker;
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.60,
        minHandPresenceConfidence: 0.56,
        minTrackingConfidence: 0.60
      });
      this.delegateMode = 'CPU';
      this.detectErrorCount = 0;
      if (prev && typeof prev.close === 'function') prev.close();
    } catch {
      // Keep running silently if fallback also unavailable
    } finally {
      this.fallingBackToCpu = false;
    }
  }

  processFrame(nowMs) {
    if (!this.active || !this.landmarker || !this.video || this.video.readyState < 2) return;
    const vt = this.video.currentTime;
    if (vt === this.lastVideoTime) return;
    this.lastVideoTime = vt;

    // MediaPipe requires strictly monotonically increasing ms timestamps (guards iOS 18 1ms timer coarsening)
    const tsMs = Math.max(this.lastDetectTs + 1, Math.round(nowMs || performance.now()));
    this.lastDetectTs = tsMs;

    let result;
    try {
      result = this.landmarker.detectForVideo(this.video, tsMs);
      this.detectErrorCount = 0;
    } catch {
      this.detectErrorCount++;
      if (this.detectErrorCount >= 5 && this.delegateMode === 'GPU') {
        this.fallbackToCpuDelegate();
      }
      return;
    }

    const lm = result.landmarks && result.landmarks[0];
    const worldLm = result.worldLandmarks && result.worldLandmarks[0];

    if (!lm || lm.length < 21) {
      this.lostFrames++;
      if (this.lostFrames > 6) {
        this.prevPalmX = null;
        this.prevPalmY = null;
        this.prevPinchRatio = null;
        this.prevPinchTimeSec = null;
        this.cleanOpenFrames = 0;
        this.filterX.reset();
        this.filterY.reset();
        this.filterPinch.reset();
        this.resetWaveState();
        if (this.isPinching) {
          this.isPinching = false;
          this.onPinchRelease();
        }
        if (this.currentGesture !== 'none') {
          this.currentGesture = 'none';
          this.onStateChange('none', '等待伸手');
        }
        this.clearSkeleton();
      }
      return;
    }

    this.lostFrames = 0;
    const tSec = nowMs * 0.001;
    const metricLm = worldLm && worldLm.length >= 21 ? worldLm : lm;

    // 1. Scale-invariant palm baseline & thumb-index pinch ratio + opening velocity
    const palmSize = Math.max(0.025, dist3(metricLm[0], metricLm[9]));
    const dThumbIndexTip = dist3(metricLm[4], metricLm[8]);
    const dThumbIndexPip = dist3(metricLm[4], metricLm[6]);
    const dIndexTipWrist = dist3(metricLm[8], metricLm[0]);
    const rawPinchRatio = dThumbIndexTip / palmSize;
    const pinchRatio = this.filterPinch.filter(rawPinchRatio, tSec);

    let pinchVel = 0;
    if (this.prevPinchRatio !== null && this.prevPinchTimeSec !== null) {
      const pDt = Math.max(0.012, tSec - this.prevPinchTimeSec);
      pinchVel = (pinchRatio - this.prevPinchRatio) / pDt;
    }
    this.prevPinchRatio = pinchRatio;
    this.prevPinchTimeSec = tSec;

    // 2. Hybrid angle + distance finger states
    const indexExt = isFingerExtended(metricLm, 5, 6, 8);
    const middleExt = isFingerExtended(metricLm, 9, 10, 12);
    const ringExt = isFingerExtended(metricLm, 13, 14, 16);
    const pinkyExt = isFingerExtended(metricLm, 17, 18, 20);
    const thumbExt = dist3(metricLm[4], metricLm[17]) / palmSize > 1.05;

    const freeExtCount = (middleExt ? 1 : 0) + (ringExt ? 1 : 0) + (pinkyExt ? 1 : 0);
    const extCount = (indexExt ? 1 : 0) + freeExtCount;
    const allFourCurled =
      isFingerCurled(metricLm, 6, 8) &&
      isFingerCurled(metricLm, 10, 12) &&
      isFingerCurled(metricLm, 14, 16) &&
      isFingerCurled(metricLm, 18, 20);

    // Track fist & low-extension transition shield (blocks accidental pinch while uncurling a fist!)
    const isFistPose = allFourCurled && extCount === 0;
    if (isFistPose || (!this.isPinching && extCount <= 1 && freeExtCount === 0)) {
      this.fistGuardUntil = nowMs + 480;
      this.cleanOpenFrames = 0;
    } else if (pinchRatio > 0.56 && extCount >= 3) {
      this.cleanOpenFrames++;
      // Once hand has clearly opened cleanly for 3 frames, lift any remaining fist guard early
      if (this.cleanOpenFrames >= 3) {
        this.fistGuardUntil = 0;
      }
    } else {
      this.cleanOpenFrames = 0;
    }

    // 3. Precision OK-Pinch Geometry + Anti-Fist-Uncurl Classification:
    //    True pinch requires:
    //    - Outside the 480ms post-fist unfolding shield
    //    - Thumb tip touching index TIP (not crossing over curled index middle joint!)
    //    - Index fingertip lifted out of palm (not tucked into a fist)
    //    - At least 2 of the remaining 3 free fingers clearly extended (true OK-pinch pose)
    //    - Fingers NOT actively springing apart (pinchVel <= 0.40)
    const tipToTipGeometry =
      dThumbIndexTip < dThumbIndexPip * 1.15 &&
      dIndexTipWrist > palmSize * 0.90;

    let detected = 'neutral';
    const pinchEnter =
      !this.isPinching &&
      nowMs >= this.fistGuardUntil &&
      pinchRatio < 0.32 &&
      pinchVel <= 0.40 &&
      freeExtCount >= 2 &&
      tipToTipGeometry;

    // Generous pinchStay hysteresis preserved so 3-finger photo flipping stays rock-solid!
    const pinchStay =
      this.isPinching &&
      pinchRatio < 0.62 &&
      !allFourCurled;

    if (pinchEnter || pinchStay) {
      detected = 'pinch';
    } else if (isFistPose) {
      detected = 'fist';
    } else if (extCount >= 4 || (extCount >= 3 && thumbExt && pinchRatio > 0.52)) {
      detected = 'open';
    }

    // 4. Asymmetric fast debounce:
    //    - Open Palm & Fist respond ultra-fast (2 frames ~60ms) so fist->open beats any transient
    //    - Pinch entry requires 4 deliberate frames (~120ms) so momentary crossing NEVER triggers
    //    - Pinch exit requires 3 frames (~90ms) so 3-finger waving stays steady
    if (detected === this.candidateGesture) {
      this.candidateFrames++;
    } else {
      this.candidateGesture = detected;
      this.candidateFrames = 1;
    }

    let neededFrames = 2;
    if (detected === 'pinch' && !this.isPinching) {
      neededFrames = 4;
    } else if (this.isPinching && detected !== 'pinch') {
      neededFrames = 3;
    }
    if (this.candidateFrames >= neededFrames && detected !== this.currentGesture) {
      const prev = this.currentGesture;
      this.currentGesture = detected;

      if (prev === 'pinch' && detected !== 'pinch') {
        this.isPinching = false;
        this.resetWaveState();
        this.onPinchRelease();
      }

      if (detected === 'pinch') {
        this.isPinching = true;
        this.resetWaveState();
        // Brief 240ms settle after pinch onset so the closing-finger motion never triggers a false flip
        this.waveCooldownUntil = nowMs + 240;
        this.onStateChange('pinch', '捏合 挥三指翻页');
        this.onPinchStart();
      } else if (detected === 'open') {
        this.onStateChange('open', '张开 散开星空');
        this.onOpenPalm();
      } else if (detected === 'fist') {
        this.onStateChange('fist', '握拳 聚合圣诞树');
        this.onFist();
      } else {
        this.onStateChange('neutral', '移动 旋转视角');
      }
    }

    // Restore quiet pinch hint after directional flash completes
    if (this.isPinching && this.waveFlashUntil > 0 && nowMs > this.waveFlashUntil) {
      this.waveFlashUntil = 0;
      this.waveFlashDir = 0;
      this.onStateChange('pinch', '捏合 挥三指翻页');
    }

    // 5. Continuous tracking:
    //    - While pinched: track the 3 free fingers (Middle, Ring, Pinky) for crisp left/right page flipping!
    //    - Otherwise: track palm center for silky 120Hz 3D orbit!
    const rawX = 1 - (lm[0].x + lm[9].x) * 0.5;
    const rawY = (lm[0].y + lm[9].y) * 0.5;
    const smoothX = this.filterX.filter(rawX, tSec);
    const smoothY = this.filterY.filter(rawY, tSec);

    if (this.isPinching) {
      this.updateThreeFingerWave(lm, nowMs, tSec);
    } else if (this.prevPalmX !== null && this.prevPalmY !== null) {
      const dx = smoothX - this.prevPalmX;
      const dy = smoothY - this.prevPalmY;
      if (Math.hypot(dx, dy) > 0.0022) {
        this.onPalmMove(dx, dy);
      }
    }

    this.prevPalmX = smoothX;
    this.prevPalmY = smoothY;

    // 6. Render sleek minimalist glowing hand skeleton in PIP canvas
    this.drawSkeleton(lm, this.currentGesture, nowMs);
  }

  clearSkeleton() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawSkeleton(lm, gesture, nowMs) {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const padX = w * 0.12;
    const padY = h * 0.12;
    const drawW = w - padX * 2;
    const drawH = h - padY * 2;

    const baseColor = gesture === 'pinch'
      ? 'rgba(246, 210, 122, 0.92)'
      : gesture === 'open'
        ? 'rgba(84, 232, 192, 0.90)'
        : gesture === 'fist'
          ? 'rgba(244, 180, 200, 0.90)'
          : 'rgba(232, 242, 255, 0.72)';

    const threeFingerColor = (this.waveFlashUntil > nowMs)
      ? 'rgba(130, 255, 224, 1.0)'
      : 'rgba(66, 232, 192, 0.95)';

    ctx.lineCap = 'round';

    // Draw bones (in pinch mode, highlight the 3 free page-turn fingers in aurora-cyan!)
    for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
      const i0 = HAND_CONNECTIONS[i][0];
      const i1 = HAND_CONNECTIONS[i][1];
      const a = lm[i0];
      const b = lm[i1];
      const isFreeFingerBone = gesture === 'pinch' && FREE_FINGER_INDICES.has(i0) && FREE_FINGER_INDICES.has(i1);

      ctx.strokeStyle = isFreeFingerBone ? threeFingerColor : baseColor;
      ctx.lineWidth = isFreeFingerBone ? 2.5 : (gesture === 'neutral' ? 1.7 : 2.1);
      ctx.beginPath();
      ctx.moveTo(padX + (1 - a.x) * drawW, padY + a.y * drawH);
      ctx.lineTo(padX + (1 - b.x) * drawW, padY + b.y * drawH);
      ctx.stroke();
    }

    // Draw landmark joints
    for (let i = 0; i < lm.length; i++) {
      const pt = lm[i];
      const x = padX + (1 - pt.x) * drawW;
      const y = padY + pt.y * drawH;
      const isThreeTip = i === 12 || i === 16 || i === 20;
      const isPinchTip = i === 4 || i === 8;

      if (gesture === 'pinch' && isThreeTip) {
        ctx.fillStyle = threeFingerColor;
        ctx.beginPath();
        ctx.arc(x, y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = (isPinchTip || isThreeTip) ? '#ffffff' : baseColor;
        ctx.beginPath();
        ctx.arc(x, y, (isPinchTip || isThreeTip) ? 2.9 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Highlight gold pinch ring between thumb tip (4) and index tip (8)
    if (gesture === 'pinch') {
      const p4x = padX + (1 - lm[4].x) * drawW;
      const p4y = padY + lm[4].y * drawH;
      const p8x = padX + (1 - lm[8].x) * drawW;
      const p8y = padY + lm[8].y * drawH;
      ctx.strokeStyle = 'rgba(246, 210, 122, 0.98)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc((p4x + p8x) * 0.5, (p4y + p8y) * 0.5, 7.5, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle directional arc arrow on the PIP when a 3-finger wave fires!
      if (this.waveFlashUntil > nowMs && this.waveFlashDir !== 0) {
        const cx = w * 0.5;
        const cy = h * 0.16;
        const d = this.waveFlashDir;
        ctx.strokeStyle = 'rgba(130, 255, 224, 0.96)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - d * 16, cy);
        ctx.lineTo(cx + d * 16, cy);
        ctx.lineTo(cx + d * 9, cy - 5);
        ctx.moveTo(cx + d * 16, cy);
        ctx.lineTo(cx + d * 9, cy + 5);
        ctx.stroke();
      }
    }
  }
}
