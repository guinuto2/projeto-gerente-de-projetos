import { ehTecnicoImplementacao, temPortfolioPorCliente } from '../lib/permissoes';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePortal } from '../state/PortalContext';
import { useProjetosVisiveis } from '../state/useProjetosVisiveis';
import { usePapel } from '../state/PapelContext';
import { avanco, faseAtual } from '../lib/calculos';
import { FASES, MODELOS_FATURAMENTO } from '../lib/constantes';
import { IndicadoresPortfolio } from '../components/portfolio/IndicadoresPortfolio';
import { CardProjeto } from '../components/portfolio/CardProjeto';
import { TabelaProjetos } from '../components/portfolio/TabelaProjetos';
import { ProximosMarcos } from '../components/portfolio/ProximosMarcos';
import { EmAndamento } from '../components/portfolio/EmAndamento';
import { AtividadesAtrasadas } from '../components/portfolio/AtividadesAtrasadas';
import { ProjetosEncerrados } from '../components/portfolio/ProjetosEncerrados';
import { Rascunhos } from '../components/portfolio/Rascunhos';
import { PastasSemProjeto } from '../components/portfolio/PastasSemProjeto';
import { Chips } from '../components/ui/Chips';
import { Vazio } from '../components/ui/Vazio';
import { ehPatrocinador } from '../lib/patrocinadores';
import { chaveCliente } from '../lib/painelStorage';
import type { Projeto } from '../types/models';

const FASES_PORTFOLIO = FASES.filter(f => f !== 'Monitoramento');
const FILTROS = ['Todas', ...FASES_PORTFOLIO, 'Aguardando aprovação'] as const;
type Filtro = typeof FILTROS[number];
const SITUACOES = [
  { valor: 'Ativo', rotulo: 'Ativos', cor: 'ativo' },
  { valor: 'Em aprovação', rotulo: 'Em aprovação', cor: 'aprovacao' },
  { valor: 'Encerrado', rotulo: 'Encerrados', cor: 'encerrado' },
] as const;
const FATURAMENTO_NAO_INFORMADO = 'Não informado';

export function PortfolioPage({ listaCompleta = false }: { listaCompleta?: boolean } = {}) {
  const { papel } = usePapel();
  const [params] = useSearchParams();
  const cliente = temPortfolioPorCliente(papel) && !listaCompleta ? params.get('cliente') : null;
  return <Portfolio key={cliente === null ? String(listaCompleta) : `cliente:${cliente}`} cliente={cliente} listaCompleta={listaCompleta} />;
}

function Portfolio({ cliente, listaCompleta }: { cliente: string | null; listaCompleta: boolean }) {
  const { dados, fonte, hoje } = usePortal();
  const hojeExtenso = new Date(`${hoje}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const { projetos, encerrados, rascunhos, todos, identidade } = useProjetosVisiveis();
  const { papel, pode } = usePapel();
  const [filtro, setFiltro] = useState<Filtro>('Todas');
  const [busca, setBusca] = useState('');
  const [params, setParams] = useSearchParams();
  const situacao = SITUACOES.find(s => s.valor === params.get('situacao'))?.valor;
  const faturamento = params.get('faturamento') ?? '';
  const tecnologia = params.get('tecnologia') ?? '';
  const clienteFiltro = params.get('cliente') ?? '';
  const faseFiltro = params.get('fase') ?? '';
  const mudarFiltroProjeto = (campo: string, valor: string) => {
    const novos = new URLSearchParams(params);
    if (valor) novos.set(campo, valor);
    else novos.delete(campo);
    setParams(novos, { replace: true });
  };
  const patrocinadorVmware = papel === 'Patrocinador VMware';
  const mostraClientes = temPortfolioPorCliente(papel) && cliente === null && !listaCompleta;
  const mostraPainelLateral = papel !== 'Cliente' && !listaCompleta;
  const doCliente = (p: Projeto) => chaveCliente(p.cliente) === cliente;
  const projetosPortfolio = cliente === null ? projetos : projetos.filter(doCliente);
  const projetosEncerrados = cliente === null ? encerrados : encerrados.filter(doCliente);
  const rascunhosPortfolio = cliente === null ? rascunhos : rascunhos.filter(doCliente);
  const nomeCliente = projetosPortfolio[0]?.cliente.trim() || projetosEncerrados[0]?.cliente.trim()
    || rascunhosPortfolio[0]?.cliente.trim() || 'Cliente não informado';
  const listaProjetos = listaCompleta ? todos.filter(p => p.situacaoCadastro !== 'Rascunho') : projetosPortfolio;
  const termo = busca.trim().toLowerCase();
  const filtrados = listaProjetos.filter(p => {
    const fase = faseAtual(dados, p);
    const passaFiltro = listaCompleta
      ? (!faturamento || (p.modeloFaturamento?.trim() || FATURAMENTO_NAO_INFORMADO).toLowerCase() === faturamento.toLowerCase())
        && (!tecnologia || p.tipo === tecnologia)
        && (!clienteFiltro || chaveCliente(p.cliente) === clienteFiltro)
        && (!faseFiltro || fase === faseFiltro)
      : filtro === 'Todas' || fase === filtro || (filtro === 'Aguardando aprovação' && p.situacaoCadastro === 'Em aprovação');
    const campos = [p.codigo, p.nome, p.cliente, p.gerente, listaCompleta || patrocinadorVmware ? p.tipo : '', listaCompleta ? p.modeloFaturamento : ''];
    return passaFiltro && (!termo || campos.join(' ').toLowerCase().includes(termo));
  });
  const visiveis = listaCompleta && situacao ? filtrados.filter(p => p.situacaoCadastro === situacao) : filtrados;
  const acompanhamento = (
    <>
      {!ehTecnicoImplementacao(papel) && <ProximosMarcos projetos={projetosPortfolio} />}
      <EmAndamento projetos={projetosPortfolio} />
      {!ehPatrocinador(papel) && <AtividadesAtrasadas projetos={projetosPortfolio} />}
    </>
  );

  return (
    <>
      <main className={`main${ehPatrocinador(papel) ? ' portfolioPatrocinador' : ''}`}>
        <div className="portfolioTopo">
          <div>
            <h1 className="portfolioTitulo">{listaCompleta ? 'Projetos' : cliente === null ? 'Portfólio' : nomeCliente}</h1>
            {!listaCompleta && <p className="portfolioApoio">{fonte.modo === 'piloto' ? 'Piloto com datas fictícias. ' : ''}Hoje é {hojeExtenso}.</p>}
          </div>
          {cliente !== null && <Link className="btn pq" to="/">Voltar aos clientes</Link>}
          {pode('criarProjeto') && (
            <Link className="btn pri portfolioNovo" to="/novo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              Novo projeto
            </Link>
          )}
        </div>
        {cliente === null && pode('excluirProjeto') && <PastasSemProjeto />}
        {(!listaCompleta || papel === 'PMO') && <IndicadoresPortfolio projetos={projetosPortfolio} />}
        {mostraClientes ? (
          // clientes na coluna principal; à direita, o que pede atenção, do mais urgente ao mais adiante
          <div className={`cols portfolioClientesLayout${papel === 'PMO' ? '' : ' colsCheia'}`}>
            <section className="colMain" aria-label="Clientes">
              <ClientesPortfolio projetos={projetos} />
              <Rascunhos projetos={rascunhosPortfolio} />
            </section>
            {papel === 'PMO' && (
              <aside className="aside portfolioAtencao" aria-label="Acompanhamento dos projetos">
                <AtividadesAtrasadas projetos={projetosPortfolio} maximo={3} />
                <EmAndamento projetos={projetosPortfolio} />
                <ProximosMarcos projetos={projetosPortfolio} />
              </aside>
            )}
          </div>
        ) : (
        <div className={`cols${mostraPainelLateral ? '' : ' colsCheia'}`}>
          <section className="colMain" aria-label="Projetos">
            {papel !== 'Cliente' && !listaCompleta && (
              <div className="portfolioBarra">
                {!ehTecnicoImplementacao(papel)
                  ? <Chips rotulo="Filtrar por fase" opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} />
                  : <h2 className="h2">Projetos</h2>}
                <label className="portfolioBusca">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                  <input type="search" data-busca="" placeholder={patrocinadorVmware ? 'Código, nome, cliente ou tipo' : 'Código, nome, cliente ou GP'} aria-label="Buscar projeto"
                    value={busca} onChange={e => setBusca(e.target.value)} />
                </label>
              </div>
            )}
            {listaCompleta && (
              <FiltrosProjetos projetos={listaProjetos} filtrados={filtrados} params={params} aoFiltrar={mudarFiltroProjeto}
                busca={busca} aoBuscar={setBusca} encontrados={visiveis.length}
                aoLimpar={termo || situacao || faturamento || tecnologia || clienteFiltro || faseFiltro
                  ? () => { setParams({}, { replace: true }); setBusca(''); }
                  : undefined} />
            )}
            {papel === 'Cliente' && <h2 className="h2">Projetos</h2>}
            {/* PMO e patrocinadores usam a mesma tabela, com colunas específicas para cada perfil. */}
            {papel === 'PMO' || ehPatrocinador(papel)
              ? (visiveis.length > 0 && <TabelaProjetos projetos={visiveis} patrocinador={ehPatrocinador(papel)}
                patrocinadorVmware={patrocinadorVmware} mostrarSituacao={listaCompleta && patrocinadorVmware} />)
              : <div className={`grid2${ehTecnicoImplementacao(papel) ? ' gridProjetosTecnico' : ''}`}>
                {visiveis.map(p => <CardProjeto key={p.codigo} projeto={p} />)}
              </div>}
            {!visiveis.length && (
              <Vazio>
                {ehTecnicoImplementacao(papel) && !projetos.length
                  ? <>Você ({identidade.nome || 'conta sem nome'}) ainda não está na equipe de nenhum projeto.</>
                  : <>{dados.projetos.length ? 'Nenhum projeto com esse filtro.' : 'Nenhum projeto cadastrado ainda.'}
                    {pode('criarProjeto') && <><br /><br /><Link className="btn pri" to="/novo">Cadastrar projeto</Link></>}</>}
              </Vazio>
            )}
            <Rascunhos projetos={rascunhosPortfolio} />
            {!listaCompleta && !temPortfolioPorCliente(papel) && <ProjetosEncerrados projetos={projetosEncerrados} mostrarFaturamento={patrocinadorVmware} />}
          </section>
          {mostraPainelLateral && <aside className="aside" aria-label="Acompanhamento dos projetos">{acompanhamento}</aside>}
        </div>)}
      </main>
    </>
  );
}

function FiltrosProjetos({ projetos, filtrados, params, aoFiltrar, busca, aoBuscar, encontrados, aoLimpar }: {
  projetos: Projeto[];
  filtrados: Projeto[];
  params: URLSearchParams;
  aoFiltrar: (campo: string, valor: string) => void;
  busca: string;
  aoBuscar: (valor: string) => void;
  encontrados: number;
  aoLimpar?: () => void;
}) {
  const clientes = new Map<string, string>();
  for (const p of projetos) {
    const chave = chaveCliente(p.cliente);
    if (chave && !clientes.has(chave)) clientes.set(chave, p.cliente.trim());
  }
  const tecnologias = [...new Set(projetos.map(p => p.tipo))].filter(Boolean).sort();
  const filtros = [
    { campo: 'faturamento', rotulo: 'Modelo de faturamento', todos: 'Faturamento: todos',
      opcoes: [...MODELOS_FATURAMENTO, FATURAMENTO_NAO_INFORMADO].map(v => [v, v]) },
    { campo: 'tecnologia', rotulo: 'Tecnologia', todos: 'Tecnologia: todas', opcoes: tecnologias.map(v => [v, v]) },
    { campo: 'cliente', rotulo: 'Cliente', todos: 'Cliente: todos',
      opcoes: [...clientes].sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR')) },
    { campo: 'fase', rotulo: 'Fase', todos: 'Fase: todas', opcoes: FASES_PORTFOLIO.map(v => [v, v]) },
  ];

  return (
    <section className="card pjsFiltros filtrosProjetos" aria-label="Filtros de projetos">
      <div className="pjsLinhaFiltros">
        <label className="pjsBusca">
          <span className="sr-only">Buscar projeto</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input className="ctl" type="search" data-busca="" placeholder="Buscar projeto, cliente, tecnologia ou faturamento"
            value={busca} onChange={e => aoBuscar(e.target.value)} />
        </label>
        {filtros.map(({ campo, rotulo, todos, opcoes }) => (
          <label key={campo} className="pjsSel">
            <span className="sr-only">{rotulo}</span>
            <select className="ctl" value={params.get(campo) || ''} onChange={e => aoFiltrar(campo, e.target.value)}>
              <option value="">{todos}</option>
              {opcoes.map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="pjsLinhaStatus">
        <div className="pjsAtalhos" role="group" aria-label="Situação">
          {SITUACOES.map(({ valor, rotulo, cor }) => {
            const selecionada = params.get('situacao') === valor;
            const quantidade = filtrados.filter(p => p.situacaoCadastro === valor).length;
            return (
              <button key={valor} type="button" className={`pjsAtalho situacaoProjeto-${cor}`} aria-pressed={selecionada}
                onClick={() => aoFiltrar('situacao', selecionada ? '' : valor)}>
                <i className="stoSw" aria-hidden="true" />{rotulo}<b>{quantidade}</b>
              </button>
            );
          })}
        </div>
        <div className="pjsResumo">
          <span role="status">{encontrados} de {projetos.length} {projetos.length === 1 ? 'projeto' : 'projetos'}</span>
          {aoLimpar && <><span aria-hidden="true">·</span><button className="pjsLink" type="button" onClick={aoLimpar}>Limpar filtros</button></>}
        </div>
      </div>
    </section>
  );
}

function ClientesPortfolio({ projetos }: { projetos: Projeto[] }) {
  const { dados } = usePortal();
  const grupos = new Map<string, { nome: string; ativos: Projeto[] }>();
  for (const p of projetos) {
    if (p.situacaoCadastro !== 'Ativo') continue;
    const chave = chaveCliente(p.cliente);
    const cliente = grupos.get(chave);
    if (cliente) cliente.ativos.push(p);
    else grupos.set(chave, { nome: p.cliente.trim() || 'Cliente não informado', ativos: [p] });
  }
  const clientes = [...grupos].sort(([, a], [, b]) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return (
    <section className="portfolioAtivos" aria-labelledby="titulo-clientes-portfolio">
      <div className="portfolioAtivosTopo">
        <h2 className="h2" id="titulo-clientes-portfolio">Clientes com projetos ativos</h2>
        {clientes.length > 0 && <span className="sub">{clientes.length} {clientes.length === 1 ? 'cliente' : 'clientes'}</span>}
      </div>
      {clientes.length ? (
        <ul className="portfolioClientes">
          {clientes.map(([chave, { nome, ativos }]) => (
            <li key={chave}>
              <Link className="card portfolioCliente" to={`/?cliente=${encodeURIComponent(chave)}`}>
                <div className="portfolioClienteCabecalho">
                  <span className="portfolioClienteNome">{nome}</span>
                  <span className="portfolioClienteAtivos">{ativos.length === 1 ? '1 projeto ativo' : `${ativos.length} projetos ativos`}</span>
                </div>
                <ul className="portfolioClienteProjetos">
                  {ativos.slice(0, 2).map(p => {
                    const progresso = Math.min(100, Math.max(0, avanco(dados, p.codigo)));
                    return (
                      <li className="portfolioClienteProjeto" key={p.codigo}>
                        <div className="portfolioClienteProjetoTopo">
                          <span className="portfolioClienteCodigo">{p.codigo}</span>
                          <span className="portfolioClienteProgresso"><span className="sr-only">Avanço de </span>{progresso}%</span>
                        </div>
                        <span className="portfolioClienteProjetoNome" title={p.nome}>{p.nome}</span>
                        <span className="portfolioClienteProjetoMeta">{p.tipo} · {faseAtual(dados, p)}</span>
                        <span className="portfolioClienteProjetoMeta">Faturamento: <strong>{p.modeloFaturamento?.trim() || FATURAMENTO_NAO_INFORMADO}</strong></span>
                        <span className="portfolioClienteTrilha" aria-hidden="true"><span style={{ width: `${progresso}%` }} /></span>
                      </li>
                    );
                  })}
                </ul>
                <span className="portfolioClienteRodape">
                  <span>{ativos.length > 2 ? `Ver todos os ${ativos.length} projetos` : 'Ver projetos'}</span>
                  <span className="portfolioClienteSeta" aria-hidden="true">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Vazio>Nenhum cliente com projetos ativos.</Vazio>}
    </section>
  );
}
