// Ultra-Low-Latency, 120Hz-Safe Air Hand-Gesture Engine for Mobile Safari / Chrome
// - Uses locally vendored @mediapipe/tasks-vision (HandLandmarker float16 GPU delegate)
// - Runs strictly on new 30fps video frames (320x240) via requestVideoFrameCallback so
//   Three.js renders uninterrupted at locked 120Hz ProMotion between inference frames.
// - Scale- & tilt-invariant 3D gesture classification + One-Euro adaptive filter + hysteresis.

import { FilesetResolver, HandLandmarker } from './vendor/mediapipe/vision_bundle.mjs';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

// Adaptive One-Euro Filter: rock-solid steady when still, <25ms instant response when moving fast!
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

// Angle + radial hybrid finger extension check (accurate even when hand tilts toward/away from phone)
function isFingerExtended(lm, mcpIdx, pipIdx, tipIdx) {
  const wrist = lm[0];
  const mcp = lm[mcpIdx];
  const pip = lm[pipIdx];
  const tip = lm[tipIdx];

  const dTip = dist3(tip, wrist);
  const dPip = dist3(pip, wrist);
  if (dTip <= dPip * 1.12) return false;

  // Segment dot product checks straightness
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
    this.vfcHandle = null;
    this.timerHandle = null;

    // One-Euro filters for ultra-clean, zero-jitter tracking
    this.filterX = new OneEuroFilter(1.8, 0.055, 1.0);
    this.filterY = new OneEuroFilter(1.8, 0.055, 1.0);
    this.filterPinch = new OneEuroFilter(2.6, 0.08, 1.0);

    this.prevPalmX = null;
    this.prevPalmY = null;
    this.pinchOriginX = null;
    this.lastSwipeAt = 0;

    // Hysteresis & fast debounce state machine
    this.isPinching = false;
    this.currentGesture = 'none'; // 'none' | 'neutral' | 'open' | 'fist' | 'pinch'
    this.candidateGesture = 'none';
    this.candidateFrames = 0;
    this.lostFrames = 0;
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
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { ...baseOpts, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.60,
          minHandPresenceConfidence: 0.56,
          minTrackingConfidence: 0.60
        });
      } catch {
        // Automatic CPU WASM fallback if GPU WebGL delegate is unavailable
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
      // Load model and request compact low-latency 320x240@30fps front camera in parallel!
      this.onStatus('正在启动前置摄像头与手势引擎');
      const [_, stream] = await Promise.all([
        this.ensureModel(),
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            width: { ideal: 320, max: 480 },
            height: { ideal: 240, max: 360 },
            frameRate: { ideal: 30, max: 30 }
          }
        })
      ]);

      this.stream = stream;
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      await video.play();

      this.video = video;
      this.active = true;
      this.resetTracking();
      this.onStatus('手势已就绪，请将手放入画面');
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
      this.video.srcObject = null;
      this.video = null;
    }
    this.resetTracking();
    this.clearSkeleton();
  }

  resetTracking() {
    this.lastVideoTime = -1;
    this.filterX.reset();
    this.filterY.reset();
    this.filterPinch.reset();
    this.prevPalmX = null;
    this.prevPalmY = null;
    this.pinchOriginX = null;
    this.isPinching = false;
    this.currentGesture = 'none';
    this.candidateGesture = 'none';
    this.candidateFrames = 0;
    this.lostFrames = 0;
  }

  scheduleNextFrame() {
    if (!this.active || !this.video) return;
    if (typeof this.video.requestVideoFrameCallback === 'function') {
      this.vfcHandle = this.video.requestVideoFrameCallback((now) => {
        this.processFrame(now);
        this.scheduleNextFrame();
      });
    } else {
      // Fallback 30Hz poll gated on video.currentTime so duplicate frames are never re-inferred
      this.timerHandle = window.setTimeout(() => {
        this.processFrame(performance.now());
        this.scheduleNextFrame();
      }, 33);
    }
  }

  processFrame(nowMs) {
    if (!this.active || !this.landmarker || !this.video || this.video.readyState < 2) return;
    const vt = this.video.currentTime;
    if (vt === this.lastVideoTime) return;
    this.lastVideoTime = vt;

    let result;
    try {
      result = this.landmarker.detectForVideo(this.video, nowMs);
    } catch {
      return;
    }

    const lm = result.landmarks && result.landmarks[0];
    const worldLm = result.worldLandmarks && result.worldLandmarks[0];

    if (!lm || lm.length < 21) {
      this.lostFrames++;
      if (this.lostFrames > 5) {
        this.prevPalmX = null;
        this.prevPalmY = null;
        this.filterX.reset();
        this.filterY.reset();
        this.filterPinch.reset();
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

    // 1. Scale-invariant palm baseline
    const palmSize = Math.max(0.025, dist3(metricLm[0], metricLm[9]));
    const rawPinchRatio = dist3(metricLm[4], metricLm[8]) / palmSize;
    const pinchRatio = this.filterPinch.filter(rawPinchRatio, tSec);

    // 2. Hybrid angle + distance finger states
    const indexExt = isFingerExtended(metricLm, 5, 6, 8);
    const middleExt = isFingerExtended(metricLm, 9, 10, 12);
    const ringExt = isFingerExtended(metricLm, 13, 14, 16);
    const pinkyExt = isFingerExtended(metricLm, 17, 18, 20);
    const thumbExt = dist3(metricLm[4], metricLm[17]) / palmSize > 1.05;

    const extCount = (indexExt ? 1 : 0) + (middleExt ? 1 : 0) + (ringExt ? 1 : 0) + (pinkyExt ? 1 : 0);
    const allFourCurled =
      isFingerCurled(metricLm, 6, 8) &&
      isFingerCurled(metricLm, 10, 12) &&
      isFingerCurled(metricLm, 14, 16) &&
      isFingerCurled(metricLm, 18, 20);

    // 3. Classify gesture with hysteresis (prevents flicker between pinch, fist, and open palm!)
    let detected = 'neutral';
    const pinchEnter = pinchRatio < 0.35 && !allFourCurled;
    const pinchStay = this.isPinching && pinchRatio < 0.49 && !allFourCurled;

    if (pinchEnter || pinchStay) {
      detected = 'pinch';
    } else if (allFourCurled && extCount === 0) {
      detected = 'fist';
    } else if (extCount >= 4 || (extCount >= 3 && thumbExt && pinchRatio > 0.52)) {
      detected = 'open';
    }

    // 4. Fast stability debounce (2 frames ~60ms for pinch, 3 frames ~90ms for open/fist)
    if (detected === this.candidateGesture) {
      this.candidateFrames++;
    } else {
      this.candidateGesture = detected;
      this.candidateFrames = 1;
    }

    const neededFrames = detected === 'pinch' ? 2 : 3;
    if (this.candidateFrames >= neededFrames && detected !== this.currentGesture) {
      const prev = this.currentGesture;
      this.currentGesture = detected;

      if (prev === 'pinch' && detected !== 'pinch') {
        this.isPinching = false;
        this.pinchOriginX = null;
        this.onPinchRelease();
      }

      if (detected === 'pinch') {
        this.isPinching = true;
        this.pinchOriginX = 1 - lm[9].x; // Mirrored selfie X
        this.onStateChange('pinch', '捏合 查看照片');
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

    // 5. Continuous One-Euro filtered palm position (mirrored naturally like a selfie mirror!)
    // Use palm center (average of wrist[0] + middleMCP[9]) for ultra-steady rotation
    const rawX = 1 - (lm[0].x + lm[9].x) * 0.5;
    const rawY = (lm[0].y + lm[9].y) * 0.5;
    const smoothX = this.filterX.filter(rawX, tSec);
    const smoothY = this.filterY.filter(rawY, tSec);

    if (this.isPinching) {
      // Horizontal flick while pinched flips photos cleanly!
      if (this.pinchOriginX !== null && nowMs - this.lastSwipeAt > 560) {
        const swipeDx = smoothX - this.pinchOriginX;
        if (Math.abs(swipeDx) > 0.13) {
          this.lastSwipeAt = nowMs;
          this.pinchOriginX = smoothX;
          this.onPinchSwipe(swipeDx > 0 ? 1 : -1);
        }
      }
    } else if (this.prevPalmX !== null && this.prevPalmY !== null) {
      const dx = smoothX - this.prevPalmX;
      const dy = smoothY - this.prevPalmY;
      // Micro-deadzone eliminates tiny sensor noise while keeping movement razor-responsive
      if (Math.hypot(dx, dy) > 0.0022) {
        this.onPalmMove(dx, dy);
      }
    }

    this.prevPalmX = smoothX;
    this.prevPalmY = smoothY;

    // 6. Render sleek minimalist glowing hand skeleton in PIP canvas
    this.drawSkeleton(lm, this.currentGesture);
  }

  clearSkeleton() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawSkeleton(lm, gesture) {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle mirror & fit padding so full hand skeleton stays centered inside PIP
    const padX = w * 0.12;
    const padY = h * 0.12;
    const drawW = w - padX * 2;
    const drawH = h - padY * 2;

    const isAccent = gesture === 'pinch' || gesture === 'open' || gesture === 'fist';
    const boneColor = gesture === 'pinch'
      ? 'rgba(246, 210, 122, 0.92)'
      : gesture === 'open'
        ? 'rgba(84, 232, 192, 0.90)'
        : gesture === 'fist'
          ? 'rgba(244, 180, 200, 0.90)'
          : 'rgba(232, 242, 255, 0.72)';

    ctx.lineWidth = isAccent ? 2.2 : 1.7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = boneColor;

    ctx.beginPath();
    for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
      const a = lm[HAND_CONNECTIONS[i][0]];
      const b = lm[HAND_CONNECTIONS[i][1]];
      ctx.moveTo(padX + (1 - a.x) * drawW, padY + a.y * drawH);
      ctx.lineTo(padX + (1 - b.x) * drawW, padY + b.y * drawH);
    }
    ctx.stroke();

    // Crisp glowing landmark joints (fingertips highlighted slightly larger)
    for (let i = 0; i < lm.length; i++) {
      const pt = lm[i];
      const x = padX + (1 - pt.x) * drawW;
      const y = padY + pt.y * drawH;
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = isTip ? '#ffffff' : boneColor;
      ctx.beginPath();
      ctx.arc(x, y, isTip ? 3.0 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Highlight pinch ring between thumb tip (4) and index tip (8) when pinching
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
    }
  }
}
