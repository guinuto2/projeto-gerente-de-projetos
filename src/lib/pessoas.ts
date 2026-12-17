/**
 * Técnicos da Systech. A fonte oficial é a lista "Portal Tecnicos" do SharePoint
 * (Nome, Email, Funcao, Ativo); TECNICOS_PADRAO é usado no modo piloto e pelo script para popular a lista.
 */
import type { Dados, Tecnico } from '../types/models';
import { papeisPatrocinioDaFuncao } from './patrocinadores';
import { ehTecnicoImplementacao, type Papel } from './permissoes';

export const TECNICOS_PADRAO: Tecnico[] = [
  { nome: 'Guilherme Santos', email: 'guilherme.santos@systech.com.br', funcao: 'Técnico', ativo: true },
  { nome: 'Felipe Cunha', email: 'felipe.cunha@systechtecnologia.com.br', funcao: 'Técnico', ativo: true },
  { nome: 'Mario Junior', email: 'mario.junior@systechtecnologia.com.br', funcao: 'Técnico', ativo: true },
  { nome: 'Leonardo Costa', email: 'leonardo.costa@systechtecnologia.com.br', funcao: 'Técnico', ativo: true }
];

/** Técnicos ativos, em ordem alfabética. */
export const ativos = (lista: Tecnico[]): Tecnico[] =>
  lista.filter(t => t.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

export function iniciaisPessoa(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(x => !/^(d[aeo]s?|e)$/i.test(x));
  return ((partes[0]?.[0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
}

export const tecnicoPorNome = (lista: Tecnico[], nome: string): Tecnico | undefined =>
  lista.find(t => t.nome.toLowerCase() === nome.trim().toLowerCase());

/** Regra legada usada apenas por dados piloto: Função Gerente (ou Gerente de projeto).
 * O campo aceita múltiplas funções separadas por vírgula, ponto e vírgula ou barra.
 * Ter perfil PMO, isoladamente, não torna a pessoa elegível como gerente do projeto.
 */
export const gerentesParaCadastro = (lista: Tecnico[]): Tecnico[] =>
  ativos(lista).filter(t => (t.funcao || '').split(/[,;|/]/).some(f => /^gerente(?: de projetos?)?$/i.test(f.trim())));

/** Pessoa da lista Portal Tecnicos, com os perfis do portal (pela coluna Função). */
export interface PessoaApp { nome: string; email: string; papeis: Papel[] }

/** Técnicos para o cadastro: os do app (função Técnico) e os da lista Portal Tecnicos, sem repetir (pelo e-mail ou nome). */
export function tecnicosParaCadastro(tabela: Tecnico[], app: PessoaApp[]): Tecnico[] {
  const soTecnicos = new Set(app.filter(p => p.papeis.some(ehTecnicoImplementacao)).map(p => (p.email || p.nome).toLowerCase()));
  tabela = tabela.filter(t => soTecnicos.has((t.email || t.nome).toLowerCase()) || !app.some(p => (p.email || p.nome).toLowerCase() === (t.email || t.nome).toLowerCase()));
  const doApp: Tecnico[] = app.filter(p => p.papeis.some(ehTecnicoImplementacao)).map(p => ({ nome: p.nome, email: p.email, funcao: 'Técnico', ativo: true } as Tecnico));
  const chave = (t: { nome: string; email: string }) => (t.email || t.nome).toLowerCase();
  const vistos = new Set(doApp.map(chave));
  return [...doApp, ...tabela.filter(t => !vistos.has(chave(t)) && !doApp.some(a => a.nome.toLowerCase() === t.nome.toLowerCase()))]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
/** Pessoas do app com um perfil (PMO para gerente, Patrocinador para patrocinador). */
export const pessoasComPapel = (app: PessoaApp[], papel: PessoaApp['papeis'][number]) => app.filter(p => p.papeis.includes(papel));

/** Perfis pela função na lista Portal Tecnicos: PMO/Gerente de projeto → PMO; Patrocinador; o resto (Técnico, Arquiteto) → Técnico. */
export function pessoasDaLista(lista: Tecnico[]): PessoaApp[] {
  return ativos(lista).map(t => {
    const f = (t.funcao || 'Técnico').toLowerCase();
    const papeis: PessoaApp['papeis'] = [];
    if (/pmo|gerente/.test(f)) papeis.push('PMO');
    papeis.push(...papeisPatrocinioDaFuncao(t.funcao));
    if (/t[eé]cnico|arquiteto/.test(f) || (!papeis.length && !/patrocinador/.test(f))) papeis.push('Técnico');
    return { nome: t.nome, email: (t.email || '').toLowerCase(), papeis };
  });
}

/** Cadastros conectados são autoritativos, inclusive quando vazios. O legado só existe no piloto. */
export function gerentesDoCadastro(d: Pick<Dados, 'tecnicos' | 'pmos'>): Tecnico[] {
  if (d.pmos === undefined) return gerentesParaCadastro(d.tecnicos || []);
  return ativos(d.pmos).filter(t => !!t.email.trim() && (!t.funcao.trim() || /^pmo$/i.test(t.funcao.trim())));
}
/** Seleção de GP: no SharePoint, somente Portal Gerentes, inclusive quando vazio.
 * Dados piloto/legados sem esse cadastro mantêm a compatibilidade anterior. */
export function gerentesDeProjeto(d: Pick<Dados, 'tecnicos' | 'pmos' | 'gerentes'>): Tecnico[] {
  return d.gerentes === undefined ? gerentesDoCadastro(d) : ativos(d.gerentes).filter(t => !!t.email.trim());
}
export function patrocinadoresDoCadastro(d: Pick<Dados, 'tecnicos' | 'patrocinadores'>): Tecnico[] {
  return d.patrocinadores ?? d.tecnicos ?? [];
}
export function tecnicosDoCadastro(d: Pick<Dados, 'tecnicos' | 'pmos' | 'patrocinadores'>): Tecnico[] {
  if (d.pmos === undefined && d.patrocinadores === undefined) return d.tecnicos || [];
  return (d.tecnicos || []).filter(t => (t.funcao || 'Técnico').split(/[,;|/]+/).some(f => /^(t[eé]cnico|arquiteto|gerente(?: de projetos?)?|vmware|servidor(?:es)?|client|storage)$/i.test(f.trim())));
}
/** Cadastro de implementações VMware/Omnissa: a função do SharePoint é autoritativa.
 * Não usa o perfil genérico Técnico do app, que não indica especialidade.
 */
export function tecnicosParaImplementacao(lista: Tecnico[]): Tecnico[] {
  return ativos(lista).filter(t => /^(vmware|servidor(?:es)?\s*\/\s*vmware)$/i.test((t.funcaoCadastro ?? t.funcao ?? '').trim()));
}

/** Descreve a função do cadastro, sem conceder permissões de login. */
export function papeisTecnicosDoCadastro(funcao: string): Papel[] {
  const f = (funcao || '').trim().toLowerCase();
  if (/^servidor(?:es)?\s*\/\s*vmware$/.test(f)) return ['Técnico VMware/Servidor'];
  if (f === 'storage') return ['Técnico Storage'];
  if (f === 'client') return ['Técnico Client'];
  // O cadastro descreve a especialidade, sem conceder App Roles.
  if (/^servidor(?:es)?$/.test(f)) return ['Técnico Servidores'];
  return ['Técnico'];
}

/** Consolida perfis por e-mail sem promover cadastros administrativos legados. Não concede App Roles. */
export function pessoasDoCadastro(d: Pick<Dados, 'tecnicos' | 'pmos' | 'patrocinadores'>): PessoaApp[] {
  if (d.pmos === undefined && d.patrocinadores === undefined) return pessoasDaLista(d.tecnicos || []);
  const pessoas: PessoaApp[] = [
    ...ativos(tecnicosDoCadastro(d)).map(t => ({ nome: t.nome, email: t.email.trim().toLowerCase(), papeis: papeisTecnicosDoCadastro(t.funcao) })),
    ...gerentesDoCadastro(d).map(t => ({ nome: t.nome, email: t.email.trim().toLowerCase(), papeis: ['PMO'] as Papel[] })),
    ...ativos(patrocinadoresDoCadastro(d)).filter(t => t.email.trim()).map(t => ({ nome: t.nome, email: t.email.trim().toLowerCase(), papeis: papeisPatrocinioDaFuncao(t.funcao) })).filter(t => t.papeis.length)
  ];
  const unicos = new Map<string, PessoaApp>();
  for (const p of pessoas) {
    const chave = p.email || p.nome.trim().toLowerCase();
    const anterior = unicos.get(chave);
    unicos.set(chave, anterior ? { ...anterior, papeis: [...new Set([...anterior.papeis, ...p.papeis])] } : p);
  }
  return [...unicos.values()];
}

const ESPECIALIDADES: Record<string, string> = {
  'servidores/vmware': 'Servidor/VMware', 'servidor/vmware': 'Servidor/VMware', servidores: 'Servidor', servidor: 'Servidor',
  vmware: 'VMware', storage: 'Storage', client: 'Client',
};
/**
 * Transição para "Função = especialidade" em Portal Tecnicos: enquanto a coluna antiga Especialidade técnica
 * existir, ela vale para quem ainda não tem especialidade na Função (ex.: Função "Técnico", Especialidade "Storage").
 */
export function funcaoComEspecialidade(funcao: string, especialidade: unknown): string {
  const f = (funcao || '').trim();
  const temEspecialidade = f.split(/[,;|]+/).some(p => !!ESPECIALIDADES[p.trim().toLowerCase().replace(/\s*\/\s*/, '/')]);
  const esp = ESPECIALIDADES[String(especialidade ?? '').trim().toLowerCase().replace(/\s*\/\s*/, '/')];
  if (temEspecialidade || !esp) return f;
  return !f || /^t[eé]cnico$/i.test(f) ? esp : `${f};${esp}`;
}
