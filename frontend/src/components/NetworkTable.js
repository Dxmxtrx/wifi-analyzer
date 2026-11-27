import React, { useState, useMemo } from 'react';
import styled from 'styled-components';
import { Search, Lock, Radio } from 'lucide-react';
import { getSignalColor, dbmToPercent } from '../styles/theme';

const Card = styled.section`
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const TopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;

  h2 {
    font-size: 0.95rem;
    font-weight: 600;
  }
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  background: ${({ theme }) => theme.colors.bg};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  padding: 7px 12px;
  width: 280px;

  input {
    background: transparent;
    border: none;
    outline: none;
    color: ${({ theme }) => theme.colors.text};
    font-size: 0.85rem;
    width: 100%;
  }
`;

const TableWrapper = styled.div`
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;

  th {
    text-align: left;
    padding: 10px 12px;
    color: ${({ theme }) => theme.colors.textMuted};
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    font-size: 0.76rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    cursor: pointer;
    user-select: none;

    &:hover {
      color: ${({ theme }) => theme.colors.text};
    }
  }

  td {
    padding: 12px;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  }

  tbody tr:hover {
    background: ${({ theme }) => theme.colors.surfaceAlt};
  }
`;

const ActiveBadge = styled.span`
  background: rgba(16, 185, 129, 0.14);
  color: ${({ theme }) => theme.colors.good};
  border: 1px solid rgba(16, 185, 129, 0.35);
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  margin-left: 8px;
`;

const SignalCell = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 140px;
`;

const BarTrack = styled.div`
  flex: 1;
  height: 7px;
  background: ${({ theme }) => theme.colors.bg};
  border-radius: 99px;
  overflow: hidden;
`;

const BarFill = styled.div`
  height: 100%;
  width: ${({ $percent }) => `${$percent}%`};
  background: ${({ $color }) => $color};
  transition: width 0.3s ease;
`;

export function NetworkTable({ networks }) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('rssi');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return networks
      .filter(
        (n) =>
          n.ssid.toLowerCase().includes(q) ||
          n.bssid.toLowerCase().includes(q) ||
          String(n.channel).includes(q)
      )
      .sort((a, b) => {
        if (sortKey === 'ssid') return a.ssid.localeCompare(b.ssid);
        if (sortKey === 'channel') return a.channel - b.channel;
        return b.rssi - a.rssi;
      });
  }, [networks, query, sortKey]);

  return (
    <Card>
      <TopBar>
        <h2>Redes Detectadas ({rows.length})</h2>
        <SearchBox>
          <Search size={15} color="#94a3b8" />
          <input
            placeholder="Filtrar SSID, BSSID ou canal..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </SearchBox>
      </TopBar>

      <TableWrapper>
        <Table>
          <thead>
            <tr>
              <th onClick={() => setSortKey('ssid')}>SSID</th>
              <th>BSSID (MAC)</th>
              <th onClick={() => setSortKey('channel')}>Canal / Banda</th>
              <th>Largura</th>
              <th>Segurança</th>
              <th onClick={() => setSortKey('rssi')}>Sinal (dBm)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((net) => {
              const color = getSignalColor(net.rssi);
              const percent = dbmToPercent(net.rssi);

              return (
                <tr key={net.id}>
                  <td>
                    <strong>{net.ssid}</strong>
                    {net.connected && <ActiveBadge>CONECTADO</ActiveBadge>}
                  </td>
                  <td className="mono" style={{ color: '#94a3b8' }}>
                    {net.bssid}
                  </td>
                  <td className="mono">
                    <Radio size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                    CH {net.channel} · {net.band} GHz
                  </td>
                  <td className="mono">{net.width} MHz</td>
                  <td>
                    <Lock size={13} style={{ marginRight: 6, verticalAlign: 'middle', color: '#94a3b8' }} />
                    {net.security}
                  </td>
                  <td>
                    <SignalCell>
                      <span className="mono" style={{ color, width: 62 }}>
                        {net.rssi} dBm
                      </span>
                      <BarTrack>
                        <BarFill $percent={percent} $color={color} />
                      </BarTrack>
                    </SignalCell>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrapper>
    </Card>
  );
}