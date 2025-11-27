const AXIS_WIDTH = 60;
const SAMPLE_RATE = 16000;
const MAX_FREQ = 8500;

let scrollStep = 1.1;
let packetCounter = 0;
const PACKET_SKIP = 10;

let lever1 = 7550;
let lever2 = 8000;

const bufferCanvas = document.createElement('canvas');
let bufferCtx = null;

window.frequencyRange = { min: 0, max: 8500 };
window._lastFftBins = null;

export function setScrollStep(value) {
  scrollStep = Math.max(0.2, Math.min(value, 5));
}


function dbfsToGrayscale(dbfs) {
  // Clamp to C++ range
  if (dbfs > 0) dbfs = 0;
  if (dbfs < -650) dbfs = -650;

  // Scale to match C++: dbfs * -100 → 0–65000
  const scaled = -dbfs * lever1;

  // Normalize using SIGNAL_DBFS_MAX = 12000
  const rawIntensity = Math.min(255, Math.floor(scaled / lever2 * 255));

  // 🔧 Raise perceptual floor (avoid near-black)
  const lifted = Math.max(rawIntensity, 3000); // tweakable floor

  // 🔧 Sharpen contrast shaping
  const contrast = Math.pow(lifted / 255, 0.2); // gamma < 0.8 = more contrast
  const final = Math.floor(contrast * 255);

  return `rgb(${final}, ${final}, ${final})`;
}


function viridis(norm) {
  const t = Math.max(0, Math.min(1, norm));
  const r = Math.floor(255 * Math.pow(t, 0.5));
  const g = Math.floor(255 * Math.pow(t, 1.7));
  const b = Math.floor(255 * (1 - Math.pow(t, 0.2)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function forceSpectrogramRedraw(canvas) {
  if (canvas && window._lastFftBins) {
    renderSpectrogram(canvas, window._lastFftBins, scrollStep);
  }
}

function drawYAxis(ctx, height) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, AXIS_WIDTH, height);

  ctx.strokeStyle = "#0f0";
  ctx.beginPath();
  ctx.moveTo(AXIS_WIDTH - 1, 0);
  ctx.lineTo(AXIS_WIDTH - 1, height);
  ctx.stroke();

  ctx.fillStyle = "#0f0";
  ctx.font = "12px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  const minFreq = window.frequencyRange?.min ?? 0;
  const maxFreq = window.frequencyRange?.max ?? MAX_FREQ;
  const step = 1000;

  for (let freq = minFreq; freq <= maxFreq; freq += step) {
    const y = height - Math.floor(((freq - minFreq) / (maxFreq - minFreq)) * height);
    const label = freq >= 1000 ? `${freq / 1000}KHz` : `${freq}Hz`;
    ctx.fillText(label, AXIS_WIDTH - 5, y);
    ctx.beginPath();
    ctx.moveTo(AXIS_WIDTH - 1, y);
    ctx.lineTo(AXIS_WIDTH + 3, y);
    ctx.stroke();
  }
}

export function renderSpectrogram(canvas, fftBins, scrollStep) {
  if (!fftBins || !Array.isArray(fftBins)) {
    console.warn("❌ fftBins missing or invalid");
    return;
  }

  window._lastFftBins = fftBins;

  const FFT_SIZE = fftBins.length * 2;
  console.log("Current frequency range:", window.frequencyRange.min, "to", window.frequencyRange.max);

  if (!bufferCtx || bufferCanvas.width !== canvas.width || bufferCanvas.height !== canvas.height) {
    bufferCanvas.width = canvas.width;
    bufferCanvas.height = canvas.height;
    bufferCtx = bufferCanvas.getContext("2d");
  }

  bufferCtx.drawImage(canvas, 0, 0);
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(AXIS_WIDTH, 0, width - AXIS_WIDTH, height);
  drawYAxis(ctx, height);

  ctx.imageSmoothingEnabled = false;

  ctx.drawImage(
    bufferCanvas,
    AXIS_WIDTH,
    0,
    width - AXIS_WIDTH - scrollStep,
    height,
    AXIS_WIDTH + scrollStep,
    0,
    width - AXIS_WIDTH - scrollStep,
    height
  );

  const minFreq = window.frequencyRange?.min ?? 20;
  const maxFreq = window.frequencyRange?.max ?? MAX_FREQ;
  const minBin = Math.floor((minFreq / (SAMPLE_RATE / 2)) * fftBins.length);
  const maxBin = Math.floor((maxFreq / (SAMPLE_RATE / 2)) * fftBins.length);

  ctx.fillStyle = "#000";

  const maxMag = Math.max(...fftBins);
  for (let y = 0; y < height; y++) {
    const binIndexF = minBin + ((maxBin - minBin) * y) / height;
    const lower = Math.floor(binIndexF);
    const upper = Math.min(lower + 1, fftBins.length - 1);
    const interp = binIndexF - lower;
    const rawMag = fftBins[lower] * (1 - interp) + fftBins[upper] * interp;
    const magnitude = rawMag / maxMag;


    let dbfs = 20 * Math.log10(Math.max(magnitude, 1e-6));
    if (!isFinite(dbfs)) dbfs = -120;

    ctx.fillStyle = dbfsToGrayscale(dbfs);
    ctx.fillRect(AXIS_WIDTH, height - y, scrollStep, 1);
  }

  // Draw X-axis ticks
  ctx.fillStyle = "#0f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.strokeStyle = "#0f0";

  const pixelsPerSecond = (SAMPLE_RATE / FFT_SIZE) * scrollStep;
  const tickOffset = 10;

  for (let x = AXIS_WIDTH + 100; x < width; x += 100) {
    const seconds = ((x - AXIS_WIDTH) / pixelsPerSecond).toFixed(1);
    ctx.fillText(`${seconds}s`, x, height + tickOffset + 5);
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x, height + tickOffset);
    ctx.stroke();
  }
}

window.forceSpectrogramRedraw = forceSpectrogramRedraw;
