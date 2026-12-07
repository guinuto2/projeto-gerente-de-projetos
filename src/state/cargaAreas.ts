import type { AreaTecnica } from '../lib/areasTecnicas';
import type { ProjetoStorage } from '../lib/painelStorage';
import type { CadastrosStorage } from '../lib/projetosStorage';
import type { FonteDados } from '../services/FonteDados';

export interface CacheArea {
  cadastros: CadastrosStorage | null; projetos: ProjetoStorage[] | null;
  erroCadastros: string; erroProjetos: string;
}
export interface CargaArea {
  cadastros: PromiseSettledResult<CadastrosStorage>; projetos: PromiseSettledResult<ProjetoStorage[]>;
}
const mensagem = (e: unknown) => e instanceof Error ? e.message : String(e);
export async function lerCargaArea(f: FonteDados, area: AreaTecnica): Promise<CargaArea> {
  if (f.carregarArea) {
    try {
      const c = await f.carregarArea(area);
      return { cadastros: { status: 'fulfilled', value: c.cadastros }, projetos: { status: 'fulfilled', value: c.projetos } };
    } catch (reason) {
      return { cadastros: { status: 'rejected', reason }, projetos: { status: 'rejected', reason } };
    }
  }
  // Piloto (ou fonte antiga): não consulta outra BU como fallback.
  const [cadastros, projetos] = await Promise.allSettled([
    Promise.resolve().then(() => f.cadastrosStorage ? f.cadastrosStorage(area) : Promise.reject(new Error('Cadastros requerem conexão com o SharePoint.'))),
    Promise.resolve().then(() => f.projetosStorage ? f.projetosStorage(f.hoje(), area) : Promise.reject(new Error('Projetos indisponíveis.'))),
  ]);
  return { cadastros, projetos };
}
export function mesclarCargaArea(anterior: CacheArea | undefined, carga: CargaArea): CacheArea {
  return {
    cadastros: carga.cadastros.status === 'fulfilled' ? carga.cadastros.value : anterior?.cadastros ?? null,
    projetos: carga.projetos.status === 'fulfilled' ? carga.projetos.value : anterior?.projetos ?? null,
    erroCadastros: carga.cadastros.status === 'rejected' ? mensagem(carga.cadastros.reason) : '',
    erroProjetos: carga.projetos.status === 'rejected' ? mensagem(carga.projetos.reason) : '',
  };
}
