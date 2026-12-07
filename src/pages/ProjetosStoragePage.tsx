import { prefixoArea, type AreaTecnica } from '../lib/areasTecnicas';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePortal } from '../state/PortalContext';
import { useProjetosStorage } from '../state/useProjetosStorage';
import { dma } from '../lib/datas';
import { ativo, chaveCliente, desatualizado, diasSemAtualizacao, grupoDoStatus, type ProjetoStorage } from '../lib/painelStorage';
import {
  csvLista, FAIXAS_ATUALIZACAO, filtrarLista, filtrarSemStatus, filtrosAtivos, filtrosDaUrl, FILTROS_VAZIOS, opcoesLista, ordenarLista,
  siglaFabricante, type FaixaAtualizacao, type FiltrosLista, type Ordem,
} from '../lib/listaStorage';
import { DetalheProjetoStorage } from '../components/storage/DetalheProjetoStorage';
import { Alerta, ATALHOS, Atualizacao, Fabricante, plural, Status, teclado } from '../components/storage/partes';
import '../components/storage/painel-storage.css';
import '../components/storage/projetos-storage.css';


/** Lista dos projetos da BU Storage: tabela ou quadro, com busca, filtros, atalhos de status e exportação. */
export function ProjetosStoragePage({ area = 'Storage' }: { area?: AreaTecnica } = {}) {
  const { hoje } = usePortal();
  const { projetos, erro, recarregar } = useProjetosStorage();
  const [vista, setVista] = useState<'tabela' | 'quadro'>('tabela');
  // Painel, Equipe e Clientes abrem esta lista com os filtros da URL.
  const [busca, setBusca] = useSearchParams();
  const [f, setF] = useState<FiltrosLista>(() => filtrosDaUrl(busca));
  const nomeCliente = f.cliente ? (projetos || []).find(p => chaveCliente(p.cliente) === f.cliente)?.cliente || busca.get('cliente') || '' : '';
  const limpar = () => { setF(FILTROS_VAZIOS); if (busca.toString()) setBusca({}, { replace: true }); };
  const [ordem, setOrdem] = useState<Ordem>('atualizacao');
  const [crescente, setCrescente] = useState(true);
  const [aberto, setAberto] = useState<ProjetoStorage | null>(null);
  const idDireto = busca.get('projeto');
  const detalhe = idDireto ? projetos?.find(p => p.id === idDireto) : aberto;
  const fecharDetalhe = () => {
    setAberto(null);
    if (idDireto) { const novos = new URLSearchParams(busca); novos.delete('projeto'); setBusca(novos, { replace: true }); }
  };

  const todos = projetos || [];
  const opcoes = useMemo(() => opcoesLista(todos), [todos]);
  const semStatus = useMemo(() => filtrarSemStatus(todos, f, hoje), [todos, f, hoje]);
  const lista = useMemo(() => ordenarLista(filtrarLista(todos, f, hoje), ordem, crescente, hoje), [todos, f, hoje, ordem, crescente]);
  const muda = <K extends keyof FiltrosLista>(k: K, v: FiltrosLista[K]) => setF(x => ({ ...x, [k]: v, ...(k === 'responsavel' ? { responsavelId: undefined } : {}) }));
  const atalhoLigado = (a: (typeof ATALHOS)[number]) => a.grupos.some(g => f.grupos.includes(g));
  const alternar = (a: (typeof ATALHOS)[number]) =>
    muda('grupos', atalhoLigado(a) ? f.grupos.filter(g => !a.grupos.includes(g)) : [...f.grupos, ...a.grupos]);
  const ordenarPor = (o: Ordem) => { if (o === ordem) setCrescente(c => !c); else { setOrdem(o); setCrescente(true); } };

  const exportar = () => {
    const blob = new Blob([csvLista(lista, hoje)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `projetos-${area.toLowerCase()}-${hoje}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="main stoPainel stoLista">
      <div className="stoTopo">
        <div>
          <h1 className="portfolioTitulo">Projetos</h1>
          <p className="portfolioApoio">Cadastre, atualize e acompanhe todos os projetos da BU.</p>
        </div>
        <div className="stoAcoes">
          <div className="pjsVista" role="group" aria-label="Forma de exibição">
            <button type="button" aria-pressed={vista === 'tabela'} onClick={() => setVista('tabela')}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 5h18v14H3zM3 10h18M3 15h18M9 10v9" /></svg>Tabela
            </button>
            <button type="button" aria-pressed={vista === 'quadro'} onClick={() => setVista('quadro')}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v13h-4z" /></svg>Quadro
            </button>
          </div>
          <Link className="btn pri portfolioNovo" to={`${prefixoArea(area)}/novo`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            Novo projeto
          </Link>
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
        <section className="card pjsFiltros" aria-label="Filtros">
          <div className="pjsLinhaFiltros">
            <label className="pjsBusca">
              <span className="sr-only">Buscar em todos os campos</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input className="ctl" type="search" placeholder="Buscar em todos os campos" value={f.busca} onChange={e => muda('busca', e.target.value)} />
            </label>
            <Seletor rotulo="Responsável pré-venda" valor={f.responsavel} todos="Responsável pré-venda" opcoes={opcoes.responsaveis} muda={v => muda('responsavel', v)} />
            <Seletor rotulo="Comercial" valor={f.comercial} todos="Comercial: todos" opcoes={opcoes.comerciais} muda={v => muda('comercial', v)} />
            <Seletor rotulo="Fabricante" valor={f.fabricante} todos="Fabricante: todos" opcoes={opcoes.fabricantes} muda={v => muda('fabricante', v)} />
            <label className="pjsSel"><span className="sr-only">Edital</span>
              <select className="ctl" value={f.edital} onChange={e => muda('edital', e.target.value as FiltrosLista['edital'])}>
                <option value="">Edital: todos</option>
                <option value="com">Com edital</option>
                <option value="sem">Sem edital</option>
              </select>
            </label>
            <label className="pjsSel"><span className="sr-only">Última atualização</span>
              <select className="ctl" value={f.atualizacao} onChange={e => muda('atualizacao', e.target.value as FaixaAtualizacao)}>
                {FAIXAS_ATUALIZACAO.map(x => <option key={x.id} value={x.id}>{x.rotulo}</option>)}
              </select>
            </label>
            <Seletor rotulo="Resultado" valor={f.resultado} todos="Resultado: todos" opcoes={opcoes.resultados} muda={v => muda('resultado', v)} />
          </div>
          <div className="pjsLinhaStatus">
            <div className="pjsAtalhos" role="group" aria-label="Status">
              {ATALHOS.map(a => {
                // O painel conta concluídos sem cancelados; o atalho habitual mantém os dois grupos.
                const apenasConcluidos = a.id === 'concluido' && f.grupos.includes('concluido') && !f.grupos.includes('cancelado');
                const n = semStatus.filter(p => (apenasConcluidos ? grupoDoStatus(p.status) === 'concluido' : a.grupos.includes(grupoDoStatus(p.status)))).length;
                return (
                  <button key={a.id} type="button" className={`pjsAtalho g-${a.cor}`} aria-pressed={atalhoLigado(a)} onClick={() => alternar(a)}>
                    <i className="stoSw" aria-hidden="true" />{apenasConcluidos ? 'Concluído (sem cancelados)' : a.rotulo}<b>{n}</b>
                  </button>
                );
              })}
            </div>
            <div className="pjsResumo">
              {f.cliente && <span className="pjsFiltroCliente">Cliente: <b>{nomeCliente}</b>
                <button type="button" aria-label="Tirar o filtro de cliente" onClick={() => { muda('cliente', ''); setBusca({}, { replace: true }); }}>×</button></span>}
              <span aria-live="polite">{lista.length} de {plural(todos.length, 'projeto', 'projetos')}</span>
              {filtrosAtivos(f) && <><span aria-hidden="true">·</span><button type="button" className="pjsLink" onClick={limpar}>Limpar filtros</button></>}
              <button type="button" className="btn pq pjsExportar" onClick={exportar} disabled={!lista.length}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
                Exportar seleção
              </button>
            </div>
          </div>
        </section>

        {!lista.length && <div className="card stoAviso"><p>Nenhum projeto com esses filtros.</p><button type="button" className="btn pq" onClick={limpar}>Limpar filtros</button></div>}

        {lista.length > 0 && vista === 'tabela' && (
          <div className="card pjsTabelaCaixa">
            <table className="pjsTabela">
              <thead>
                <tr>
                  <th scope="col" aria-sort={ordem === 'cliente' ? (crescente ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="pjsOrdem" onClick={() => ordenarPor('cliente')}>Cliente e projeto<Seta ativa={ordem === 'cliente'} sobe={crescente} /></button>
                  </th>
                  <th scope="col">Responsável</th>
                  <th scope="col">Comercial</th>
                  <th scope="col">Fabricantes</th>
                  <th scope="col">Status</th>
                  <th scope="col">Próximos passos</th>
                  <th scope="col">Edital</th>
                  <th scope="col" aria-sort={ordem === 'atualizacao' ? (crescente ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="pjsOrdem" onClick={() => ordenarPor('atualizacao')}
                      title={crescente ? 'Mais antigas primeiro' : 'Mais recentes primeiro'}>Última atualização<Seta ativa={ordem === 'atualizacao'} sobe={crescente} /></button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lista.map(p => <Linha key={p.id} p={p} hoje={hoje} abrir={() => setAberto(p)} />)}
              </tbody>
            </table>
          </div>
        )}

        {lista.length > 0 && vista === 'quadro' && (
          <div className="pjsQuadro">
            {ATALHOS.map(a => {
              const coluna = lista.filter(p => a.grupos.includes(grupoDoStatus(p.status)));
              return (
                <section key={a.id} className={`pjsColuna g-${a.cor}`} aria-label={`${a.rotulo}: ${plural(coluna.length, 'projeto', 'projetos')}`}>
                  <h2 className="pjsColTit"><i className="stoSw" aria-hidden="true" />{a.rotulo}<b>{coluna.length}</b></h2>
                  <div className="pjsColCartoes">
                    {!coluna.length && <p className="pjsVazio">Nenhum projeto</p>}
                    {coluna.map(p => <Cartao key={p.id} p={p} hoje={hoje} abrir={() => setAberto(p)} />)}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </>}
      {detalhe && <DetalheProjetoStorage area={area} p={detalhe} hoje={hoje} aoFechar={fecharDetalhe} />}
    </main>
  );
}

function Seletor({ rotulo, valor, todos, opcoes, muda }: { rotulo: string; valor: string; todos: string; opcoes: string[]; muda: (v: string) => void }) {
  return (
    <label className="pjsSel"><span className="sr-only">{rotulo}</span>
      <select className="ctl" value={valor} onChange={e => muda(e.target.value)}>
        <option value="">{todos}</option>
        {opcoes.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}

function Seta({ ativa, sobe }: { ativa: boolean; sobe: boolean }) {
  return (
    <svg className={`pjsSeta ${ativa ? 'ativa' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
      <path d={!ativa ? 'M8 10l4-4 4 4M8 14l4 4 4-4' : sobe ? 'M7 14l5-5 5 5' : 'M7 10l5 5 5-5'} />
    </svg>
  );
}


function Linha({ p, hoje, abrir }: { p: ProjetoStorage; hoje: string; abrir: () => void }) {
  const atrasado = desatualizado(p, hoje);
  return (
    <tr className={`pjsLinha ${ativo(p) ? '' : 'encerrado'}`} tabIndex={0} aria-label={`Abrir ${p.cliente || 'projeto'}: ${p.nome}`} onClick={abrir} onKeyDown={teclado(abrir)}>
      <td className="pjsCliente c-cli">
        <span className="pjsClienteNome">{p.cliente || 'Sem cliente'}{atrasado && <Alerta dias={diasSemAtualizacao(p, hoje)} />}</span>
        <span className="pjsProjeto">{p.nome}</span>
      </td>
      <td className="c-resp">{p.responsavel || <span className="pjsSuave">—</span>}</td>
      <td className="c-com">{p.comercial || <span className="pjsSuave">—</span>}</td>
      <td className="c-fab"><Fabricante nome={p.fabricante} /></td>
      <td className="c-st"><Status p={p} /></td>
      <td className="pjsPassos c-pas">{p.proximoMarco || <span className="pjsSuave">—</span>}</td>
      <td className="pjsData c-ed">{p.edital ? dma(p.edital) : <span className="pjsSuave">—</span>}</td>
      <td className="c-at"><Atualizacao p={p} hoje={hoje} /></td>
    </tr>
  );
}

function Cartao({ p, hoje, abrir }: { p: ProjetoStorage; hoje: string; abrir: () => void }) {
  const atrasado = desatualizado(p, hoje);
  return (
    <article className={`pjsCartao ${atrasado ? 'atrasado' : ''}`} tabIndex={0} role="button" aria-label={`Abrir ${p.cliente || 'projeto'}: ${p.nome}`} onClick={abrir} onKeyDown={teclado(abrir)}>
      <div className="pjsClienteNome">{p.cliente || 'Sem cliente'}{atrasado && <Alerta dias={diasSemAtualizacao(p, hoje)} />}</div>
      <div className="pjsProjeto">{p.nome}</div>
      {grupoDoStatus(p.status) === 'cancelado' && <span className="pjsPerdido">Perdido</span>}
      {p.proximoMarco && <div className="pjsCartaoPassos">{p.proximoMarco}</div>}
      <div className="pjsCartaoPe">
        <span className="pjsCartaoResp">{p.responsavel || 'Sem responsável'}</span>
        {p.fabricante && <span className="pjsFab mini" title={p.fabricante}><b aria-hidden="true">{siglaFabricante(p.fabricante)}</b>{p.fabricante}</span>}
      </div>
      <div className="pjsCartaoPe">
        <span className="pjsSuave pjsData">{p.edital ? `Edital ${dma(p.edital)}` : ''}</span>
        <Atualizacao p={p} hoje={hoje} />
      </div>
    </article>
  );
}
