import type { Atividade, Dados } from '../types/models';

/**
 * Responsável herdado: a subatividade sem responsável próprio é do técnico responsável pela atividade principal
 * (subindo a cadeia de atividades-pai, se houver mais de um nível). Calculado na leitura — os dados gravados não mudam —,
 * então a subatividade acompanha a principal mesmo quando o responsável dela muda. A marca `responsavelHerdado`
 * permite às telas dizer "(da atividade principal)".
 */
export function herdarResponsavel(atividades: Atividade[]): Atividade[] {
  const porCodigo = new Map(atividades.map(a => [a.codigo, a]));
  const doPai = (a: Atividade): string => {
    const vistos = new Set<string>();
    let atual = a.pai ? porCodigo.get(a.pai) : undefined;
    while (atual && !vistos.has(atual.codigo)) {
      vistos.add(atual.codigo);
      if ((atual.responsavel || '').trim()) return atual.responsavel!.trim();
      atual = atual.pai ? porCodigo.get(atual.pai) : undefined;
    }
    return '';
  };
  let mudou = false;
  const saida = atividades.map(a => {
    if (!a.pai || (a.responsavel || '').trim()) return a;
    const herdado = doPai(a);
    if (!herdado) return a;
    mudou = true;
    return { ...a, responsavel: herdado, responsavelHerdado: true };
  });
  return mudou ? saida : atividades;
}

/** Aplica a herança em todos os projetos (devolve o mesmo objeto quando nada muda). */
export function comResponsavelHerdado<D extends Pick<Dados, 'atividades'>>(dados: D): D {
  let mudou = false;
  const atividades: Dados['atividades'] = {};
  for (const [cod, lista] of Object.entries(dados.atividades)) {
    const nova = herdarResponsavel(lista);
    if (nova !== lista) mudou = true;
    atividades[cod] = nova;
  }
  return mudou ? { ...dados, atividades } : dados;
}

/**
 * Ao trocar o responsável da atividade principal: as subatividades que estavam explicitamente com o responsável
 * anterior passam para o novo (as sem responsável próprio já acompanham pela herança; as de outro técnico ficam).
 */
export function subatividadesParaNovoResponsavel(atividades: Atividade[], principal: string, anterior: string, novo: string): Atividade[] {
  const a = (anterior || '').trim().toLowerCase(), n = (novo || '').trim().toLowerCase();
  if (!a || a === n) return [];
  return atividades.filter(s => s.pai === principal && !s.responsavelHerdado && (s.responsavel || '').trim().toLowerCase() === a);
}
