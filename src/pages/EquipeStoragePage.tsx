import { prefixoArea, type AreaTecnica } from '../lib/areasTecnicas';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../state/PortalContext';
import { useProjetosStorage } from '../state/useProjetosStorage';
import { desatualizado, diasSemAtualizacao, equipeStorage, type MembroStorage, type ProjetoStorage } from '../lib/painelStorage';
import { plural } from '../components/storage/partes';
import '../components/storage/painel-storage.css';
import '../components/storage/projetos-storage.css';
import '../components/storage/equipe-storage.css';

const iniciais = (nome: string) => {
  const p = nome.trim().split(/\s+/).filter(x => !/^(d[aeo]s?|e)$/i.test(x));
  return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
};
const ultimaTexto = (m: MembroStorage, hoje: string) => {
  if (!m.ultima) return 'Sem registros';
  const d = diasSemAtualizacao({ modificado: m.ultima } as ProjetoStorage, hoje);
  return d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`;
};

/** Equipe de pré-vendas de Storage: carga e situação da carteira de cada responsável. */
export function EquipeStoragePage({ area = 'Storage' }: { area?: AreaTecnica } = {}) {
  const { hoje, cadastrosStorage } = usePortal();
  const { projetos, erro, recarregar } = useProjetosStorage();
  // técnicos ativos com Função Storage (Portal Tecnicos); no piloto, os responsáveis dos projetos de demonstração
  const cadastro = useMemo(() => (cadastrosStorage?.tecnicos || []).map(t => t.nome), [cadastrosStorage]);
  const equipe = useMemo(() => equipeStorage(projetos || [], cadastro, hoje), [projetos, cadastro, hoje]);

  return (
    <main className="main stoPainel stoLista">
      <div className="stoTopo">
        <div>
          <h1 className="portfolioTitulo">Equipe de pré-vendas</h1>
          <p className="portfolioApoio">Carga de trabalho e situação da carteira de cada responsável pré-venda de {area}.</p>
        </div>
      </div>

      {erro && (
        <div className="card stoAviso" role="alert">
          <p>Não foi possível carregar os projetos de {area}. {erro}</p>
          <button type="button" className="btn pq" onClick={recarregar}>Tentar novamente</button>
        </div>
      )}
      {!erro && !projetos && <div className="card stoAviso"><p className="sub">Carregando a equipe…</p></div>}
      {projetos && !equipe.length && (
        <div className="card stoAviso"><p>Nenhum técnico ativo com Função {area} em Portal Tecnicos.</p></div>
      )}

      {projetos && equipe.length > 0 && (
        <div className="eqsGrade">
          {equipe.map(m => <Cartao area={area} key={m.nome} m={m} hoje={hoje} foraDoCadastro={cadastro.length > 0 && !m.cadastrado} />)}
        </div>
      )}
    </main>
  );
}

function Cartao({ area, m, hoje, foraDoCadastro }: { area: AreaTecnica; m: MembroStorage; hoje: string; foraDoCadastro: boolean }) {
  const status = [
    { g: 'execucao', n: m.execucao, rotulo: 'Em execução' },
    { g: 'acompanhar', n: m.acompanhar, rotulo: 'Acompanhar' },
    { g: 'parado', n: m.parados, rotulo: 'Parados' },
    { g: 'aberto', n: m.semStatus, rotulo: 'Abertos' },
    { g: 'concluido', n: m.concluidos, rotulo: 'Concluídos' },
  ];
  const segs = status.filter(s => s.g !== 'concluido' && s.n > 0);
  const atrasados = m.projetosAtivos.filter(p => desatualizado(p, hoje)).length;
  return (
    <section className="card eqsCartao" aria-label={m.nome}>
      <header className="eqsCab">
        <span className="eqsAvatar" aria-hidden="true">{iniciais(m.nome)}</span>
        <div className="eqsNome">
          <h2 title={m.nome}>{m.nome}</h2>
          <p>{foraDoCadastro ? 'Fora do cadastro ativo' : 'Pré-vendas'}</p>
        </div>
      </header>

      <div className="eqsAtivos"><b>{m.ativos}</b><span>Projetos ativos</span></div>
      {m.ativos > 0 ? (
        <div className="eqsBarra" role="img" aria-label={`Ativos: ${segs.map(s => `${s.n} ${s.rotulo.toLowerCase()}`).join(', ')}`}>
          {segs.map(s => <i key={s.g} className={`g-${s.g}`} style={{ flexGrow: s.n }} title={`${s.rotulo}: ${s.n}`} />)}
        </div>
      ) : <div className="eqsBarra vazia" aria-hidden="true" />}

      <dl className="eqsNums">
        {status.map(s => <div key={s.g} className={`g-${s.g}`} title={s.g === 'concluido' ? 'Inclui projetos concluídos e cancelados' : undefined}>
          <dt><i className="stoSw" aria-hidden="true" />{s.rotulo}</dt><dd>{s.n}</dd>
        </div>)}
      </dl>

      <footer className="eqsPe">
        <p className="eqsUltima">Última atualização: <strong>{ultimaTexto(m, hoje)}</strong></p>
        {atrasados > 0 && <p className="eqsRodape">{plural(atrasados, 'projeto', 'projetos')} sem atualização há mais de 15 dias</p>}
        <Link className="btn pq eqsVer" to={`${prefixoArea(area)}/projetos?responsavel=${encodeURIComponent(m.nome)}`}>Ver projetos</Link>
      </footer>
    </section>
  );
}
