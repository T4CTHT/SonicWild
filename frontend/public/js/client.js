console.log("🚀 PCM client.js loaded");

import { renderSpectrogram, setScrollStep } from './spectrogram_renderer.js';

let scrollStep = 1.1;
const STREAM_IP = window.STREAM_IP || "127.0.0.1";
console.log(`📡 STREAM_IP received: ${STREAM_IP}`);

const status = document.getElementById("status");
const canvas = document.getElementById("spectrogramCanvas");

status.textContent = "Click anywhere to start audio";
status.style.color = "#ff0";
canvas.style.backgroundColor = "#222200";

const SILENCE_THRESHOLD = 0.0001;
const SILENCE_FRAMES = 20;
const SAMPLE_RATE = 16000;

let FFT_SIZE = 2048;
let silenceCounter = 0;
let sampleBuffer = [];
let packetCounter = 0;
const PACKET_SKIP = 10;

const audioCtx = new AudioContext({ sampleRate: SAMPLE_RATE });
const analyser = audioCtx.createAnalyser();
analyser.fftSize = FFT_SIZE;
analyser.smoothingTimeConstant = 0.8;
const freqData = new Uint8Array(analyser.frequencyBinCount);

let reader;
window.reader = null;

let lastChunkTime = Date.now();
let watchdog;

function resetWatchdog() {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    console.warn("⏱️ Watchdog triggered — stream stalled");
    status.textContent = "Stream stalled. Reconnecting...";
    status.style.color = "#ff0";

    if (reader) reader.cancel().catch(() => {});
    setTimeout(startPCMStream, 500);
  }, 3000);
}

function isSilent(samples) {
  const avg = samples.reduce((sum, s) => sum + Math.abs(s), 0) / samples.length;
  console.log(`🔍 Silence check: avg=${avg.toFixed(5)} threshold=${SILENCE_THRESHOLD}`);
  return avg < SILENCE_THRESHOLD;
}


function playPCMChunk(chunk) {
  const audioBuffer = audioCtx.createBuffer(1, chunk.length, SAMPLE_RATE);
  audioBuffer.getChannelData(0).set(chunk);
  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioCtx.destination);
  source.start();
}

function applyNuttallWindow(samples) {
  const N = samples.length;
  const a0 = 0.355768, a1 = 0.487396, a2 = 0.144232, a3 = 0.012604;
  return samples.map((s, i) => {
    const w = a0
      - a1 * Math.cos((2 * Math.PI * i) / (N - 1))
      + a2 * Math.cos((4 * Math.PI * i) / (N - 1))
      - a3 * Math.cos((6 * Math.PI * i) / (N - 1));
    return s * w;
  });
}

function fft_from_chunk(chunk) {
  const windowed = applyNuttallWindow(chunk);
  const audioBuffer = audioCtx.createBuffer(1, windowed.length, SAMPLE_RATE);
  audioBuffer.getChannelData(0).set(windowed);

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;

  const dummyGain = audioCtx.createGain();
  dummyGain.gain.value = 0;

  source.connect(analyser);
  analyser.connect(dummyGain);
  dummyGain.connect(audioCtx.destination);

  source.start();

  return new Promise(resolve => {
    setTimeout(() => {
      const floatFreqData = new Float32Array(analyser.frequencyBinCount);
      analyser.getFloatFrequencyData(floatFreqData);
      resolve(Array.from(floatFreqData));
    }, 100); // increased delay
  });
}



function startPCMStream() {
  const streamUrl = `http://${STREAM_IP}:5100/audio_stream_raw.pcm`;
  console.log(`🌐 Fetching ${streamUrl}...`);

  fetch(streamUrl)
    .then(res => {
      if (!res.body) throw new Error("No stream body");
      console.log("✅ Connected to PCM stream");
      status.innerHTML =
        "Connected. Streaming PCM...<br>" +
        "1. Double click on spectrogram to maximize.<br>" +
        "2. Use start/stop stream buttons to control stream.<br>" +
        "3. Audio is playing in browser — if not, check browser audio settings.";
      status.style.color = "#0f0";

      reader = res.body.getReader();
      window.reader = reader;

      function readChunk() {
        reader.read().then(({ done, value }) => {
          if (done) {
            console.log("🛑 Stream ended — no more data");
            status.textContent = "Stream ended";
            status.style.color = "#ccc";
            setTimeout(startPCMStream, 1000);
            return;
          }

          lastChunkTime = Date.now();
          resetWatchdog();

          if (!value || value.byteLength === 0) {
            console.log("⚠️ Empty chunk received");
            readChunk();
            return;
          }

          const int16 = new Int16Array(value.buffer);
          const floatSamples = Float32Array.from(int16, s => s / 32768);
          console.log(`📦 PCM chunk received: ${floatSamples.length} samples`);

          if (isSilent(floatSamples)) {
            silenceCounter++;
            console.log(`🤫 Silent chunk (${silenceCounter}/${SILENCE_FRAMES})`);
            if (silenceCounter >= SILENCE_FRAMES) {
              status.textContent = "No audio detected. Paused.";
              status.style.color = "#ff0";
            }
          } else {
            if (silenceCounter >= SILENCE_FRAMES) {
              console.log("🔊 Audio resumed");
              status.innerHTML =
                "Connected. Streaming PCM...<br>" +
                "1. Double click on spectrogram to maximize.<br>" +
                "2. Use start/stop stream buttons to control stream.<br>" +
                "3. Audio is playing in browser — if not, check browser audio settings.";
              status.style.color = "#0f0";
            }

            silenceCounter = Math.max(0, silenceCounter - 1);
            sampleBuffer.push(...floatSamples);

            while (sampleBuffer.length >= FFT_SIZE) {
              const chunk = sampleBuffer.slice(0, FFT_SIZE);
              sampleBuffer = sampleBuffer.slice(FFT_SIZE / 2); // 50% overlap

              packetCounter++;
              if (packetCounter <= PACKET_SKIP) {
                console.log(`⏳ Skipping packet ${packetCounter}/${PACKET_SKIP}`);
                continue;
              }

              // --- FFT accumulation ---
              if (!window.fftAccumulator) {
                window.fftAccumulator = new Array(FFT_SIZE / 2).fill(0);
                window.fftFrames = 0;
              }

              fft_from_chunk(chunk).then(fftBins => {
                for (let i = 0; i < fftBins.length; i++) {
                  window.fftAccumulator[i] += fftBins[i];
                }
                window.fftFrames++;

                if (window.fftFrames >= 4) {
                  const averaged = window.fftAccumulator.map(v => v / window.fftFrames);
                  renderSpectrogram(canvas, averaged, scrollStep);
                  window.fftAccumulator.fill(0);
                  window.fftFrames = 0;
                }

                playPCMChunk(chunk);
                status.textContent =
                  "Connected. Streaming PCM...<br>" +
                  "1. Double click on spectrogram to maximize.<br>" +
                  "2. Use start/stop stream buttons to control stream.<br>" +
                  "3. Audio is playing in browser — if not, check browser audio settings.";
              });

            }
          }

          readChunk();
        }).catch(err => {
          console.error("❌ Read error", err);
          setTimeout(startPCMStream, 2000);
        });
      }

      readChunk();
    })
    .catch(err => {
      console.error("❌ Awaiting Stream...", err);
      status.textContent = "Click on start live stream OR launch an archive file";
      status.style.color = "rgba(225, 215, 18, 1)";
      setTimeout(startPCMStream, 2000);
    });
}

function startAudioPipeline() {
  audioCtx.resume().then(() => {
    console.log("🎧 AudioContext resumed");
    startPCMStream();
  }).catch(err => {
    console.error("❌ Failed to resume AudioContext:", err);
  });
}

window.addEventListener("click", () => {
  console.log("👆 User clicked — starting audio pipeline");
  startAudioPipeline();
}, { once: true });

window.startSpectrogramStream = () => {
  packetCounter = 0;
  console.log("🚀 Reconnecting spectrogram viewer");

  if (!canvas || !status) {
    console.warn("❌ Spectrogram DOM not ready — retrying...");
    setTimeout(window.startSpectrogramStream, 100);
    return;
  }

  status.textContent = "Spectrogram Viewer Loading...";
  status.style.color = "#ff0";

  if (window.audioCtx && window.reader) {
    console.log("🔁 Stream already active — reusing reader and audioCtx");
    startPCMStream();
  } else {
    console.warn("⚠️ No active stream — viewer may stall");
  }
};

window.resetSpectrogramViewer = () => {
  console.log("🔄 Manual reset triggered");
  if (typeof window.stopSpectrogramStream === 'function') {
    window.stopSpectrogramStream();
  }
  setTimeout(() => {
    if (typeof window.startSpectrogramStream === 'function') {
      window.startSpectrogramStream();
    }
  }, 500);
};
