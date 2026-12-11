import { areaDoPapel } from '../../lib/areasTecnicas';
import { AlternarPerfilServidor, podeAlternarPerfilServidor } from './AlternarPerfilServidor';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Sino } from './Sino';
import { MenuStorage } from './MenuStorage';
import { AgendaCabecalho } from './AgendaCabecalho';
import { usePortal } from '../../state/PortalContext';
import { useToast } from '../../state/ToastContext';
import { config } from '../../config/config';
import { usePapel } from '../../state/PapelContext';
import { SIGLA_PAPEL, nomePapel, ehTecnicoImplementacao, ehTecnicoNovaArea, temPortfolioPorCliente, type Papel } from '../../lib/permissoes';
import { aplicarTema, temaSalvo, type Tema } from '../../lib/tema';
import { ehPatrocinador } from '../../lib/patrocinadores';

const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';

export function Cabecalho() {
  // celular: o menu fica recolhido atrás do botão ☰ e fecha sozinho ao trocar de página
  const [menuAberto, setMenuAberto] = useState(false);
  const local = useLocation();
  const navegar = useNavigate();
  useEffect(() => { setMenuAberto(false); }, [local.pathname]);
  const { fonte, usuario, sincronizando, ocupado, atualizadoEm, atualizar, restaurarPiloto } = usePortal();
  const toast = useToast();
  const { papel, trocar, pode, disponiveis } = usePapel();
  const sigla = SIGLA_PAPEL[papel];
  const novaArea = ehTecnicoNovaArea(papel);
  const area = areaDoPapel(papel);
  const alternavel = podeAlternarPerfilServidor(disponiveis);
  // o título da aba do navegador acompanha o perfil
  useEffect(() => { document.title = `${sigla} · Central Systech`; }, [sigla]);
  const piloto = fonte.modo === 'piloto';
  // barra lateral aberta ou fechada (só ícones); a escolha fica guardada neste navegador
  const [recolhida, setRecolhida] = useState(() => { try { return localStorage.getItem('portal-pmo-lateral-recolhida') === '1'; } catch { return false; } });
  useEffect(() => {
    document.documentElement.classList.toggle('lateralRecolhida', recolhida);
    try { localStorage.setItem('portal-pmo-lateral-recolhida', recolhida ? '1' : '0'); } catch { /* sem armazenamento */ }
    return () => document.documentElement.classList.remove('lateralRecolhida');
  }, [recolhida]);
  const classe = ({ isActive }: { isActive: boolean }) => (isActive ? 'ativo' : '');

  return (
    <header className={`header${alternavel ? ' perfilBuAlternavel' : ''}`}>
      {(ocupado || sincronizando) && <div className="barraCarregando" role="progressbar" aria-label="Carregando" />}
      {/* abre e fecha a barra lateral (só no computador; no celular continua a barra no topo) */}
      <button type="button" className="recolherLateral" aria-pressed={recolhida}
        aria-label={recolhida ? 'Abrir a barra lateral' : 'Fechar a barra lateral'} title={recolhida ? 'Abrir a barra lateral' : 'Fechar a barra lateral'}
        onClick={() => setRecolhida(v => !v)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" />{recolhida ? <path d="m13 10 2 2-2 2" /> : <path d="m16 10-2 2 2 2" />}
        </svg>
      </button>
      <div className="headerIn">
        <NavLink className="logo" to="/" aria-label="Central Systech"><div className="marca" title={`Perfil: ${nomePapel(papel)}`}>{sigla}</div><img className="marcaSystech" src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="32" height="32" /><div className="logoTxt">Central Systech</div></NavLink>
        <button type="button" className="menuBtn" aria-label={menuAberto ? 'Fechar o menu' : 'Abrir o menu'} aria-expanded={menuAberto} aria-controls="menu-portal"
          onClick={() => setMenuAberto(v => !v)}>{menuAberto ? '✕' : '☰'}</button>
        <nav id="menu-portal" className={`nav ${menuAberto ? 'aberto' : ''}`} aria-label={area ? `BU ${area}` : 'Portal'}>
          {area ? <>
            <h2 className="navTxt tituloBuStorage">BU {area}</h2>
            <MenuStorage recolhida={recolhida} area={area} />
          </> : <>
          <NavLink to="/" end className={classe} title={recolhida ? 'Portfólio' : undefined}><IconeNav nome="portfolio" /><span className="navTxt">Portfólio</span></NavLink>
          {temPortfolioPorCliente(papel) && <NavLink to="/projetos" end className={classe} title={recolhida ? 'Projetos' : undefined}><IconeNav nome="projetos" /><span className="navTxt">Projetos</span></NavLink>}
          {pode('criarProjeto') && <NavLink to="/novo" className={classe} title={recolhida ? 'Novo projeto' : undefined}><IconeNav nome="novo" /><span className="navTxt">Novo projeto</span></NavLink>}
          {!novaArea && <NavLink to="/cronogramas" className={classe} title={recolhida ? 'Cronograma de execução' : undefined}><IconeNav nome="cronogramas" /><span className="navTxt">Cronograma de execução</span></NavLink>}
          {pode('atualizarAtividade') && <NavLink to="/atualizar" className={classe} title={recolhida ? 'Atualizar status' : undefined}><IconeNav nome="atualizar" /><span className="navTxt">Atualizar status</span></NavLink>}
          {ehTecnicoImplementacao(papel) && <NavLink to="/wiki" className={classe} title={recolhida ? 'Wiki' : undefined}><IconeNav nome="wiki" /><span className="navTxt">Wiki</span></NavLink>}
          {(papel === 'PMO' || ehPatrocinador(papel)) && <NavLink to="/financeiro" className={classe} title={recolhida ? 'Financeiro' : undefined}><IconeNav nome="financeiro" /><span className="navTxt">Financeiro</span></NavLink>}
          </>}
        </nav>
        {config.dataSimulada && <span className="dataSimulada" title="config.js: dataSimulada">Data simulada · {config.dataSimulada.split('-').reverse().join('/')}</span>}
        {papel !== 'Cliente' && <AgendaCabecalho mostrarAtividade={!novaArea} />}
        {papel !== 'Cliente' && <Sino />}
        <img className="logoAniversarioHeader" src={`${import.meta.env.BASE_URL}Systech20anos.png`}
          alt="Systech — 20 anos" width="806" height="180" />
        <MenuUsuario nome={piloto ? 'Modo piloto' : usuario} piloto={piloto} papel={papel} disponiveis={disponiveis}
          status={piloto ? 'Modo piloto · sem conexão' : sincronizando ? 'SharePoint · atualizando…' : `SharePoint · atualizado às ${atualizadoEm}`}
          sincronizando={sincronizando}
          aoAtualizar={() => atualizar(true)}
          aoTrocarPapel={p => { trocar(p); if (alternavel && local.pathname !== '/') navegar('/', { replace: true }); }}
          aoSair={() => fonte.sair()}
          aoRestaurar={async () => {
            if (!confirm('Desfazer todas as alterações feitas no modo piloto neste navegador?')) return;
            await restaurarPiloto(); toast('Dados do piloto restaurados.');
          }} />
      </div>
    </header>
  );
}

interface MenuProps {
  nome: string; piloto: boolean; papel: Papel; status: string; sincronizando: boolean;
  aoAtualizar: () => void; aoTrocarPapel: (p: Papel) => void; aoSair: () => void; aoRestaurar: () => void;
  disponiveis: Papel[];
}

/** Botão com as iniciais que abre um pequeno menu: Teams, SharePoint, atualizar, modo escuro, perfil e sair. */
function MenuUsuario({ nome, piloto, papel, disponiveis, status, sincronizando, aoAtualizar, aoTrocarPapel, aoSair, aoRestaurar }: MenuProps) {
  const [aberto, setAberto] = useState(false);
  const [tema, setTema] = useState<Tema>(temaSalvo);
  const trocarTema = () => { const t: Tema = tema === 'escuro' ? 'claro' : 'escuro'; setTema(t); aplicarTema(t); };
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', tecla); };
  }, [aberto]);
  const urlSharePoint = `https://${config.sharepointHost}${config.sitePath}`;
  return (
    <div className="menuUsuario" ref={caixa}>
      <button type="button" className="btnMenu" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(a => !a)} title={nome}>
        <span className={`avatar ${piloto ? '' : 'on'}`}>{iniciais(nome)}</span>
        {/* nome e perfil: só aparecem na barra lateral do computador */}
        <span className="btnMenuTxt" aria-hidden="true"><span className="btnMenuNome">{nome}</span><span className="btnMenuPerfil">Perfil {nomePapel(papel)}</span></span>
        <span className="seta" aria-hidden="true">▾</span>
      </button>
      {aberto && (
        <div className="menuCaixa" role="menu">
          <div className="menuTopo">
            <b>{nome}</b>
            <span className="sub"><span className={`pontoCx ${piloto ? '' : 'on'}`} /> {status}</span>
          </div>
          <a role="menuitem" className="menuItem" href="https://teams.microsoft.com/" target="_blank" rel="noopener noreferrer" onClick={() => setAberto(false)}>
            <span className="ico ico-teams" aria-hidden="true">T</span>Abrir Teams <span className="ext">↗</span>
          </a>
          <a role="menuitem" className="menuItem" href={urlSharePoint} target="_blank" rel="noopener noreferrer" onClick={() => setAberto(false)}>
            <span className="ico ico-sp" aria-hidden="true">S</span>Abrir SharePoint <span className="ext">↗</span>
          </a>
          <div className="menuSep" />
          {!piloto && (
            <button role="menuitem" type="button" className="menuItem" disabled={sincronizando} onClick={() => { aoAtualizar(); setAberto(false); }}>
              <span className="ico" aria-hidden="true">↻</span>{sincronizando ? 'Atualizando…' : 'Atualizar dados'}
            </button>
          )}
          <button role="menuitemcheckbox" aria-checked={tema === 'escuro'} type="button" className="menuItem" onClick={trocarTema}>
            <span className="ico" aria-hidden="true">{tema === 'escuro' ? '☾' : '☀'}</span>Modo escuro
            <span className={`interruptor ${tema === 'escuro' ? 'on' : ''}`} aria-hidden="true"><i /></span>
          </button>
          {podeAlternarPerfilServidor(disponiveis) ? <AlternarPerfilServidor papel={papel} aoTrocar={aoTrocarPapel} /> : disponiveis.length > 1 ? (
            <label className="menuItem menuPerfil">
              <span className="ico" aria-hidden="true">◐</span>{piloto ? 'Perfil (piloto)' : 'Perfil'}
              <select value={papel} onChange={e => aoTrocarPapel(e.target.value as Papel)}>{disponiveis.map(p => <option key={p} value={p}>{nomePapel(p)}</option>)}</select>
            </label>
          ) : (
            <div className="menuItem menuPerfil" title="Perfil atribuído no Entra ID"><span className="ico" aria-hidden="true">◐</span>Perfil<b style={{ marginLeft: 'auto' }}>{nomePapel(papel)}</b></div>
          )}
          <div className="menuSep" />
          {piloto
            ? <button role="menuitem" type="button" className="menuItem" onClick={() => { setAberto(false); aoRestaurar(); }}><span className="ico" aria-hidden="true">⟲</span>Restaurar piloto</button>
            : <button role="menuitem" type="button" className="menuItem" onClick={aoSair}><span className="ico" aria-hidden="true">⎋</span>Sair</button>}
        </div>
      )}
    </div>
  );
}

/** Ícones do menu (só desenho; o texto do link continua o mesmo). */
function IconeNav({ nome }: { nome: 'portfolio' | 'projetos' | 'novo' | 'cronogramas' | 'atualizar' | 'wiki' | 'financeiro' }) {
  const p = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, className: 'navIco' };
  switch (nome) {
    case 'portfolio': return <svg {...p}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>;
    case 'projetos': return <svg {...p}><path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1" /></svg>;
    case 'novo': return <svg {...p}><path d="M12 5v14M5 12h14" /></svg>;
    case 'cronogramas': return <svg {...p}><path d="M4 6h10M4 12h16M4 18h7" /></svg>;
    case 'atualizar': return <svg {...p}><path d="M20 6 9 17l-5-5" /></svg>;
    case 'wiki': return <svg {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>;
    default: return <svg {...p}><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>;
  }
}
