import type { Atividade, Fase, Gate, MembroEquipe, Projeto } from '../types/models';
import type { LinhaAtividade, TarefaModelo } from '../components/novo/formulario';
import { FASES, NUMERO_FASE, porCodigo } from './constantes';
import { datasDoItem } from './modelos';
import { diferencaDiasCorridos, diasUteis } from './datas';
import { conferirDatas, ordemFaseLiberacao } from './validacoes';
import { iniciaria } from './dependencias';

export const EQUIPES_ATIVIDADE = ['Systech', 'Cliente', 'Systech/Cliente', 'Systech/Fabricante', 'Systech/Cliente/Fabricante'] as const;
export const LIMITE_JSON_CRONOGRAMA = 1_000_000;
export interface CronogramaImportado { nome: string; atividades: LinhaAtividade[]; tarefas: TarefaModelo[] }
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const dataValida = (v: unknown): v is string => typeof v === 'string' && v >= '1900-01-01' && diferencaDiasCorridos(v, v) === 0;
const texto = (v: unknown): v is string => typeof v === 'string';
const normal = (s: string) => s.trim().toLowerCase();
const camposItem = new Set(['codigo', 'nome', 'fase', 'equipe', 'inicio', 'termino', 'dias', 'marco', 'pai', 'horasPlanejadas', 'predecessoras', 'descricao', 'responsavel', 'status', 'percentual']);

/** Aceita o ModeloProjeto existente (dias úteis relativos) ou datas ISO absolutas. Aceita histórico de execução explicitamente informado pelo PMO. */
export function lerCronogramaJson(conteudo: string, inicioProjeto: string, equipe: MembroEquipe[]): CronogramaImportado {
  if (conteudo.length > LIMITE_JSON_CRONOGRAMA) throw new Error('O JSON deve ter até 1 MB.');
  let bruto: unknown;
  try { bruto = JSON.parse(conteudo.replace(/^\uFEFF/, '')); } catch { throw new Error('JSON inválido. Confira a sintaxe do arquivo.'); }
  if (!objeto(bruto) || !Array.isArray(bruto.itens) || !bruto.itens.length || bruto.itens.length > 500) throw new Error('Informe um objeto com a lista "itens" (1 a 500 atividades/subatividades).');
  const permitidos = new Set(['id', 'nome', 'tipo', 'descricao', 'itens', 'padrao', 'atualizadoPor', 'atualizado']);
  for (const k of Object.keys(bruto)) if (!permitidos.has(k)) throw new Error(`Campo desconhecido no JSON: ${k}.`);
  const linhas: (LinhaAtividade & { pai?: string })[] = [];
  const codigos = new Set<string>();
  for (const [i, item] of bruto.itens.entries()) {
    const erro = (msg: string): never => { throw new Error(`Item ${i + 1}: ${msg}.`); };
    if (!objeto(item)) throw new Error(`Item ${i + 1}: deve ser um objeto.`);
    for (const k of Object.keys(item)) if (!camposItem.has(k)) erro(`campo "${k}" não permitido`);
    const { codigo, nome, fase, equipe: eq, pai, marco, horasPlanejadas, predecessoras, descricao, responsavel, status, percentual } = item;
    if (!texto(codigo) || !/^\d\.(0|[1-9]\d*)(\.[1-9]\d*)?$/.test(codigo) || codigo.length > 24 || codigo.split('.').some(n => Number(n) > 999999)) throw new Error(`Item ${i + 1}: código inválido.`);
    if (codigos.has(codigo)) erro(`código duplicado ${codigo}`);
    codigos.add(codigo);
    if (!texto(nome) || !nome.trim() || nome.length > 255) throw new Error(`Item ${i + 1}: informe um nome de até 255 caracteres.`);
    if (!texto(fase) || !FASES.includes(fase as Fase) || !codigo.startsWith(`${NUMERO_FASE[fase as Fase]}.`)) throw new Error(`Item ${i + 1}: fase inválida ou incompatível com o código ${codigo}.`);
    if (!texto(eq) || !EQUIPES_ATIVIDADE.some(e => e === eq)) throw new Error(`Item ${i + 1}: equipe inválida.`);
    if (pai !== undefined && !texto(pai)) erro('pai deve ser um código de atividade principal');
    const paiCodigo = typeof pai === 'string' ? pai : '';
    if (paiCodigo ? codigo.split('.').length !== 3 || codigo.slice(0, codigo.lastIndexOf('.')) !== paiCodigo : codigo.split('.').length !== 2) erro('código de subatividade incompatível com pai');
    if (marco !== undefined && typeof marco !== 'boolean') erro('marco deve ser true ou false');
    if (horasPlanejadas !== undefined && (typeof horasPlanejadas !== 'number' || !Number.isFinite(horasPlanejadas) || horasPlanejadas < 0)) erro('horasPlanejadas deve ser um número não negativo');
    if (descricao !== undefined && !texto(descricao)) erro('descricao deve ser texto');
    if (predecessoras !== undefined && (!Array.isArray(predecessoras) || predecessoras.some(x => !texto(x)) || new Set(predecessoras).size !== predecessoras.length)) erro('predecessoras deve ser uma lista de códigos sem repetição');
    if (responsavel !== undefined && !texto(responsavel)) erro('responsavel deve ser o e-mail de um integrante da equipe');
    const email = texto(responsavel) ? normal(responsavel) : '';
    if (email && !equipe.some(m => normal(m.email || '') === email && m.nome.trim())) erro(`responsável ${email} não está na equipe do projeto`);
    if (status !== undefined && status !== 'Planejado' && status !== 'Em andamento' && status !== 'Concluído') erro('status deve ser Planejado, Em andamento ou Concluído');
    if (percentual !== undefined && (typeof percentual !== 'number' || !Number.isFinite(percentual) || percentual < 0 || percentual > 100)) erro('percentual deve ser um número entre 0 e 100');
    if (percentual !== undefined && status === undefined) erro('informe o status junto com o percentual');
    if ((status === 'Concluído' && percentual !== undefined && percentual !== 100) || (status === 'Planejado' && percentual !== undefined && percentual !== 0) || (status === 'Em andamento' && percentual === 100)) erro('percentual incompatível com o status');
    let inicio: string, termino: string;
    if (typeof item.inicio === 'number') {
      if (!Number.isInteger(item.inicio) || item.inicio < 0 || item.inicio > 3660 || typeof item.dias !== 'number' || !Number.isInteger(item.dias) || item.dias < 1 || item.dias > 3660 || item.termino !== undefined) throw new Error(`Item ${i + 1}: início relativo e dias devem ser inteiros válidos, sem término absoluto.`);
      if (!dataValida(inicioProjeto)) erro('informe o início do projeto para usar datas relativas');
      ({ inicio, termino } = datasDoItem({ codigo, nome, fase: fase as Fase, equipe: eq, inicio: item.inicio, dias: item.dias }, inicioProjeto));
    } else {
      if (!(item.inicio === '' || dataValida(item.inicio)) || !(item.termino === '' || dataValida(item.termino)) || item.dias !== undefined) throw new Error(`Item ${i + 1}: informe início e término como AAAA-MM-DD (ou vazio se ainda não definido), sem dias relativos.`);
      inicio = item.inicio; termino = item.termino;
    }
    if (inicio && termino && termino < inicio) erro('término anterior ao início');
    if (inicio && termino && (diferencaDiasCorridos(inicio, termino) || 0) > 36600) erro('período de atividade excede 100 anos');
    if (inicioProjeto && inicio && inicio < inicioProjeto) erro('início anterior ao início do projeto');
    // A tabela do cadastro edita datas das macros; as subatividades sem data devem ser corrigidas no JSON.
    if (paiCodigo && (!inicio || !termino)) erro('subatividade exige início e término; complete as datas antes da importação');
    if (status !== undefined && status !== 'Planejado' && (!inicio || !termino)) erro('histórico de execução exige início e término');
    linhas.push({ codigo, nome: nome.trim(), fase: fase as Fase, equipe: eq, inicio, termino, marco: marco === true,
      ...(paiCodigo ? { pai: paiCodigo } : {}), ...(status === 'Planejado' || status === 'Em andamento' || status === 'Concluído' ? { status } : {}), ...(typeof percentual === 'number' ? { percentual } : {}), ...(email ? { responsavel: email } : {}),
      ...(typeof horasPlanejadas === 'number' ? { horasPlanejadas } : {}), ...(Array.isArray(predecessoras) ? { predecessoras: predecessoras as string[] } : {}), ...(texto(descricao) ? { descricao } : {}) });
  }
  const porId = new Map(linhas.map(a => [a.codigo, a]));
  for (const a of linhas) {
    if (a.pai) {
      const pai = porId.get(a.pai);
      if (!pai || pai.pai || pai.fase !== a.fase) throw new Error(`${a.codigo}: atividade principal ${a.pai} inexistente ou inválida.`);
      if ((pai.inicio && a.inicio < pai.inicio) || (pai.termino && a.termino > pai.termino)) throw new Error(`${a.codigo}: datas fora do período da atividade principal.`);
    }
    for (const pred of a.predecessoras || []) {
      if (!porId.has(pred)) throw new Error(`${a.codigo}: predecessora ${pred} não existe no JSON.`);
      if (pred === a.pai) throw new Error(`${a.codigo}: a atividade principal não pode ser predecessora de sua própria subatividade.`);
    }
  }
  const visitando = new Set<string>(), vistos = new Set<string>();
  const visitar = (codigo: string) => {
    if (visitando.has(codigo)) throw new Error(`Dependência circular envolvendo ${codigo}.`);
    if (vistos.has(codigo)) return;
    visitando.add(codigo);
    const a = porId.get(codigo)!;
    for (const pred of [...(a.predecessoras || []), ...(a.pai ? [a.pai] : [])]) visitar(pred);
    visitando.delete(codigo); vistos.add(codigo);
  };
  for (const a of linhas) visitar(a.codigo);
  conferirHistoricoImportado(linhas);
  return { nome: texto(bruto.nome) ? bruto.nome.trim() : 'Cronograma importado', atividades: linhas.filter(a => !a.pai).sort(porCodigo), tarefas: linhas.filter((a): a is TarefaModelo => !!a.pai).sort(porCodigo) };
}

/** A fase inicial é a mais avançada com histórico; planejamento puro não libera fases. */
export function faseInicialImportada(itens: Pick<LinhaAtividade, 'fase' | 'status' | 'percentual'>[]): Fase {
  const ordem = Math.max(0, ...itens.filter(a => iniciaria(a.status || 'Planejado', a.percentual ?? 0)).map(a => ordemFaseLiberacao(a.fase)));
  // O portal usa Encerramento como fase oficial do bloco paralelo pós-G3.
  return ordem === 3 ? 'Encerramento' : FASES[ordem];
}

export const gatesAnterioresImportacao = (fase: Fase): string[] => ['G1', 'G2', 'G3'].slice(0, ordemFaseLiberacao(fase));
export const INFO_GATE_IMPORTADO = 'Regularizado pelo cadastro de histórico importado. Não representa aprovação formal do responsável pelo Gate.';

/** Regularização administrativa: não inventa aprovador, data ou parecer. */
export function gateInicialImportado(g: Gate, fase: Fase): Gate {
  return gatesAnterioresImportacao(fase).includes(g.gate)
    ? { ...g, situacao: 'Aprovado', info: INFO_GATE_IMPORTADO, aprovadoPor: undefined, dataAprovacao: undefined, parecer: undefined }
    : g;
}

export function avisoFaseInicial(itens: Pick<LinhaAtividade, 'fase' | 'status' | 'percentual'>[]): string {
  const fase = faseInicialImportada(itens);
  if (fase === 'Iniciação') return 'O projeto iniciará em Iniciação, com todos os Gates pendentes.';
  const nome = fase === 'Encerramento' ? 'Monitoramento e Encerramento (em paralelo)' : fase;
  const gates = gatesAnterioresImportacao(fase).join(', ');
  const abertas = itens.filter(a => ordemFaseLiberacao(a.fase) < ordemFaseLiberacao(fase) && a.status !== 'Concluído' && a.status !== 'Cancelado').length;
  return `O projeto iniciará na fase de ${nome}. ${gates} serão registrados como regularizados pela importação (sem aprovação formal); os demais Gates permanecerão pendentes.${abertas ? ` Atenção: há ${abertas} atividade(s)/subatividade(s) em aberto nas fases anteriores; a execução normal continua bloqueada até sua conclusão.` : ''}`;
}

/** Preserva o histórico fornecido, sem alterar Gates nem inventar horas ou data real. */
export function progressoImportado(a: Pick<LinhaAtividade, 'status' | 'percentual'>): Pick<Atividade, 'status' | 'percentual'> {
  return { status: a.status || 'Planejado', percentual: a.status === 'Concluído' ? 100 : a.percentual ?? 0 };
}

/** O percentual da macro segue a regra do portal: proporção de subatividades concluídas. */
export function conferirHistoricoImportado(linhas: (LinhaAtividade & { pai?: string })[], hoje?: string): void {
  for (const a of linhas) {
    const { status, percentual } = progressoImportado(a);
    if (!['Planejado', 'Em andamento', 'Concluído'].includes(status) || !Number.isFinite(percentual) || percentual < 0 || percentual > 100 ||
        (status === 'Concluído' && percentual !== 100) || (status === 'Planejado' && percentual !== 0) || (status === 'Em andamento' && percentual === 100) ||
        (status === 'Concluído' && a.percentual !== undefined && a.percentual !== 100)) throw new Error(`${a.codigo}: status ou percentual inválido.`);
    if (iniciaria(status, percentual) && (!a.inicio || !a.termino || (hoje && a.inicio > hoje))) throw new Error(`${a.codigo}: histórico exige datas e início não futuro.`);
    if (iniciaria(status, percentual) && (a.predecessoras || []).some(c => linhas.find(x => x.codigo === c)?.status !== 'Concluído')) throw new Error(`${a.codigo}: predecessora ainda não concluída.`);
    if (a.pai) continue;
    const filhos = linhas.filter(t => t.pai === a.codigo);
    if (!filhos.length) {
      if (status === 'Em andamento' && percentual !== 0) throw new Error(`${a.codigo}: atividade sem subatividades só chega a 100% ao concluir.`);
      continue;
    }
    const concluidas = filhos.filter(t => t.status === 'Concluído').length;
    const pct = Math.round(100 * concluidas / filhos.length);
    const temHistorico = filhos.some(t => t.status === 'Concluído' || t.status === 'Em andamento');
    if (status === 'Concluído' && concluidas !== filhos.length || status === 'Planejado' && temHistorico) throw new Error(`${a.codigo}: status da atividade principal incompatível com suas subatividades.`);
    if (percentual !== pct) throw new Error(`${a.codigo}: percentual da atividade principal deve ser ${pct}% conforme as subatividades concluídas.`);
  }
}

/** Converte para a mesma estrutura gravada pelo cadastro do portal. */
export function atividadesImportadas(c: CronogramaImportado): Atividade[] {
  const linhas = [...c.atividades, ...c.tarefas];
  conferirHistoricoImportado(linhas);
  return linhas.map(a => ({
    ...a, descricao: a.descricao || '', duracao: Math.max(1, diasUteis(a.inicio, a.termino)),
    baselineInicio: a.inicio, baselineTermino: a.termino, ...progressoImportado(a),
    pai: 'pai' in a ? String(a.pai) : '', observacao: '', ...('pai' in a ? { lancada: a.status === 'Concluído' || a.status === 'Em andamento' } : {})
  }));
}

/** Validação completa antes de qualquer gravação em um projeto existente. Não substitui registros. */
export function conferirImportacaoExistente(p: Projeto, existentes: Atividade[], novas: Atividade[], hoje?: string): void {
  if (p.situacaoCadastro === 'Encerrado') throw new Error('Projeto encerrado: somente leitura.');
  conferirHistoricoImportado(novas, hoje);
  const usados = new Set(existentes.map(a => a.codigo));
  const todas = [...existentes, ...novas];
  for (const a of novas) {
    if (usados.has(a.codigo)) throw new Error(`Código ${a.codigo} já existe no projeto. Ajuste os códigos no JSON; nenhuma atividade será substituída.`);
    usados.add(a.codigo);
    if (p.situacaoCadastro !== 'Rascunho' && (!a.inicio || !a.termino)) throw new Error(`${a.codigo}: informe início e término para importar em projeto ativo.`);
    // Exceção restrita à importação histórica pelo PMO. Atualizações normais continuam sujeitas aos Gates.
    const erros = conferirDatas(a, p, todas, 'estrutura').erros;
    if (erros.length) throw new Error(`${a.codigo}: ${erros.join('; ')}.`);
  }
}
