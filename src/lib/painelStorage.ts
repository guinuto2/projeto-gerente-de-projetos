import { diferencaDiasCorridos } from './datas';

/** Projeto da lista Portal Projetos Storage, com os vínculos já traduzidos para nomes. */
export interface ProjetoStorage {
  id: string;
  nome: string;
  cliente: string;
  responsavel: string;
  responsavelId?: string;
  comercial: string;
  fabricante: string;
  status: string;
  abertura: string;
  prazo: string;
  /** última modificação (coluna Modified do SharePoint), AAAA-MM-DD */
  modificado: string;
  proximoMarco: string;
  resultado: string;
  /** ID no cadastro de clientes (vazio em projetos antigos, só com o nome) */
  clienteId?: string;
  /** data do edital (AAAA-MM-DD), quando houver */
  edital?: string;
  descricao?: string;
  solucao?: string;
  acompanhamento?: string;
}

/** Grupos do painel, a partir do Status da lista. */
export type GrupoStorage = 'execucao' | 'acompanhar' | 'parado' | 'aberto' | 'concluido' | 'cancelado';
export const GRUPOS_STORAGE: { id: GrupoStorage; rotulo: string; status: string; descricao: string }[] = [
  { id: 'execucao', rotulo: 'Em execução', status: 'Em andamento', descricao: 'trabalho em andamento' },
  { id: 'acompanhar', rotulo: 'Acompanhar', status: 'Aguardando fabricante', descricao: 'aguardando terceiros' },
  { id: 'parado', rotulo: 'Parado', status: 'Aguardando cliente', descricao: 'sem avanço no cliente' },
  { id: 'aberto', rotulo: 'Aberto', status: 'Aberto', descricao: 'ainda sem andamento' },
  { id: 'concluido', rotulo: 'Concluído', status: 'Concluído', descricao: 'encerrado com entrega' },
  { id: 'cancelado', rotulo: 'Cancelado', status: 'Cancelado', descricao: 'perdido ou No-Go' },
];
export const GRUPOS_ATIVOS: GrupoStorage[] = ['execucao', 'acompanhar', 'parado', 'aberto'];
export const DIAS_SEM_ATUALIZACAO = 15;

export function grupoDoStatus(status: string): GrupoStorage {
  const s = (status || '').trim().toLowerCase();
  return GRUPOS_STORAGE.find(g => g.status.toLowerCase() === s)?.id ?? 'aberto';
}
export const rotuloGrupo = (g: GrupoStorage) => GRUPOS_STORAGE.find(x => x.id === g)!.rotulo;
export const ativo = (p: ProjetoStorage) => GRUPOS_ATIVOS.includes(grupoDoStatus(p.status));

/** Dias desde a última atualização (0 se não houver data). */
export function diasSemAtualizacao(p: ProjetoStorage, hoje: string): number {
  const d = p.modificado ? diferencaDiasCorridos(p.modificado.slice(0, 10), hoje) : null;
  return d === null || d < 0 ? 0 : d;
}
export const desatualizado = (p: ProjetoStorage, hoje: string) => ativo(p) && diasSemAtualizacao(p, hoje) > DIAS_SEM_ATUALIZACAO;

export const SEM_RESPONSAVEL = 'Sem responsável';
export const SEM_FABRICANTE = 'Sem fabricante';
const nomeResp = (p: ProjetoStorage) => p.responsavel.trim() || SEM_RESPONSAVEL;
const nomeFab = (p: ProjetoStorage) => p.fabricante.trim() || SEM_FABRICANTE;

export function filtrarStorage(lista: ProjetoStorage[], responsavel: string, fabricante: string): ProjetoStorage[] {
  return lista.filter(p => (!responsavel || nomeResp(p) === responsavel) && (!fabricante || nomeFab(p) === fabricante));
}
/** Opções dos filtros (nomes que aparecem nos projetos). */
export function opcoesFiltros(lista: ProjetoStorage[]) {
  const ord = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return { responsaveis: ord(lista.map(nomeResp)), fabricantes: ord(lista.map(nomeFab)) };
}

export function contagem(lista: ProjetoStorage[]): Record<GrupoStorage, number> {
  const c = { execucao: 0, acompanhar: 0, parado: 0, aberto: 0, concluido: 0, cancelado: 0 };
  for (const p of lista) c[grupoDoStatus(p.status)]++;
  return c;
}

export function indicadoresStorage(lista: ProjetoStorage[], hoje: string) {
  const c = contagem(lista);
  const ativos = lista.filter(ativo);
  const parados = ativos.filter(p => desatualizado(p, hoje));
  return {
    total: lista.length,
    ativos: ativos.length,
    pctCarteira: lista.length ? Math.round((ativos.length / lista.length) * 100) : 0,
    ...c,
    semAtualizacao: parados.length,
    maisAntigo: Math.max(0, ...parados.map(p => diasSemAtualizacao(p, hoje))),
  };
}

const ordemGrupo = (p: ProjetoStorage) => GRUPOS_ATIVOS.indexOf(grupoDoStatus(p.status));

/** Pulso: por responsável, um quadrado por projeto ativo (na ordem dos status); quem tem mais projetos primeiro. */
export function pulsoStorage(lista: ProjetoStorage[], hoje: string) {
  const mapa = new Map<string, ProjetoStorage[]>();
  for (const p of lista.filter(ativo)) mapa.set(nomeResp(p), [...(mapa.get(nomeResp(p)) || []), p]);
  return [...mapa.entries()]
    .map(([responsavel, projetos]) => ({
      responsavel,
      projetos: [...projetos].sort((a, b) => ordemGrupo(a) - ordemGrupo(b) || Number(desatualizado(a, hoje)) - Number(desatualizado(b, hoje)) || a.nome.localeCompare(b.nome, 'pt-BR'))
        .map(p => ({ projeto: p, grupo: grupoDoStatus(p.status), desatualizado: desatualizado(p, hoje), dias: diasSemAtualizacao(p, hoje) })),
    }))
    .sort((a, b) => b.projetos.length - a.projetos.length || a.responsavel.localeCompare(b.responsavel, 'pt-BR'));
}

/** Carteira ativa por responsável: contagem de cada status ativo. */
export function carteiraPorResponsavel(lista: ProjetoStorage[]) {
  const mapa = new Map<string, ProjetoStorage[]>();
  for (const p of lista.filter(ativo)) mapa.set(nomeResp(p), [...(mapa.get(nomeResp(p)) || []), p]);
  return [...mapa.entries()]
    .map(([responsavel, projetos]) => {
      const c = contagem(projetos);
      return { responsavel, total: projetos.length, segmentos: GRUPOS_ATIVOS.map(g => ({ grupo: g, n: c[g] })).filter(s => s.n > 0) };
    })
    .sort((a, b) => b.total - a.total || a.responsavel.localeCompare(b.responsavel, 'pt-BR'));
}

/** Fabricantes: projetos ativos e concluídos (cancelados ficam de fora). */
export function porFabricante(lista: ProjetoStorage[], limite = 8): { fabricante: string; ativos: number; concluidos: number; total: number; outros?: string[] }[] {
  const mapa = new Map<string, { ativos: number; concluidos: number }>();
  for (const p of lista) {
    const g = grupoDoStatus(p.status);
    if (g === 'cancelado') continue;
    const atual = mapa.get(nomeFab(p)) || { ativos: 0, concluidos: 0 };
    if (g === 'concluido') atual.concluidos++; else atual.ativos++;
    mapa.set(nomeFab(p), atual);
  }
  const ordenados = [...mapa.entries()].map(([fabricante, v]) => ({ fabricante, ...v, total: v.ativos + v.concluidos }))
    .sort((a, b) => b.total - a.total || b.ativos - a.ativos || a.fabricante.localeCompare(b.fabricante, 'pt-BR'));
  if (ordenados.length <= limite) return ordenados;
  // os menores juntam-se em "Outros" (uma coluna a mais), para o gráfico caber sem rolar
  const resto = ordenados.slice(limite - 1);
  const outros = resto.reduce((t, f) => ({ ...t, ativos: t.ativos + f.ativos, concluidos: t.concluidos + f.concluidos, total: t.total + f.total }), { fabricante: `Outros (${resto.length})`, ativos: 0, concluidos: 0, total: 0 });
  return [...ordenados.slice(0, limite - 1), { ...outros, outros: resto.map(f => f.fabricante) }];
}

/** Marcas redondas para um eixo de 0 até max (no máximo ~5 marcas). */
export function marcasEixo(max: number): number[] {
  if (max <= 0) return [0];
  const passoBruto = max / 4;
  const pot = 10 ** Math.floor(Math.log10(passoBruto));
  const passo = [1, 2, 5, 10].map(m => m * pot).find(p => p >= passoBruto) ?? pot * 10;
  const topo = Math.ceil(max / passo) * passo;
  const l: number[] = [];
  for (let v = 0; v <= topo + 1e-9; v += passo) l.push(Math.round(v));
  return l;
}

export interface ResumoPrazosStorage {
  atrasado: number;
  vence7: number;
  noPrazo: number;
  semPrazo: number;
  total: number;
}

/** Situação dos prazos dos projetos ativos. */
export function resumoPrazosStorage(lista: ProjetoStorage[], hoje: string): ResumoPrazosStorage {
  const r: ResumoPrazosStorage = { atrasado: 0, vence7: 0, noPrazo: 0, semPrazo: 0, total: 0 };
  for (const p of lista) {
    if (!ativo(p)) continue;
    r.total++;
    if (!p.prazo) { r.semPrazo++; continue; }
    const dias = diferencaDiasCorridos(hoje, p.prazo);
    if (dias === null) { r.semPrazo++; continue; }
    if (dias < 0) r.atrasado++;
    else if (dias <= 7) r.vence7++;
    else r.noPrazo++;
  }
  return r;
}

/** O resultado comercial é independente do status operacional. Só resultados explícitos entram no gráfico. */
export function resumoResultadoStorage(lista: ProjetoStorage[]) {
  const r = { ganho: 0, perdido: 0 };
  for (const p of lista) {
    const texto = (p.resultado || '').split(/\r?\n/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    if (/^(?:(?:projeto|oportunidade|venda) )?(?:perdid[oa](?:s)?|no[- ]?go|lost)(?:$|[\s:.,;()–-])/.test(texto)) r.perdido++;
    else if (/^(?:(?:projeto|oportunidade|venda) )?(?:ganh[oa](?:s)?|won)(?:$|[\s:.,;()–-])/.test(texto) || /^(?:venda realizada|contrato assinado)(?:$|[:.,;()–-])/.test(texto)) r.ganho++;
  }
  return r;
}

/** Nome do cliente para comparar: sem acento, sem pontuação e sem espaços repetidos. */
export const chaveCliente = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const maisRecente = (l: ProjetoStorage[]) => l.reduce((m, p) => (p.modificado > m ? p.modificado : m), '');
const porNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR');
const contarGrupos = (l: ProjetoStorage[]) => {
  const c = Object.fromEntries(GRUPOS_STORAGE.map(g => [g.id, 0])) as Record<GrupoStorage, number>;
  for (const p of l) c[grupoDoStatus(p.status)]++;
  return c;
};

export interface MembroStorage {
  nome: string;
  ativos: number; execucao: number; acompanhar: number; parados: number; semStatus: number; concluidos: number;
  /** data mais recente de atualização entre os projetos da pessoa ('' se não tem projetos) */
  ultima: string;
  /** projetos ativos, do mais desatualizado para o mais recente */
  projetosAtivos: ProjetoStorage[];
  /** está no cadastro ativo de pré-vendas de Storage */
  cadastrado: boolean;
}
/**
 * Equipe de pré-vendas de Storage: todos os técnicos ativos com Função Storage (mesmo sem projeto)
 * e quem ainda responde por projeto ativo, mesmo fora do cadastro ativo.
 */
export function equipeStorage(lista: ProjetoStorage[], cadastro: string[], hoje: string): MembroStorage[] {
  const nomes = new Map<string, boolean>();
  for (const n of cadastro) if (n.trim()) nomes.set(n.trim(), true);
  for (const p of lista) if (p.responsavel && ativo(p) && !nomes.has(p.responsavel)) nomes.set(p.responsavel, false);
  return [...nomes].map(([nome, cadastrado]) => {
    const meus = lista.filter(p => p.responsavel === nome);
    const c = contarGrupos(meus);
    const ativosL = meus.filter(ativo).sort((a, b) => diasSemAtualizacao(b, hoje) - diasSemAtualizacao(a, hoje) || porNome(a.cliente, b.cliente));
    return {
      nome, cadastrado, ativos: ativosL.length, execucao: c.execucao, acompanhar: c.acompanhar, parados: c.parado, semStatus: c.aberto,
      concluidos: c.concluido + c.cancelado, ultima: maisRecente(meus), projetosAtivos: ativosL,
    };
  }).sort((a, b) => porNome(a.nome, b.nome));
}

export interface ClienteStorage {
  chave: string;
  nome: string;
  /** ID no cadastro de clientes, quando os projetos já estão vinculados */
  id: string;
  projetos: ProjetoStorage[];
  ativos: number;
  responsaveis: string[];
  fabricantes: string[];
  grupos: Record<GrupoStorage, number>;
  ultima: string;
}
/** Clientes com os projetos agrupados pelo vínculo do cadastro (ou pelo nome, nos projetos antigos). */
export function clientesStorage(lista: ProjetoStorage[]): ClienteStorage[] {
  const grupos = new Map<string, ProjetoStorage[]>();
  // nome normalizado -> ID do cadastro, para juntar projeto antigo (só nome) com o vinculado do mesmo cliente
  const idPorNome = new Map<string, string>();
  for (const p of lista) if (p.clienteId) idPorNome.set(chaveCliente(p.cliente), p.clienteId);
  for (const p of lista) {
    const nome = chaveCliente(p.cliente);
    const chave = p.clienteId ? `id:${p.clienteId}` : idPorNome.has(nome) ? `id:${idPorNome.get(nome)}` : `nome:${nome || '(sem cliente)'}`;
    grupos.set(chave, [...(grupos.get(chave) || []), p]);
  }
  const unicos = (l: string[]) => [...new Set(l.filter(Boolean))].sort(porNome);
  return [...grupos].map(([chave, l]) => {
    const vinculado = l.find(p => p.clienteId);
    return {
      chave, id: vinculado?.clienteId || '', nome: (vinculado || l[0]).cliente || 'Sem cliente', projetos: l,
      ativos: l.filter(ativo).length, responsaveis: unicos(l.map(p => p.responsavel)), fabricantes: unicos(l.map(p => p.fabricante)),
      grupos: contarGrupos(l), ultima: maisRecente(l),
    };
  }).sort((a, b) => b.ativos - a.ativos || b.projetos.length - a.projetos.length || porNome(a.nome, b.nome));
}
