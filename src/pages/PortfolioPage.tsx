import { ehTecnicoImplementacao } from '../lib/permissoes';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../state/PortalContext';
import { useProjetosVisiveis } from '../state/useProjetosVisiveis';
import { usePapel } from '../state/PapelContext';
import { faseAtual } from '../lib/calculos';
import { FASES } from '../lib/constantes';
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

const FILTROS = ['Todas', ...FASES.filter(f => f !== 'Monitoramento'), 'Aguardando aprovação'] as const;
type Filtro = typeof FILTROS[number];

export function PortfolioPage() {
  const { dados, fonte, hoje } = usePortal();
  const hojeExtenso = new Date(`${hoje}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const { projetos, encerrados, rascunhos, identidade } = useProjetosVisiveis();
  const { papel, pode } = usePapel();
  const [filtro, setFiltro] = useState<Filtro>('Todas');
  const [busca, setBusca] = useState('');
  const termo = busca.trim().toLowerCase();
  const visiveis = projetos.filter(p =>
    (filtro === 'Todas' || faseAtual(dados, p) === filtro || (filtro === 'Aguardando aprovação' && p.situacaoCadastro === 'Em aprovação')) &&
    (!termo || [p.codigo, p.nome, p.cliente, p.gerente].join(' ').toLowerCase().includes(termo)));

  return (
    <>
      <main className={`main${ehPatrocinador(papel) ? ' portfolioPatrocinador' : ''}`}>
        <div className="portfolioTopo">
          <div>
            <h1 className="portfolioTitulo">Portfólio</h1>
            <p className="portfolioApoio">{fonte.modo === 'piloto' ? 'Piloto com datas fictícias. ' : ''}Hoje é {hojeExtenso}.</p>
          </div>
          {pode('criarProjeto') && (
            <Link className="btn pri portfolioNovo" to="/novo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              Novo projeto
            </Link>
          )}
        </div>
        {pode('excluirProjeto') && <PastasSemProjeto />}
        <IndicadoresPortfolio />
        <div className={`cols ${papel === 'Cliente' ? 'colsCheia' : ''}`}>
          <section className="colMain" aria-label="Projetos">
            {papel !== 'Cliente' && (
              <div className="portfolioBarra">
                {!ehTecnicoImplementacao(papel) ? <Chips rotulo="Filtrar por fase" opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} /> : <h2 className="h2">Projetos</h2>}
                <label className="portfolioBusca">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                  <input type="search" data-busca="" placeholder="Código, nome, cliente ou GP" aria-label="Buscar projeto"
                    value={busca} onChange={e => setBusca(e.target.value)} />
                </label>
              </div>
            )}
            {papel === 'Cliente' && <h2 className="h2">Projetos</h2>}
            {/* PMO e patrocinadores usam a mesma tabela, com colunas específicas para cada perfil. */}
            {papel === 'PMO' || ehPatrocinador(papel)
              ? (visiveis.length > 0 && <TabelaProjetos projetos={visiveis} patrocinador={ehPatrocinador(papel)} />)
              : <div className="grid2">{visiveis.map(p => <CardProjeto key={p.codigo} projeto={p} />)}</div>}
            {!visiveis.length && (
              <Vazio>
                {ehTecnicoImplementacao(papel) && !projetos.length
                  ? <>Você ({identidade.nome || 'conta sem nome'}) ainda não está na equipe de nenhum projeto.</>
                  : <>{dados.projetos.length ? 'Nenhum projeto com esse filtro.' : 'Nenhum projeto cadastrado ainda.'}
                    {pode('criarProjeto') && <><br /><br /><Link className="btn pri" to="/novo">Cadastrar projeto</Link></>}</>}
              </Vazio>
            )}
            <Rascunhos projetos={rascunhos} />
            <ProjetosEncerrados projetos={encerrados} />
          </section>
          {papel !== 'Cliente' && (
          <aside className="aside">
              {!ehTecnicoImplementacao(papel) && <ProximosMarcos />}
              <EmAndamento />
              {!ehPatrocinador(papel) && <AtividadesAtrasadas />}   {/* atrasos: só PMO e técnicos (cada técnico vê os dele) */}
            </aside>
          )}
        </div>
      </main>
    </>
  );
}
