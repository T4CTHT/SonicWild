console.log("🚀 PCM client.js loaded");


import { renderSpectrogram } from './spectrogram_renderer.js';

const status = document.getElementById("status");
const canvas = document.getElementById("spectrogramCanvas");

status.textContent = "Connecting to PCM stream...";
status.style.color = "#ff0";

const SILENCE_THRESHOLD = 0.0001;
const SILENCE_FRAMES = 20;
const FFT_SIZE = 2048; // Updated FFT size
const SAMPLE_RATE = 16000;

let silenceCounter = 0;
let sampleBuffer = [];

const audioCtx = new AudioContext({ sampleRate: SAMPLE_RATE });

// 🔧 Updated FFT setup
const analyser = audioCtx.createAnalyser();
analyser.fftSize = FFT_SIZE;
analyser.smoothingTimeConstant = 0.8;
const freqData = new Uint8Array(analyser.frequencyBinCount); // Will be 1024 bins for FFT_SIZE = 2048

let lastChunkTime = Date.now();
let watchdog;

function resetWatchdog() {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    console.warn("⏱️ Watchdog triggered — stream stalled");
    status.textContent = "Stream stalled. Reconnecting...";
    status.style.color = "#ff0";
    document.body.style.background = "#222200";

    if (reader) {
      reader.cancel().catch(() => {});
    }

    // Fully restart the stream
    setTimeout(() => {
      startPCMStream();
    }, 500);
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

// 🔧 Updated FFT function with delay to allow audio to reach analyser
function fft_from_chunk(chunk) {
  const audioBuffer = audioCtx.createBuffer(1, chunk.length, SAMPLE_RATE);
  audioBuffer.getChannelData(0).set(chunk);

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(analyser);
  analyser.connect(audioCtx.destination);
  source.start();

  return new Promise(resolve => {
    setTimeout(() => {
      analyser.getByteFrequencyData(freqData);
      resolve(Array.from(freqData));
    }, 20); // Delay ensures analyser receives audio
  });
}


let reader;

function startPCMStream() {
  console.log("🌐 Fetching http://192.168.1.93:5100/audio_stream_raw.pcm...");
  fetch("http://192.168.1.93:5100/audio_stream_raw.pcm")
    .then(res => {
      if (!res.body) throw new Error("No stream body");
      console.log("✅ Connected to PCM stream");
      document.body.style.background = "#003300";
      status.textContent = "Connected. Streaming PCM...";
      status.style.color = "#0f0";

      reader = res.body.getReader();
      function readChunk() {
        reader.read().then(({ done, value }) => {
          if (done) {
            console.log("🛑 Stream ended — no more data");
            status.textContent = "Stream ended";
            status.style.color = "#ccc";
            document.body.style.background = "#222222";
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
              document.body.style.background = "#222200";
            }
          } else {
            if (silenceCounter >= SILENCE_FRAMES) {
              console.log("🔊 Audio resumed");
              document.body.style.background = "#003300";
              status.textContent = "Connected. Streaming PCM...";
              status.style.color = "#0f0";
            }
            silenceCounter = Math.max(0, silenceCounter - 1);

            sampleBuffer.push(...floatSamples);
            console.log("📥 Buffer size:", sampleBuffer.length);

            while (sampleBuffer.length >= FFT_SIZE) {
              const chunk = sampleBuffer.slice(0, FFT_SIZE);
              sampleBuffer = sampleBuffer.slice(FFT_SIZE);

              console.log("⚡ Running FFT on buffered chunk...");
              console.log("🧪 FFT input length:", chunk.length);

              try {
                  console.log("⏳ Waiting for FFT promise to resolve...");
                  fft_from_chunk(chunk).then(fftBins => {
                    console.log("✅ FFT promise resolved");
                    const nonZeroBins = fftBins.filter(v => v > 0);
                    const uniqueBins = new Set(nonZeroBins);

                    console.log(`📏 Bin count: ${fftBins.length}`);
                    console.log(`🔢 Non-zero bins: ${nonZeroBins.length}`);
                    console.log(`🧬 Unique bin values: ${uniqueBins.size}`);

                    renderSpectrogram(canvas, fftBins);
                  playPCMChunk(chunk);
                  status.textContent = `Streaming... ${chunk.length} samples`;
                });
              } catch (err) {
                console.error("❌ FFT error:", err);
              }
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
      console.error("❌ Stream error", err);
      document.body.style.background = "#330000";
      status.textContent = "Stream error";
      status.style.color = "#f00";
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

status.textContent = "Click anywhere to start audio";
status.style.color = "#ff0";
document.body.style.background = "#222200";
