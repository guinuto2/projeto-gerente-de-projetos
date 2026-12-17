import { areaDoPapel, prefixoArea } from './lib/areasTecnicas';
import { temPortfolioPorCliente } from './lib/permissoes';
import { useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TelaInicial } from './components/layout/TelaInicial';
import { entradaSolicitada, solicitarEntrada } from './lib/acessoInicial';
import { modoPiloto } from './config/config';
import { ToastProvider } from './state/ToastContext';
import { PortalProvider } from './state/PortalContext';
import { PapelProvider, usePapel } from './state/PapelContext';
import { Cabecalho } from './components/layout/Cabecalho';

import { PortfolioPage } from './pages/PortfolioPage';
import { ProjetoPage } from './pages/ProjetoPage';
import { NovoProjetoPage } from './pages/NovoProjetoPage';
import { EditarProjetoPage } from './pages/EditarProjetoPage';
import { AtualizacaoPage } from './pages/AtualizacaoPage';
import { CronogramasPage } from './pages/CronogramasPage';

import { AreaTecnicaPage } from './pages/AreaTecnicaPage';
import { NovoProjetoStorage } from './components/storage/NovoProjetoStorage';
import { PainelStoragePage } from './pages/PainelStoragePage';
import { ProjetosStoragePage } from './pages/ProjetosStoragePage';
import { EquipeStoragePage } from './pages/EquipeStoragePage';
import { EquipeVmwarePage } from './pages/EquipeVmwarePage';
import { ClientesStoragePage } from './pages/ClientesStoragePage';
import { WikiPage } from './pages/WikiPage';

/**
 * HashRouter (#/projeto/...) para funcionar em qualquer hospedagem estática
 * sem regra de reescrita no servidor.
 */
export default function App() {
  const [acesso, setAcesso] = useState(entradaSolicitada);

  if (!acesso) return (
    <TelaInicial piloto={modoPiloto} aoEntrar={() => { solicitarEntrada(); setAcesso(true); }} />
  );

  return (
    <ToastProvider>
      <PapelProvider>
      <PortalProvider>
        <HashRouter>
          <Cabecalho />
          <RotasPortal />
        </HashRouter>
      </PortalProvider>
      </PapelProvider>
    </ToastProvider>
  );
}

function RotasPortal() {
  const { papel } = usePapel();
  const area = areaDoPapel(papel);
  if (area) {
    const prefixo = prefixoArea(area);
    return <Routes key={area}>
      <Route path="/" element={<PainelStoragePage area={area} />} />
      <Route path={`${prefixo}/projetos`} element={<ProjetosStoragePage area={area} />} />
      <Route path={`${prefixo}/equipe`} element={<EquipeStoragePage area={area} />} />
      <Route path={`${prefixo}/clientes`} element={<ClientesStoragePage area={area} />} />
      <Route path={`${prefixo}/wiki`} element={<WikiPage />} />
      <Route path={`${prefixo}/historico`} element={<AreaTecnicaPage />} />
      <Route path={`${prefixo}/novo`} element={<NovoProjetoStorage area={area} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>;
  }
  return (
          <Routes>
            <Route path="/" element={<PortfolioPage />} />
            {temPortfolioPorCliente(papel) && <Route path="/projetos" element={<PortfolioPage listaCompleta />} />}
            {papel === 'Patrocinador VMware' && <Route path="/equipe" element={<EquipeVmwarePage />} />}
            <Route path="/projeto/:codigo" element={<ProjetoPage />} />
            <Route path="/projeto/:codigo/:aba" element={<ProjetoPage />} />
            <Route path="/novo" element={<NovoProjetoPage />} />
            <Route path="/editar/:codigo" element={<EditarProjetoPage />} />
            <Route path="/atualizar" element={<AtualizacaoPage />} />
            <Route path="/cronogramas" element={<CronogramasPage />} />
            <Route path="/wiki" element={<WikiPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
  );
}
