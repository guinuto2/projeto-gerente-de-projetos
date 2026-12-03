import { useState } from 'react';
import { LinkReuniao } from './LinkReuniao';
import type { Atividade, Projeto } from '../../types/models';
import { usePortal } from '../../state/PortalContext';
import { SELO_STATUS } from '../../lib/constantes';
import { diasUteis, dm } from '../../lib/datas';
import { Selo } from '../ui/Selo';
import { EditarAtividade } from './editores/EditarAtividade';
import { aguardando, lancadaParaTecnico, situacaoPrazo } from '../../lib/dependencias';

/**
 * Aba "Cronograma" do técnico: as atividades do projeto que têm tarefas para ele; clicar numa atividade mostra as
 * tarefas (subatividades), da mais atrasada para a de prazo mais distante, com as concluídas no fim.
 */
export function ListaAtividadesTecnico({ projeto: p }: { projeto: Projeto }) {
  const { dados, hoje } = usePortal();
  const [aberta, setAberta] = useState<string | null>(null);
  const [area, setArea] = useState<'tarefas' | 'concluidas'>('tarefas');
  const todas = dados.atividades[p.codigo] || [];
  const abertaSt = (a: Atividade) => a.status !== 'Concluído' && a.status !== 'Cancelado';
  const atraso = (a: Atividade) => (a.termino && a.termino < hoje ? Math.max(1, diasUteis(a.termino, hoje) - 1) : 0);
  const ordem = (x: Atividade, y: Atividade) => atraso(y) - atraso(x) || (x.termino || '9999').localeCompare(y.termino || '9999');
  const nome = (e?: string) => (e ? p.equipe.find(m => m.email.toLowerCase() === e.toLowerCase())?.nome || e : '');

  const linha = (a: Atividade, sub: boolean) => {
    const d = abertaSt(a) ? atraso(a) : 0;
    return (
      <div key={a.codigo} role="button" tabIndex={0} className={`tecLinha ${sub ? 'sub' : ''} ${abertaSt(a) ? '' : 'feita'} prazo-${situacaoPrazo(a, hoje) || 'ok'}`}
        onClick={() => setAberta(a.codigo)}
        onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setAberta(a.codigo); } }}>
        <span className="tecNome">
          {sub && <span className="tecSeta" aria-hidden="true">↳</span>}<span className="tecProj">{p.codigo}</span>{a.nome}
          {aguardando(a, todas) && <span className="tagLock">aguarda pré-req.</span>}
          <SeloReuniao a={a} />
        </span>
        <span className="tecInfo">
          {a.responsavel && <span className="sub">{nome(a.responsavel)}</span>}
          <Selo valor={a.status} cores={SELO_STATUS} />
          <span className="mono">{a.percentual}%</span>
          <span className={d ? 'tecAtraso' : situacaoPrazo(a, hoje) === 'perto' ? 'tecPerto' : 'sub'}>{!abertaSt(a) ? (a.dataReal ? `concluída ${dm(a.dataReal)}` : `prevista ${dm(a.termino)}`) : d ? `${d} ${d > 1 ? 'dias úteis' : 'dia útil'} de atraso` : `prevista ${dm(a.termino)}`}</span>
        </span>
      </div>
    );
  };

  // as tarefas (subatividades) visíveis ao técnico, agrupadas pela atividade principal
  // em aberto na área Tarefas (agrupadas pela atividade); concluídas na área Tarefas concluídas (canceladas ficam de fora)
  const todasTarefas = todas.filter(a => a.pai && lancadaParaTecnico(a));
  const tarefasDoProjeto = todasTarefas.filter(abertaSt);
  const concluidas = todasTarefas.filter(a => a.status === 'Concluído')
    .sort((x, y) => (y.dataReal || y.termino || '').localeCompare(x.dataReal || x.termino || ''));
  const principalDe = (a: Atividade): Atividade | undefined => {
    let atual: Atividade | undefined = a; const vistos = new Set<string>();
    while (atual?.pai && !vistos.has(atual.codigo)) { vistos.add(atual.codigo); const pai = todas.find(x => x.codigo === atual!.pai); if (!pai) break; atual = pai; }
    return atual;
  };
  const porAtividade = new Map<string, { atividade: Atividade; tarefas: Atividade[] }>();
  for (const t of tarefasDoProjeto) {
    const pr = principalDe(t);
    if (!pr || pr.codigo === t.codigo) continue;
    const g = porAtividade.get(pr.codigo) || { atividade: pr, tarefas: [] };
    g.tarefas.push(t); porAtividade.set(pr.codigo, g);
  }
  // dentro da atividade: abertas da mais atrasada para a mais distante, concluídas no fim
  const ordemTarefas = (x: Atividade, y: Atividade) => Number(abertaSt(y)) - Number(abertaSt(x)) || (abertaSt(x) ? ordem(x, y) : (y.termino || '').localeCompare(x.termino || ''));
  const grupos = [...porAtividade.values()].map(g => {
    const tarefas = [...g.tarefas].sort(ordemTarefas);
    const abertas = tarefas.filter(abertaSt);
    return { ...g, tarefas, abertas: abertas.length, atrasadas: abertas.filter(t => atraso(t) > 0).length, maiorAtraso: Math.max(0, ...abertas.map(atraso)),
      concluidas: tarefas.filter(t => t.status === 'Concluído').length, proxima: abertas[0] };
  });
  // atividades com tarefas em aberto primeiro (a mais atrasada no topo); as já concluídas no fim
  grupos.sort((x, y) => Number(y.abertas > 0) - Number(x.abertas > 0) || y.maiorAtraso - x.maiorAtraso
    || (x.proxima?.termino || x.atividade.termino || '9999').localeCompare(y.proxima?.termino || y.atividade.termino || '9999'));
  // começa com a primeira atividade em aberto já aberta
  const [expandidas, setExpandidas] = useState<Set<string>>(() => new Set(grupos.find(g => g.abertas > 0) ? [grupos.find(g => g.abertas > 0)!.atividade.codigo] : []));
  const gruposConcluidos = (() => {
    const mapa = new Map<string, { atividade: Atividade; tarefas: Atividade[]; ultima: string }>();
    for (const t of concluidas) {
      const pr = principalDe(t);
      if (!pr || pr.codigo === t.codigo) continue;
      const g = mapa.get(pr.codigo) || { atividade: pr, tarefas: [], ultima: '' };
      g.tarefas.push(t);
      const data = t.dataReal || t.termino || '';
      if (data > g.ultima) g.ultima = data;
      mapa.set(pr.codigo, g);
    }
    return [...mapa.values()].sort((x, y) => y.ultima.localeCompare(x.ultima));
  })();
  const alternar = (c: string) => setExpandidas(s => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  return (
    <div>
      <div className="tecAreas" role="tablist" aria-label="Tarefas do projeto">
        <button type="button" role="tab" aria-selected={area === 'tarefas'} className={`tecArea ${area === 'tarefas' ? 'on' : ''}`} onClick={() => setArea('tarefas')}>
          <span className="tecAreaTit">Tarefas</span><span className="tecAreaN">{tarefasDoProjeto.length}</span>
          <span className="tecAreaSub">em aberto, por atividade</span>
        </button>
        <button type="button" role="tab" aria-selected={area === 'concluidas'} className={`tecArea ${area === 'concluidas' ? 'on' : ''}`} onClick={() => setArea('concluidas')}>
          <span className="tecAreaTit">Tarefas concluídas</span><span className="tecAreaN">{concluidas.length}</span>
          <span className="tecAreaSub">já finalizadas neste projeto</span>
        </button>
      </div>
      {area === 'concluidas' && (
        <div role="tabpanel" aria-label="Tarefas concluídas">
          {!concluidas.length && <p className="sub">Nenhuma tarefa concluída neste projeto ainda.</p>}
          {concluidas.length > 0 && (
            <div className="tecAtividades">
              {gruposConcluidos.map(g => {
                const chaveGrupo = `c|${g.atividade.codigo}`;
                const aberta = expandidas.has(chaveGrupo);
                const idTarefas = `tec-concl-${g.atividade.codigo.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
                return (
                  <section key={chaveGrupo} className={`tecAtv feita ${aberta ? 'aberta' : ''}`}>
                    <button type="button" className="tecAtvBotao" aria-expanded={aberta} aria-controls={idTarefas} onClick={() => alternar(chaveGrupo)}>
                      <span className="tecAtvSeta" aria-hidden="true">{aberta ? '▾' : '▸'}</span>
                      <span className="tecAtvTexto">
                        <span className="tecAtvNome"><span className="tecAtvCod">{g.atividade.codigo}</span>{g.atividade.nome}</span>
                        <span className="tecAtvMeta">
                          <span>{g.tarefas.length} {g.tarefas.length === 1 ? 'tarefa concluída' : 'tarefas concluídas'}</span>
                          <span>a última em {dm(g.ultima)}</span>
                        </span>
                      </span>
                    </button>
                    {aberta && (
                      <div id={idTarefas} className="tecGrupo tecPlano tecAtvTarefas tecHistorico">
                        {g.tarefas.map(t => (
                          <div key={t.codigo} role="button" tabIndex={0} className="tecLinha tecHistLinha" onClick={() => setAberta(t.codigo)}
                            onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setAberta(t.codigo); } }}>
                            <span className="tecHistTexto"><span className="tecHistNome">{t.nome}</span></span>
                            <span className="tecInfo">
                              {t.responsavel && <span className="sub">{nome(t.responsavel)}</span>}
                              <Selo valor={t.status} cores={SELO_STATUS} />
                              <span className="sub">concluída {dm(t.dataReal || t.termino)}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
      {area === 'tarefas' && !grupos.length && <p className="sub">{concluidas.length ? 'Todas as tarefas deste projeto estão concluídas. Veja em Tarefas concluídas.' : 'Este projeto ainda não tem tarefas.'}</p>}
      {area === 'tarefas' && <div className="tecAtividades" role="tabpanel" aria-label="Tarefas">
        {grupos.map(g => {
          const aberta = expandidas.has(g.atividade.codigo);
          // avanço médio das tarefas em aberto dessa atividade
          const pct = g.tarefas.length ? Math.round(g.tarefas.reduce((t, x) => t + (x.percentual || 0), 0) / g.tarefas.length) : 0;
          const idTarefas = `tec-tarefas-${g.atividade.codigo.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
          return (
            <section key={g.atividade.codigo} className={`tecAtv ${aberta ? 'aberta' : ''} ${g.abertas ? '' : 'feita'}`}>
              <button type="button" className="tecAtvBotao" aria-expanded={aberta} aria-controls={idTarefas} onClick={() => alternar(g.atividade.codigo)}>
                <span className="tecAtvSeta" aria-hidden="true">{aberta ? '▾' : '▸'}</span>
                <span className="tecAtvTexto">
                  <span className="tecAtvNome"><span className="tecAtvCod">{g.atividade.codigo}</span>{g.atividade.nome}</span>
                  <span className="tecAtvMeta">
                    {g.atividade.responsavel && <span>{nome(g.atividade.responsavel)}</span>}
                    <span>{g.tarefas.length} {g.tarefas.length === 1 ? 'tarefa em aberto' : 'tarefas em aberto'}</span>
                    {g.atrasadas > 0 && <span className="tecAtraso">{g.atrasadas} {g.atrasadas === 1 ? 'atrasada' : 'atrasadas'}</span>}
                    {!g.atrasadas && g.proxima && <span>próxima até {dm(g.proxima.termino)}</span>}
                  </span>
                </span>
                <span className="tecAtvProgresso" aria-label={`avanço médio de ${pct}%`}>
                  <span className="tecAtvBarra"><span style={{ width: `${pct}%` }} /></span>
                  <span className="mono">{pct}%</span>
                </span>
              </button>
              {aberta && (
                <div id={idTarefas} className="tecGrupo tecPlano tecAtvTarefas">
                  {g.tarefas.map(t => linha(t, false))}
                </div>
              )}
            </section>
          );
        })}
      </div>}
      {aberta && <EditarAtividade projeto={p} codigo={aberta} aoFechar={() => setAberta(null)} />}
    </div>
  );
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
