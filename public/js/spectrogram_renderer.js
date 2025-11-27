const AXIS_WIDTH = 60;
let SAMPLE_RATE = 16000; // will be updated from WAV header
const MAX_FREQ = 8500;

let scrollStep = 1.1;

const bufferCanvas = document.createElement('canvas');
let bufferCtx = null;

window.frequencyRange = { min: 0, max: 8500 };
window._lastFftBins = null;

export function setScrollStep(value) {
  scrollStep = Math.max(0.2, Math.min(value, 5));
}

// --- WAV parsing ---
export function parseWav(arrayBuffer) {
  const dataView = new DataView(arrayBuffer);

  SAMPLE_RATE = dataView.getUint32(24, true); // Sample rate
  const channels = dataView.getUint16(22, true);
  const bitsPerSample = dataView.getUint16(34, true);

  const pcmBytes = arrayBuffer.slice(44);
  const int16 = new Int16Array(pcmBytes);
  const floatSamples = Float32Array.from(int16, s => s / 32768);

  return { sampleRate: SAMPLE_RATE, channels, bitsPerSample, samples: floatSamples };
}

function dbfsToColorscale(dbfs) {
  if (!isFinite(dbfs)) return "#000000";

  const minDbfs = -145;
  const maxDbfs = -45;

  const clamped = Math.max(minDbfs, Math.min(maxDbfs, dbfs));
  const norm = (clamped - minDbfs) / (maxDbfs - minDbfs);

  const gamma = 0.85;
  const adjusted = Math.pow(norm, gamma);

  if (adjusted < 0.35) return "#000000";     // black
  else if (adjusted < 0.45) return "#200020"; // very dark purple
  else if (adjusted < 0.55) return "#400040"; // deep purple
  else if (adjusted < 0.65) return "#600060"; // mid purple
  else if (adjusted < 0.75) return "#800080"; // classic purple
  else if (adjusted < 0.85) return "#A00060"; // magenta
  else if (adjusted < 0.95) return "#FF0000"; // red
  else if (adjusted < 0.999) return "#FFD700"; // gold
  else return "#F0F0F0";                    // soft white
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

  for (let y = 0; y < height; y++) {
    const binIndexF = minBin + ((maxBin - minBin) * y) / height;
    const lower = Math.floor(binIndexF);
    const upper = Math.min(lower + 1, fftBins.length - 1);
    const interp = binIndexF - lower;

    // Interpolate directly in dB space
    const binIndex = Math.floor(minBin + ((maxBin - minBin) * y) / height);
    const dbfs = fftBins[binIndex];

    console.log("dbfs", dbfs);


    ctx.fillStyle = dbfsToColorscale(dbfs);
    ctx.fillRect(AXIS_WIDTH, height - y, scrollStep, 1);
  }

  // Draw X-axis ticks
  ctx.fillStyle = "#0f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.strokeStyle = "#0f0";

  const pixelsPerSecond = (SAMPLE_RATE / FFT_SIZE) * scrollStep * 1.05;
  const tickOffset = Math.floor(height * 0.05); // 10% of canvas height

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
