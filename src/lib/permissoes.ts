/**
 * Perfis do portal. No modo conectado vêm das funções de aplicativo (App Roles) do Entra ID atribuídas
 * à pessoa no app "Portal PMO"; no piloto, de um seletor de demonstração. Eles controlam o que a tela
 * mostra; quem garante a segurança dos dados são as permissões do site no SharePoint.
 *
 * Fluxo: o PMO cadastra e conduz os projetos e solicita aprovações; o Patrocinador aprova.
 */
export type Papel = 'Patrocinador Geral' | 'Patrocinador VMware' | 'PMO' | 'Técnico' | 'Técnico VMware/Servidor' | 'Técnico Storage' | 'Técnico Client' | 'Técnico Servidores' | 'Cliente';
export const PAPEIS: Papel[] = ['Patrocinador Geral', 'Patrocinador VMware', 'PMO', 'Técnico', 'Técnico VMware/Servidor', 'Técnico Storage', 'Técnico Client', 'Técnico Servidores', 'Cliente'];

/** Mantém a chave interna legada Técnico para o perfil VMware. */
export const nomePapel = (p: Papel): string => p === 'Técnico' ? 'Técnico VMware' : p;
export const ehTecnicoImplementacao = (p: Papel): boolean => p === 'Técnico' || p === 'Técnico VMware/Servidor';
export const ehTecnicoNovaArea = (p: Papel): boolean => p === 'Técnico Storage' || p === 'Técnico Client' || p === 'Técnico Servidores';
export const temPortfolioPorCliente = (p: Papel): boolean => p === 'PMO' || p === 'Patrocinador VMware';

export type Acao =
  | 'criarProjeto' | 'editarProjeto' | 'excluirProjeto'
  | 'solicitarGate' | 'aprovarGate'
  | 'aprovarCadastro'       // aprovar o cadastro de um projeto (G1)
  | 'gerenciarAtividades'   // incluir, excluir, mudar nome/fase/datas/marco
  | 'atualizarAtividade'    // status, % e observação
  | 'criarSubatividade'     // incluir subatividade dentro de uma atividade (atualização semanal)
  | 'editarRisco' | 'responderPendencia' | 'enviarDocumento';

const MATRIZ: Record<Papel, Acao[]> = {
  // só aprova os gates G2 a G4 e visualiza; não cria, não edita, não exclui
  'Patrocinador Geral': ['aprovarGate'],
  'Patrocinador VMware': ['aprovarGate'],
  // cadastra, edita e conduz os projetos; envia para aprovação do patrocinador; exclui projetos
  PMO: ['criarProjeto', 'editarProjeto', 'excluirProjeto', 'aprovarCadastro', 'solicitarGate', 'gerenciarAtividades', 'atualizarAtividade', 'criarSubatividade', 'editarRisco', 'responderPendencia', 'enviarDocumento'],
  'Técnico': ['atualizarAtividade', 'criarSubatividade', 'enviarDocumento'],
  'Técnico VMware/Servidor': ['atualizarAtividade', 'criarSubatividade', 'enviarDocumento'],
  // Áreas independentes: não herdam ações de implementação VMware.
  'Técnico Storage': [],
  'Técnico Client': [],
  'Técnico Servidores': [],
  // só consulta os projetos do seu órgão: atividades, dashboard e cronograma
  Cliente: []
};

export const DESCRICAO_PAPEL: Record<Papel, string> = {
  'Patrocinador Geral': 'Visualiza todos os projetos e aprova os gates G2 a G4',
  'Patrocinador VMware': 'Visualiza e aprova apenas projetos VMware e Omnissa',
  PMO: 'Cria projetos (já ativos), aprova cadastros de outros, edita e exclui; solicita os gates G2 a G4 ao patrocinador',
  'Técnico': 'Atualiza as atividades, inclui subatividades e envia documentos',
  'Técnico VMware/Servidor': 'Utiliza as funcionalidades de implementação VMware e Omnissa; alterne para Servidores para acessar a pré-venda',
  'Técnico Storage': 'Perfil exclusivo da área de Storage',
  'Técnico Client': 'Perfil exclusivo da área de Client',
  'Técnico Servidores': 'Perfil de pré-venda de servidores',
  Cliente: 'Acompanha os projetos do seu órgão: atividades, dashboard e cronograma'
};

/** Sigla exibida no cabeçalho conforme o perfil. */
export const SIGLA_PAPEL: Record<Papel, string> = { 'Patrocinador Geral': 'PAT', 'Patrocinador VMware': 'VMW', PMO: 'PMO', 'Técnico': 'TVM', 'Técnico VMware/Servidor': 'SRV', 'Técnico Storage': 'STG', 'Técnico Client': 'CLT', 'Técnico Servidores': 'SRV', Cliente: 'CLI' };

export const pode = (papel: Papel, acao: Acao): boolean => MATRIZ[papel].includes(acao);

const CHAVE = 'portal-pmo-papel-teste-v2';
export function papelSalvo(): Papel {
  try {
    const p = localStorage.getItem(CHAVE) as Papel | null;
    if (p && PAPEIS.includes(p)) return p;
    // perfis antigos: GP virou PMO
    const antigo = localStorage.getItem('portal-pmo-papel-teste');
    return antigo === 'Técnico' ? 'Técnico' : 'PMO';
  } catch { return 'PMO'; }
}
export function salvarPapel(p: Papel) { try { localStorage.setItem(CHAVE, p); } catch { /* sem armazenamento */ } }

/** Converte o valor da função do Entra ID (App Role) no perfil do portal. Valores desconhecidos são ignorados. */
export function papelDaFuncao(valor: string): Papel | null {
  const v = valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const valorRole = v.replace(/[\s._-]/g, '');
  // A role legada 'Patrocinador' não é convertida em Geral: atribuí-la automaticamente daria acesso amplo indevido.
  return valorRole === 'pmo' ? 'PMO' : valorRole === 'patrocinadorgeral' ? 'Patrocinador Geral'
    : valorRole === 'patrocinadorvmware' ? 'Patrocinador VMware'
    : ['tecnico', 'tecnicovmware'].includes(valorRole) ? 'Técnico'
    : ['tecnicovmwareservidor', 'tecnicovmwareservidores', 'tecnicoservidorvmware', 'tecnicoservidoresvmware'].includes(valorRole) ? 'Técnico VMware/Servidor'
    : valorRole === 'tecnicostorage' ? 'Técnico Storage'
    : valorRole === 'tecnicoclient' ? 'Técnico Client'
    : ['tecnicoservidor', 'tecnicoservidores'].includes(valorRole) ? 'Técnico Servidores'
    : valorRole === 'cliente' ? 'Cliente' : null;
}

/** A role combinada permite as duas experiências, sem conceder outras BUs. */
export function expandirPapeis(papeis: Papel[]): Papel[] {
  return [...new Set([...papeis, ...(papeis.includes('Técnico VMware/Servidor') ? ['Técnico Servidores' as const] : [])])];
}
