import { usePortal } from './PortalContext';

/** Cache da BU ativa: não consulta o SharePoint novamente ao navegar. */
export function useProjetosStorage() {
  const { projetosStorage, erroProjetosStorage, atualizar } = usePortal();
  return { projetos: projetosStorage, erro: erroProjetosStorage, recarregar: () => void atualizar(true) };
}
