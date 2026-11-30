import type { Atividade } from '../types/models';

/** Apenas a fase Execução compõe as visualizações de cronograma de todos os perfis. */
export const daFaseExecucao = (a: Pick<Atividade, 'fase'>): boolean => a.fase === 'Execução';

export const atividadesDaExecucao = (atividades: Atividade[]): Atividade[] => atividades.filter(daFaseExecucao);
