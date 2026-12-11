export type Fase = 'Iniciação' | 'Planejamento' | 'Execução' | 'Monitoramento' | 'Encerramento';
export type EstadoFase = 'Concluída' | 'Em andamento' | 'Não iniciada';
export type StatusAtividade = 'Planejado' | 'Em andamento' | 'Bloqueado' | 'Concluído' | 'Cancelado' | 'A confirmar';
export type Nivel = 'Baixo' | 'Médio' | 'Alto';
export type SituacaoRisco = 'Aberto' | 'Em tratamento' | 'Mitigado' | 'Fechado';
export type SituacaoGate = 'Pendente' | 'Aguardando aprovação' | 'Aprovado' | '';
export type SituacaoCadastro = 'Rascunho' | 'Em aprovação' | 'Ativo' | 'Encerrado';

/** _id é o ID do item na lista do SharePoint (ausente no modo piloto). */
export interface Gate {
  _id?: string;
  fase: Fase;
  gate: string;
  nome: string;
  situacao: SituacaoGate;
  data: string;
  info: string;
  /** preenchidos na decisão do gate */
  aprovadoPor?: string;
  dataAprovacao?: string;
  parecer?: string;
}

export interface MembroEquipe { nome: string; funcao: string; empresa: string; email: string; telefone?: string }

/** Técnico da Systech (lista Portal Tecnicos). */
export interface Tecnico { _id?: string; nome: string; email: string; funcao: string; ativo: boolean; funcaoCadastro?: string }

export interface Numeros {
  localidades: number; hosts: number; clusters: number; hostsMover: number;
  vmsImpactadas: number; janelas: string; diasSystech: number; diasTRF1: number;
}

export interface Projeto {
  _id?: string;
  codigo: string;
  nome: string;
  cliente: string;
  tipo: string;
  fase: Fase;
  farol: 'Verde' | 'Amarelo' | 'Vermelho';
  situacaoCadastro: SituacaoCadastro;
  gerente: string;
  arquiteto: string;
  patrocinador: string;
  contrato: string;
  /** data de assinatura do contrato */
  dataAssinatura?: string;
  /** Edital, Service Entitlement ou Sem receita */
  modeloFaturamento?: string;
  /** empresa parceira, quando o trabalho é terceirizado (vazio = execução própria) */
  parceiro?: string;
  /** data do último status report enviado (ISO) */
  ultimoStatusReport?: string;
  /** quem cadastrou o projeto (e-mail ou nome) */
  criadoPor?: string;
  inicio: string;
  terminoBaseline: string;
  terminoPrevisto: string;
  objetivo: string;
  escopoIncluido: string[];
  escopoExcluido: string[];
  premissas: string[];
  dependencias: string[];
  restricoes: string[];
  numeros: Numeros | null;
  equipe: MembroEquipe[];
  fases: Gate[];
  /** itens repetidos em Portal Gates (mesmo projeto e mesmo gate) — o portal oferece remover */
  gatesRepetidos?: string[];
}

export interface Atividade {
  /** quando o item foi alterado pela última vez no SharePoint (para detectar edição ao mesmo tempo) */
  _modificado?: string;
  _id?: string;
  codigo: string;
  nome: string;
  fase: Fase;
  equipe: string;
  duracao: number;
  descricao: string;
  marco: boolean;
  inicio: string;
  termino: string;
  baselineInicio: string;
  baselineTermino: string;
  status: StatusAtividade;
  percentual: number;
  /** código da atividade macro, quando é subatividade */
  pai: string;
  observacao: string;
  /** reunião do Teams ligada à atividade (link para entrar, início local 'aaaa-mm-ddThh:mm', id do evento) */
  reuniaoUrl?: string;
  reuniaoInicio?: string;
  reuniaoId?: string;
  /** Implementação, Alinhamento, Interna ou Execução */
  reuniaoTipo?: string;
  /** responsável pela atividade (e-mail de alguém da equipe do projeto) */
  responsavel?: string;
  /** quem também participou da atividade (e-mail de alguém da equipe ou nome de quem não é da equipe) — ver lib/participantes.ts */
  participantes?: string[];
  /** (só na leitura) o responsável veio da atividade principal — ver lib/responsavel.ts */
  responsavelHerdado?: boolean;
  /* ---- atualização semanal ---- */
  dataReal?: string;
  dependeRdm?: boolean;
  numeroRdm?: string;
  impedimento?: boolean;
  causaAtraso?: string;
  horasRealizadas?: number;
  /** horas previstas para a atividade/subatividade (definidas pelo PMO) */
  horasPlanejadas?: number;
  /** atualização: a atividade teve reunião no Teams? */
  teveReuniao?: boolean;
  /** atualização: o que foi feito */
  realizado?: string;
  /** término previsto a que o último aviso de atraso ao PMO se referiu (evita avisar duas vezes) */
  avisoAtraso?: string;
  /** subatividade criada pelo PMO e ainda não lançada para o técnico (false = o técnico não vê) */
  lancada?: boolean;
  /** códigos das atividades/subatividades que precisam estar concluídas antes desta começar */
  predecessoras?: string[];
  dataUltimaAtualizacao?: string;
  atualizadoPor?: string;
}

/** Dados para criar uma reunião do Teams a partir de uma atividade. */
export interface NovaReuniao {
  /** tipo de reunião (Implementação, Alinhamento, Interna, Execução) */
  tipo?: string;
  titulo: string;
  /** início local, 'aaaa-mm-ddThh:mm' (horário de Brasília) */
  inicio: string;
  duracaoMin: number;
  pauta: string;
  participantes: string[];
}

export interface Risco {
  _id?: string;
  codigo: string;
  descricao: string;
  impactoProjeto: string;
  cenarios: string;
  probabilidade: Nivel;
  impacto: Nivel;
  mitigacao: string;
  contingencia: string;
  responsavel: string;
  situacao: SituacaoRisco;
}

export interface Pendencia {
  _id?: string;
  codigo: string;
  pergunta: string;
  detalhe: string;
  impacto: string;
  situacao: 'Aberta' | 'Respondida';
  resposta?: string;
  /** prazo para o cliente responder (ISO); aberta e vencida aparece em destaque */
  prazo?: string;
}

export interface Decisao { _id?: string; codigo: string; decisao: string; descricao: string; justificativa: string; impacto: string }

export interface Arquivo { id?: string; nome: string; url: string; modificado: string; autor: string; fase?: string }

/** Registro do histórico do projeto (lista Portal Historico). */
export interface RegistroHistorico {
  /** data e hora, ISO */
  quando: string;
  usuario: string;
  projeto: string;
  /** Projeto, Atividade, Subatividade, Risco, Pendência, Gate, Reunião, Documento */
  tipo: string;
  /** Criou, Editou, Excluiu, Aprovou… */
  acao: string;
  descricao: string;
  /** código da atividade/subatividade a que o registro se refere */
  item?: string;
  /** retrato da atividade antes e depois da mudança (JSON) */
  antes?: string;
  depois?: string;
}
export interface PastaDocumentos { pasta: string; url: string; arquivos: Arquivo[] }

/** Tudo que o portal carrega de uma vez. Listas indexadas pelo código do projeto. */
export interface Dados {
  referencia: string;
  projetos: Projeto[];
  atividades: Record<string, Atividade[]>;
  riscos: Record<string, Risco[]>;
  pendencias: Record<string, Pendencia[]>;
  decisoes: Record<string, Decisao[]>;
  documentos: Record<string, Arquivo[]>;
  /** técnicos da Systech (lista Portal Tecnicos) */
  tecnicos: Tecnico[];
  /** Cadastros administrativos separados; ausentes apenas em dados piloto/legados. */
  pmos?: Tecnico[];
  /** Gerentes de projetos: cadastro Portal Gerentes, independente do PMO. */
  gerentes?: Tecnico[];
  patrocinadores?: Tecnico[];
}

export interface NovoProjeto { projeto: Projeto; atividades: Atividade[]; riscos: Risco[] }

/** Aviso dentro do portal (sino no topo). */
export interface Notificacao {
  id: string;
  /** e-mail de quem recebe */
  para: string;
  titulo: string;
  texto: string;
  /** rota do portal para abrir ao clicar (ex.: /projeto/TRF1-VCF) */
  link: string;
  tipo: string;
  quando: string;
  lida: boolean;
}
