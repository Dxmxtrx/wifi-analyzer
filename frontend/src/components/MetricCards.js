import React from 'react';
import styled, { keyframes } from 'styled-components';
import { Wifi, WifiOff, Activity, Gauge, ArrowDownUp, Play, Loader } from 'lucide-react';
import { getSignalColor, dbmToPercent } from '../styles/theme';

const spin = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`;

const Grid = styled.section`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;

  @media (max-width: 1180px) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 12px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
`;

const CardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 0.82rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const MainValue = styled.div`
  font-size: 1.85rem;
  font-weight: 700;
  color: ${({ $color, theme }) => $color || theme.colors.text};
  display: flex;
  align-items: baseline;
  gap: 6px;

  span {
    font-size: 0.9rem;
    font-weight: 500;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const SubRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.8rem;
  color: ${({ theme }) => theme.colors.textMuted};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  padding-top: 10px;
`;

const StatusTag = styled.span`
  font-size: 0.72rem;
  font-weight: 700;
  color: ${({ $ok, theme }) => ($ok ? theme.colors.good : theme.colors.poor)};
`;

const SpeedButton = styled.button`
  background: ${({ theme }) => theme.colors.primary};
  color: #041016;
  border: none;
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: opacity 0.2s;

  svg.spinning {
    animation: ${spin} 1s linear infinite;
  }

  &:hover {
    opacity: 0.88;
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export function MetricCards({
  active,
  latency,
  speedTest,
  onRunSpeedTest,
  socketStatus = 'connected',
}) {
  const isBackendOnline = socketStatus === 'connected';
  const hasWifi = Boolean(active?.connected);
  const signalColor = hasWifi ? getSignalColor(active.rssi) : '#94a3b8';
  const quality = hasWifi ? dbmToPercent(active.rssi) : 0;

  return (
    <Grid>
      <Card>
        <CardHeader>
          <span>Sinal (RSSI)</span>
          {hasWifi ? (
            <Wifi size={17} color={signalColor} />
          ) : (
            <WifiOff size={17} color="#ef4444" />
          )}
        </CardHeader>
        <MainValue className="mono" $color={signalColor}>
          {hasWifi ? active.rssi : '--'} <span>dBm</span>
        </MainValue>
        <SubRow>
          <span>
            Qualidade: <strong className="mono">{quality}%</strong>
          </span>
          <span>
            {hasWifi ? `CH ${active.channel} (${active.width} MHz)` : 'Desconectado'}
          </span>
        </SubRow>
      </Card>

      <Card>
        <CardHeader>
          <span>Latência (1.1.1.1)</span>
          <Activity size={17} color="#06b6d4" />
        </CardHeader>
        <MainValue className="mono">
          {latency.external > 0 ? latency.external : '--'} <span>ms</span>
        </MainValue>
        <SubRow>
          <span>
            GW ({latency.gatewayIp}): <strong className="mono">{latency.gateway} ms</strong>
          </span>
          <span>
            Jitter: <strong className="mono">{latency.jitter} ms</strong>
            {latency.loss > 0 ? ` · ${latency.loss}% perda` : ''}
          </span>
        </SubRow>
      </Card>

      <Card>
        <CardHeader>
          <span>Link Negociado (TX)</span>
          <ArrowDownUp size={17} color="#8b5cf6" />
        </CardHeader>
        <MainValue className="mono">
          {hasWifi && active.txRate > 0 ? active.txRate : '--'} <span>Mbps</span>
        </MainValue>
        <SubRow>
          <span>
            Banda: <strong>{hasWifi ? `${active.band} GHz` : '--'}</strong>
          </span>
          <StatusTag $ok={hasWifi}>
            {hasWifi ? active.security : 'SEM LINK'}
          </StatusTag>
        </SubRow>
      </Card>

      <Card>
        <CardHeader>
          <span>Velocidade</span>
          <SpeedButton
            onClick={onRunSpeedTest}
            disabled={!isBackendOnline || speedTest.running}
          >
            {speedTest.running ? (
              <Loader size={13} className="spinning" />
            ) : (
              <Play size={13} />
            )}
            {speedTest.running ? speedTest.phase.toUpperCase() : 'Testar'}
          </SpeedButton>
        </CardHeader>
        <MainValue className="mono">
          {speedTest.download > 0 ? speedTest.download : '--'} <span>Mbps ↓</span>
        </MainValue>
        <SubRow>
          <span>
            Upload:{' '}
            <strong className="mono">
              {speedTest.upload > 0 ? `${speedTest.upload} Mbps ↑` : '--'}
            </strong>
          </span>
          <Gauge size={15} />
        </SubRow>
      </Card>
    </Grid>
  );
}