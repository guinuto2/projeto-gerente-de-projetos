import { useState, type KeyboardEvent } from 'react';
import { LinkReuniao } from './LinkReuniao';
import type { Atividade, Projeto } from '../../types/models';
import { usePortal } from '../../state/PortalContext';
import { SELO_STATUS } from '../../lib/constantes';
import { diasUteis, diferencaDiasCorridos, dm, somarDiasCorridos } from '../../lib/datas';
import { Selo } from '../ui/Selo';
import { EditarAtividade } from './editores/EditarAtividade';
import { aguardando, lancadaParaTecnico } from '../../lib/dependencias';

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
/** Quantas concluídas mostrar antes de "Mostrar mais". */
const PAGINA_CONCLUIDAS = 15;

/**
 * Aba "Tarefas" do técnico: as tarefas (subatividades lançadas) do projeto agrupadas pelo prazo —
 * atrasadas, que vencem nesta semana e mais adiante — com um resumo à esquerda; as concluídas, da mais recente.
 */
export function ListaAtividadesTecnico({ projeto: p }: { projeto: Projeto }) {
  const { dados, hoje } = usePortal();
  const [aberta, setAberta] = useState<string | null>(null);
  const [area, setArea] = useState<'tarefas' | 'concluidas'>('tarefas');
  const [limite, setLimite] = useState(PAGINA_CONCLUIDAS);
  const todas = dados.atividades[p.codigo] || [];
  const abertaSt = (a: Atividade) => a.status !== 'Concluído' && a.status !== 'Cancelado';
  const atraso = (a: Atividade) => (a.termino && a.termino < hoje ? Math.max(1, diasUteis(a.termino, hoje) - 1) : 0);
  const ordem = (x: Atividade, y: Atividade) => atraso(y) - atraso(x) || (x.termino || '9999').localeCompare(y.termino || '9999');
  const nome = (e?: string) => (e ? p.equipe.find(m => m.email.toLowerCase() === e.toLowerCase())?.nome || e : '');
  const principalDe = (a: Atividade): Atividade | undefined => {
    let atual: Atividade | undefined = a; const vistos = new Set<string>();
    while (atual?.pai && !vistos.has(atual.codigo)) { vistos.add(atual.codigo); const pai = todas.find(x => x.codigo === atual!.pai); if (!pai) break; atual = pai; }
    return atual && atual.codigo !== a.codigo ? atual : undefined;
  };

  // as tarefas (subatividades) lançadas ao técnico; canceladas ficam de fora
  const todasTarefas = todas.filter(a => a.pai && lancadaParaTecnico(a));
  const emAberto = todasTarefas.filter(abertaSt).sort(ordem);
  const concluidas = todasTarefas.filter(a => a.status === 'Concluído')
    .sort((x, y) => (y.dataReal || y.termino || '').localeCompare(x.dataReal || x.termino || ''));
  const fimDaSemana = somarDiasCorridos(hoje, 7);
  const atrasadas = emAberto.filter(t => atraso(t) > 0);
  const semana = emAberto.filter(t => !atraso(t) && !!t.termino && t.termino <= fimDaSemana);
  const adiante = emAberto.filter(t => !atraso(t) && (!t.termino || t.termino > fimDaSemana));
  const total = emAberto.length + concluidas.length;

  const teclado = (abrir: () => void) => (e: KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(); } };

  /** Cartão da tarefa: data (dia e mês), atividade de origem, nome, responsável, status e, à direita, o prazo e o avanço. */
  const cartao = (t: Atividade, tom: 'atrasada' | 'semana' | 'adiante' | 'feita') => {
    const data = tom === 'feita' ? t.dataReal || t.termino : t.termino;
    const pr = principalDe(t);
    const d = atraso(t);
    const faltam = data ? diferencaDiasCorridos(hoje, data) ?? 0 : 0;
    const prazo = tom === 'feita' ? `Concluída em ${dm(data)}`
      : d ? `${d} ${d > 1 ? 'dias úteis' : 'dia útil'} de atraso`
      : !data ? 'Sem data prevista'
      : faltam === 0 ? 'Vence hoje' : faltam === 1 ? 'Vence amanhã' : `Vence em ${faltam} dias`;
    const abrir = () => setAberta(t.codigo);
    return (
      <div key={t.codigo} className={`tbItem ${tom}`}>
        {/* a data em texto pequeno e uma bolinha na cor do prazo */}
        <span className="tbQuando">
          {data ? <><b>{Number(data.slice(8, 10))}</b><span>{MESES[Number(data.slice(5, 7)) - 1].toLowerCase()}</span></> : <span>sem data</span>}
        </span>
        <span className="tbPonto" aria-hidden="true" />
      <div role="button" tabIndex={0} className={`tbCartao ${tom}`} aria-label={`Abrir a tarefa ${t.nome}`} onClick={abrir} onKeyDown={teclado(abrir)}>
        <span className="tbCorpo">
          {pr && <span className="tbOrigem"><span className="tbCod">{pr.codigo}</span> · {pr.nome}</span>}
          <span className="tbNome">{t.nome}</span>
          <span className="tbMeta">
            {t.responsavel && <span className="tbPessoa"><i aria-hidden="true">{iniciais(nome(t.responsavel))}</i>{nome(t.responsavel)}</span>}
            <Selo valor={t.status} cores={SELO_STATUS} />
            {aguardando(t, todas) && <span className="tagLock">aguarda pré-req.</span>}
            <SeloReuniao a={t} />
          </span>
        </span>
        <span className="tbLado">
          <span className="tbPrazo">{prazo}</span>
          <span className="tbAvanco" aria-label={`${t.percentual}% concluído`}>
            <span className="tbTrilha" aria-hidden="true"><i style={{ width: `${Math.min(100, t.percentual || 0)}%` }} /></span>
            <b>{t.percentual}%</b>
          </span>
        </span>
      </div>
      </div>
    );
  };

  const secao = (titulo: string, tom: 'atrasada' | 'semana' | 'adiante', lista: Atividade[]) => !lista.length ? null : (
    <section className={`tbSecao ${tom}`} aria-label={`${titulo}: ${lista.length}`}>
      <h3 className="tbSecaoTit">
        {tom === 'atrasada' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M12 3 2 20h20L12 3z" /><path d="M12 10v4M12 17.5v.5" /></svg>}
        {titulo} · {lista.length}
      </h3>
      <div className="tbLista">{lista.map(t => cartao(t, tom))}</div>
    </section>
  );

  return (
    <div className="tbTela">
      <div className="tbTopo">
        <div className="tbAreas" role="tablist" aria-label="Ver tarefas">
          <button type="button" role="tab" aria-selected={area === 'tarefas'} className="tbArea" onClick={() => setArea('tarefas')}>Em aberto<b>{emAberto.length}</b></button>
          <button type="button" role="tab" aria-selected={area === 'concluidas'} className="tbArea" onClick={() => setArea('concluidas')}>Concluídas<b>{concluidas.length}</b></button>
        </div>
        {total > 0 && (
          <div className="tbProgresso">
            <span className="tbProgressoTxt"><b>{concluidas.length}</b> de {total} concluídas</span>
            <span className="tbBarra" role="img" aria-label={`${concluidas.length} concluídas, ${atrasadas.length} atrasadas, ${emAberto.length - atrasadas.length} em aberto no prazo`}>
              {concluidas.length > 0 && <i className="ok" style={{ flexGrow: concluidas.length }} />}
              {atrasadas.length > 0 && <i className="erro" style={{ flexGrow: atrasadas.length }} />}
              {emAberto.length - atrasadas.length > 0 && <i style={{ flexGrow: emAberto.length - atrasadas.length }} />}
            </span>
          </div>
        )}
      </div>

      <div className="tbConteudo">
        {area === 'tarefas' && (
          <div role="tabpanel" aria-label="Tarefas em aberto" className="tbSecoes">
            {!emAberto.length ? (
              <p className="tbVazio">{concluidas.length ? 'Todas as tarefas deste projeto estão concluídas. Veja em Concluídas.' : 'Este projeto ainda não tem tarefas.'}</p>
            ) : <>
              {secao('Atrasadas', 'atrasada', atrasadas)}
              {secao('Vencem nesta semana', 'semana', semana)}
              {secao('Mais adiante', 'adiante', adiante)}
            </>}
          </div>
        )}
        {area === 'concluidas' && (
          <div role="tabpanel" aria-label="Tarefas concluídas" className="tbSecoes">
            {!concluidas.length ? <p className="tbVazio">Nenhuma tarefa concluída neste projeto ainda.</p> : (
              <section className="tbSecao feita" aria-label={`Concluídas: ${concluidas.length}`}>
                <h3 className="tbSecaoTit">Concluídas · {concluidas.length}</h3>
                <div className="tbLista">{concluidas.slice(0, limite).map(t => cartao(t, 'feita'))}</div>
                {concluidas.length > limite && (
                  <button type="button" className="btn pq tbMais" onClick={() => setLimite(l => l + PAGINA_CONCLUIDAS)}>
                    Mostrar mais ({concluidas.length - limite})
                  </button>
                )}
              </section>
            )}
          </div>
        )}
      </div>
      {aberta && <EditarAtividade projeto={p} codigo={aberta} aoFechar={() => setAberta(null)} />}
    </div>
  );
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}

/**
 * Reunião do Teams ligada à atividade: data e hora e, se ainda não passou, o link "Entrar".
 * O clique no link abre o Teams e não abre a atividade.
 */
function SeloReuniao({ a }: { a: Atividade }) {
  if (!a.reuniaoUrl && !a.reuniaoInicio) return null;
  const quando = a.reuniaoInicio ? `${a.reuniaoInicio.slice(8, 10)}/${a.reuniaoInicio.slice(5, 7)} ${a.reuniaoInicio.slice(11, 16)}`.trim() : '';
  const texto = `📹 Teams${quando ? ` · ${quando}` : ''}${a.reuniaoTipo ? ` · ${a.reuniaoTipo}` : ''}`;
  return <LinkReuniao atividade={a} classe="tagReuniao" texto={texto} textoDisponivel={`${texto} · Entrar`} />;
}
