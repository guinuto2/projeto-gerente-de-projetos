import { prefixoArea, type AreaTecnica } from '../../lib/areasTecnicas';
import { NavLink } from 'react-router-dom';

const itens = [
  { nome: 'Painel', caminho: '/', icone: 'painel' },
  { nome: 'Projetos', caminho: '/storage/projetos', icone: 'projetos' },
  { nome: 'Equipe', caminho: '/storage/equipe', icone: 'equipe' },
  { nome: 'Clientes', caminho: '/storage/clientes', icone: 'clientes' },
  { nome: 'Wiki', caminho: '/storage/wiki', icone: 'wiki' },
  { nome: 'Histórico', caminho: '/storage/historico', icone: 'historico' },
] as const;

type Icone = typeof itens[number]['icone'];
export const rotasArea = (area: AreaTecnica) => itens.map(i => i.caminho.replace('/storage', prefixoArea(area)));
export const ROTAS_STORAGE = rotasArea('Storage');

/** Links da BU Storage; usam o mesmo layout e estilos do menu principal. */
export function MenuStorage({ recolhida = false, area = 'Storage' }: { recolhida?: boolean; area?: AreaTecnica }) {
  return <>
    {itens.map(item => <NavLink key={item.caminho} to={item.caminho.replace('/storage', prefixoArea(area))} end title={recolhida ? item.nome : undefined}
      className={({ isActive }) => isActive ? 'ativo' : ''}>
      <IconeStorage nome={item.icone} /><span className="navTxt">{item.nome}</span>
    </NavLink>)}
  </>;
}

function IconeStorage({ nome }: { nome: Icone }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="navIco" aria-hidden="true">
    {nome === 'painel' && <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>}
    {nome === 'projetos' && <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="3.5" cy="6" r=".7" /><circle cx="3.5" cy="12" r=".7" /><circle cx="3.5" cy="18" r=".7" /></>}
    {nome === 'equipe' && <><circle cx="9" cy="7" r="3" /><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M17 4a3 3 0 0 1 0 6M22 21v-3a5 5 0 0 0-3-4.6" /></>}
    {nome === 'clientes' && <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 21v-4h6v4M8 7h2m4 0h2M8 11h2m4 0h2" /></>}
    {nome === 'wiki' && <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>}
    {nome === 'historico' && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
  </svg>;
}
