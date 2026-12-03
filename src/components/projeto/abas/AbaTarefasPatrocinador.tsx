import { useState } from 'react';
import { ConsultaTarefa } from '../ConsultaTarefa';
import type { Atividade, Projeto } from '../../../types/models';
import { usePortal } from '../../../state/PortalContext';
import { usePapel } from '../../../state/PapelContext';
import { ehPatrocinador } from '../../../lib/patrocinadores';
import {
  agruparTarefasPatrocinador, alternarAtividadePrincipal, corLinhaTarefa, FILTROS_TAREFAS_PATROCINADOR,
  kanbanPorAndamento, prazoDoCartao, resumoKanbanPatrocinador, type ColunaAndamento,
  percentualTarefa, tarefaAtrasada, type AtividadeComSubatividades, type FiltroTarefasPatrocinador,
} from '../../../lib/tarefasPatrocinador';
import { dma } from '../../../lib/datas';
import { porCodigo } from '../../../lib/constantes';
import { Chips } from '../../ui/Chips';
import { Vazio } from '../../ui/Vazio';

const classeSituacao = (a: Atividade, hoje: string) =>
  a.status === 'Em andamento' ? 'andamento' :
    tarefaAtrasada(a, hoje) ? 'atrasada' :
    a.status === 'Concluído' ? 'concluida' :
    a.status === 'Bloqueado' ? 'bloqueada' :
    a.status === 'Cancelado' ? 'cancelada' : 'planejada';

function BarraTarefa({ a, hoje }: { a: Atividade; hoje: string }) {
  const percentual = percentualTarefa(a);
  return (
    <span className="patTarefaProgresso">
      <span className="patTarefaTrilho" role="progressbar" aria-label={`Progresso de ${a.nome}`}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual}>
        <span className={`patTarefaPreenchimento ${classeSituacao(a, hoje)}`} style={{ width: `${percentual}%` }} />
      </span>
      <span className="patTarefaPct">{percentual}%</span>
    </span>
  );
}

function DetalhesTarefa({ a, nomeResponsavel }: { a: Atividade; nomeResponsavel: (email?: string) => string }) {
  const detalhes = [
    ['Descrição', a.descricao],
    ['O que foi realizado', a.realizado],
    ['Última observação', a.observacao],
    ['Impedimento', a.impedimento ? (a.causaAtraso || 'Registrado na atualização') : ''],
  ].filter(([, valor]) => Boolean(valor?.trim()));
  return (
    <div className="patTarefaDetalhes">
      <div className="patTarefaDetalhesMeta">
        <span><b>Início:</b> {dma(a.inicio)}</span>
        <span><b>Término previsto:</b> {dma(a.termino)}</span>
        <span><b>Equipe:</b> {a.equipe || '—'}</span>
        <span><b>Responsável:</b> {nomeResponsavel(a.responsavel)}</span>
        {a.dataUltimaAtualizacao && <span><b>Atualizado em:</b> {dma(a.dataUltimaAtualizacao)}</span>}
        {a.atualizadoPor && <span><b>Atualizado por:</b> {a.atualizadoPor}</span>}
      </div>
      {detalhes.map(([rotulo, valor]) => <p key={rotulo}><b>{rotulo}:</b> {valor}</p>)}
    </div>
  );
}

function LinhaTarefa({ a, hoje, nomeResponsavel, aberta, aoAlternar, sub = false }: {
  a: Atividade; hoje: string; nomeResponsavel: (email?: string) => string;
  aberta: boolean; aoAlternar: () => void; sub?: boolean;
}) {
  const id = `${sub ? 'sub' : 'principal'}-${a.codigo.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  return (
    <div className={['patTarefaItem', sub ? 'patTarefaSub' : `patTarefaCor-${corLinhaTarefa(a, hoje)}`].join(' ')}>
      <button type="button" className="patTarefaLinha" aria-expanded={aberta} aria-controls={`detalhe-${id}`}
        onClick={aoAlternar}>
        <span className="patTarefaNome">
          <span className="patTarefaSeta" aria-hidden="true">{aberta ? '▾' : '▸'}</span>
          <span className="patTarefaNomeTexto">{a.nome}</span>
        </span>
        <span className="patTarefaFaseValor">{a.fase}</span>
        <span className="patTarefaResponsavel" title={nomeResponsavel(a.responsavel)}>{nomeResponsavel(a.responsavel)}</span>
        <span className="patTarefaPrazo">{dma(a.termino)}</span>
        <span className={`patTarefaStatus ${classeSituacao(a, hoje)}`}>{a.status}{tarefaAtrasada(a, hoje) && <span className="patTarefaAtraso"> · Em atraso</span>}</span>
        <BarraTarefa a={a} hoje={hoje} />
      </button>
      {aberta && <div id={`detalhe-${id}`}><DetalhesTarefa a={a} nomeResponsavel={nomeResponsavel} /></div>}
    </div>
  );
}

interface PropsKanbanPatrocinador {
  tarefas: AtividadeComSubatividades[];
  hoje: string;
  nomeResponsavel: (email?: string) => string;
  atividadeExpandida: string | null;
  aoAlternarAtividade: (codigo: string) => void;
  subsExpandidas: Record<string, boolean>;
  aoAlternarSub: (codigo: string) => void;
  /** abre a consulta da tarefa (tela no formato do Atualizar status, só leitura); sem ela, o cartão expande no lugar */
  aoAbrirAtividade?: (codigo: string) => void;
}

/** Quantos cartões cada coluna mostra antes do "Mostrar mais" (as demais colunas mostram todos). */
const LIMITE_COLUNA: Partial<Record<ColunaAndamento, number>> = { aFazer: 6, concluidas: 5 };

/** Quem executa, só quando não é apenas a Systech (o caso comum não precisa ser repetido em todo cartão). */
const quemExecuta = (equipe: string) => {
  const e = (equipe || '').trim();
  if (!e || /^systech$/i.test(e)) return '';
  return /systech/i.test(e) ? e : `Executada por ${e}`;
};

function CartaoKanban({ principal, subatividades, hoje, nomeResponsavel, aberta, aoAlternar, subsExpandidas, aoAlternarSub, aoAbrir }: {
  principal: Atividade; subatividades: Atividade[]; hoje: string; nomeResponsavel: (email?: string) => string;
  aberta: boolean; aoAlternar: () => void; subsExpandidas: Record<string, boolean>; aoAlternarSub: (codigo: string) => void;
  aoAbrir?: () => void;
}) {
  const idAtividade = `pat-kanban-${principal.codigo.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const prazo = prazoDoCartao(principal, hoje);
  const rodape = [
    principal.responsavel ? nomeResponsavel(principal.responsavel) : '',
    quemExecuta(principal.equipe),
    subatividades.length ? `${subatividades.length} ${subatividades.length === 1 ? 'subatividade' : 'subatividades'}` : '',
    principal.marco ? 'Marco' : '',
  ].filter(Boolean);
  return (
    <article className={`patTarefaItem patTarefaKanbanCartao patTarefaCor-${corLinhaTarefa(principal, hoje)}`}>
      <button type="button" className="patTarefaKanbanBotao" {...(aoAbrir ? { 'aria-haspopup': 'dialog' as const, onClick: aoAbrir } : { 'aria-expanded': aberta, 'aria-controls': idAtividade, onClick: aoAlternar })}>
        <span className="patTarefaKanbanNome">
          <span className="patTarefaSeta" aria-hidden="true">{aberta ? '▾' : '▸'}</span>
          <span className="patTarefaKanbanCod">{principal.codigo}</span>
          <span>{principal.nome}</span>
        </span>
        <span className="patTarefaKanbanPrazo">{principal.fase}, <span className={prazo.alerta ? 'alerta' : ''}>{prazo.texto}</span></span>
        {/* a barra de percentual aparece em todos os cartões (a fazer em 0%, concluídas em 100%) */}
        <BarraTarefa a={principal} hoje={hoje} />
        {rodape.length > 0 && <span className="patTarefaKanbanRodape">{rodape.join(' · ')}</span>}
      </button>
      {aberta && !aoAbrir && <div id={idAtividade} className="patTarefaKanbanDetalhes">
        <DetalhesTarefa a={principal} nomeResponsavel={nomeResponsavel} />
        <h4 className="patTarefaSubtitulo">Subatividades <span className="sub">({subatividades.length})</span></h4>
        {subatividades.length ? subatividades.map(sub => {
          const abertaSub = !!subsExpandidas[sub.codigo];
          const idSub = `pat-kanban-sub-${sub.codigo.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
          return <div key={sub.codigo} className="patTarefaKanbanSubItem">
            <button type="button" className="patTarefaKanbanSubBotao" aria-expanded={abertaSub}
              aria-controls={idSub} onClick={() => aoAlternarSub(sub.codigo)}>
              <span className="patTarefaKanbanSubNome">
                <span className="patTarefaSeta" aria-hidden="true">{abertaSub ? '▾' : '▸'}</span>
                {sub.nome}
              </span>
              <span className="patTarefaKanbanSubStatus">{sub.status} · {dma(sub.termino)}{tarefaAtrasada(sub, hoje) && <span className="patTarefaAtraso"> · Em atraso</span>}</span>
              <BarraTarefa a={sub} hoje={hoje} />
            </button>
            {abertaSub && <div id={idSub}><DetalhesTarefa a={sub} nomeResponsavel={nomeResponsavel} /></div>}
          </div>;
        }) : <p className="patTarefaSemSubs">Nenhuma subatividade cadastrada.</p>}
      </div>}
    </article>
  );
}

/**
 * Kanban por andamento (Atrasadas · Em andamento · A fazer · Concluídas), com a faixa de resumo no topo.
 * Concluídas em verde, em andamento em amarelo e demais atrasadas em vermelho; patrocinador apenas consulta.
 */
export function QuadroKanbanTarefasPatrocinador({
  tarefas, hoje, nomeResponsavel, atividadeExpandida, aoAlternarAtividade, subsExpandidas, aoAlternarSub, aoAbrirAtividade,
}: PropsKanbanPatrocinador) {
  const [verTudo, setVerTudo] = useState<Partial<Record<ColunaAndamento, boolean>>>({});
  const { colunas, outras } = kanbanPorAndamento(tarefas, hoje);
  const r = resumoKanbanPatrocinador(tarefas, hoje);
  const semAtrasadas = r.atrasadas === 0;
  const cartao = ({ principal, subatividades }: AtividadeComSubatividades) => (
    <CartaoKanban key={principal.codigo} principal={principal} subatividades={subatividades} hoje={hoje} nomeResponsavel={nomeResponsavel}
      aberta={atividadeExpandida === principal.codigo} aoAlternar={() => aoAlternarAtividade(principal.codigo)}
      aoAbrir={aoAbrirAtividade ? () => aoAbrirAtividade(principal.codigo) : undefined}
      subsExpandidas={subsExpandidas} aoAlternarSub={aoAlternarSub} />
  );
  return (
    <>
      {/* uma divisão por coluna, na mesma ordem e largura das colunas abaixo (o total vai no subtítulo) */}
      <div className={`patResumo ${semAtrasadas ? 'semAtrasadas' : ''}`} aria-label="Resumo das tarefas">
        <div><span>Atrasadas</span><b className={r.atrasadas ? 'alerta' : ''}>{r.atrasadas}</b></div>
        <div><span>Em andamento</span><b>{r.andamento}</b>{r.andamentoAtrasadas > 0 && <> <small className="alerta">{r.andamentoAtrasadas} em atraso</small></>}{r.terminamHoje > 0 && <> <small className="alerta">{r.terminamHoje} {r.terminamHoje === 1 ? 'termina' : 'terminam'} hoje</small></>}</div>
        <div><span>A fazer</span><b>{r.aFazer}</b></div>
        <div><span>Concluídas</span><b>{r.concluidas}</b></div>
      </div>
      <section className={`patTarefaKanban ${semAtrasadas ? 'semAtrasadas' : ''}`} aria-label="Kanban das tarefas do projeto">
        {colunas.map(coluna => {
          const limite = LIMITE_COLUNA[coluna.id];
          const visiveis = limite && !verTudo[coluna.id] ? coluna.atividades.slice(0, limite) : coluna.atividades;
          const escondidas = coluna.atividades.length - visiveis.length;
          return (
            <div key={coluna.id} className={`patTarefaKanbanColuna col-${coluna.id}`}>
              <div className="patTarefaKanbanCabecalho">
                <h3>{coluna.titulo}</h3>
                <span className="patTarefaKanbanContagem" aria-label={`${coluna.atividades.length} atividades`}>{coluna.atividades.length}</span>
              </div>
              <div className="patTarefaKanbanCartoes">
                {visiveis.map(({ principal, subatividades }) => cartao({ principal, subatividades }))}
                {escondidas > 0 && <button type="button" className="patTarefaKanbanMais" onClick={() => setVerTudo(v => ({ ...v, [coluna.id]: true }))}>
                  {coluna.id === 'concluidas' ? `Ver todas (${coluna.atividades.length})` : `Mostrar mais ${escondidas}`}
                </button>}
                {limite && verTudo[coluna.id] && coluna.atividades.length > limite && <button type="button" className="patTarefaKanbanMais" onClick={() => setVerTudo(v => ({ ...v, [coluna.id]: false }))}>Mostrar menos</button>}
                {!coluna.atividades.length && <p className="patTarefaKanbanVazia">{coluna.id === 'atrasadas' ? 'Nenhuma atividade nesta coluna' : 'Nenhuma atividade'}</p>}
              </div>
            </div>
          );
        })}
      </section>
      {outras.length > 0 && (
        <section className="patTarefaKanbanOutras" aria-label="Atividades sem prazo ou canceladas">
          <h3>Sem prazo ou canceladas <span>{outras.length}</span></h3>
          <div className="patTarefaKanbanCartoes">{outras.map(t => cartao(t))}</div>
        </section>
      )}
    </>
  );
}

/** Exibição somente de leitura: nenhuma ação de edição ou persistência é exposta aos patrocinadores. */
export function AbaTarefasPatrocinador({ projeto }: { projeto: Projeto }) {
  const { papel } = usePapel();
  const { dados, hoje } = usePortal();
  const [filtro, setFiltro] = useState<FiltroTarefasPatrocinador>('Todas');
  const [visualizacao, setVisualizacao] = useState<'lista' | 'kanban'>('kanban');
  const [atividadeExpandida, setAtividadeExpandida] = useState<string | null>(null);
  /** tarefa aberta na consulta (cartão do kanban): tela no formato do Atualizar status, só leitura */
  const [consulta, setConsulta] = useState<string | null>(null);
  const [subsExpandidas, setSubsExpandidas] = useState<Record<string, boolean>>({});
  // patrocinadores e PMO (somente consulta); técnico e cliente têm as próprias telas
  if (!ehPatrocinador(papel) && papel !== 'PMO') return null;

  const todas = dados.atividades[projeto.codigo] || [];
  const nomeResponsavel = (email?: string) => email
    ? (projeto.equipe.find(m => m.email.toLocaleLowerCase('pt-BR') === email.toLocaleLowerCase('pt-BR'))?.nome || email)
    : '—';
  // O Kanban filtra somente o status da atividade principal; a Lista mantém a pesquisa nas subatividades.
  // O filtro de situação vale na Lista; no Kanban as colunas já separam a situação (e a faixa de resumo mostra os totais).
  const grupos = agruparTarefasPatrocinador(todas, hoje, '', visualizacao === 'lista' ? filtro : 'Todas', 'Todos', visualizacao === 'lista');
  const tarefas = grupos.flatMap(g => g.atividades).sort((a, b) => porCodigo(a.principal, b.principal));
  const totalPrincipais = todas.filter(a => !a.pai).length;
  const totalSubs = todas.filter(a => !!a.pai).length;
  if (!todas.length) return <Vazio>Este projeto ainda não possui atividades.</Vazio>;

  return (
    <div className="patTarefas">
      <div className="patTarefasTopo">
        <div>
          <h2 className="h3">Tarefas do projeto</h2>
          <p className="sub">{visualizacao === 'kanban'
            ? `${totalPrincipais} ${totalPrincipais === 1 ? 'atividade' : 'atividades'} e ${totalSubs} ${totalSubs === 1 ? 'subatividade' : 'subatividades'}, ordenadas pelo término.`
            : 'Atividades com fase, subatividades, prazos e percentuais.'}</p>
        </div>
        {/* no kanban, os totais ficam na faixa de resumo */}
        {visualizacao === 'lista' && <span className="patTarefasTotal">{totalPrincipais} {totalPrincipais === 1 ? 'atividade' : 'atividades'} · {totalSubs} {totalSubs === 1 ? 'subatividade' : 'subatividades'}</span>}
      </div>
      <div className="patTarefasControles">
        {visualizacao === 'lista' ? <Chips rotulo="Filtrar tarefas por situação" opcoes={FILTROS_TAREFAS_PATROCINADOR} valor={filtro} aoMudar={setFiltro} /> : <span />}
        <div className="patTarefaVisualizacoes" role="group" aria-label="Visualização das tarefas">
          <button type="button" className={visualizacao === 'kanban' ? 'ativo' : ''}
            aria-pressed={visualizacao === 'kanban'} onClick={() => setVisualizacao('kanban')}>Kanban</button>
          <button type="button" className={visualizacao === 'lista' ? 'ativo' : ''}
            aria-pressed={visualizacao === 'lista'} onClick={() => setVisualizacao('lista')}>Lista</button>
        </div>
      </div>
      {!tarefas.length && <Vazio>Nenhuma atividade ou subatividade corresponde aos filtros selecionados.</Vazio>}
      {!!tarefas.length && visualizacao === 'kanban' &&
        <QuadroKanbanTarefasPatrocinador tarefas={tarefas} hoje={hoje} nomeResponsavel={nomeResponsavel}
          atividadeExpandida={atividadeExpandida}
          aoAlternarAtividade={codigo => {
            setAtividadeExpandida(atual => alternarAtividadePrincipal(atual, codigo));
            setSubsExpandidas({});
          }}
          aoAbrirAtividade={setConsulta}
          subsExpandidas={subsExpandidas}
          aoAlternarSub={codigo => setSubsExpandidas(atuais => ({ ...atuais, [codigo]: !atuais[codigo] }))} />}
      {consulta && <ConsultaTarefa projeto={projeto} codigo={consulta} aoFechar={() => setConsulta(null)} />}
      {!!tarefas.length && visualizacao === 'lista' && <section className="patTarefaTabela" aria-label="Lista de tarefas do projeto">
        <div className="patTarefaColunas" aria-hidden="true">
          <span>Atividade</span><span>Fase</span><span>Responsável</span><span>Término</span><span>Situação</span><span>Progresso</span>
        </div>
        {tarefas.map(({ principal, subatividades }) => {
          const abertaAtividade = atividadeExpandida === principal.codigo;
          const idAtividade = `pat-subs-${principal.codigo.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
          return (
            <div key={principal.codigo} className="patTarefaPrincipal">
              <div className={`patTarefaItem patTarefaCor-${corLinhaTarefa(principal, hoje)}`}>
                <button className="patTarefaLinha" type="button" aria-expanded={abertaAtividade} aria-controls={idAtividade}
                  onClick={() => {
                    setAtividadeExpandida(atual => alternarAtividadePrincipal(atual, principal.codigo));
                    // Ao trocar de atividade, as expansões antigas das subatividades são recolhidas.
                    setSubsExpandidas({});
                  }}>
                  <span className="patTarefaNome"><span className="patTarefaSeta" aria-hidden="true">{abertaAtividade ? '▾' : '▸'}</span><span className="patTarefaNomeTexto">{principal.nome}</span></span>
                  <span className="patTarefaFaseValor">{principal.fase}</span>
                  <span className="patTarefaResponsavel" title={nomeResponsavel(principal.responsavel)}>{nomeResponsavel(principal.responsavel)}</span>
                  <span className="patTarefaPrazo">{dma(principal.termino)}</span>
                  <span className={`patTarefaStatus ${classeSituacao(principal, hoje)}`}>{principal.status}{tarefaAtrasada(principal, hoje) && <span className="patTarefaAtraso"> · Em atraso</span>}</span>
                  <BarraTarefa a={principal} hoje={hoje} />
                </button>
              </div>
              {abertaAtividade && <div id={idAtividade} className="patTarefaCorpo">
                <DetalhesTarefa a={principal} nomeResponsavel={nomeResponsavel} />
                <h3 className="patTarefaSubtitulo">Subatividades <span className="sub">({subatividades.length})</span></h3>
                {subatividades.length ? subatividades.map(s => <LinhaTarefa key={s.codigo} a={s} hoje={hoje}
                  nomeResponsavel={nomeResponsavel} sub aberta={!!subsExpandidas[s.codigo]}
                  aoAlternar={() => setSubsExpandidas(x => ({ ...x, [s.codigo]: !x[s.codigo] }))} />)
                  : <p className="patTarefaSemSubs">Nenhuma subatividade cadastrada para esta atividade.</p>}
              </div>}
            </div>
          );
        })}
      </section>}
    </div>
  );
}
