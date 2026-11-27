const { performance } = require('perf_hooks');

const DOWNLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
const UPLOAD_BYTES = 8 * 1024 * 1024;    // 8 MB

function toMbps(bytes, durationMs) {
  if (durationMs <= 0) return 0;
  const bits = bytes * 8;
  const seconds = durationMs / 1000;
  return Number((bits / (seconds * 1_000_000)).toFixed(1));
}

async function runSpeedTest(onProgress) {
  let downloadMbps = 0;
  let uploadMbps = 0;

  onProgress({ running: true, phase: 'download', download: 0, upload: 0 });

  // 1. Download via stream para reportar progresso ao vivo
  const dlStart = performance.now();
  const dlResponse = await fetch(`https://speed.cloudflare.com/__down?bytes=${DOWNLOAD_BYTES}`, {
    cache: 'no-store',
  });

  if (!dlResponse.ok || !dlResponse.body) {
    throw new Error(`Falha no download HTTP ${dlResponse.status}`);
  }

  const reader = dlResponse.body.getReader();
  let receivedBytes = 0;
  let lastEmit = dlStart;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    receivedBytes += value.byteLength;
    const now = performance.now();

    if (now - lastEmit >= 200) {
      downloadMbps = toMbps(receivedBytes, now - dlStart);
      onProgress({ running: true, phase: 'download', download: downloadMbps, upload: 0 });
      lastEmit = now;
    }
  }

  downloadMbps = toMbps(receivedBytes, performance.now() - dlStart);
  onProgress({ running: true, phase: 'upload', download: downloadMbps, upload: 0 });

  // 2. Upload
  const payload = Buffer.alloc(UPLOAD_BYTES, 0x61);
  const ulStart = performance.now();
  const ulResponse = await fetch('https://speed.cloudflare.com/__up', {
    method: 'POST',
    body: payload,
    headers: { 'Content-Type': 'application/octet-stream' },
  });

  if (!ulResponse.ok) {
    throw new Error(`Falha no upload HTTP ${ulResponse.status}`);
  }

  uploadMbps = toMbps(UPLOAD_BYTES, performance.now() - ulStart);

  const finalResult = {
    running: false,
    phase: 'idle',
    download: downloadMbps,
    upload: uploadMbps,
  };

  onProgress(finalResult);
  return finalResult;
}

module.exports = { runSpeedTest };