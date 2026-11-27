import React, { useMemo } from 'react';
import styled from 'styled-components';
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

const PALETTE = [
  '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#3b82f6', '#ef4444', '#14b8a6',
];

const Card = styled.div`
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;

  h2 {
    font-size: 0.95rem;
    font-weight: 600;
  }
`;

const BandSwitch = styled.div`
  display: inline-flex;
  background: ${({ theme }) => theme.colors.bg};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  padding: 3px;
`;

const BandBtn = styled.button`
  border: none;
  border-radius: 6px;
  padding: 5px 12px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: ${({ $active, theme }) => ($active ? theme.colors.primary : 'transparent')};
  color: ${({ $active, theme }) => ($active ? '#041016' : theme.colors.textMuted)};
  transition: all 0.15s;
`;

const ChartBox = styled.div`
  height: 270px;
  width: 100%;
`;

function buildParabola(center, rssi, halfWidth) {
  const floor = -100;
  const points = [];
  const steps = 16;

  for (let i = 0; i <= steps; i++) {
    const offset = -halfWidth + (2 * halfWidth * i) / steps;
    const x = Number((center + offset).toFixed(2));
    const ratio = offset / halfWidth;
    const y = Number((floor + (rssi - floor) * (1 - ratio * ratio)).toFixed(1));
    points.push({ x, y });
  }
  return points;
}

export function ChannelSpectrumChart({ networks, band, onBandChange }) {
  const filtered = useMemo(
    () => networks.filter((n) => n.band === band),
    [networks, band]
  );

  const data = useMemo(() => ({
    datasets: filtered.map((net, idx) => {
      const color = PALETTE[idx % PALETTE.length];
      const halfWidth = band === '2.4'
        ? (net.width === 40 ? 4 : 2)
        : (net.width === 80 ? 8 : net.width === 40 ? 4 : 2);

      return {
        label: `${net.ssid} (CH ${net.channel})`,
        data: buildParabola(net.channel, net.rssi, halfWidth),
        borderColor: color,
        backgroundColor: `${color}28`,
        borderWidth: net.connected ? 2.5 : 1.6,
        pointRadius: 0,
        tension: 0.35,
        fill: 'start',
      };
    }),
  }), [filtered, band]);

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 300 },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#94a3b8', boxWidth: 10, font: { size: 11 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y} dBm`,
        },
      },
    },
    scales: {
      x: {
        type: 'linear',
        min: band === '2.4' ? 0 : 30,
        max: band === '2.4' ? 15 : 170,
        grid: { color: '#1f2937' },
        ticks: {
          color: '#94a3b8',
          stepSize: band === '2.4' ? 1 : 12,
        },
        title: { display: true, text: 'Canal', color: '#64748b', font: { size: 11 } },
      },
      y: {
        min: -100,
        max: -25,
        grid: { color: '#1f2937' },
        ticks: {
          color: '#94a3b8',
          callback: (v) => `${v} dBm`,
        },
      },
    },
  }), [band]);

  return (
    <Card>
      <Header>
        <h2>Espectro de Canais</h2>
        <BandSwitch>
          <BandBtn $active={band === '2.4'} onClick={() => onBandChange('2.4')}>
            2.4 GHz
          </BandBtn>
          <BandBtn $active={band === '5'} onClick={() => onBandChange('5')}>
            5 GHz
          </BandBtn>
        </BandSwitch>
      </Header>
      <ChartBox>
        <Line data={data} options={options} />
      </ChartBox>
    </Card>
  );
}