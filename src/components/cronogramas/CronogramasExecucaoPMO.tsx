import { ehTecnicoImplementacao } from '../../lib/permissoes';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Atividade, Projeto } from '../../types/models';
import { usePortal } from '../../state/PortalContext';
import { useProjetosVisiveis } from '../../state/useProjetosVisiveis';
import { usePapel } from '../../state/PapelContext';
import { lancadaParaTecnico } from '../../lib/dependencias';
import { desvio } from '../../lib/calculos';
import { dm, somarDiasCorridos } from '../../lib/datas';
import {
  aberta, atividadesNoPeriodo, atrasadasAntesDoPeriodo, eventosDasSemanas, janelaExecucao, pontosDeAtencao, posicao, quemExecutaItem, quemExecutaPorSemana, segundaDaSemana,
  type PontoDeAtencao,
} from '../../lib/execucaoPortfolio';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const diaMes = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1] || ''}`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const SEMANAS_FAIXA = 8;
const quemTexto = (equipe: string) => {
  const q = quemExecutaItem(equipe);
  return q.systech && q.outros ? `Systech e ${equipe.replace(/systech/ig, '').replace(/^[\s/e,·-]+|[\s/,·-]+$/gi, '').trim()}` : q.systech ? 'Systech' : `${equipe} (cliente ou terceiro)`;
};

/**
 * Cronograma de execução dos projetos visíveis de cada perfil, sem repetir o Gantt de cada projeto
 * (que continua no próprio projeto). Uma faixa por projeto, o que começa e termina, o que pede atenção e quem executa.
 */
export function CronogramasExecucaoPMO() {
  const { dados, hoje } = usePortal();
  const { projetos, identidade } = useProjetosVisiveis();
  const { papel } = usePapel();
  const ehTecnico = ehTecnicoImplementacao(papel);
  // O Técnico mantém a aba Tarefas; os demais podem abrir o cronograma e o painel da atividade.
  const linkCronograma = (cod: string) => `/projeto/${encodeURIComponent(cod)}/${ehTecnico ? 'tarefas' : 'cronograma?fase=execucao'}`;
  const linkAtividade = (cod: string, atividade: string) => ehTecnico ? linkCronograma(cod) : `${linkCronograma(cod)}&atividade=${encodeURIComponent(atividade)}`;
  const tituloAtividade = (cod: string, a: Atividade) => ehTecnico ? `Abrir tarefas do projeto ${cod}` : `Abrir ${a.codigo} · ${a.nome} no projeto ${cod}`;
  const [codigo, setCodigo] = useState('');

  const emExecucao = useMemo(() => projetos
    .filter(p => p.situacaoCadastro === 'Ativo')
    .map(p => {
      const todas = dados.atividades[p.codigo] || [];
      // A equipe da atividade identifica empresas; o responsável identifica a pessoa.
      // No piloto, a identidade não tem e-mail: recupera-o da equipe do projeto pelo nome.
      const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
      const email = norm(identidade.email || '') || (identidade.nome ? norm(p.equipe.find(m => norm(m.nome) === norm(identidade.nome))?.email || '') : '');
      const atividades = ehTecnico ? todas.filter(a => !!email && norm(a.responsavel || '') === email && lancadaParaTecnico(a)) : todas;
      return { p, atividades, janela: janelaExecucao(atividades, hoje, ehTecnico) };
    })
    .filter((x): x is { p: Projeto; atividades: Atividade[]; janela: NonNullable<ReturnType<typeof janelaExecucao>> } => !!x.janela && !x.janela.terminada)
    .sort((a, b) => a.janela.inicio.localeCompare(b.janela.inicio)), [projetos, dados, hoje, ehTecnico, identidade.email, identidade.nome]);
  const visiveis = codigo ? emExecucao.filter(x => x.p.codigo === codigo) : emExecucao;
  const fontes = visiveis.map(x => ({ codigo: x.p.codigo, atividades: x.atividades }));

  const inicioFaixa = segundaDaSemana(hoje);
  const diasFaixa = SEMANAS_FAIXA * 7;
  const semanasFaixa = Array.from({ length: SEMANAS_FAIXA }, (_, i) => somarDiasCorridos(inicioFaixa, 7 * i));
  const posHoje = posicao(hoje, inicioFaixa, diasFaixa);
  const fimFaixa = somarDiasCorridos(inicioFaixa, diasFaixa - 1);
  const semanas = eventosDasSemanas(fontes, hoje, 2, ehTecnico);
  const atencao = pontosDeAtencao(fontes, hoje, 2, ehTecnico);
  const quem = quemExecutaPorSemana(fontes, hoje, 5, ehTecnico);
  const maxQuem = Math.max(1, ...quem.map(s => s.systech + s.outros));
  const hojeExtenso = new Date(`${hoje}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <main className="main cronExec">
      <div className="portfolioTopo">
        <div>
          <h1 className="portfolioTitulo">Cronogramas de execução</h1>
          <p className="portfolioApoio">Hoje é {hojeExtenso}.</p>
        </div>
        <label className="ceFiltro">
          Projetos
          <select className="ctl" value={codigo} onChange={e => setCodigo(e.target.value)}>
            <option value="">Todos em execução ({emExecucao.length})</option>
            {emExecucao.map(x => <option key={x.p.codigo} value={x.p.codigo}>{x.p.codigo}</option>)}
          </select>
        </label>
      </div>

      {!emExecucao.length && (
        <section className="card ceVazio" aria-labelledby="ce-vazio-titulo">
          <div className="ceVazioIcone" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 10h18M9 15h6" />
            </svg>
          </div>
          <h2 id="ce-vazio-titulo">Nenhum cronograma disponível</h2>
          <p>{ehTecnico ? 'Nenhuma atividade de execução em aberto atribuída a você.' : 'Nenhum projeto ativo com atividades de execução em aberto.'}</p>
        </section>
      )}

      {emExecucao.length > 0 && <>
        {/* 1. uma faixa por projeto */}
        <section className="card ceJanelas" aria-labelledby="ce-janelas">
          <div className="ceTopo">
            <h2 id="ce-janelas" className="h3">Janelas de execução, próximas oito semanas</h2>
            <div className="ceLegenda">
              <span><i className="ceLegFeito" aria-hidden="true" />Concluído</span>
              <span><i className="ceLegAndamento" aria-hidden="true" />Em execução</span>
              <span><i className="ceLegFazer" aria-hidden="true" />A fazer</span>
              <span><i className="ceLegAtrasada" aria-hidden="true" />Atrasada</span>
              <span><i className="ceLegMarco" aria-hidden="true" />Marco</span>
              <span><i className="ceLegHoje" aria-hidden="true" />Hoje</span>
            </div>
          </div>
          <div className="ceRolagem">
            <div className="ceGrade">
              <div className="ceLinha ceCab">
                <span className="ceCelProjeto">Projeto</span>
                <span className="ceSemanas">{semanasFaixa.map(s => <span key={s}>{diaMes(s)}</span>)}</span>
                <span className="ceCelSituacao">Situação</span>
              </div>
              {visiveis.map(({ p, atividades, janela: j }) => {
                const ini = posicao(j.inicio, inicioFaixa, diasFaixa);
                const fim = posicao(somarDiasCorridos(j.termino, 1), inicioFaixa, diasFaixa);
                // parte concluída: proporção das tarefas concluídas sobre o período inteiro da execução
                const totalDias = (Date.parse(j.termino) - Date.parse(j.inicio)) / 86400000 + 1;
                const fimFeito = posicao(somarDiasCorridos(j.inicio, Math.round(totalDias * (j.total ? j.concluidas / j.total : 0))), inicioFaixa, diasFaixa);
                const d = desvio(p);
                const marcos = j.marcos.filter(m => m.data >= inicioFaixa && m.data < somarDiasCorridos(inicioFaixa, diasFaixa));
                let ultimoRotulo = -100;
                return (
                  <div key={p.codigo} className="ceBloco">
                  <Link className="ceLinha ceProjeto" to={linkCronograma(p.codigo)} title={ehTecnico ? `Abrir tarefas do projeto ${p.codigo}` : `Abrir o cronograma completo do ${p.codigo}`}>
                    <span className="ceCelProjeto">
                      <span className="ceCod">{p.codigo}</span>
                      <span className="ceNome">{p.nome}</span>
                      <span className="ceMeta">Execução de {dm(j.inicio)} a {dm(j.termino)}</span>
                    </span>
                    <span className="ceTrilho">
                      <span className="ceBarra" style={{ left: `${ini}%`, width: `${Math.max(0, fim - ini)}%` }} />
                      {fimFeito > ini && <span className="ceBarra feito" style={{ left: `${ini}%`, width: `${fimFeito - ini}%` }} />}
                      {j.inicio > hoje && <span className="ceNota" style={{ left: `${ini}%` }}>começa em {dm(j.inicio)}</span>}
                      {marcos.map(m => {
                        const x = posicao(m.data, inicioFaixa, diasFaixa);
                        const mostrarRotulo = x - ultimoRotulo >= 6;
                        if (mostrarRotulo) ultimoRotulo = x;
                        return (
                          <span key={m.codigo}>
                            <span className="ceMarco" style={{ left: `${x}%` }} title={`${dm(m.data)}: ${m.nome}`} />
                            {mostrarRotulo && <span className="ceMarcoData" style={{ left: `${x}%` }}>{dm(m.data)}</span>}
                          </span>
                        );
                      })}
                      <span className="ceHoje" style={{ left: `${posHoje}%` }} aria-hidden="true" />
                    </span>
                    <span className="ceCelSituacao">
                      {j.iniciada ? <>
                        <b>{j.concluidas} de {plural(j.total, 'atividade', 'atividades')}</b>
                        <span>{plural(j.previstasAteHoje, 'prevista', 'previstas')} até hoje</span>
                        {!ehTecnico && <span className={d > 0 ? 'ceAtraso' : 'ceOk'}>{d > 0 ? `+${plural(d, 'dia útil', 'dias úteis')}` : d < 0 ? `${plural(-d, 'dia útil', 'dias úteis')} adiantado` : 'no prazo'}</span>}
                      </> : <>
                        <b>Não iniciada</b>
                        <span>começa em {dm(j.inicio)}</span>
                      </>}
                    </span>
                  </Link>
                  {/* todas as atividades da execução que caem nas oito semanas */}
                  {/* aviso: atividades atrasadas que ficaram antes das oito semanas (não aparecem nas linhas abaixo) */}
                  {(() => {
                    const atrasadas = atrasadasAntesDoPeriodo(atividades, inicioFaixa, ehTecnico);
                    if (!atrasadas.length) return null;
                    return (
                      <div className="ceAvisoAtraso" role="note">
                        <b>{plural(atrasadas.length, 'atividade atrasada', 'atividades atrasadas')} antes deste período</b>
                        <ul>
                          {atrasadas.map(a => (
                            <li key={a.codigo}>
                              <Link to={linkAtividade(p.codigo, a.codigo)} title={tituloAtividade(p.codigo, a)}>{a.codigo} · {a.nome}</Link>
                              <span> deveria terminar em {dm(a.termino)}{a.percentual ? `, ${a.percentual}% feito` : ''}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })()}
                  {atividadesNoPeriodo(atividades, inicioFaixa, fimFaixa, ehTecnico).map(a => {
                    const x0 = posicao(a.inicio, inicioFaixa, diasFaixa);
                    const x1 = posicao(somarDiasCorridos(a.termino, 1), inicioFaixa, diasFaixa);
                    const atrasada = aberta(a) && a.termino < hoje;
                    const pct = a.status === 'Concluído' ? 100 : Math.max(0, Math.min(100, a.percentual || 0));
                    const situacao = a.status === 'Concluído' ? 'Concluída' : atrasada ? `Atrasada, ${pct}%` : a.status === 'Planejado' ? 'Planejada' : `${a.status}, ${pct}%`;
                    return (
                      <Link key={a.codigo} className={`ceLinha ceAtv ${a.pai ? 'sub' : ''}`} to={linkAtividade(p.codigo, a.codigo)} title={tituloAtividade(p.codigo, a)}>
                        <span className="ceCelProjeto ceAtvNome"><span className="ceAtvCod">{a.codigo}</span><span className="ceAtvTxt">{a.nome}</span></span>
                        <span className="ceTrilho ceTrilhoAtv">
                          <span className={`ceBarraAtv ${atrasada ? 'atrasada' : ''} ${a.status === 'Concluído' ? 'concluida' : a.status === 'Em andamento' && !atrasada ? 'emAndamento' : ''}`} style={{ left: `${x0}%`, width: `${Math.max(0.6, x1 - x0)}%` }}>
                            {pct > 0 && <span className="ceBarraFeita" style={{ width: `${pct}%` }} />}
                          </span>
                          {a.marco && <span className="ceMarco ceMarcoAtv" style={{ left: `${posicao(a.termino, inicioFaixa, diasFaixa)}%` }} />}
                          <span className="ceHoje" style={{ left: `${posHoje}%` }} aria-hidden="true" />
                        </span>
                        <span className="ceCelSituacao ceAtvSit">
                          <span className={atrasada ? 'ceAtraso' : a.status === 'Concluído' ? 'ceOk' : ''}>{situacao}</span>
                          <span>{a.inicio === a.termino ? dm(a.inicio) : `${dm(a.inicio)} a ${dm(a.termino)}`}</span>
                        </span>
                      </Link>
                    );
                  })}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="ceColunas">
          {/* 2. o que começa e termina */}
          <section className="card ceSemanasCard" aria-labelledby="ce-semanas">
            <h2 id="ce-semanas" className="h3 ceTitulo">O que começa e o que termina nas próximas duas semanas</h2>
            {semanas.every(s => !s.eventos.length) && <p className="sub ceNada">Nada começa ou termina nas próximas duas semanas.</p>}
            {semanas.filter(s => s.eventos.length).map(s => (
              <div key={s.segunda}>
                <h3 className="ceSemanaTit">Semana de {dm(s.segunda)} a {dm(s.sexta)}</h3>
                <ul className="ceEventos">
                  {s.eventos.map(e => (
                    <li key={`${e.projeto}|${e.atividade.codigo}`}>
                      <Link to={linkAtividade(e.projeto, e.atividade.codigo)} className="ceEvento" title={tituloAtividade(e.projeto, e.atividade)}>
                        <span className="ceQuando">
                          <b className={e.tipo === 'termina' && e.data === hoje ? 'ceAtraso' : ''}>{e.tipo === 'termina' ? (e.data === hoje ? 'termina hoje' : 'termina') : (e.data === hoje ? 'começa hoje' : 'começa')}</b>
                          <span>{dm(e.data)}</span>
                        </span>
                        <span className="ceOque">
                          {e.atividade.codigo} · {e.atividade.nome}
                          <span>{e.projeto} · executa: {quemTexto(e.atividade.equipe)}</span>
                        </span>
                        <span className="ceFim">{e.tipo === 'termina' ? <b>{e.atividade.percentual || 0}% feito</b> : `até ${dm(e.ate)}`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <div className="ceLado">
            {/* 3. pede atenção */}
            <section className="card ceAtencaoCard" aria-labelledby="ce-atencao">
              <h2 id="ce-atencao" className="h3">Pede atenção</h2>
              {!atencao.length && <p className="sub">Nada pendente na execução.</p>}
              <ul className="ceAtencao">{atencao.map(a => <li key={a.tipo}><TextoAtencao ponto={a} varios={fontes.length > 1} /></li>)}</ul>
            </section>

            {/* 4. quem executa */}
            <section className="card ceQuemCard" aria-labelledby="ce-quem">
              <h2 id="ce-quem" className="h3">Quem executa, por semana</h2>
              <div className="ceLegenda">
                <span><i className="ceLegSystech" aria-hidden="true" />Systech</span>
                <span><i className="ceLegOutros" aria-hidden="true" />Cliente ou terceiros</span>
              </div>
              <div className="ceQuem">
                {quem.map(s => (
                  <div key={s.segunda} className="ceQuemLinha" title={`Systech: ${s.systech} · cliente ou terceiros: ${s.outros}`}>
                    <span className="ceQuemSem">{diaMes(s.segunda)}</span>
                    <span className="ceQuemBarra">
                      {s.systech > 0 && <i className="sys" style={{ width: `${(s.systech / maxQuem) * 100}%` }} />}
                      {s.outros > 0 && <i className="out" style={{ width: `${(s.outros / maxQuem) * 100}%` }} />}
                    </span>
                    <span className="ceQuemN">{s.systech + s.outros}</span>
                  </div>
                ))}
              </div>
              <p className="sub ceRodape">Atividades abertas em cada semana; uma atividade feita em conjunto conta nos dois lados.</p>
            </section>
          </div>
        </div>
      </>}
    </main>
  );
}

/** frase de cada ponto de atenção (singular/plural e os códigos das tarefas) */
function TextoAtencao({ ponto, varios }: { ponto: PontoDeAtencao; varios: boolean }) {
  const n = ponto.itens.length;
  const codigos = (lim = 4) => {
    const l = ponto.itens.map(x => (varios ? `${x.atividade.codigo} (${x.projeto})` : x.atividade.codigo));
    return l.length > lim ? `${l.slice(0, lim).join(', ')} e mais ${l.length - lim}` : l.join(', ').replace(/, ([^,]*)$/, ' e $1');
  };
  const projetosDe = Array.from(new Set(ponto.itens.map(x => x.projeto))).join(', ');
  const ultimo = (lista: Atividade[]) => lista.map(a => a.termino).sort().reverse()[0];
  switch (ponto.tipo) {
    case 'atrasadas':
      return <><b className="ceAtraso">{plural(n, 'atividade atrasada', 'atividades atrasadas')}</b><span>{codigos()}: atualizar o status ou reprogramar</span></>;
    case 'terminamHoje': {
      const pcts = Array.from(new Set(ponto.itens.map(x => x.atividade.percentual || 0)));
      return <><b className="ceAtraso">{plural(n, 'atividade termina', 'atividades terminam')} hoje {pcts.length === 1 ? `com ${pcts[0]}% feito` : 'sem estar pronta' + (n === 1 ? '' : 's')}</b><span>{codigos()}: atualizar o status ou reprogramar</span></>;
    }
    case 'cliente':
      return <><b>{plural(n, 'atividade depende', 'atividades dependem')} do cliente ou de terceiros</b><span>{codigos()} até {dm(ultimo(ponto.itens.map(x => x.atividade)))}</span></>;
    case 'semResponsavel':
      return <><b>{plural(n, 'atividade', 'atividades')} sem técnico responsável</b><span>Em {projetosDe}</span></>;
    default:
      return <><b>{plural(n, 'atividade', 'atividades')} sem horas planejadas</b><span>Em {projetosDe}</span></>;
  }
}
