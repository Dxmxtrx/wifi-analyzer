import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Radio, Minus, Square, Copy, X } from 'lucide-react';

const Bar = styled.div`
  height: 36px;
  flex-shrink: 0;
  background: ${({ theme }) => theme.colors.surface};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 14px;
  user-select: none;
  -webkit-app-region: drag;
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textMuted};
  letter-spacing: 0.02em;

  strong {
    color: ${({ theme }) => theme.colors.text};
  }
`;

const Divider = styled.span`
  width: 1px;
  height: 12px;
  background: ${({ theme }) => theme.colors.border};
`;

const SsidTag = styled.span`
  color: ${({ theme }) => theme.colors.primary};
  font-size: 0.74rem;
`;

const WindowActions = styled.div`
  display: flex;
  align-items: stretch;
  height: 100%;
  -webkit-app-region: no-drag;
`;

const ControlButton = styled.button`
  width: 46px;
  height: 100%;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.colors.textMuted};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;

  &:hover {
    background: ${({ $danger, theme }) =>
      $danger ? theme.colors.poor : theme.colors.surfaceAlt};
    color: ${({ $danger, theme }) => ($danger ? '#ffffff' : theme.colors.text)};
  }

  &:active {
    opacity: 0.8;
  }
`;

export function TitleBar({ activeSsid }) {
  const [isMaximized, setIsMaximized] = useState(false);
  const controls = typeof window !== 'undefined' ? window.windowControls : null;

  useEffect(() => {
    if (!controls) return undefined;

    let mounted = true;
    controls.isMaximized().then((maximized) => {
      if (mounted) setIsMaximized(maximized);
    });

    const unsubscribe = controls.onMaximizedChange((maximized) => {
      setIsMaximized(maximized);
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [controls]);

  // Não renderiza a barra se estiver aberto direto no navegador
  if (!controls) return null;

  return (
    <Bar>
      <Brand>
        <Radio size={14} color="#06b6d4" />
        <strong>Wi-Fi Analyzer</strong>
        {activeSsid && (
          <>
            <Divider />
            <SsidTag className="mono">{activeSsid}</SsidTag>
          </>
        )}
      </Brand>

      <WindowActions>
        <ControlButton
          type="button"
          title="Minimizar"
          aria-label="Minimizar janela"
          onClick={() => controls.minimize()}
        >
          <Minus size={14} />
        </ControlButton>

        <ControlButton
          type="button"
          title={isMaximized ? 'Restaurar' : 'Maximizar'}
          aria-label={isMaximized ? 'Restaurar janela' : 'Maximizar janela'}
          onClick={() => controls.toggleMaximize()}
        >
          {isMaximized ? <Copy size={12} /> : <Square size={12} />}
        </ControlButton>

        <ControlButton
          type="button"
          $danger
          title="Fechar"
          aria-label="Fechar janela"
          onClick={() => controls.close()}
        >
          <X size={15} />
        </ControlButton>
      </WindowActions>
    </Bar>
  );
}