import type { Dados, Projeto } from '../types/models';
import { gerentesDeProjeto, gerentesDoCadastro, pessoasDaLista, patrocinadoresDoCadastro } from './pessoas';
import { emailsEquipePermitida, emailsPatrocinadoresDoProjeto, papeisPatrocinioDaFuncao } from './patrocinadores';

type Cadastros = Pick<Dados, 'tecnicos' | 'pmos' | 'patrocinadores' | 'gerentes'>;
const norm = (s: string) => s.trim().toLowerCase();
const unicos = (emails: string[]) => [...new Set(emails.map(norm).filter(Boolean))];

/** PMO responsável, pelo nome já gravado no projeto; nunca usa o e-mail antigo da equipe no modo conectado. */
export function emailsPmo(d: Cadastros, p?: Projeto, fallbackPiloto = ''): string[] {
  if (p && d.gerentes !== undefined) {
    const gerente = gerentesDeProjeto(d).filter(t => norm(t.nome) === norm(p.gerente));
    if (gerente.length > 1) return [];
    if (gerente.length === 1) return unicos([gerente[0].email]);
    // Projetos antigos sem correspondência continuam encaminhados aos PMOs ativos.
    return unicos(gerentesDoCadastro(d).map(t => t.email));
  }
  if (d.pmos === undefined) {
    const gp = p?.equipe.find(x => x.email && /gerente|^gp$/i.test(x.funcao)) || p?.equipe.find(x => x.email && norm(x.nome) === norm(p.gerente));
    if (gp) return unicos([gp.email]);
    const lista = pessoasDaLista(d.tecnicos || []).filter(x => x.papeis.includes('PMO') && x.email).map(x => x.email);
    return unicos(lista.length ? lista : [fallbackPiloto]);
  }
  const ativos = gerentesDoCadastro(d);
  const gerente = p && ativos.filter(t => norm(t.nome) === norm(p.gerente));
  // Nome ambíguo não identifica o destinatário; não escolhe arbitrariamente.
  if (gerente && gerente.length > 1) return [];
  if (gerente && gerente.length === 1) return unicos([gerente[0].email]);
  return unicos(ativos.map(t => t.email));
}
export function emailsPatrocinio(d: Cadastros, p: Projeto): string[] {
  return emailsPatrocinadoresDoProjeto(p, patrocinadoresDoCadastro(d));
}
/** Evita que cópias à equipe reintroduzam e-mails administrativos antigos ou inativos. */
export function emailsEquipeCadastro(d: Cadastros, p: Projeto): string[] {
  const patrocinadores = patrocinadoresDoCadastro(d);
  if (d.pmos === undefined && d.patrocinadores === undefined) return emailsEquipePermitida(p, patrocinadores);
  const equipe = p.equipe.filter(m => !/gerente|^gp$|^pmo$/i.test(m.funcao) && !(p.gerente && norm(m.nome) === norm(p.gerente)) && !/patrocinador/i.test(m.funcao));
  const emails = emailsEquipePermitida({ ...p, equipe }, patrocinadores);
  // Patrocinadores de projetos antigos também são resolvidos pela lista oficial (nunca pela cópia na equipe).
  const admins = new Set(patrocinadores.filter(t => papeisPatrocinioDaFuncao(t.funcao).length).map(t => norm(t.email)));
  const permitidos = new Set(emailsPatrocinio(d, p));
  return unicos(emails.filter(e => !admins.has(norm(e)) || permitidos.has(norm(e))));
}
