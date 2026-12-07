import { ehTecnicoImplementacao } from '../../../lib/permissoes';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Fase, Projeto } from '../../../types/models';
import { usePortal } from '../../../state/PortalContext';
import { usePapel } from '../../../state/PapelContext';
import { macro } from '../../../lib/calculos';
import { dm } from '../../../lib/datas';
import { Chips } from '../../ui/Chips';
import { Vazio } from '../../ui/Vazio';
import { Gantt } from './Gantt';
import { lancadaParaTecnico } from '../../../lib/dependencias';
import { LancarTarefas } from './LancarTarefas';
import { TEMA } from '../../../lib/tema';
import { EditarAtividade } from '../editores/EditarAtividade';

interface Props { projeto: Projeto; faseSel: Fase | null; limparFase: () => void }

export function AbaCronograma({ projeto, faseSel, limparFase }: Props) {
  const aberto = projeto.situacaoCadastro !== 'Encerrado';
  const { dados, hoje, fonte } = usePortal();
  const { pode, papel } = usePapel();
  const [equipe, setEquipe] = useState('Todas');
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  /** nova subatividade aberta a partir do painel da atividade principal */
  const [subDe, setSubDe] = useState<string | undefined>(undefined);
  /** código da atividade em edição, ou 'nova' */
  const [editando, setEditando] = useState<string | null>(null);
  // o técnico não vê as tarefas que o PMO ainda não lançou
  const atividades = (dados.atividades[projeto.codigo] || []).filter(a => (!ehTecnicoImplementacao(papel) && papel !== 'Cliente') || lancadaParaTecnico(a));
  // ?atividade=CÓDIGO no endereço (vindo da página Cronogramas): abre o painel dessa atividade
  const [busca, setBusca] = useSearchParams();
  const atividadeDoEndereco = busca.get('atividade');
  useEffect(() => {
    if (!atividadeDoEndereco) return;
    const alvo = atividades.find(a => a.codigo === atividadeDoEndereco);
    if (!alvo) return;
    if (alvo.pai) setAbertos(s => ({ ...s, [alvo.pai]: true }));   // subatividade: mostra a principal aberta
    setSubDe(undefined);
    setEditando(alvo.codigo);
  }, [atividadeDoEndereco, projeto.codigo]); // eslint-disable-line react-hooks/exhaustive-deps
  // ao fechar o painel, a atividade sai do endereço (recarregar não reabre o painel)
  const fecharPainel = () => {
    setEditando(null); setSubDe(undefined);
    if (atividadeDoEndereco) { const b = new URLSearchParams(busca); b.delete('atividade'); setBusca(b, { replace: true }); }
  };
  const editor = editando && (
    <EditarAtividade key={editando + (subDe || '')} projeto={projeto} codigo={editando === 'nova' ? undefined : editando} faseInicial={faseSel}
      paiInicial={editando === 'nova' ? subDe : undefined}
      aoFechar={fecharPainel}
      aoCriarSubatividade={pai => setAbertos(s => ({ ...s, [pai]: true }))}
      aoNovaSubatividade={pai => { setSubDe(pai); setEditando('nova'); }} />
  );
  if (!atividades.length) return (
    <>
      <Vazio>Nenhuma atividade no cronograma ainda.{(aberto && pode('gerenciarAtividades')) && <><br /><br /><button type="button" className="btn pri" onClick={() => setEditando('nova')}>+ Nova atividade</button></>}</Vazio>
      {editor}
    </>
  );
  if (!atividades.some(a => a.inicio && a.termino)) return (
    <>
      <Vazio>As atividades ainda não têm datas. Abra cada uma para informar início e término.<br /><br />
        {(aberto && pode('gerenciarAtividades')) && <button type="button" className="btn pri" onClick={() => setEditando('nova')}>+ Nova atividade</button>}</Vazio>
      <ul className="ul">{atividades.map(a => <li key={a.codigo}><button type="button" className="btn pq" onClick={() => setEditando(a.codigo)}>{a.codigo} · {a.nome}</button></li>)}</ul>
      {editor}
    </>
  );
  const equipes = ['Todas', ...Array.from(new Set(macro(dados, projeto.codigo).map(a => a.equipe)))];
  const legenda: [string, string, number][] = [['Concluído', TEMA.concluido, 8], ['Em curso', TEMA.emCurso, 8], ['Atrasado', TEMA.atrasado, 8], ['Baseline', TEMA.baseline, 3]];
  return (
    <>
      {(aberto && pode('gerenciarAtividades')) && <LancarTarefas projeto={projeto} fase={faseSel ?? undefined} />}
      {faseSel && (
        <div className="msg info linha" style={{ marginBottom: 12 }}>
          <span>Mostrando só a fase {faseSel}.</span>
          <button type="button" className="btn pq" onClick={limparFase}>Mostrar todas</button>
        </div>
      )}
      <div className="linha" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {(aberto && pode('gerenciarAtividades')) && <button type="button" className="btn pri pq" onClick={() => setEditando('nova')}>+ Nova atividade</button>}
          <Chips rotulo="Filtrar por equipe" opcoes={equipes} valor={equipe} aoMudar={setEquipe} formatar={e => (e === 'Todas' ? 'Todas as equipes' : e)} />
        </div>
        <div className="legenda">
          {legenda.map(([t, c, h]) => <span key={t}><i className="pt" style={{ background: c, width: 18, height: h }} />{t}</span>)}
          <span><i style={{ width: 2, height: 14, background: TEMA.vinho, display: 'inline-block' }} />Hoje ({dm(hoje)})</span>
        </div>
      </div>
      <Gantt projeto={projeto} atividades={atividades} abertos={abertos} aoAlternar={setAbertos} aoAbrir={c => setEditando(c)}
        filtro={a => (equipe === 'Todas' || a.equipe === equipe) && (!faseSel || a.fase === faseSel)} />
      <p className="sub" style={{ marginTop: 10 }}>
        Clique numa atividade para ver os detalhes{pode('atualizarAtividade') ? ' e liberar a edição' : ''}. As alterações {fonte.modo === 'piloto' ? 'ficam neste navegador (modo piloto)' : 'são gravadas na lista Portal Atividades'}.
      </p>
      {editor}
    </>
  );
}
