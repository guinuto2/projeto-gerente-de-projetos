import { prefixoArea, type AreaTecnica } from '../lib/areasTecnicas';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../state/PortalContext';
import { useProjetosStorage } from '../state/useProjetosStorage';
import { chaveCliente, clientesStorage, GRUPOS_STORAGE, type ClienteStorage } from '../lib/painelStorage';
import { Fabricante, Medidor, plural, teclado } from '../components/storage/partes';
import '../components/storage/painel-storage.css';
import '../components/storage/projetos-storage.css';
import '../components/storage/equipe-storage.css';

/** Clientes da BU Storage: projetos agrupados pelo cadastro de clientes (ou pelo nome, nos antigos). */
export function ClientesStoragePage({ area = 'Storage' }: { area?: AreaTecnica } = {}) {
  const { hoje } = usePortal();
  const { projetos, erro, recarregar } = useProjetosStorage();
  const [busca, setBusca] = useState('');
  const navegar = useNavigate();
  const todos = useMemo(() => clientesStorage(projetos || []), [projetos]);
  const lista = useMemo(() => {
    const t = chaveCliente(busca);
    return t ? todos.filter(c => chaveCliente(c.nome).includes(t)) : todos;
  }, [todos, busca]);
  const semVinculo = todos.filter(c => !c.id).length;
  const abrir = (c: ClienteStorage) => navegar(`${prefixoArea(area)}/projetos?cliente=${encodeURIComponent(c.nome)}`);

  return (
    <main className="main stoPainel stoLista">
      <div className="stoTopo">
        <div>
          <h1 className="portfolioTitulo">Clientes</h1>
          <p className="portfolioApoio">
            {projetos ? `${plural(todos.length, 'cliente', 'clientes')}. ` : ''}Os projetos de cada cliente aparecem juntos pelo cadastro de clientes; clique para ver os projetos.
          </p>
        </div>
      </div>

      {erro && (
        <div className="card stoAviso" role="alert">
          <p>Não foi possível carregar os projetos de {area}. {erro}</p>
          <button type="button" className="btn pq" onClick={recarregar}>Tentar novamente</button>
        </div>
      )}
      {!erro && !projetos && <div className="card stoAviso"><p className="sub">Carregando os clientes…</p></div>}
      {projetos && !todos.length && <div className="card stoAviso"><p>Nenhum projeto de {area} cadastrado ainda.</p></div>}

      {projetos && todos.length > 0 && (
        <section className="card clsCaixa" aria-label="Clientes">
          <div className="clsBusca">
            <label className="pjsBusca">
              <span className="sr-only">Buscar cliente</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input className="ctl" type="search" placeholder="Buscar cliente" value={busca} onChange={e => setBusca(e.target.value)} />
            </label>
            <span className="clsResumo" aria-live="polite">
              {busca ? `${lista.length} de ${todos.length}` : plural(todos.length, 'cliente', 'clientes')}
              {semVinculo > 0 && ` · ${plural(semVinculo, 'ainda sem vínculo', 'ainda sem vínculo')} com o cadastro`}
            </span>
          </div>
          {!lista.length && <p className="eqsVazio" style={{ padding: 16 }}>Nenhum cliente com esse nome.</p>}
          {lista.length > 0 && (
            <div className="pjsTabelaCaixa">
              <table className="pjsTabela clsTabela">
                <thead>
                  <tr>
                    <th scope="col">Cliente</th>
                    <th scope="col">Projetos</th>
                    <th scope="col">Ativos</th>
                    <th scope="col">Responsáveis</th>
                    <th scope="col">Fabricantes</th>
                    <th scope="col">Status atual</th>
                    <th scope="col">Última atualização</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map(c => (
                    <tr key={c.chave} className="pjsLinha" tabIndex={0} aria-label={`Ver os projetos de ${c.nome}`} onClick={() => abrir(c)} onKeyDown={teclado(() => abrir(c))}>
                      <td className="c-cli"><span className="pjsClienteNome">{c.nome}</span>
                        {!c.id && <span className="clsSemVinculo" title="Projetos só com o nome digitado; o provisionamento faz o vínculo com o cadastro de clientes">sem vínculo</span>}</td>
                      <td className="num c-qtd">{c.projetos.length}</td>
                      <td className="num c-qtd"><b>{c.ativos}</b></td>
                      <td className="clsResp c-resp">{c.responsaveis.join(', ') || '—'}</td>
                      <td className="c-fab"><span className="clsFabs">{c.fabricantes.length ? <>{c.fabricantes.slice(0, 4).map(f => <Fabricante key={f} nome={f} />)}
                        {c.fabricantes.length > 4 && <span className="clsMais" title={c.fabricantes.slice(4).join(', ')}>+{c.fabricantes.length - 4}</span>}</> : '—'}</span></td>
                      <td className="c-st"><span className="clsStatus">
                        {GRUPOS_STORAGE.filter(g => c.grupos[g.id] > 0).map(g => (
                          <span key={g.id} className={`pjsChip g-${g.id}`}><i className="stoSw" aria-hidden="true" /><b>{c.grupos[g.id]}</b>{g.id === 'aberto' ? 'Sem status' : g.id === 'cancelado' ? 'Perdido' : g.rotulo}</span>
                        ))}
                      </span></td>
                      <td className="c-at"><Medidor data={c.ultima} hoje={hoje} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
