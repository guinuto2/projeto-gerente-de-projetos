import { useEffect, type ReactNode } from 'react';
import { useBloqueioSincronizacao } from '../../state/PortalContext';

interface Props {
  titulo: string;
  children: ReactNode;
  rotuloConfirmar: string;
  ocupado?: boolean;
  confirmarDesabilitado?: boolean;
  acoesNoCabecalho?: boolean;
  erro?: string;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}

/** Janela de confirmação centralizada (usada nas ações diretas do PMO). */
export function Confirmacao({ titulo, children, rotuloConfirmar, ocupado = false, confirmarDesabilitado = false, acoesNoCabecalho = false, erro, aoConfirmar, aoCancelar }: Props) {
  useBloqueioSincronizacao('confirmacao', true);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !ocupado) aoCancelar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [aoCancelar, ocupado]);
  const cabecalho = <h2 id="confirmacao-titulo" className="h3">{titulo}</h2>;
  const acoes = <div className="linha" style={{ justifyContent: 'flex-end' }}>
    <button type="button" className="btn" disabled={ocupado} onClick={aoCancelar}>Cancelar</button>
    <button type="button" className="btn pri" disabled={ocupado || confirmarDesabilitado} onClick={aoConfirmar} autoFocus>{ocupado ? 'Salvando…' : rotuloConfirmar}</button>
  </div>;
  return (
    <>
      <div className="fundoDr" onClick={() => !ocupado && aoCancelar()} />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirmacao-titulo">
        {acoesNoCabecalho ? <div className="confirmacaoCabecalho">{cabecalho}{acoes}</div> : cabecalho}
        {children}
        {erro && <div className="msg erro">{erro}</div>}
        {!acoesNoCabecalho && acoes}
      </div>
    </>
  );
}
