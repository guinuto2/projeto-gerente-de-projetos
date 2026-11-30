import type { Atividade } from '../types/models';
import { atividadesDaExecucao } from './cronogramaExecucao';
import { somarDiasCorridos } from './datas';

/**
 * Visão da execução do portfólio (página Cronogramas do PMO): uma faixa por projeto, o que começa e termina
 * nas próximas semanas, o que pede atenção e quem executa. Funções puras, sem tela.
 * As contagens usam as tarefas "de ponta" (itens sem subtarefas), para não contar a atividade e as subtarefas dela.
 */

export const aberta = (a: Pick<Atividade, 'status'>): boolean => a.status !== 'Concluído' && a.status !== 'Cancelado';

/** Itens da Execução com datas, sem canceladas. A visão geral mantém só as principais; a pessoal pode incluir subatividades. */
export function itensDaExecucao(atividades: Atividade[], incluirSubatividades = false): Atividade[] {
  return atividadesDaExecucao(atividades).filter(a => (incluirSubatividades || !a.pai) && a.status !== 'Cancelado' && a.inicio && a.termino);
}

/** tarefas de ponta: os itens que não têm subtarefas */
export function tarefasDePonta(itens: Atividade[]): Atividade[] {
  const comFilhos = new Set(itens.filter(a => a.pai).map(a => a.pai));
  return itens.filter(a => !comFilhos.has(a.codigo));
}

/** segunda-feira da semana da data (AAAA-MM-DD), sem depender do fuso */
export function segundaDaSemana(data: string): string {
  const dia = new Date(`${data}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return somarDiasCorridos(data, dia === 0 ? -6 : 1 - dia);
}

/** quem executa: Systech, cliente ou terceiros (fabricante, parceiro), pela coluna Equipe */
export function quemExecutaItem(equipe: string): { systech: boolean; outros: boolean } {
  const e = (equipe || '').trim();
  if (!e) return { systech: true, outros: false };
  const systech = /systech/i.test(e);
  const resto = e.replace(/systech/ig, '').replace(/[\s/,·;&+-]+|\be\b/gi, '');
  return { systech, outros: resto.length > 0 };
}

export interface JanelaExecucao {
  inicio: string;
  termino: string;
  total: number;
  concluidas: number;
  /** tarefas com término até hoje (inclusive): o que já deveria estar pronto */
  previstasAteHoje: number;
  iniciada: boolean;
  terminada: boolean;
  marcos: { data: string; nome: string; codigo: string }[];
}

/** a janela de execução de um projeto: período, tarefas concluídas, previstas até hoje e marcos */
export function janelaExecucao(atividades: Atividade[], hoje: string, incluirSubatividades = false): JanelaExecucao | null {
  const itens = itensDaExecucao(atividades, incluirSubatividades);
  if (!itens.length) return null;
  const ponta = tarefasDePonta(itens);
  const inicio = itens.map(a => a.inicio).sort()[0];
  const termino = itens.map(a => a.termino).sort().reverse()[0];
  return {
    inicio, termino,
    total: ponta.length,
    concluidas: ponta.filter(a => a.status === 'Concluído').length,
    previstasAteHoje: ponta.filter(a => a.termino <= hoje).length,
    iniciada: inicio <= hoje,
    terminada: ponta.every(a => !aberta(a)),
    marcos: itens.filter(a => a.marco).map(a => ({ data: a.termino, nome: a.nome, codigo: a.codigo })).sort((x, y) => x.data.localeCompare(y.data)),
  };
}

export interface EventoSemana {
  tipo: 'termina' | 'comeca';
  data: string;
  /** até quando vai (para o que começa) */
  ate: string;
  projeto: string;
  atividade: Atividade;
}

/**
 * O que começa e o que termina nas próximas `semanas` semanas (a partir da segunda-feira desta semana),
 * de todos os projetos, agrupado por semana. Só tarefas abertas; o que começa e termina na janela aparece uma vez, como "começa".
 */
export function eventosDasSemanas(projetos: { codigo: string; atividades: Atividade[] }[], hoje: string, semanas = 2, incluirSubatividades = false): { segunda: string; sexta: string; eventos: EventoSemana[] }[] {
  const segunda = segundaDaSemana(hoje);
  const limite = somarDiasCorridos(segunda, 7 * semanas - 1);
  const eventos: EventoSemana[] = [];
  for (const p of projetos) {
    for (const a of tarefasDePonta(itensDaExecucao(p.atividades, incluirSubatividades)).filter(aberta)) {
      if (a.inicio >= hoje && a.inicio <= limite) eventos.push({ tipo: 'comeca', data: a.inicio, ate: a.termino, projeto: p.codigo, atividade: a });
      else if (a.inicio < hoje && a.termino >= hoje && a.termino <= limite) eventos.push({ tipo: 'termina', data: a.termino, ate: a.termino, projeto: p.codigo, atividade: a });
    }
  }
  eventos.sort((x, y) => x.data.localeCompare(y.data) || (x.tipo === 'termina' ? -1 : 1) - (y.tipo === 'termina' ? -1 : 1) || x.atividade.codigo.localeCompare(y.atividade.codigo, 'pt-BR', { numeric: true }));
  return Array.from({ length: semanas }, (_, i) => {
    const ini = somarDiasCorridos(segunda, 7 * i);
    const fim = somarDiasCorridos(ini, 6);
    return { segunda: ini, sexta: somarDiasCorridos(ini, 4), eventos: eventos.filter(e => e.data >= ini && e.data <= fim) };
  });
}

export interface PontoDeAtencao {
  tipo: 'atrasadas' | 'terminamHoje' | 'cliente' | 'semResponsavel' | 'semHoras';
  grave: boolean;
  itens: { projeto: string; atividade: Atividade }[];
}

/** o que pede atenção na execução: atrasadas, terminando hoje sem estar prontas, dependentes de terceiros, sem técnico, sem horas */
export function pontosDeAtencao(projetos: { codigo: string; atividades: Atividade[] }[], hoje: string, semanas = 2, incluirSubatividades = false): PontoDeAtencao[] {
  const limite = somarDiasCorridos(segundaDaSemana(hoje), 7 * semanas - 1);
  const abertas = projetos.flatMap(p => tarefasDePonta(itensDaExecucao(p.atividades, incluirSubatividades)).filter(aberta).map(atividade => ({ projeto: p.codigo, atividade })));
  const pontos: PontoDeAtencao[] = [
    { tipo: 'atrasadas', grave: true, itens: abertas.filter(x => x.atividade.termino < hoje) },
    { tipo: 'terminamHoje', grave: true, itens: abertas.filter(x => x.atividade.termino === hoje && (x.atividade.percentual || 0) < 100) },
    { tipo: 'cliente', grave: false, itens: abertas.filter(x => x.atividade.inicio <= limite && x.atividade.termino >= hoje && !quemExecutaItem(x.atividade.equipe).systech) },
    { tipo: 'semResponsavel', grave: false, itens: abertas.filter(x => !(x.atividade.responsavel || '').trim()) },
    { tipo: 'semHoras', grave: false, itens: abertas.filter(x => !x.atividade.horasPlanejadas) },
  ];
  return pontos.filter(p => p.itens.length > 0);
}

/** quantas tarefas abertas cada semana tem, separando Systech e cliente/terceiros (uma tarefa conjunta conta nos dois) */
export function quemExecutaPorSemana(projetos: { codigo: string; atividades: Atividade[] }[], hoje: string, semanas = 5, incluirSubatividades = false): { segunda: string; systech: number; outros: number }[] {
  const abertas = projetos.flatMap(p => tarefasDePonta(itensDaExecucao(p.atividades, incluirSubatividades)).filter(aberta));
  const primeira = segundaDaSemana(hoje);
  return Array.from({ length: semanas }, (_, i) => {
    const segunda = somarDiasCorridos(primeira, 7 * i);
    const sexta = somarDiasCorridos(segunda, 4);
    const ativas = abertas.filter(a => a.inicio <= sexta && a.termino >= segunda);
    return {
      segunda,
      systech: ativas.filter(a => quemExecutaItem(a.equipe).systech).length,
      outros: ativas.filter(a => quemExecutaItem(a.equipe).outros).length,
    };
  });
}

/** posição (0–100%) de uma data no período [inicio, inicio + dias), limitada às bordas */
export function posicao(data: string, inicio: string, dias: number): number {
  const ms = Date.parse(`${data}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`);
  return Math.min(100, Math.max(0, (ms / 86400000 / dias) * 100));
}

/**
 * Atividades da Execução que caem no período [inicio, fim] (inclusive): as que começam, terminam ou atravessam o período.
 * Sem as canceladas. Em ordem de início (empate: código); as subatividades logo abaixo da atividade principal.
 */
export function atividadesNoPeriodo(atividades: Atividade[], inicio: string, fim: string, incluirSubatividades = false): Atividade[] {
  const noPeriodo = itensDaExecucao(atividades, incluirSubatividades).filter(a => a.inicio <= fim && a.termino >= inicio);
  const ordem = (x: Atividade, y: Atividade) => x.inicio.localeCompare(y.inicio) || x.codigo.localeCompare(y.codigo, 'pt-BR', { numeric: true });
  const codigos = new Set(noPeriodo.map(a => a.codigo));
  // principais: as sem pai, ou cujo pai não está no período
  const principais = noPeriodo.filter(a => !a.pai || !codigos.has(a.pai)).sort(ordem);
  return principais.flatMap(a => [a, ...noPeriodo.filter(s => s.pai === a.codigo).sort(ordem)]);
}

/** atividades da Execução ainda abertas que deveriam ter terminado antes do período mostrado (o aviso na faixa do projeto) */
export function atrasadasAntesDoPeriodo(atividades: Atividade[], inicio: string, incluirSubatividades = false): Atividade[] {
  return itensDaExecucao(atividades, incluirSubatividades)
    .filter(a => aberta(a) && a.termino < inicio)
    .sort((x, y) => x.termino.localeCompare(y.termino) || x.codigo.localeCompare(y.codigo, 'pt-BR', { numeric: true }));
}
