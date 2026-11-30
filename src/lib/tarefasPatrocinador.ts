/** Leitura das atividades do patrocinador: agrupa, ordena e filtra sem alterar os registros. */
import type { Atividade, Fase } from '../types/models';
import { FASES, porCodigo } from './constantes';

export type FiltroTarefasPatrocinador = 'Todas' | 'Em andamento' | 'Planejadas' | 'Concluídas' | 'Atrasadas';
export const FILTROS_TAREFAS_PATROCINADOR: FiltroTarefasPatrocinador[] =
  ['Todas', 'Em andamento', 'Planejadas', 'Concluídas', 'Atrasadas'];

/** Grupos de cores da tabela de tarefas. */
export const COLUNAS_KANBAN_TAREFAS_PATROCINADOR = [
  { id: 'atrasada', titulo: 'Atrasadas' },
  { id: 'andamento', titulo: 'Em andamento' },
  { id: 'concluida', titulo: 'Concluídas' },
  { id: 'neutra', titulo: 'A fazer / Sem prazo / Canceladas' },
] as const;

/** A tabela permite apenas uma atividade principal aberta de cada vez. */
export function alternarAtividadePrincipal(aberta: string | null, selecionada: string): string | null {
  return aberta === selecionada ? null : selecionada;
}

export interface AtividadeComSubatividades {
  principal: Atividade;
  subatividades: Atividade[];
}
export interface GrupoTarefasPatrocinador {
  fase: Fase;
  atividades: AtividadeComSubatividades[];
  total: number;
  concluidas: number;
}

/** Para apresentação: atividades concluídas têm a barra completa, mesmo com % legado desatualizado. */
export function percentualTarefa(a: Atividade): number {
  if (a.status === 'Concluído') return 100;
  return Number.isFinite(a.percentual) ? Math.max(0, Math.min(100, Math.round(a.percentual))) : 0;
}

export function tarefaAtrasada(a: Atividade, hoje: string): boolean {
  return a.status !== 'Concluído' && a.status !== 'Cancelado' && !!a.termino && a.termino < hoje;
}

/** Em andamento conserva o destaque amarelo, mesmo com atraso; os demais atrasos ficam vermelhos. */
export function corLinhaTarefa(a: Atividade, hoje: string): 'atrasada' | 'concluida' | 'andamento' | 'neutra' {
  if (a.status === 'Concluído') return 'concluida';
  if (a.status === 'Cancelado') return 'neutra';
  if (a.status === 'Em andamento') return 'andamento';
  if (tarefaAtrasada(a, hoje)) return 'atrasada';
  return 'neutra';
}

/** Agrupa as atividades pela mesma regra de cores da lista. */
export function colunasKanbanTarefasPatrocinador(tarefas: AtividadeComSubatividades[], hoje: string) {
  return COLUNAS_KANBAN_TAREFAS_PATROCINADOR.map(coluna => ({
    ...coluna,
    atividades: tarefas.filter(({ principal }) => corLinhaTarefa(principal, hoje) === coluna.id),
  }));
}

const buscaNormalizada = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();

function corresponde(a: Atividade, hoje: string, busca: string, filtro: FiltroTarefasPatrocinador, responsavel: string): boolean {
  if (responsavel !== 'Todos' && a.responsavel?.toLocaleLowerCase('pt-BR') !== responsavel) return false;
  if (busca && !buscaNormalizada([a.codigo, a.nome, a.descricao, a.equipe].join(' ')).includes(busca)) return false;
  switch (filtro) {
    case 'Em andamento': return a.status === 'Em andamento';
    case 'Planejadas': return a.status === 'Planejado';
    case 'Concluídas': return a.status === 'Concluído';
    case 'Atrasadas': return tarefaAtrasada(a, hoje);
    default: return true;
  }
}

/** Na Lista, a atividade aparece se ela ou alguma subatividade satisfaz o filtro.
 * No Kanban, o filtro considera apenas as atividades principais (último argumento false).
 * Em ambos os modos, expandir uma atividade mostra suas subatividades para consulta.
 */
export function agruparTarefasPatrocinador(
  todas: Atividade[], hoje: string, busca = '', filtro: FiltroTarefasPatrocinador = 'Todas', responsavel = 'Todos',
  considerarSubatividadesNoFiltro = true,
): GrupoTarefasPatrocinador[] {
  const codigosPais = new Set(todas.filter(a => !a.pai).map(a => a.codigo));
  const principais = todas.filter(a => !a.pai || !codigosPais.has(a.pai)).sort(porCodigo);
  const pesquisa = buscaNormalizada(busca);
  return FASES.map(fase => {
    const dessaFase = principais.filter(a => a.fase === fase);
    const atividades = dessaFase.map(principal => {
      const subatividades = todas.filter(a => a.pai === principal.codigo).sort(porCodigo);
      return { principal, subatividades };
    }).filter(({ principal, subatividades }) =>
      corresponde(principal, hoje, pesquisa, filtro, responsavel) ||
      (considerarSubatividadesNoFiltro && subatividades.some(a => corresponde(a, hoje, pesquisa, filtro, responsavel))));
    const validas = dessaFase.filter(a => a.status !== 'Cancelado');
    return {
      fase, atividades,
      total: validas.length,
      concluidas: validas.filter(a => a.status === 'Concluído').length,
    };
  }).filter(g => g.atividades.length > 0);
}

/* ---------- Kanban por andamento (Atrasadas · Em andamento · A fazer · Concluídas) ---------- */

export type ColunaAndamento = 'atrasadas' | 'andamento' | 'aFazer' | 'concluidas';
export const COLUNAS_KANBAN_ANDAMENTO: { id: ColunaAndamento; titulo: string }[] = [
  { id: 'atrasadas', titulo: 'Atrasadas' },
  { id: 'andamento', titulo: 'Em andamento' },
  { id: 'aFazer', titulo: 'A fazer' },
  { id: 'concluidas', titulo: 'Concluídas' },
];

/** Em que coluna a atividade entra; canceladas e demais atividades sem prazo ficam fora das colunas ('outras'). */
export function colunaDoAndamento(a: Atividade, hoje: string): ColunaAndamento | 'outras' {
  if (a.status === 'Concluído') return 'concluidas';
  if (a.status === 'Cancelado') return 'outras';
  if (a.status === 'Em andamento') return 'andamento';
  if (tarefaAtrasada(a, hoje)) return 'atrasadas';
  if (!a.termino) return 'outras';
  return a.status === 'Bloqueado' ? 'andamento' : 'aFazer';
}

/**
 * Colunas do kanban por andamento: abertas pela data de término (a que vence primeiro no topo),
 * concluídas da mais recente para a mais antiga; canceladas e demais atividades sem prazo à parte.
 */
export function kanbanPorAndamento(tarefas: AtividadeComSubatividades[], hoje: string) {
  const codigo = (x: AtividadeComSubatividades, y: AtividadeComSubatividades) => x.principal.codigo.localeCompare(y.principal.codigo, 'pt-BR', { numeric: true });
  const termino = (x: AtividadeComSubatividades) => x.principal.termino || '9999-12-31';
  const crescente = (x: AtividadeComSubatividades, y: AtividadeComSubatividades) => termino(x).localeCompare(termino(y)) || codigo(x, y);
  const decrescente = (x: AtividadeComSubatividades, y: AtividadeComSubatividades) => termino(y).localeCompare(termino(x)) || codigo(x, y);
  const de = (id: ColunaAndamento | 'outras') => tarefas.filter(t => colunaDoAndamento(t.principal, hoje) === id);
  return {
    colunas: COLUNAS_KANBAN_ANDAMENTO.map(c => ({ ...c, atividades: de(c.id).sort(c.id === 'concluidas' ? decrescente : crescente) })),
    outras: de('outras').sort(codigo),
  };
}

/** Números da faixa de resumo do kanban. */
export function resumoKanbanPatrocinador(tarefas: AtividadeComSubatividades[], hoje: string) {
  const conta = (id: ColunaAndamento) => tarefas.filter(t => colunaDoAndamento(t.principal, hoje) === id).length;
  return {
    atividades: tarefas.length,
    subatividades: tarefas.reduce((s, t) => s + t.subatividades.length, 0),
    andamento: conta('andamento'),
    andamentoAtrasadas: tarefas.filter(t => colunaDoAndamento(t.principal, hoje) === 'andamento' && tarefaAtrasada(t.principal, hoje)).length,
    terminamHoje: tarefas.filter(t => colunaDoAndamento(t.principal, hoje) === 'andamento' && t.principal.termino === hoje).length,
    atrasadas: conta('atrasadas'),
    aFazer: conta('aFazer'),
    concluidas: conta('concluidas'),
  };
}

/** Texto do prazo no cartão: "termina hoje", "até 09/10", "de 01/10 a 02/10", "atrasada desde 21/09", "concluída em 16/09". */
export function prazoDoCartao(a: Atividade, hoje: string): { texto: string; alerta: boolean } {
  const dm = (d?: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '');
  const coluna = colunaDoAndamento(a, hoje);
  if (coluna === 'concluidas') return { texto: a.termino ? `concluída em ${dm(a.termino)}` : 'concluída', alerta: false };
  if (tarefaAtrasada(a, hoje)) return { texto: `atrasada desde ${dm(a.termino)}`, alerta: true };
  if (coluna === 'outras') return { texto: a.status === 'Cancelado' ? 'cancelada' : 'sem prazo definido', alerta: false };
  if (!a.termino) return { texto: 'sem prazo definido', alerta: false };
  if (a.termino === hoje) return { texto: 'termina hoje', alerta: true };
  if (coluna === 'andamento') return { texto: `até ${dm(a.termino)}`, alerta: false };
  return { texto: !a.inicio || a.inicio === a.termino ? `em ${dm(a.termino)}` : `de ${dm(a.inicio)} a ${dm(a.termino)}`, alerta: false };
}
