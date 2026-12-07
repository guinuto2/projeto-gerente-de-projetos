import { prefixoArea, type AreaTecnica } from './areasTecnicas';
import { ativo, contagem, desatualizado, diasSemAtualizacao, GRUPOS_ATIVOS, type ProjetoStorage } from './painelStorage';
import type { OpcaoStorage } from './projetosStorage';

export function linkProjetoStorage(id: string, area: AreaTecnica = 'Storage'): string {
  return `${prefixoArea(area)}/projetos?${new URLSearchParams({ projeto: id })}`;
}

export function linkCarteiraStorage(t: OpcaoStorage, area: AreaTecnica = 'Storage'): string {
  const params = new URLSearchParams({ responsavel: t.nome });
  if (t.id) params.set('tecnico', t.id);
  return `${prefixoArea(area)}/projetos?${params}`;
}

/** Somente os técnicos ativos do cadastro da BU, inclusive quem está sem projetos. */
export function equipeStorage(tecnicos: OpcaoStorage[], projetos: ProjetoStorage[], hoje: string) {
  return [...tecnicos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(t => {
    // No SharePoint o vínculo é pelo ID; nomes são usados apenas na demonstração sem IDs.
    const carteira = projetos.filter(p => t.id ? p.responsavelId === t.id : p.responsavel.trim() === t.nome);
    const ativos = carteira.filter(ativo);
    const c = contagem(carteira);
    const ultima = carteira.map(p => p.modificado).filter(Boolean).sort().pop() || '';
    return {
      tecnico: t, ativos: ativos.length, execucao: c.execucao, concluidos: c.concluido,
      atrasados: ativos.filter(p => desatualizado(p, hoje)).length,
      ultima,
      segmentos: GRUPOS_ATIVOS.map(grupo => ({ grupo, n: c[grupo] })).filter(s => s.n > 0),
      // Mostra os cinco que precisam de atenção primeiro; sem data fica por último.
      projetos: [...ativos].sort((a, b) => Number(!a.modificado) - Number(!b.modificado)
        || diasSemAtualizacao(b, hoje) - diasSemAtualizacao(a, hoje) || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 5),
    };
  });
}

export function haDiasStorage(dias: number): string {
  return dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
}
