import type { ProjetoStorage } from './painelStorage';
import { somarDiasCorridos } from './datas';

/**
 * Projetos FICTÍCIOS da BU Storage para o modo piloto (demonstração do painel). Sempre os mesmos,
 * com as datas contadas a partir de `hoje`. Nomes de pessoas e clientes são inventados.
 */
export function projetosStorageDemonstracao(hoje: string): ProjetoStorage[] {
  const responsaveis = ['Ana Ribeiro', 'Bruno Lima', 'Carla Mendes', 'Diego Souza', 'Elisa Prado', 'Fábio Teixeira'];
  const fabricantes = ['Dell', 'NetApp', 'Pure Storage', 'HPE', 'Hitachi', 'Commvault', 'Veeam', 'IBM', 'Huawei', 'Infinidat', 'Brocade', 'Lenovo'];
  // poucos fabricantes concentram a carteira (como numa carteira real)
  const pesos = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11].map(k => fabricantes[k]);
  const clientes = ['Cliente Alfa', 'Cliente Beta', 'Cliente Gama', 'Cliente Delta', 'Cliente Épsilon', 'Cliente Zeta', 'Cliente Eta', 'Cliente Teta'];
  const solucoes = ['Renovação de storage primário', 'Backup imutável', 'Replicação entre sites', 'Expansão de capacidade', 'Migração de array', 'SAN e switches FC', 'Arquivamento em objeto', 'Prova de conceito'];
  // [responsável, status, dias sem atualização] — distribuição pensada para mostrar todos os casos do painel
  const plano: [number, string, number][] = [
    [0, 'Em andamento', 2], [0, 'Em andamento', 5], [0, 'Em andamento', 9], [0, 'Em andamento', 12], [0, 'Em andamento', 21], [0, 'Aguardando cliente', 4],
    [0, 'Aguardando cliente', 26], [0, 'Aguardando cliente', 33], [0, 'Aguardando cliente', 18], [0, 'Aguardando cliente', 40], [0, 'Aguardando cliente', 19],
    [1, 'Em andamento', 1], [1, 'Em andamento', 6], [1, 'Aguardando fabricante', 3], [1, 'Aguardando fabricante', 10], [1, 'Aguardando fabricante', 22],
    [1, 'Aguardando cliente', 7], [1, 'Aguardando cliente', 11], [1, 'Aguardando cliente', 28], [1, 'Aguardando cliente', 17],
    [2, 'Em andamento', 3], [2, 'Em andamento', 4], [2, 'Em andamento', 8], [2, 'Em andamento', 14], [2, 'Em andamento', 20], [2, 'Em andamento', 25],
    [3, 'Aguardando fabricante', 2], [3, 'Aguardando fabricante', 6], [3, 'Aguardando fabricante', 9], [3, 'Aguardando fabricante', 13], [3, 'Aguardando cliente', 30],
    [4, 'Em andamento', 5], [4, 'Em andamento', 7], [4, 'Aguardando fabricante', 12], [4, 'Aguardando cliente', 16], [4, 'Aguardando cliente', 24],
    [5, 'Aberto', 20], [5, 'Aberto', 27],
  ];
  const encerrados: [number, string, number][] = [];
  for (let i = 0; i < 26; i++) encerrados.push([i % responsaveis.length, i % 4 === 3 ? 'Cancelado' : 'Concluído', 30 + i * 7]);
  return [...plano, ...encerrados].map(([r, status, dias], i) => {
    const abertura = somarDiasCorridos(hoje, -(dias + 20 + (i % 9) * 6));
    return {
      id: String(i + 1),
      nome: `${solucoes[i % solucoes.length]} · ${clientes[(i * 3) % clientes.length]}`,
      cliente: clientes[(i * 3) % clientes.length],
      clienteId: String(((i * 3) % clientes.length) + 1),
      responsavel: responsaveis[r],
      comercial: ['Comercial Norte', 'Comercial Sul', 'Comercial Centro'][i % 3],
      // fabricantes mais frequentes no começo da lista (como numa carteira real)
      fabricante: pesos[(i * 7) % pesos.length],
      status,
      abertura,
      prazo: status === 'Concluído' || status === 'Cancelado' ? '' : somarDiasCorridos(hoje, 10 + (i % 5) * 9),
      modificado: somarDiasCorridos(hoje, -dias),
      proximoMarco: status === 'Em andamento' ? 'Reunião de acompanhamento' : status === 'Aguardando cliente' ? 'Retorno do cliente' : status === 'Aguardando fabricante' ? 'Cotação do fabricante' : '',
      resultado: status === 'Cancelado' ? 'No-Go' : '',
      // parte dos projetos vem de licitação
      descricao: `Projeto de ${solucoes[i % solucoes.length].toLowerCase()} para o ${clientes[(i * 3) % clientes.length]}.`,
      solucao: i % 3 === 0 ? 'Array all-flash com replicação assíncrona e backup imutável.' : '',
      acompanhamento: status === 'Aguardando cliente' ? 'Proposta enviada; aguardando aprovação do cliente.' : status === 'Em andamento' ? 'Instalação agendada com o cliente.' : '',
      edital: i % 4 === 1 ? somarDiasCorridos(hoje, (i % 2 ? 1 : -1) * (5 + (i % 6) * 4)) : '',
    };
  });
}
