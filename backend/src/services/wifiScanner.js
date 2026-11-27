const { exec } = require('child_process');
const { promisify } = require('util');
const si = require('systeminformation');

const execAsync = promisify(exec);

function normalizeMac(mac) {
  return (mac || '').trim().toUpperCase();
}

function stripAccents(text) {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function resolveBand(bandStr, channel, freq) {
  const b = (bandStr || '').toLowerCase();
  if (b.includes('6')) return '6';
  if (b.includes('5')) return '5';
  if (b.includes('2,4') || b.includes('2.4')) return '2.4';
  if (freq >= 5925) return '6';
  if (freq >= 4900 || channel > 14) return '5';
  return '2.4';
}

function qualityToDbm(quality) {
  if (!Number.isFinite(quality)) return -95;
  // Fórmula padrão do Windows: qualidade (%) ≈ 2 * (dBm + 100)
  return Math.max(-100, Math.min(-30, Math.round(quality / 2 - 100)));
}

function estimateWidth(band, radioType = '', txRate = 0) {
  if (band === '2.4') return 20;
  if (radioType.includes('ax') || radioType.includes('ac') || txRate >= 400) return 80;
  return 40;
}

async function runNetsh(command) {
  const { stdout } = await execAsync(`chcp 65001 >nul && ${command}`, {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 5000,
  });
  return stdout;
}

function parseNetshInterfaces(output) {
  const lines = output.split(/\r?\n/);
  const data = {};

  for (const rawLine of lines) {
    const colonIdx = rawLine.indexOf(':');
    if (colonIdx === -1) continue;

    const key = stripAccents(rawLine.slice(0, colonIdx));
    const value = rawLine.slice(colonIdx + 1).trim();

    if (key === 'estado' || key === 'state') data.state = stripAccents(value);
    else if (key === 'ssid') data.ssid = value;
    else if (key === 'ap bssid' || key === 'bssid') data.bssid = normalizeMac(value);
    else if (key === 'banda' || key === 'band') data.bandRaw = value;
    else if (key === 'canal' || key === 'channel') data.channel = parseInt(value, 10) || 0;
    else if (key === 'autenticacao' || key === 'authentication') data.security = value;
    else if (key === 'tipo de radio' || key === 'radio type') data.radioType = value;
    else if (key.startsWith('taxa de transmissao') || key.startsWith('transmit rate')) {
      data.txRate = parseFloat(value.replace(',', '.')) || 0;
    } else if (key.startsWith('taxa de recepcao') || key.startsWith('receive rate')) {
      data.rxRate = parseFloat(value.replace(',', '.')) || 0;
    } else if (key === 'sinal' || key === 'signal') {
      data.quality = parseInt(value.replace('%', ''), 10);
    } else if (key === 'rssi') {
      const parsedRssi = parseInt(value, 10);
      if (Number.isFinite(parsedRssi) && parsedRssi < 0) data.rssi = parsedRssi;
    }
  }

  const isConnected =
    data.state &&
    (data.state === 'conectado' || data.state === 'connected') &&
    Boolean(data.bssid);

  if (!isConnected) return null;

  const band = resolveBand(data.bandRaw, data.channel, 0);
  const rssi = typeof data.rssi === 'number' ? data.rssi : qualityToDbm(data.quality);

  return {
    ssid: data.ssid || '<Rede Oculta>',
    bssid: data.bssid,
    band,
    channel: data.channel || 0,
    width: estimateWidth(band, data.radioType, data.txRate),
    rssi,
    quality: Number.isFinite(data.quality) ? data.quality : undefined,
    security: data.security || 'Desconhecida',
    txRate: data.txRate || 0,
    rxRate: data.rxRate || 0,
    radioType: data.radioType || '',
    connected: true,
  };
}

function parseNetshNetworks(output, activeConn) {
  const lines = output.split(/\r?\n/);
  const networks = [];
  const activeBssid = normalizeMac(activeConn?.bssid);

  let currentSsid = '';
  let currentSecurity = 'Aberta';
  let currentBssid = null;

  const commitBssid = () => {
    if (!currentBssid) return;
    const isConnected = Boolean(activeBssid && currentBssid.bssid === activeBssid);
    const band = resolveBand(currentBssid.bandRaw, currentBssid.channel, 0);
    const rssi = isConnected && typeof activeConn?.rssi === 'number'
      ? activeConn.rssi
      : qualityToDbm(currentBssid.quality);

    networks.push({
      id: `${currentBssid.bssid}-${currentBssid.channel}`,
      ssid: currentBssid.ssid || '<Rede Oculta>',
      bssid: currentBssid.bssid,
      band,
      channel: currentBssid.channel || 0,
      width: isConnected && activeConn?.width
        ? activeConn.width
        : estimateWidth(band, currentBssid.radioType, 0),
      rssi,
      security: currentBssid.security || 'Aberta',
      txRate: isConnected ? activeConn?.txRate || 0 : 0,
      connected: isConnected,
    });
    currentBssid = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const ssidMatch = line.match(/^SSID\s+\d+\s*:\s*(.*)$/i);
    if (ssidMatch) {
      commitBssid();
      currentSsid = ssidMatch[1].trim() || '<Rede Oculta>';
      currentSecurity = 'Aberta';
      continue;
    }

    const bssidMatch = line.match(/^BSSID\s+\d+\s*:\s*(.*)$/i);
    if (bssidMatch) {
      commitBssid();
      currentBssid = {
        ssid: currentSsid,
        bssid: normalizeMac(bssidMatch[1]),
        security: currentSecurity,
        quality: 0,
        channel: 0,
        bandRaw: '',
        radioType: '',
      };
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = stripAccents(line.slice(0, colonIdx));
    const value = line.slice(colonIdx + 1).trim();

    if (!currentBssid) {
      if (key === 'autenticacao' || key === 'authentication') {
        currentSecurity = value || 'Aberta';
      }
    } else {
      if (key === 'sinal' || key === 'signal') {
        currentBssid.quality = parseInt(value.replace('%', ''), 10) || 0;
      } else if (key === 'banda' || key === 'band') {
        currentBssid.bandRaw = value;
      } else if (key === 'canal' || key === 'channel') {
        currentBssid.channel = parseInt(value, 10) || 0;
      } else if (key === 'tipo de radio' || key === 'radio type') {
        currentBssid.radioType = value;
      }
    }
  }

  commitBssid();

  if (activeConn && !networks.some((n) => n.connected)) {
    networks.unshift({
      id: `${activeConn.bssid}-${activeConn.channel}`,
      ...activeConn,
    });
  }

  return networks;
}

async function getActiveConnection() {
  if (process.platform === 'win32') {
    try {
      const out = await runNetsh('netsh wlan show interfaces');
      return parseNetshInterfaces(out);
    } catch (err) {
      console.error('[wifiScanner] Erro no netsh interfaces:', err.message);
      return null;
    }
  }

  try {
    const connections = await si.wifiConnections();
    if (!connections || connections.length === 0) return null;
    const conn = connections[0];
    const band = resolveBand('', conn.channel, conn.frequency);

    return {
      ssid: conn.ssid || '<Rede Oculta>',
      bssid: normalizeMac(conn.bssid),
      band,
      channel: Number(conn.channel) || 0,
      width: Number(conn.channelWidth) || (band === '5' ? 80 : 20),
      rssi: typeof conn.signalLevel === 'number' && conn.signalLevel < 0
        ? Math.round(conn.signalLevel)
        : qualityToDbm(conn.quality),
      security: conn.security || 'Desconhecida',
      txRate: Number(conn.txRate) || 0,
      connected: true,
    };
  } catch (err) {
    console.error('[wifiScanner] Erro em wifiConnections:', err.message);
    return null;
  }
}

async function scanNetworks(activeConn) {
  if (process.platform === 'win32') {
    try {
      const out = await runNetsh('netsh wlan show networks mode=bssid');
      return parseNetshNetworks(out, activeConn);
    } catch (err) {
      console.error('[wifiScanner] Erro no netsh networks:', err.message);
      return activeConn ? [{ id: activeConn.bssid, ...activeConn }] : [];
    }
  }

  try {
    const raw = await si.wifiNetworks();
    const activeBssid = normalizeMac(activeConn?.bssid);

    return raw.map((net, idx) => {
      const bssid = normalizeMac(net.bssid) || `UNKNOWN-${idx}`;
      const band = resolveBand('', net.channel, net.frequency);
      const isConnected = Boolean(activeBssid && bssid === activeBssid);

      return {
        id: `${bssid}-${net.channel || idx}`,
        ssid: net.ssid || '<Rede Oculta>',
        bssid,
        band,
        channel: Number(net.channel) || 0,
        width: Number(net.channelWidth) || (band === '5' ? 80 : 20),
        rssi: typeof net.signalLevel === 'number' && net.signalLevel < 0
          ? Math.round(net.signalLevel)
          : qualityToDbm(net.quality),
        security: Array.isArray(net.security) ? net.security.join(' / ') : net.security || 'Aberta',
        txRate: isConnected ? activeConn?.txRate || 0 : 0,
        connected: isConnected,
      };
    });
  } catch (err) {
    console.error('[wifiScanner] Erro em wifiNetworks:', err.message);
    return activeConn ? [{ id: activeConn.bssid, ...activeConn }] : [];
  }
}

module.exports = { getActiveConnection, scanNetworks };