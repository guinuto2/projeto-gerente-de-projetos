import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { plural } from '../components/storage/partes';
import { Drawer } from '../components/ui/Drawer';
import { Vazio } from '../components/ui/Vazio';
import { dma } from '../lib/datas';
import { equipeVmware, filtrarEquipeVmware, type MembroVmware } from '../lib/equipeVmware';
import { iniciaisPessoa } from '../lib/pessoas';
import { usePortal } from '../state/PortalContext';
import { useProjetosVisiveis } from '../state/useProjetosVisiveis';

const emProjeto = (equipe: MembroVmware[]) => equipe.filter(m => m.projetos.length > 0).length;
const resumo = (equipe: MembroVmware[]) => `${plural(equipe.length, 'técnico', 'técnicos')} · ${emProjeto(equipe)} em projeto`;

export function EquipeVmwarePage() {
  const { dados, hoje } = usePortal();
  const { projetos } = useProjetosVisiveis();
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('');
  const [agendaId, setAgendaId] = useState<string | null>(null);
  const equipe = useMemo(() => equipeVmware(dados.tecnicos, projetos, dados.atividades, hoje),
    [dados.tecnicos, projetos, dados.atividades, hoje]);
  const filtrados = filtrarEquipeVmware(equipe, busca, situacao);
  const disponiveis = filtrados.length - emProjeto(filtrados);
  const selecionado = equipe.find(m => m.id === agendaId);

  return (
    <main className="main equipeVmware">
      <div className="portfolioTopo">
        <div>
          <h1 className="portfolioTitulo">Equipe</h1>
          <p className="portfolioApoio" aria-live="polite">
            {resumo(filtrados)} · {plural(disponiveis, 'disponível', 'disponíveis')}
          </p>
        </div>
        <div className="equipeVmwareFiltros">
          <label className="pjsBusca">
            <span className="sr-only">Buscar técnico ou projeto</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input className="ctl" type="search" data-busca="" placeholder="Buscar técnico ou projeto"
              value={busca} onChange={e => setBusca(e.target.value)} />
          </label>
          <label className="equipeVmwareFiltro">
            Situação
            <select className="ctl" value={situacao} onChange={e => setSituacao(e.target.value)}>
              <option value="">Todas</option>
              <option value="disponivel">Disponível</option>
              <option value="em-projeto">Em projeto</option>
              <option value="atraso">Com atraso</option>
            </select>
          </label>
        </div>
      </div>
      {!equipe.length ? <Vazio>Nenhum técnico ativo de VMware ou VMware e Servidores no cadastro.</Vazio>
        : !filtrados.length && <Vazio>Nenhum técnico encontrado com esses filtros.</Vazio>}
      {['VMware', 'VMware e Servidores'].map(grupo => {
        const membros = filtrados.filter(m => m.grupo === grupo);
        return membros.length > 0 && (
          <section key={grupo} className="equipeVmwareGrupo" aria-label={grupo}>
            <h2 className="h3">{grupo} <span>{resumo(membros)}</span></h2>
            <table className="equipeVmwareTabela" aria-label={`Equipe de ${grupo}`}>
              <thead>
                <tr>
                  <th scope="col">Técnico</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Projetos ativos</th>
                  <th scope="col">Carga</th>
                  <th scope="col"><span className="sr-only">Agenda</span></th>
                </tr>
              </thead>
              <tbody>
                {membros.map(m => <LinhaTecnico key={m.id} membro={m} aoAbrir={() => setAgendaId(m.id)} />)}
              </tbody>
            </table>
          </section>
        );
      })}
      {selecionado && <AgendaTecnico membro={selecionado} aoFechar={() => setAgendaId(null)} />}
    </main>
  );
}

function LinhaTecnico({ membro: m, aoAbrir }: { membro: MembroVmware; aoAbrir: () => void }) {
  const carga = m.projetos.length;
  const situacao = m.atrasadas ? plural(m.atrasadas, 'tarefa atrasada', 'tarefas atrasadas')
    : carga ? 'Em projeto' : 'Disponível';
  return (
    <tr>
      <th scope="row">
        <div className="equipeVmwareNome">
          <span className={`equipeVmwareAvatar${carga ? ' ocupado' : ''}`} aria-hidden="true">{iniciaisPessoa(m.nome)}</span>
          {m.nome}
        </div>
      </th>
      <td>
        <span className={`equipeVmwareStatus ${m.atrasadas ? 'atraso' : carga ? 'ocupado' : 'livre'}`}>{situacao}</span>
      </td>
      <td>
        <div className="equipeVmwareProjetos">
          {carga ? m.projetos.map(p => (
            <Link key={p.codigo} to={`/projeto/${encodeURIComponent(p.codigo)}`} title={p.nome}
              aria-label={`${p.codigo} · ${p.nome}`}>{p.codigo}</Link>
          )) : '—'}
        </div>
      </td>
      <td>
        <div className="equipeVmwareCarga" title={plural(carga, 'projeto ativo', 'projetos ativos')}>
          <span className="sr-only">Carga em projetos ativos</span>
          <span aria-hidden="true">{[1, 2, 3, 4].map(n => <i key={n} className={n <= carga ? 'cheio' : ''} />)}</span>
          <b>{carga}</b>
        </div>
      </td>
      <td>
        {carga > 0 && <button type="button" className="linkBtn" aria-haspopup="dialog" onClick={aoAbrir}>
          Ver agenda<span className="sr-only"> de {m.nome}</span>
        </button>}
      </td>
    </tr>
  );
}

function AgendaTecnico({ membro, aoFechar }: { membro: MembroVmware; aoFechar: () => void }) {
  return (
    <Drawer aberto somenteLeitura titulo={`Agenda de ${membro.nome}`} subtitulo="Tarefas em aberto"
      salvando={false} aoFechar={aoFechar} aoSalvar={aoFechar}>
      {!membro.agenda.length && <Vazio>Nenhuma tarefa em aberto atribuída a este técnico.</Vazio>}
      {membro.agenda.map(({ projeto, atividade, atrasada }) => (
        <Link key={`${projeto.codigo}/${atividade.codigo}`} className="equipeVmwareTarefa"
          to={`/projeto/${encodeURIComponent(projeto.codigo)}/cronograma?atividade=${encodeURIComponent(atividade.codigo)}`}>
          <span className="sub">{projeto.codigo} · {atividade.codigo}</span>
          <strong>{atividade.nome}</strong>
          <span className={atrasada ? 'atraso' : 'sub'}>
            {atividade.status} · {atrasada ? 'Atrasada desde ' : atividade.termino ? 'Até ' : 'Sem prazo'}
            {atividade.termino && dma(atividade.termino)}
          </span>
        </Link>
      ))}
    </Drawer>
  );
}
