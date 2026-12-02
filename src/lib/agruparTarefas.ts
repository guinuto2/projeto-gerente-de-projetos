import type { Atividade } from '../types/models';
import type { ItemSemana } from './semana';

export interface GrupoTarefa { chave: string; projeto: ItemSemana['projeto']; principal: Atividade; principalNaLista: boolean; subs: ItemSemana[] }
/** Agrupa os itens da lista pela atividade principal (a "tarefa"), na ordem em que aparecem. */
export function agruparPorTarefa(itens: ItemSemana[], dados: { atividades: Record<string, Atividade[]> }): GrupoTarefa[] {
  const grupos: GrupoTarefa[] = [];
  const porChave = new Map<string, GrupoTarefa>();
  for (const i of itens) {
    const todas = dados.atividades[i.projeto.codigo] || [];
    // sobe até a atividade principal (sem pai)
    let principal = i.atividade;
    const vistos = new Set<string>();
    while (principal.pai && !vistos.has(principal.codigo)) {
      vistos.add(principal.codigo);
      const pai = todas.find(a => a.codigo === principal.pai);
      if (!pai) break;
      principal = pai;
    }
    const k = `${i.projeto.codigo}|${principal.codigo}`;
    let g = porChave.get(k);
    if (!g) { g = { chave: k, projeto: i.projeto, principal, principalNaLista: false, subs: [] }; porChave.set(k, g); grupos.push(g); }
    if (i.atividade.codigo === principal.codigo) g.principalNaLista = true; else g.subs.push(i);
  }
  return grupos;
}

