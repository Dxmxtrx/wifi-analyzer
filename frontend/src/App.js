import React, { useState } from 'react';
import styled, { ThemeProvider, keyframes } from 'styled-components';
import { Radio, Pause, Play, RefreshCw } from 'lucide-react';
import { theme } from './styles/theme';
import { GlobalStyle } from './styles/GlobalStyle';
import { useWifiData } from './hooks/useWifiData';
import { TitleBar } from './components/TitleBar';
import { MetricCards } from './components/MetricCards';
import { ChannelSpectrumChart } from './components/ChannelSpectrumChart';
import { TelemetryChart } from './components/TelemetryChart';
import { NetworkTable } from './components/NetworkTable';

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
`;

const AppShell = styled.div`
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const ScrollArea = styled.main`
  flex: 1;
  overflow-y: auto;
`;

const Container = styled.div`
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const Header = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`;

const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  h1 {
    font-size: 1.35rem;
    font-weight: 700;
    letter-spacing: -0.02em;
  }

  p {
    font-size: 0.82rem;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const StatusPill = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  padding: 7px 14px;
  border-radius: 999px;
  font-size: 0.82rem;
`;

const LiveDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $status, $paused, theme }) => {
    if ($status === 'disconnected') return theme.colors.poor;
    if ($status === 'connecting' || $paused) return theme.colors.fair;
    return theme.colors.good;
  }};
  animation: ${({ $status, $paused }) =>
    $status === 'connected' && !$paused ? pulse : 'none'} 1.4s infinite;
`;

const ActionButton = styled.button`
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 0.82rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.primary};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ChartsGrid = styled.section`
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 20px;

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
  }
`;

export default function App() {
  const [band, setBand] = useState('2.4');
  const {
    socketStatus,
    activeConnection,
    networks,
    telemetry,
    latency,
    speedTest,
    runSpeedTest,
    rescanNetworks,
    isPaused,
    togglePause,
  } = useWifiData();

  const statusLabel =
    socketStatus === 'disconnected'
      ? 'Backend offline (porta 3001)'
      : socketStatus === 'connecting'
      ? 'Conectando ao coletor...'
      : isPaused
      ? 'Varredura pausada'
      : 'Coletando em tempo real';

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      <AppShell>
        <TitleBar activeSsid={activeConnection.connected ? activeConnection.ssid : null} />

        <ScrollArea>
          <Container>
            <Header>
              <TitleGroup>
                <Radio size={26} color={theme.colors.primary} />
                <div>
                  <h1>Wi-Fi Analyzer</h1>
                  <p>
                    Rede ativa:{' '}
                    <strong className="mono">{activeConnection.ssid}</strong> (
                    {activeConnection.bssid})
                  </p>
                </div>
              </TitleGroup>

              <Controls>
                <StatusPill>
                  <LiveDot $status={socketStatus} $paused={isPaused} />
                  {statusLabel}
                </StatusPill>
                <ActionButton
                  onClick={rescanNetworks}
                  disabled={socketStatus !== 'connected'}
                >
                  <RefreshCw size={14} />
                  Escanear
                </ActionButton>
                <ActionButton onClick={togglePause}>
                  {isPaused ? <Play size={14} /> : <Pause size={14} />}
                  {isPaused ? 'Retomar' : 'Pausar'}
                </ActionButton>
              </Controls>
            </Header>

            <MetricCards
              active={activeConnection}
              latency={latency}
              speedTest={speedTest}
              onRunSpeedTest={runSpeedTest}
              socketStatus={socketStatus}
            />

            <ChartsGrid>
              <ChannelSpectrumChart
                networks={networks}
                band={band}
                onBandChange={setBand}
              />
              <TelemetryChart telemetry={telemetry} />
            </ChartsGrid>

            <NetworkTable networks={networks} />
          </Container>
        </ScrollArea>
      </AppShell>
    </ThemeProvider>
  );
}