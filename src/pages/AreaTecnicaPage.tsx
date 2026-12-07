import { areaDoPapel, prefixoArea } from '../lib/areasTecnicas';
import { Link, useLocation } from 'react-router-dom';
import { usePapel } from '../state/PapelContext';
import { nomePapel } from '../lib/permissoes';

/** Área independente até a integração das novas listas ao fluxo simplificado. */
export function AreaTecnicaPage() {
  const { papel } = usePapel();
  const { pathname } = useLocation();
  const area = areaDoPapel(papel) || 'Storage';
  return <main className="main">
    <div className="portfolioTopo">
      <div><h1 className="portfolioTitulo">Projetos de {area}</h1><p className="portfolioApoio">Perfil {nomePapel(papel)}</p></div>
      {areaDoPapel(papel) && pathname === '/' && (
        <Link className="btn pri portfolioNovo" to={`${prefixoArea(area)}/novo`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Novo projeto
        </Link>
      )}
    </div>
    <section className="card" style={{ padding: 24 }}><h2 className="h3">Área técnica de {area}</h2>
      <p className="sub" style={{ marginTop: 8 }}>O histórico consolidado desta BU ainda não está disponível.</p>
    </section>
  </main>;
}
