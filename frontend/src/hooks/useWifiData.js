import { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';

const BACKEND_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

const EMPTY_CONNECTION = {
  ssid: 'Sem conexão Wi-Fi',
  bssid: '--:--:--:--:--:--',
  band: '--',
  channel: 0,
  width: 0,
  rssi: -100,
  security: 'N/D',
  txRate: 0,
  connected: false,
};

export function useWifiData() {
  const socketRef = useRef(null);
  const isPausedRef = useRef(false);

  const [socketStatus, setSocketStatus] = useState('connecting'); // 'connecting' | 'connected' | 'disconnected'
  const [isPaused, setIsPaused] = useState(false);
  const [activeConnection, setActiveConnection] = useState(EMPTY_CONNECTION);
  const [networks, setNetworks] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [latency, setLatency] = useState({
    gatewayIp: 'N/D',
    gateway: 0,
    external: 0,
    jitter: 0,
    loss: 0,
  });
  const [speedTest, setSpeedTest] = useState({
    running: false,
    phase: 'idle',
    download: 0,
    upload: 0,
  });

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketStatus('connected');
    });

    socket.on('disconnect', () => {
      setSocketStatus('disconnected');
    });

    socket.on('connect_error', () => {
      setSocketStatus('disconnected');
    });

    socket.on('wifi:init', (payload) => {
      if (payload.activeConnection) {
        setActiveConnection(payload.activeConnection);
      }
      if (Array.isArray(payload.networks)) {
        setNetworks(payload.networks);
      }
      if (payload.latency) {
        setLatency(payload.latency);
      }
      if (payload.speedTest) {
        setSpeedTest(payload.speedTest);
      }
    });

    socket.on('wifi:telemetry', (payload) => {
      if (isPausedRef.current) return;

      const active = payload.activeConnection || EMPTY_CONNECTION;
      setActiveConnection(active);

      if (payload.latency) {
        setLatency(payload.latency);
      }

      if (payload.point) {
        setTelemetry((prev) => [...prev, payload.point].slice(-30));
      }

      // Atualiza o RSSI da rede conectada na lista/espectro entre varreduras de 5s
      if (payload.activeConnection?.bssid) {
        setNetworks((prev) =>
          prev.map((net) =>
            net.bssid === payload.activeConnection.bssid
              ? { ...net, rssi: payload.activeConnection.rssi, txRate: payload.activeConnection.txRate }
              : net
          )
        );
      }
    });

    socket.on('wifi:networks', (payload) => {
      if (isPausedRef.current) return;

      if (payload.activeConnection) {
        setActiveConnection(payload.activeConnection);
      } else {
        setActiveConnection(EMPTY_CONNECTION);
      }

      if (Array.isArray(payload.networks)) {
        setNetworks(payload.networks);
      }
    });

    socket.on('speedtest:progress', (progress) => {
      setSpeedTest(progress);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const runSpeedTest = useCallback(() => {
    if (!socketRef.current || socketStatus !== 'connected' || speedTest.running) return;
    socketRef.current.emit('speedtest:start');
  }, [socketStatus, speedTest.running]);

  const rescanNetworks = useCallback(() => {
    if (!socketRef.current || socketStatus !== 'connected') return;
    socketRef.current.emit('wifi:rescan');
  }, [socketStatus]);

  return {
    socketStatus,
    activeConnection,
    networks,
    telemetry,
    latency,
    speedTest,
    runSpeedTest,
    rescanNetworks,
    isPaused,
    togglePause: () => setIsPaused((p) => !p),
  };
}