import React, { useMemo } from 'react';
import styled from 'styled-components';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const Card = styled.div`
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;

  h2 {
    font-size: 0.95rem;
    font-weight: 600;
  }
`;

const ChartBox = styled.div`
  height: 270px;
  width: 100%;
`;

export function TelemetryChart({ telemetry }) {
  const data = useMemo(() => ({
    labels: telemetry.map((t) => t.time),
    datasets: [
      {
        label: 'Sinal (dBm)',
        data: telemetry.map((t) => t.rssi),
        borderColor: '#10b981',
        backgroundColor: '#10b981',
        yAxisID: 'ySignal',
        tension: 0.3,
        pointRadius: 2,
        borderWidth: 2,
      },
      {
        label: 'Ping (ms)',
        data: telemetry.map((t) => t.ping),
        borderColor: '#06b6d4',
        backgroundColor: '#06b6d4',
        yAxisID: 'yPing',
        tension: 0.3,
        pointRadius: 2,
        borderWidth: 2,
      },
    ],
  }), [telemetry]);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 200 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#94a3b8', boxWidth: 10, font: { size: 11 } },
      },
    },
    scales: {
      x: {
        grid: { color: '#1f2937' },
        ticks: { color: '#94a3b8', maxTicksLimit: 7 },
      },
      ySignal: {
        type: 'linear',
        position: 'left',
        min: -95,
        max: -30,
        grid: { color: '#1f2937' },
        ticks: { color: '#10b981', callback: (v) => `${v} dBm` },
      },
      yPing: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 60,
        grid: { drawOnChartArea: false },
        ticks: { color: '#06b6d4', callback: (v) => `${v} ms` },
      },
    },
  };

  return (
    <Card>
      <h2>Telemetria em Tempo Real (Sinal × Latência)</h2>
      <ChartBox>
        <Line data={data} options={options} />
      </ChartBox>
    </Card>
  );
}