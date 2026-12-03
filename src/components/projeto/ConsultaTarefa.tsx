import { useEffect, useState } from 'react';
import type { Atividade, Projeto } from '../../types/models';
import { usePortal } from '../../state/PortalContext';
import { VisaoAtividade } from './editores/VisaoAtividade';
import { DocumentosAtividade } from '../atualizacao/DocumentosAtividade';
import { AcompanhamentoAtividade } from './AcompanhamentoAtividade';
import { corLinhaTarefa, prazoDoCartao } from '../../lib/tarefasPatrocinador';

/**
 * Consulta de uma tarefa (somente leitura), no formato do Atualizar status: à esquerda a tarefa e as subatividades,
 * à direita o painel da escolhida (dados, documentos e acompanhamento). Sem nenhuma ação de edição.
 */
export function ConsultaTarefa({ projeto, codigo, aoFechar }: { projeto: Projeto; codigo: string; aoFechar: () => void }) {
  const { dados, hoje } = usePortal();
  const lista = dados.atividades[projeto.codigo] || [];
  const principal = lista.find(a => a.codigo === codigo);
  const subs = lista.filter(a => a.pai === codigo);
  const [sel, setSel] = useState(codigo);
  /** lista da tarefa e das subatividades fechada, para ver o painel mais largo */
  const [semLista, setSemLista] = useState(false);
  const atual = lista.find(a => a.codigo === sel) || principal;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [aoFechar]);
  if (!principal || !atual) return null;

  const item = (a: Atividade, ehSub: boolean) => {
    const prazo = prazoDoCartao(a, hoje);
    return (
      <button key={a.codigo} type="button" className={`consultaItem ${ehSub ? 'sub' : ''} patTarefaCor-${corLinhaTarefa(a, hoje)} ${a.codigo === atual.codigo ? 'on' : ''}`}
        aria-pressed={a.codigo === atual.codigo} onClick={() => setSel(a.codigo)}>
        <span className="consultaNome"><span className="consultaCod">{a.codigo}</span>{a.nome}</span>
        <span className="consultaNota">{a.status}{a.status !== 'Concluído' && a.percentual > 0 ? `, ${a.percentual}%` : ''} · <span className={prazo.alerta ? 'alerta' : ''}>{prazo.texto}</span></span>
      </button>
    );
  };

  return (
    <>
      <div className="fundoDr" onClick={aoFechar} />
      <aside className="drawer consultaTarefa" role="dialog" aria-modal="true" aria-label={`${principal.codigo} · ${principal.nome}`}>
        <div className="drCab">
          <div>
            <div className="sub">{projeto.codigo} · {projeto.nome} · Fase de {principal.fase.toLowerCase()} · somente consulta</div>
            <h2 className="h3" style={{ marginTop: 4 }}>{principal.codigo} · {principal.nome}</h2>
          </div>
          <div className="consultaAcoes">
            <button type="button" className="consultaAlternar" aria-pressed={semLista} aria-controls="consulta-lista"
              title={semLista ? 'Mostrar a lista' : 'Ocultar a lista'} aria-label={semLista ? 'Mostrar a lista da tarefa e das subatividades' : 'Ocultar a lista da tarefa e das subatividades'}
              onClick={() => setSemLista(v => !v)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" />{semLista ? <path d="m13 10 2 2-2 2" /> : <path d="m16 10-2 2 2 2" />}
              </svg>
              <span>{semLista ? 'Mostrar lista' : 'Ocultar lista'}</span>
            </button>
            <button className="fechar" type="button" onClick={aoFechar} aria-label="Fechar">×</button>
          </div>
        </div>
        <div className={`consultaCorpo ${semLista ? 'semLista' : ''}`}>
          <nav className="consultaLista" id="consulta-lista" aria-label="Tarefa e subatividades">
            <div className="consultaRotulo">Tarefa</div>
            {item(principal, false)}
            <div className="consultaRotulo">Subatividades <span className="cnt">{subs.length}</span></div>
            {subs.length ? subs.map(s => item(s, true)) : <p className="sub">Nenhuma subatividade cadastrada.</p>}
          </nav>
          <section className="consultaPainel formAtual" aria-live="polite">
            <div>
              <div className="sub" style={{ fontSize: 13 }}>{atual.pai ? `Subatividade de ${atual.pai}` : 'Atividade principal'}</div>
              <h3 className="h2" style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 700 }}>{atual.codigo} · {atual.nome}</h3>
            </div>
            <VisaoAtividade projeto={projeto} a={atual} lista={lista} filhos={lista.filter(x => x.pai === atual.codigo)} />
            <DocumentosAtividade projeto={projeto} a={atual} somenteLeitura />
            <AcompanhamentoAtividade projeto={projeto} a={atual} />
          </section>
        </div>
      </aside>
    </>
  );
}
