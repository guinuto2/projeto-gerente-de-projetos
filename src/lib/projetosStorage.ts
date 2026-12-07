import { diferencaDiasCorridos } from './datas';

export const STATUS_STORAGE = ['Aberto', 'Em andamento', 'Aguardando cliente', 'Aguardando fabricante', 'Concluído', 'Cancelado'] as const;
export interface OpcaoStorage { id: string; nome: string }
export interface CadastrosStorage { tecnicos: OpcaoStorage[]; comerciais: OpcaoStorage[]; fabricantes: OpcaoStorage[]; /** cadastro de clientes (vazio antes do provisionamento) */ clientes?: OpcaoStorage[] }
export interface NovoProjetoStorage {
  cliente: string; responsavel: string; comercial: string; fabricante: string;
  nome: string; descricao: string; solucao: string; status: typeof STATUS_STORAGE[number];
  resultado: string; abertura: string; prazo: string; marco: string; acompanhamento: string;
}
export function novoProjetoStorage(hoje: string): NovoProjetoStorage {
  return { cliente: '', responsavel: '', comercial: '', fabricante: '', nome: '', descricao: '', solucao: '', status: 'Aberto', resultado: '', abertura: hoje, prazo: '', marco: '', acompanhamento: '' };
}
export function validarProjetoStorage(p: NovoProjetoStorage, c: CadastrosStorage): string[] {
  const erros: string[] = [];
  if (!p.cliente.trim()) erros.push('Informe o cliente.');
  if (!p.nome.trim()) erros.push('Informe o nome do projeto.');
  if (!p.descricao.trim()) erros.push('Informe a descrição.');
  for (const [id, lista, rotulo] of [[p.responsavel, c.tecnicos, 'responsável de pré-venda'], [p.comercial, c.comerciais, 'comercial'], [p.fabricante, c.fabricantes, 'fabricante']] as const) {
    if (!lista.some(x => x.id === id)) erros.push(`Selecione um ${rotulo} ativo e válido.`);
  }
  if (!STATUS_STORAGE.includes(p.status)) erros.push('Selecione um status válido.');
  if (diferencaDiasCorridos(p.abertura, p.abertura) === null) erros.push('Informe uma data de abertura válida.');
  if (p.prazo) {
    const dias = diferencaDiasCorridos(p.abertura, p.prazo);
    if (dias === null || dias < 0) erros.push('O prazo deve ser uma data igual ou posterior à abertura.');
  }
  if ([p.nome, p.cliente, p.marco].some(x => x.trim().length > 255)) erros.push('Nome, cliente e próximo marco devem ter até 255 caracteres.');
  return erros;
}
