import type { MembroEquipe } from '../types/models';

/** Empresas parceiras (terceirização) oferecidas no cadastro do projeto. */
export const PARCEIROS = ['ContechWare', 'TripleS'] as const;

const ehParceiro = (m: MembroEquipe) => m.funcao.trim().toLowerCase() === 'parceiro';
const mesmaEmpresa = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
const vazia = (m: MembroEquipe) => !m.nome.trim() && !(m.email || '').trim();

/**
 * Mantém na equipe a linha do parceiro escolhido (função "Parceiro", empresa preenchida, nome a preencher).
 * - escolheu um parceiro: entra a linha (se ainda não houver alguém dessa empresa como Parceiro);
 * - trocou de parceiro: a linha ainda vazia troca de empresa; se já tem uma pessoa, ela fica e entra uma linha nova;
 * - voltou para "sem parceiro": sai a linha automática que ainda está vazia (pessoas preenchidas nunca são apagadas).
 */
export function sincronizarParceiroNaEquipe(equipe: MembroEquipe[], anterior: string, novo: string): MembroEquipe[] {
  const a = (anterior || '').trim(), n = (novo || '').trim();
  if (a.toLowerCase() === n.toLowerCase()) return equipe;
  const doAnterior = a ? equipe.findIndex(m => ehParceiro(m) && mesmaEmpresa(m.empresa, a) && vazia(m)) : -1;
  if (!n) return doAnterior >= 0 ? equipe.filter((_, k) => k !== doAnterior) : equipe;
  if (equipe.some(m => ehParceiro(m) && mesmaEmpresa(m.empresa, n))) {
    // o novo parceiro já está na equipe: só tira a linha vazia do anterior
    return doAnterior >= 0 ? equipe.filter((_, k) => k !== doAnterior) : equipe;
  }
  if (doAnterior >= 0) return equipe.map((m, k) => (k === doAnterior ? { ...m, empresa: n } : m));
  return [...equipe, { nome: '', funcao: 'Parceiro', empresa: n, email: '' }];
}
