import { useEffect, useRef, useState } from 'react';

interface SpectrogramProps {
  streamIp: string;
  frequencyRange: { min: number; max: number };
}

declare global {
  interface Window {
    audioCtx?: AudioContext;
    reader?: ReadableStreamDefaultReader<Uint8Array>;
    stopSpectrogramStream?: () => void;
    STREAM_IP?: string;
    startSpectrogramStream?: () => void;
  }
}

let packetCounter = 0;
const PACKET_SKIP = 10;

export function Spectrogram({ streamIp, frequencyRange }: SpectrogramProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const statusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    console.log("📡 STREAM_IP received:", streamIp);
    window.STREAM_IP = streamIp;

    const script = document.createElement('script');
    script.src = '/js/client.js';
    script.type = 'module';
    document.body.appendChild(script);

    script.onload = () => {
      console.log("✅ client.js loaded");
      if (typeof window.startSpectrogramStream === 'function') {
        console.log("🚀 Triggering startSpectrogramStream after script load");
        window.startSpectrogramStream();
      }
    };

    // Unlock AudioContext
    const clickEvent = new MouseEvent('click', { bubbles: true });
    window.dispatchEvent(clickEvent);

    return () => {
      console.log("🧹 Cleaning up spectrogram viewer");

      window.audioCtx?.close?.();
      window.reader?.cancel?.();

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      packetCounter++;
      if (packetCounter <= PACKET_SKIP) {
        return; // skip rendering noisy startup frames
      }

      document.body.removeChild(script);
    };
  }, []);

  useEffect(() => {
    const reconnect = () => {
      if (typeof window.startSpectrogramStream === 'function') {
        console.log("🚀 Spectrogram mounted — triggering reconnect");
        window.startSpectrogramStream();
      } else {
        console.warn("⏳ startSpectrogramStream not ready — retrying...");
        setTimeout(reconnect, 100);
      }
    };

    reconnect();
  }, []);

  // Clear canvas handler with reset + restart
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        console.log("🧹 Canvas cleared");
      }
    }

    // Update status
    if (statusRef.current) {
      statusRef.current.textContent = "Canvas cleared, restarting stream…";
    }

    // Cancel current audio stream
    window.reader?.cancel?.();
    window.audioCtx?.close?.();

    // Restart spectrogram stream smoothly
    if (typeof window.startSpectrogramStream === 'function') {
      setTimeout(() => {
        console.log("🔄 Restarting spectrogram stream after clear");
        window.startSpectrogramStream();
        if (statusRef.current) {
          statusRef.current.textContent = "Stream restarted";
        }
      }, 50);
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#111',
        color: '#0f0',
        fontFamily: 'monospace',
        textAlign: 'center',
        padding: '0.5rem',
        borderRadius: '0.5rem',
      }}
    >
      {/* Canvas wrapper with relative positioning */}
    <div style={{ position: 'relative', display: 'block', width: '100%', height: '100%',textAlign: 'center' }}>

        <canvas
          ref={canvasRef}
          id="spectrogramCanvas"
          onDoubleClick={() => setIsMaximized(prev => !prev)}
          width={1000}
          height={190}
          style={{
          width: isMaximized ? '100%' : '1000px',
          height: isMaximized ? '100%' : '150px',
          backgroundColor: '#000',
          border: '1px solid #0f0',
          display: isMaximized ? 'block' : 'inline-block',  // 👈 this line centers it
          margin: isMaximized ? '0' : '0 auto'              // 👈 optional: ensures horizontal centering
        }}

        />

        {/* Hover-over Clear Canvas Button in top-right corner */}
        <button
          onClick={clearCanvas}
          style={{
            position: 'absolute',
            top: '5px',
            right: '5px',
            padding: '0.2rem 0.4rem',
            backgroundColor: '#111',
            color: '#0f0',
            border: '1px solid #0f0',
            borderRadius: '0.25rem',
            cursor: 'pointer',
            fontFamily: 'monospace',
            fontSize: '0.65rem',
            opacity: 0.5,
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '0.5')}
        >
          Clear
        </button>
      </div>

      {/* Status block below */}
      <div
        ref={statusRef}
        id="status"
        style={{
          fontSize: '0.75rem',
          marginTop: '0.5rem',
          marginBottom: '0.25rem',
          lineHeight: '1',
          color: '#ff0',
          visibility: isMaximized ? 'hidden' : 'visible',
        }}
      >
        Waiting for stream...
      </div>
    </div>
  );
}
