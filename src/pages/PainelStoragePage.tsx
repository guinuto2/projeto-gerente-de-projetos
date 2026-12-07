import { prefixoArea, type AreaTecnica } from '../lib/areasTecnicas';
import { useMemo, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../state/PortalContext';
import { useProjetosStorage } from '../state/useProjetosStorage';
import { linkProjetoStorage } from '../lib/equipeStorage';
import { dma } from '../lib/datas';
import { linkIndicadorStorage, type IndicadorPainel } from '../lib/listaStorage';
import {
  contagem, DIAS_SEM_ATUALIZACAO, filtrarStorage, GRUPOS_STORAGE, indicadoresStorage, marcasEixo,
  opcoesFiltros, porFabricante, pulsoStorage, resumoPrazosStorage, resumoResultadoStorage, rotuloGrupo, type GrupoStorage,
} from '../lib/painelStorage';
import '../components/storage/painel-storage.css';

type Dica = { x: number; y: number; linhas: string[] } | null;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** Visão geral da BU Storage: indicadores, pulso de atualização, distribuição e fabricantes. */
export function PainelStoragePage({ area = 'Storage' }: { area?: AreaTecnica } = {}) {
  const { hoje } = usePortal();
  const { projetos, erro, recarregar } = useProjetosStorage();
  const [responsavel, setResponsavel] = useState('');
  const [fabricante, setFabricante] = useState('');
  const [dica, setDica] = useState<Dica>(null);

  const todos = projetos || [];
  const opcoes = useMemo(() => opcoesFiltros(todos), [todos]);
  const lista = useMemo(() => filtrarStorage(todos, responsavel, fabricante), [todos, responsavel, fabricante]);
  const ind = indicadoresStorage(lista, hoje);
  const linkIndicador = (indicador: IndicadorPainel) => linkIndicadorStorage(area, indicador, responsavel, fabricante);
  const pulso = pulsoStorage(lista, hoje);
  const fabricantes = porFabricante(lista);
  const prazos = resumoPrazosStorage(lista, hoje);
  const resultado = resumoResultadoStorage(lista);
  // A rosca exibe apenas os quatro status definidos para este gráfico.
  const dist: Record<GrupoStorage, number> = { ...contagem(lista), aberto: 0, cancelado: 0 };
  const totalRosca = dist.execucao + dist.acompanhar + dist.parado + dist.concluido;
  const hojeExtenso = new Date(`${hoje}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

  // dica: aparece com o mouse em cima ou com o foco do teclado
  const comDica = (linhas: string[]) => ({
    onMouseMove: (e: MouseEvent) => setDica({ x: e.clientX, y: e.clientY, linhas }),
    onMouseLeave: () => setDica(null),
    onFocus: (e: FocusEvent<HTMLElement | SVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setDica({ x: r.left + r.width / 2, y: r.top, linhas }); },
    onBlur: () => setDica(null),
  });

  return (
    <main className="main stoPainel">
      <div className="stoTopo">
        <div>
          <h1 className="portfolioTitulo">Visão geral da BU {area}</h1>
          <p className="portfolioApoio">
            {projetos ? `${plural(ind.ativos, 'projeto ativo', 'projetos ativos')} de ${ind.total} no total. ` : ''}Dados de {hojeExtenso}.
          </p>
        </div>
        <div className="stoAcoes">
          <Link className="btn pri portfolioNovo" to={`${prefixoArea(area)}/novo`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            Novo projeto
          </Link>
          <label className="stoFiltro"><span className="sr-only">Filtrar por responsável</span>
            <select className="ctl" value={responsavel} onChange={e => setResponsavel(e.target.value)}>
              <option value="">Toda a equipe</option>
              {opcoes.responsaveis.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="stoFiltro"><span className="sr-only">Filtrar por fabricante</span>
            <select className="ctl" value={fabricante} onChange={e => setFabricante(e.target.value)}>
              <option value="">Todos os fabricantes</option>
              {opcoes.fabricantes.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
      </div>

      {erro && (
        <div className="card stoAviso" role="alert">
          <p>Não foi possível carregar os projetos de {area}. {erro}</p>
          <button type="button" className="btn pq" onClick={recarregar}>Tentar novamente</button>
        </div>
      )}
      {!erro && !projetos && <div className="card stoAviso"><p className="sub">Carregando os projetos de {area}…</p></div>}
      {projetos && !todos.length && (
        <div className="card stoAviso"><p>Nenhum projeto de {area} cadastrado ainda.</p><Link className="btn pq" to={`${prefixoArea(area)}/novo`}>Cadastrar o primeiro projeto</Link></div>
      )}

      {projetos && todos.length > 0 && <>
        <section className="stoKpis" aria-label="Indicadores">
          <Kpi to={linkIndicador('ativos')} rotulo="Projetos ativos" valor={ind.ativos} sub={`${ind.pctCarteira}% da carteira`} />
          <Kpi to={linkIndicador('execucao')} rotulo="Em execução" grupo="execucao" valor={ind.execucao} sub="trabalho em andamento" />
          <Kpi to={linkIndicador('acompanhar')} rotulo="Acompanhar" grupo="acompanhar" valor={ind.acompanhar} sub="aguardando o fabricante" />
          <Kpi to={linkIndicador('parado')} rotulo="Parados" grupo="parado" valor={ind.parado} sub="aguardando o cliente" />
          <Kpi to={linkIndicador('concluido')} rotulo="Concluídos" grupo="concluido" valor={ind.concluido} sub={ind.cancelado ? `${plural(ind.cancelado, 'cancelado', 'cancelados')} (No-Go)` : 'nenhum cancelado'} />
          <Kpi to={linkIndicador('semAtualizacao')} rotulo="Sem atualização" valor={ind.semAtualizacao} alerta={ind.semAtualizacao > 0}
            sub={ind.semAtualizacao ? `há mais de ${DIAS_SEM_ATUALIZACAO} dias` : 'todos em dia'} titulo={ind.semAtualizacao ? `O mais antigo está há ${ind.maisAntigo} dias sem atualização.` : undefined} />
        </section>

        {!lista.length && <div className="card stoAviso"><p>Nenhum projeto com esses filtros.</p><button type="button" className="btn pq" onClick={() => { setResponsavel(''); setFabricante(''); }}>Limpar filtros</button></div>}

        {lista.length > 0 && <>
          <div className="stoLinha stoLinha1">
            <Cartao titulo="Pulso de atualização" sub={`Cada quadrado é um projeto ativo, na cor do seu status. Quadrados listrados estão sem atualização há mais de ${DIAS_SEM_ATUALIZACAO} dias. Clique para abrir.`}>
              {!pulso.length && <p className="sub">Nenhum projeto ativo.</p>}
              <div className="stoPulso">
                {pulso.map(r => (
                  <div key={r.responsavel} className="stoPulsoLinha">
                    <span className="stoPulsoNome">{r.responsavel}</span>
                    <span className="stoPulsoQuadros">
                      {r.projetos.map(q => (
                        <Link key={q.projeto.id} to={linkProjetoStorage(q.projeto.id, area)} onClick={() => setDica(null)} style={{ cursor: 'pointer' }}
                          className={`stoQuadro g-${q.grupo} ${q.desatualizado ? 'listrado' : ''}`}
                          aria-label={`Abrir ${q.projeto.nome}: ${rotuloGrupo(q.grupo)}, atualizado há ${q.dias} dias`}
                          {...comDica([q.projeto.nome, `${q.projeto.cliente || 'Sem cliente'} · ${q.projeto.fabricante || 'Sem fabricante'}`,
                            `${rotuloGrupo(q.grupo)} · ${q.dias ? `atualizado há ${q.dias} ${q.dias === 1 ? 'dia' : 'dias'}` : 'atualizado hoje'}`])} />
                      ))}
                    </span>
                    <span className="stoPulsoN">{r.projetos.length}</span>
                  </div>
                ))}
              </div>
              <Legenda grupos={['execucao', 'acompanhar', 'parado', 'aberto']} listrado />
              <Tabela rotulo="Projetos ativos" cabecalho={['Projeto', 'Responsável', 'Status', 'Última atualização']}
                linhas={pulso.flatMap(r => r.projetos.map(q => [q.projeto.nome, r.responsavel, rotuloGrupo(q.grupo), `${dma(q.projeto.modificado)} (há ${q.dias} dias)`]))} />
            </Cartao>

            <Cartao titulo="Distribuição por status" sub="Em execução, acompanhar, parado e concluído">
              <Rosca dist={dist} total={totalRosca} comDica={comDica} />
              <Tabela rotulo="Distribuição por status" cabecalho={['Status', 'Projetos', '%']}
                linhas={GRUPOS_STORAGE.filter(g => dist[g.id]).map(g => [g.rotulo, String(dist[g.id]), `${pct(dist[g.id], totalRosca)}%`])} />
            </Cartao>
          </div>

          <div className="stoLinha">
            <Cartao titulo="Situação dos prazos" sub="Prazo cadastrado dos projetos ativos">
              <Prazos prazos={prazos} comDica={comDica} />
              <LegendaPrazo />
              <Tabela rotulo="Situação dos prazos" cabecalho={['Faixa', 'Projetos', '%']}
                linhas={[
                  ['Atrasados', String(prazos.atrasado), `${pct(prazos.atrasado, prazos.total)}%`],
                  ['Vencem em até 7 dias', String(prazos.vence7), `${pct(prazos.vence7, prazos.total)}%`],
                  ['No prazo', String(prazos.noPrazo), `${pct(prazos.noPrazo, prazos.total)}%`],
                  ['Sem prazo', String(prazos.semPrazo), `${pct(prazos.semPrazo, prazos.total)}%`],
                ]} />
            </Cartao>

            <Cartao titulo="Resultado comercial" sub="Projetos com resultado de ganho ou perda registrado">
              <Conversao resultado={resultado} comDica={comDica} />
            </Cartao>
          </div>

          <Cartao titulo="Fabricantes" sub="Projetos ativos e concluídos por fabricante">
            <Colunas dados={fabricantes} comDica={comDica} />
            <div className="stoLegenda">
              <span><i className="stoSw fabAtivo" aria-hidden="true" />Ativos</span>
              <span><i className="stoSw fabConcluido" aria-hidden="true" />Concluídos</span>
            </div>
            <Tabela rotulo="Fabricantes" cabecalho={['Fabricante', 'Ativos', 'Concluídos', 'Total']}
              linhas={porFabricante(lista, Infinity).map(f => [f.fabricante, String(f.ativos), String(f.concluidos), String(f.total)])} />
          </Cartao>
        </>}
      </>}

      {dica && (
        <div className="stoDica" role="tooltip" style={{ left: dica.x, top: dica.y }}>
          {dica.linhas.map((l, i) => <div key={i} className={i === 0 ? 'stoDicaTit' : undefined}>{l}</div>)}
        </div>
      )}
    </main>
  );
}

function Kpi({ to, rotulo, valor, sub, grupo, alerta, titulo }: { to: string; rotulo: string; valor: number; sub: string; grupo?: GrupoStorage; alerta?: boolean; titulo?: string }) {
  return (
    <Link to={to} className="stoKpi" title={titulo} aria-label={`${rotulo}: ${valor}. Abrir lista filtrada`}>
      <span className="stoKpiRot">{grupo && <i className={`stoSw g-${grupo}`} aria-hidden="true" />}{rotulo}</span>
      <b className={alerta ? 'alerta' : undefined}>{valor}</b>
      <span className="stoKpiSub">{sub}</span>
    </Link>
  );
}

function Cartao({ titulo, sub, children }: { titulo: string; sub: string; children: ReactNode }) {
  return (
    <section className="card stoCartao" aria-label={titulo}>
      <h2 className="stoTit">{titulo}</h2>
      <p className="stoSub">{sub}</p>
      {children}
    </section>
  );
}

function Legenda({ grupos, listrado }: { grupos: GrupoStorage[]; listrado?: boolean }) {
  return (
    <div className="stoLegenda">
      {grupos.map(g => <span key={g}><i className={`stoSw g-${g}`} aria-hidden="true" />{rotuloGrupo(g)}</span>)}
      {listrado && <span><i className="stoSw g-neutro listrado" aria-hidden="true" />sem atualização há +{DIAS_SEM_ATUALIZACAO} dias</span>}
    </div>
  );
}

/** Dados do gráfico em tabela, só para leitores de tela (sem rótulo visível). */
function Tabela({ rotulo, cabecalho, linhas }: { rotulo: string; cabecalho: string[]; linhas: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{rotulo}</caption>
      <thead><tr>{cabecalho.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

type ComDica = (linhas: string[]) => Record<string, unknown>;

/** Rosca da distribuição por status: arcos com 2 px de respiro, total no centro, legenda com números. */
function Rosca({ dist, total, comDica }: { dist: Record<GrupoStorage, number>; total: number; comDica: ComDica }) {
  const r = 78, c = 2 * Math.PI * r, folga = 2.5;
  const grupos = GRUPOS_STORAGE.filter(g => g.id !== 'aberto' && g.id !== 'cancelado');
  const ativos = grupos.filter(g => dist[g.id] > 0);
  let acumulado = 0;
  return (
    <div className="stoRosca">
      <svg viewBox="0 0 200 200" className="stoRoscaSvg" role="img" aria-label={`Distribuição de ${total} projetos por status`}>
        <circle cx="100" cy="100" r={r} className="stoRoscaFundo" />
        {ativos.map(g => {
          const n = dist[g.id], tam = (n / total) * c;
          const seg = Math.max(0.5, tam - (ativos.length > 1 ? folga : 0));
          const el = (
            <circle key={g.id} cx="100" cy="100" r={r} className={`stoArco g-${g.id}`} tabIndex={0}
              strokeDasharray={`${seg} ${c - seg}`} strokeDashoffset={-acumulado} transform="rotate(-90 100 100)"
              aria-label={`${g.rotulo}: ${plural(n, 'projeto', 'projetos')}, ${pct(n, total)}%`}
              {...comDica([g.rotulo, `${plural(n, 'projeto', 'projetos')} · ${pct(n, total)}%`])} />
          );
          acumulado += tam;
          return el;
        })}
        <text x="100" y="98" textAnchor="middle" className="stoRoscaN">{total}</text>
        <text x="100" y="120" textAnchor="middle" className="stoRoscaRot">{total === 1 ? 'projeto' : 'projetos'}</text>
      </svg>
      <ul className="stoRoscaLegenda">
        {grupos.map(g => (
          <li key={g.id}><i className={`stoSw g-${g.id}`} aria-hidden="true" /><span>{g.rotulo}</span><b>{dist[g.id]}</b><span className="stoPct">{pct(dist[g.id], total)}%</span></li>
        ))}
      </ul>
    </div>
  );
}

function Prazos({ prazos, comDica }: { prazos: { atrasado: number; vence7: number; noPrazo: number; semPrazo: number; total: number }; comDica: ComDica }) {
  const linhas = [
    { id: 'atrasado', rotulo: 'Atrasados', valor: prazos.atrasado, grupo: 'parado', dica: 'projetos com prazo vencido' },
    { id: 'vence7', rotulo: 'Vencem em até 7 dias', valor: prazos.vence7, grupo: 'acompanhar', dica: 'projetos com marco próximo' },
    { id: 'noPrazo', rotulo: 'No prazo', valor: prazos.noPrazo, grupo: 'execucao', dica: 'projetos com folga de prazo' },
    { id: 'semPrazo', rotulo: 'Sem prazo', valor: prazos.semPrazo, grupo: 'aberto', dica: 'projetos ativos sem data de prazo' },
  ] as const;
  const max = Math.max(1, ...linhas.map(l => l.valor));
  return <div className="stoPrazos">{linhas.map(l => (
    <div key={l.id} className="stoPrazoLinha">
      <span className="stoPrazoNome"><i className={`stoSw g-${l.grupo}`} aria-hidden="true" />{l.rotulo}</span>
      <span className="stoPrazoTrilho">
        <span tabIndex={0} role="img" className={`stoPrazoBarra g-${l.grupo}`} style={{ width: `${(l.valor / max) * 100}%` }}
          aria-label={`${l.rotulo}: ${plural(l.valor, 'projeto', 'projetos')}`} {...comDica([l.rotulo, `${plural(l.valor, 'projeto', 'projetos')} · ${l.dica}`])} />
      </span>
      <b className="stoPrazoValor">{l.valor}</b>
    </div>
  ))}</div>;
}

function LegendaPrazo() {
  return <div className="stoLegenda">
    <span><i className="stoSw g-parado" aria-hidden="true" />Atrasado</span>
    <span><i className="stoSw g-acompanhar" aria-hidden="true" />vence em até 7 dias</span>
    <span><i className="stoSw g-execucao" aria-hidden="true" />no prazo</span>
    <span><i className="stoSw g-aberto" aria-hidden="true" />sem prazo</span>
  </div>;
}

function Conversao({ resultado, comDica }: { resultado: ReturnType<typeof resumoResultadoStorage>; comDica: ComDica }) {
  const total = resultado.ganho + resultado.perdido;
  const r = 62, c = 2 * Math.PI * r;
  const grupos = [
    { id: 'concluido', rotulo: 'Ganhos', n: resultado.ganho },
    { id: 'parado', rotulo: 'Perdidos', n: resultado.perdido },
  ] as const;
  let acumulado = 0;
  return <div className="stoConversao">
    <svg viewBox="0 0 170 170" className="stoConversaoSvg" role="img" aria-label={`Ganhos: ${resultado.ganho}; perdidos: ${resultado.perdido}`}>
      <circle cx="85" cy="85" r={r} className="stoRoscaFundo" />
      {grupos.filter(g => g.n > 0).map(g => {
        const arco = g.n / total * c;
        const offset = acumulado;
        acumulado += arco;
        return <circle key={g.id} cx="85" cy="85" r={r} className={`stoArco g-${g.id}`} transform="rotate(-90 85 85)"
          strokeDasharray={`${arco} ${c - arco}`} strokeDashoffset={-offset} tabIndex={0}
          aria-label={`${g.rotulo}: ${g.n} projetos`} {...comDica([g.rotulo, `${plural(g.n, 'projeto', 'projetos')} · ${pct(g.n, total)}%`])} />;
      })}
      <text x="85" y="80" textAnchor="middle" className="stoRoscaN">{total}</text>
      <text x="85" y="101" textAnchor="middle" className="stoRoscaRot">{total === 1 ? 'projeto' : 'projetos'}</text>
    </svg>
    <ul className="stoRoscaLegenda">
      {grupos.map(g => <li key={g.id}><i className={`stoSw g-${g.id}`} aria-hidden="true" /><span>{g.rotulo}</span><b>{g.n}</b><span className="stoPct">{total ? `${pct(g.n, total)}%` : '—'}</span></li>)}
    </ul>
  </div>;
}

/** Colunas empilhadas por fabricante (ativos embaixo, concluídos em cima), com o total no topo de cada uma. */
function Colunas({ dados, comDica }: { dados: { fabricante: string; ativos: number; concluidos: number; total: number; outros?: string[] }[]; comDica: ComDica }) {
  if (!dados.length) return <p className="sub">Nenhum projeto com fabricante.</p>;
  const marcas = marcasEixo(Math.max(...dados.map(d => d.total)));
  const topo = marcas[marcas.length - 1] || 1;
  return (
    <div className="stoColunasCaixa">
      <div className="stoColunas" style={{ minWidth: 44 + dados.length * 54 }}>
        <div className="stoEixo" aria-hidden="true">
          {[...marcas].reverse().map(m => <span key={m} style={{ bottom: `${(m / topo) * 100}%` }}>{m}</span>)}
        </div>
        <div className="stoPlot">
          {marcas.map(m => <span key={m} className="stoGrade" style={{ bottom: `${(m / topo) * 100}%` }} aria-hidden="true" />)}
          {dados.map(d => (
            <div key={d.fabricante} className="stoColuna">
              <div className="stoColunaPilha" style={{ height: `${(d.total / topo) * 100}%` }}>
                <b className="stoColunaValor">{d.total}</b>
                {d.concluidos > 0 && <span tabIndex={0} role="img" className="stoColSeg fabConcluido" style={{ flexGrow: d.concluidos }}
                  aria-label={`${d.fabricante}: ${plural(d.concluidos, 'concluído', 'concluídos')}`} {...comDica([d.fabricante, `Concluídos: ${d.concluidos}`, `Ativos: ${d.ativos}`, ...(d.outros ? [d.outros.join(', ')] : [])])} />}
                {d.ativos > 0 && <span tabIndex={0} role="img" className="stoColSeg fabAtivo" style={{ flexGrow: d.ativos }}
                  aria-label={`${d.fabricante}: ${plural(d.ativos, 'ativo', 'ativos')}`} {...comDica([d.fabricante, `Ativos: ${d.ativos}`, `Concluídos: ${d.concluidos}`, ...(d.outros ? [d.outros.join(', ')] : [])])} />}
              </div>
            </div>
          ))}
        </div>
        <div className="stoRotulos">
          {dados.map(d => <span key={d.fabricante} title={d.fabricante}>{d.fabricante}</span>)}
        </div>
      </div>
    </div>
  );
}
