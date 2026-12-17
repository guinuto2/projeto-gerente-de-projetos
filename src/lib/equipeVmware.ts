import type { Atividade, Dados, Projeto, Tecnico } from '../types/models';
import { lancadaParaTecnico } from './dependencias';
import { aberta, tarefasDePonta } from './execucaoPortfolio';
import { tecnicosParaImplementacao } from './pessoas';
import { tarefaAtrasada } from './tarefasPatrocinador';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
const email = (valor?: string) => valor?.trim().toLowerCase() || '';

/** Recebe os projetos já limitados ao escopo do patrocinador. A carga conta projetos, e a agenda, tarefas. */
export function equipeVmware(tecnicos: Tecnico[], projetos: Projeto[], atividades: Dados['atividades'], hoje: string) {
  const ativos = projetos.filter(p => p.situacaoCadastro === 'Ativo').map(projeto => ({
    projeto,
    // Evita contar tanto a atividade principal quanto suas subtarefas.
    tarefas: tarefasDePonta(atividades[projeto.codigo] || []).filter(a => aberta(a) && lancadaParaTecnico(a)),
  }));

  return tecnicosParaImplementacao(tecnicos).map(tecnico => {
    const nome = normalizar(tecnico.nome);
    const contato = email(tecnico.email);
    const carteira: Projeto[] = [];
    const agenda: { projeto: Projeto; atividade: Atividade; atrasada: boolean }[] = [];
    for (const { projeto, tarefas } of ativos) {
      const membro = projeto.equipe.find(m => contato && email(m.email)
        ? contato === email(m.email) : nome && nome === normalizar(m.nome || ''));
      if (!membro) continue;
      carteira.push(projeto);
      const responsavel = contato || email(membro.email);
      if (!responsavel) continue;
      for (const atividade of tarefas) {
        if (email(atividade.responsavel) !== responsavel) continue;
        agenda.push({ projeto, atividade, atrasada: tarefaAtrasada(atividade, hoje) });
      }
    }
    agenda.sort((a, b) => (a.atividade.termino || '9999').localeCompare(b.atividade.termino || '9999'));

    return {
      id: tecnico._id || contato || nome,
      nome: tecnico.nome,
      grupo: (tecnico.funcaoCadastro ?? tecnico.funcao).trim().toLowerCase() === 'vmware' ? 'VMware' : 'VMware e Servidores',
      projetos: carteira,
      agenda,
      atrasadas: agenda.filter(t => t.atrasada).length,
    };
  });
}

export type MembroVmware = ReturnType<typeof equipeVmware>[number];

export function filtrarEquipeVmware(equipe: MembroVmware[], busca: string, situacao: string) {
  const termo = normalizar(busca);
  return equipe.filter(m => {
    if (situacao === 'disponivel' && m.projetos.length) return false;
    if (situacao === 'em-projeto' && !m.projetos.length) return false;
    if (situacao === 'atraso' && !m.atrasadas) return false;
    return !termo || normalizar(m.nome).includes(termo) ||
      m.projetos.some(p => normalizar(p.codigo).includes(termo) || normalizar(p.nome).includes(termo));
  });
}
