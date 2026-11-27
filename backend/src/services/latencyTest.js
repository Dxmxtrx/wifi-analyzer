const ping = require('ping');
const si = require('systeminformation');

const EXTERNAL_HOST = '1.1.1.1';
const WINDOW_SIZE = 20;

let cachedGateway = null;
const extHistory = [];
const probeResults = []; // true = sucesso, false = perda

async function resolveGateway() {
  if (cachedGateway) return cachedGateway;
  try {
    const gw = await si.networkGatewayDefault();
    if (gw) cachedGateway = gw;
  } catch {
    cachedGateway = null;
  }
  return cachedGateway;
}

async function probeHost(host) {
  if (!host) return { alive: false, time: null };
  try {
    const res = await ping.promise.probe(host, { timeout: 2 });
    const ms = Number(res.time);
    return {
      alive: Boolean(res.alive) && Number.isFinite(ms),
      time: Number.isFinite(ms) ? Number(ms.toFixed(1)) : null,
    };
  } catch {
    return { alive: false, time: null };
  }
}

function calcJitter(samples) {
  if (samples.length < 2) return 0;
  let diffSum = 0;
  for (let i = 1; i < samples.length; i += 1) {
    diffSum += Math.abs(samples[i] - samples[i - 1]);
  }
  return Number((diffSum / (samples.length - 1)).toFixed(1));
}

async function measureLatency() {
  const gatewayIp = await resolveGateway();
  const [gwRes, extRes] = await Promise.all([
    probeHost(gatewayIp),
    probeHost(EXTERNAL_HOST),
  ]);

  probeResults.push(extRes.alive);
  if (probeResults.length > WINDOW_SIZE) probeResults.shift();

  if (extRes.alive && extRes.time !== null) {
    extHistory.push(extRes.time);
    if (extHistory.length > WINDOW_SIZE) extHistory.shift();
  }

  const lostCount = probeResults.filter((ok) => !ok).length;
  const lossPercent = Math.round((lostCount / probeResults.length) * 100);

  return {
    gatewayIp: gatewayIp || 'N/D',
    gateway: gwRes.time ?? 0,
    external: extRes.time ?? 0,
    jitter: calcJitter(extHistory),
    loss: lossPercent,
  };
}

function resetGatewayCache() {
  cachedGateway = null;
}

module.exports = { measureLatency, resetGatewayCache };