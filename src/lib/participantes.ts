import type { Atividade, MembroEquipe } from '../types/models';

/**
 * Participantes da atividade: quem trabalhou nela além do responsável.
 * Cada item é o e-mail de alguém da equipe do projeto ou o nome de quem não está na equipe (ex.: pessoa do cliente).
 */
export const ehEmail = (v: string) => /@/.test(v);
const chave = (v: string) => v.trim().toLowerCase();

/** Lê a coluna Participantes (uma pessoa por linha; aceita também ";" e ","). */
export function lerParticipantes(v: unknown): string[] {
  const texto = Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '';
  return normalizarParticipantes(texto.split(/[\r\n;,]+/));
}

/** Sem vazios nem repetidos (e-mail sem diferença de maiúsculas); e-mails sempre em minúsculas. */
export function normalizarParticipantes(lista: string[], responsavel = ''): string[] {
  const vistos = new Set<string>(responsavel ? [chave(responsavel)] : []);
  const out: string[] = [];
  for (const bruto of lista) {
    const v = bruto.trim().replace(/\s+/g, ' ');
    if (!v || vistos.has(chave(v))) continue;
    vistos.add(chave(v));
    out.push(ehEmail(v) ? v.toLowerCase() : v);
  }
  return out;
}

/** Nome para mostrar: o nome do membro da equipe (pelo e-mail) ou o próprio texto. */
export function nomeParticipante(v: string, equipe: MembroEquipe[]): string {
  if (!ehEmail(v)) return v;
  return equipe.find(m => m.email && chave(m.email) === chave(v))?.nome || v;
}

export function nomesParticipantes(a: Pick<Atividade, 'participantes'>, equipe: MembroEquipe[]): string[] {
  return (a.participantes || []).map(p => nomeParticipante(p, equipe));
}
