/** Análises técnicas de editais e e-mails padronizados. Não conclui atendimento automaticamente. */
export type ResultadoItem = 'Em análise' | 'Atende' | 'Não atende' | 'Questionamento' | 'Comprovação pendente';
export type ModeloQuestionamento = 'Esclarecimento técnico' | 'Revisão de requisito' | 'Comprovação de atendimento';
export type SituacaoAnalise = 'Rascunho' | 'Em revisão' | 'Pronto para envio' | 'Enviado' | 'Respondido';

export const RESULTADOS_ITEM: ResultadoItem[] = ['Em análise', 'Atende', 'Não atende', 'Questionamento', 'Comprovação pendente'];
export const MODELOS_QUESTIONAMENTO: ModeloQuestionamento[] = ['Esclarecimento técnico', 'Revisão de requisito', 'Comprovação de atendimento'];
export const SITUACOES_ANALISE: SituacaoAnalise[] = ['Rascunho', 'Em revisão', 'Pronto para envio', 'Enviado', 'Respondido'];

export interface ItemAnaliseEdital {
  id: string;
  numero: string;
  requisito: string;
  resultado: ResultadoItem;
  modelo: ModeloQuestionamento;
  justificativa: string;
  pergunta: string;
  referenciaTitulo: string;
  referenciaUrl: string;
}
export interface HistoricoAnaliseEdital { quando: string; por: string; resumo: string }
export interface AnaliseEdital {
  id: string;
  orgao: string;
  edital: string;
  objeto: string;
  tecnologia: string;
  situacao: SituacaoAnalise;
  itens: ItemAnaliseEdital[];
  historico: HistoricoAnaliseEdital[];
  criadoEm: string;
  atualizadoEm: string;
  atualizadoPor: string;
  /** Metadados internos de concorrência, devolvidos pela fonte SharePoint. */
  _item?: string;
  _modificado?: string;
  _etag?: string;
}

export const novoItemAnalise = (): ItemAnaliseEdital => ({
  id: crypto.randomUUID(), numero: '', requisito: '', resultado: 'Em análise',
  modelo: 'Esclarecimento técnico', justificativa: '', pergunta: '', referenciaTitulo: '', referenciaUrl: '',
});
/** Atalho para novos itens que devem aparecer no e-mail, sem modificar outros tipos de análise. */
export const novoQuestionamentoAnalise = (): ItemAnaliseEdital => ({ ...novoItemAnalise(), resultado: 'Questionamento' });
export function novaAnaliseEdital(quando = new Date().toISOString()): AnaliseEdital {
  return {
    id: crypto.randomUUID(), orgao: '', edital: '', objeto: '', tecnologia: '', situacao: 'Rascunho',
    itens: [], historico: [], criadoEm: quando, atualizadoEm: quando, atualizadoPor: '',
  };
}

/** Impede que um link de referência javascript: / data: seja apresentado como URL válida. */
export function referenciaPermitida(valor: string): boolean {
  if (!valor.trim()) return true;
  try { const url = new URL(valor.trim()); return url.protocol === 'https:' || url.protocol === 'http:'; }
  catch { return false; }
}

/** Sugestões editáveis: nunca preenche conclusões técnicas ou fatos não verificados. */
export function textoModeloQuestionamento(modelo: ModeloQuestionamento, numero: string): string {
  const item = numero.trim() || '[número do item]';
  switch (modelo) {
    case 'Esclarecimento técnico':
      return `Em relação ao item ${item}, solicitamos esclarecer [descrever a dúvida técnica específica]. Está correto nosso entendimento de que [informar a interpretação a confirmar]?`;
    case 'Revisão de requisito':
      return `Considerando a exigência do item ${item}, solicitamos avaliar a revisão de [descrever a exigência] para [indicar a redação ou alternativa proposta], pelos motivos apresentados na análise técnica.`;
    case 'Comprovação de atendimento':
      return `Para fins de comprovação do item ${item}, solicitamos confirmar se [indicar a documentação e a condição de atendimento] será aceita como evidência de conformidade.`;
  }
}

export function itensParaEmail(a: AnaliseEdital): ItemAnaliseEdital[] {
  return a.itens.filter(i => i.resultado === 'Questionamento');
}

/** Pendências específicas que impedem a geração do e-mail, com destino para o campo na interface. */
export interface PendenciaEmailAnalise {
  campoId: string;
  grupo: string;
  mensagem: string;
}

export function pendenciasEmailAnalise(a: AnaliseEdital): PendenciaEmailAnalise[] {
  const pendencias: PendenciaEmailAnalise[] = [];
  const adicionar = (grupo: string, campoId: string, mensagem: string) => {
    pendencias.push({ grupo, campoId, mensagem });
  };
  if (!a.orgao.trim()) adicionar('Dados do edital', 'editais-orgao', 'Informe o órgão / cliente.');
  if (!a.edital.trim()) adicionar('Dados do edital', 'editais-edital', 'Informe o número do edital.');

  const itens = itensParaEmail(a);
  if (!itens.length) {
    const alvo = a.itens.length ? `editais-item-${a.itens[0].id}-resultado` : 'editais-adicionar-item';
    adicionar('Questionamentos', alvo, 'Classifique pelo menos um item como Questionamento antes de gerar o e-mail.');
    return pendencias;
  }

  for (const item of itens) {
    const indice = a.itens.indexOf(item) + 1;
    const grupo = `Item ${indice}${item.numero.trim() ? ` — requisito ${item.numero.trim()}` : ' — sem número'}`;
    const id = (campo: string) => `editais-item-${item.id}-${campo}`;
    if (!item.numero.trim()) adicionar(grupo, id('numero'), 'Preencha o número do requisito.');
    if (!item.requisito.trim()) adicionar(grupo, id('requisito'), 'Preencha o texto original do requisito.');
    if (!item.justificativa.trim()) adicionar(grupo, id('justificativa'), 'Preencha a justificativa / análise técnica.');
    if (!item.pergunta.trim()) {
      adicionar(grupo, id('pergunta'), 'Preencha o questionamento ou solicitação.');
    } else {
      const trechos = [...item.pergunta.matchAll(/\[([^\]]+)\]/g)].map(m => `[${m[1]}]`);
      if (trechos.length) {
        adicionar(grupo, id('pergunta'), `Substitua os trechos de modelo pendentes: ${trechos.join(', ')}.`);
      }
    }
    if (!referenciaPermitida(item.referenciaUrl)) {
      adicionar(grupo, id('referenciaUrl'), 'Corrija o link de referência: utilize endereço HTTP ou HTTPS.');
    }
  }
  return pendencias;
}

export function validarAnalise(a: AnaliseEdital): string[] {
  const erros: string[] = [];
  if (!a.orgao.trim()) erros.push('Informe o órgão ou cliente.');
  if (!a.edital.trim()) erros.push('Informe o número do edital.');
  if (a.situacao !== 'Rascunho') {
    if (!a.objeto.trim()) erros.push('Informe o objeto da contratação.');
    if (!a.tecnologia.trim()) erros.push('Informe a tecnologia ou o fabricante.');
    if (a.itens.some(i => !i.numero.trim() || !i.requisito.trim())) erros.push('Cada item precisa de número e texto do requisito.');
  }
  if (a.itens.some(i => !referenciaPermitida(i.referenciaUrl))) erros.push('Utilize somente links de referência HTTP ou HTTPS.');
  if (a.situacao !== 'Rascunho' && a.itens.some(i => i.resultado === 'Questionamento' && (!i.justificativa.trim() || !i.pergunta.trim()))) {
    erros.push('Itens marcados como Questionamento precisam de justificativa técnica e pergunta.');
  }
  if (['Pronto para envio', 'Enviado', 'Respondido'].includes(a.situacao) && a.itens.some(i => i.resultado === 'Questionamento' && /\[[^\]]+\]/.test(i.pergunta))) {
    erros.push('Substitua os trechos entre colchetes do modelo de questionamento antes de marcar como pronto.');
  }
  if (['Pronto para envio', 'Enviado', 'Respondido'].includes(a.situacao) && !itensParaEmail(a).length) {
    erros.push('Para marcar como pronto/enviado/respondido, registre ao menos um questionamento.');
  }
  return erros;
}

/** Gera texto editável/copiável, sem HTML e sem afirmar atendimento técnico por conta própria. */
export function gerarEmailAnalise(a: AnaliseEdital): { assunto: string; corpo: string } {
  const itens = itensParaEmail(a);
  const pendencias = pendenciasEmailAnalise(a);
  if (pendencias.length) {
    const semQuestionamentos = pendencias.find(p => p.grupo === 'Questionamentos');
    if (semQuestionamentos) throw new Error(semQuestionamentos.mensagem);
    throw new Error(`Preencha ou corrija as informações para gerar o e-mail: ${pendencias.map(p => `${p.grupo}: ${p.mensagem}`).join(' ')}`);
  }
  const assunto = `Solicitação de esclarecimentos — Edital ${a.edital.trim()} — ${a.orgao.trim()}`;
  const blocos = itens.map((i, n) => [
    `Q${n + 1} — Item ${i.numero.trim()} (${i.modelo})`,
    `Requisito: ${i.requisito.trim()}`,
    `Análise técnica: ${i.justificativa.trim()}`,
    `Questionamento: ${i.pergunta.trim()}`,
    ...(i.referenciaTitulo.trim() || i.referenciaUrl.trim() ? [`Referência técnica: ${[i.referenciaTitulo.trim(), i.referenciaUrl.trim()].filter(Boolean).join(' — ')}`] : []),
  ].join('\n'));
  return {
    assunto,
    corpo: [
      'Prezados, boa tarde.',
      `Após análise técnica do Edital ${a.edital.trim()} (${a.orgao.trim()}), referente a ${a.objeto.trim() || 'contratação em referência'}, solicitamos esclarecimentos sobre os seguintes itens:`,
      ...blocos,
      'Agradecemos os esclarecimentos e permanecemos à disposição.',
      'Atenciosamente,',
    ].join('\n\n'),
  };
}

/** Inclui evento simples no histórico e mantém uma trilha de alterações sem armazenar segredos. */
export function registrarEdicaoAnalise(a: AnaliseEdital, anterior: AnaliseEdital | null, por: string, quando: string): AnaliseEdital {
  const resumo = !anterior ? 'Análise cadastrada' : anterior.situacao !== a.situacao ? `Situação: ${anterior.situacao} → ${a.situacao}` : 'Análise atualizada';
  return {
    ...a, atualizadoEm: quando, atualizadoPor: por,
    historico: [...a.historico, { quando, por, resumo }],
  };
}

export const somenteTecnicoPodeAnalisar = (papel: string) => papel === 'Técnico';
