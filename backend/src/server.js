const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const { getActiveConnection, scanNetworks } = require('./services/wifiScanner');
const { measureLatency, resetGatewayCache } = require('./services/latencyTest');
const { runSpeedTest } = require('./services/speedTest');

const PORT = process.env.PORT || 3001;

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
  },
});

const state = {
  activeConnection: null,
  networks: [],
  latency: { gatewayIp: 'N/D', gateway: 0, external: 0, jitter: 0, loss: 0 },
  speedTest: { running: false, phase: 'idle', download: 0, upload: 0 },
};

let connectedClients = 0;
let telemetryTimer = null;
let scanTimer = null;
let isScanning = false;
let isMeasuring = false;

function formatTime() {
  return new Date().toLocaleTimeString('pt-BR', {
    hour12: false,
    minute: '2-digit',
    second: '2-digit',
  });
}

async function tickTelemetry() {
  if (isMeasuring || connectedClients === 0) return;
  isMeasuring = true;

  try {
    const [active, latency] = await Promise.all([
      getActiveConnection(),
      measureLatency(),
    ]);

    if (active) {
      if (state.activeConnection && state.activeConnection.bssid !== active.bssid) {
        resetGatewayCache();
      }
      state.activeConnection = active;
    }

    state.latency = latency;

    io.emit('wifi:telemetry', {
      activeConnection: state.activeConnection,
      latency: state.latency,
      point: {
        time: formatTime(),
        rssi: state.activeConnection?.rssi ?? -95,
        ping: state.latency.external,
      },
    });
  } finally {
    isMeasuring = false;
  }
}

async function tickNetworkScan() {
  if (isScanning || connectedClients === 0) return;
  isScanning = true;

  try {
    const active = state.activeConnection || (await getActiveConnection());
    state.activeConnection = active;
    state.networks = await scanNetworks(active);

    io.emit('wifi:networks', {
      activeConnection: state.activeConnection,
      networks: state.networks,
    });
  } finally {
    isScanning = false;
  }
}

function startLoops() {
  if (telemetryTimer) return;
  tickTelemetry();
  tickNetworkScan();
  telemetryTimer = setInterval(tickTelemetry, 2000);
  scanTimer = setInterval(tickNetworkScan, 5000);
}

function stopLoops() {
  clearInterval(telemetryTimer);
  clearInterval(scanTimer);
  telemetryTimer = null;
  scanTimer = null;
}

app.get('/', (req, res) => {
  res.json({ service: 'wifi-analyzer-backend', status: 'online' });
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    clients: connectedClients,
    activeSsid: state.activeConnection?.ssid || null,
  });
});

io.on('connection', (socket) => {
  connectedClients += 1;
  console.log(`[Socket] Cliente conectado (${connectedClients} ativo(s))`);

  socket.emit('wifi:init', state);
  startLoops();

  socket.on('wifi:rescan', () => {
    tickNetworkScan();
  });

  socket.on('speedtest:start', async () => {
    if (state.speedTest.running) return;
    try {
      await runSpeedTest((progress) => {
        state.speedTest = progress;
        io.emit('speedtest:progress', progress);
      });
    } catch (err) {
      console.error('[speedTest] Erro:', err.message);
      state.speedTest = { ...state.speedTest, running: false, phase: 'idle' };
      io.emit('speedtest:progress', state.speedTest);
    }
  });

  socket.on('disconnect', () => {
    connectedClients = Math.max(0, connectedClients - 1);
    console.log(`[Socket] Cliente desconectado (${connectedClients} ativo(s))`);
    if (connectedClients === 0) stopLoops();
  });
});

function stopServer() {
  stopLoops();
  io.close();
  return new Promise((resolve) => {
    if (!server.listening) return resolve();
    server.close(resolve);
  });
}

function startServer(port = PORT) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      console.log(`Wi-Fi Analyzer Backend rodando em http://127.0.0.1:${port}`);
      resolve({ server, io, stopServer });
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer, stopServer };