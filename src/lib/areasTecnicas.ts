import type { Papel } from './permissoes';

/** As BUs de pré-venda compartilham o fluxo, mas nunca as carteiras. */
export type AreaTecnica = 'Storage' | 'Client' | 'Servidores';
export const AREAS_TECNICAS: readonly AreaTecnica[] = ['Storage', 'Client', 'Servidores'];
export const areaDoPapel = (papel: Papel): AreaTecnica | undefined => papel === 'Técnico Storage' ? 'Storage' : papel === 'Técnico Client' ? 'Client' : papel === 'Técnico Servidores' ? 'Servidores' : undefined;
export const prefixoArea = (area: AreaTecnica) => `/${area.toLowerCase()}`;
export const listaProjetosArea = (area: AreaTecnica) => `Portal Projetos ${area}`;
const valores = (v: unknown) => (Array.isArray(v) ? v : String(v ?? '').split(/[;,|]/)).map(x => String(x).trim().toLowerCase());
export const tecnicoDaArea = (area: AreaTecnica, funcao: unknown) => valores(funcao).some(v => area === 'Servidores' ? /^servidor(?:es)?(?:\s*\/\s*vmware)?$/.test(v) : v === area.toLowerCase());
export const fabricanteDaArea = (area: AreaTecnica, tipo: unknown) => valores(tipo).some(v => area === 'Servidores' ? /^servidor(?:es)?$/.test(v) : v === area.toLowerCase());
export const avisoDaArea = (area: AreaTecnica, n: { link?: string }) => new RegExp(`^${prefixoArea(area)}(?:/|[?#]|$)`).test(n.link || '');
