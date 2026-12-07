import type { Papel } from '../../lib/permissoes';

const VMWARE = 'Técnico VMware/Servidor';
const SERVIDORES = 'Técnico Servidores';

/** O interruptor substitui o select somente para quem tem as duas experiências da role combinada. */
export function podeAlternarPerfilServidor(disponiveis: readonly Papel[]): boolean {
  return disponiveis.length === 2 && disponiveis.includes(VMWARE) && disponiveis.includes(SERVIDORES);
}

export function AlternarPerfilServidor({ papel, aoTrocar }: { papel: Papel; aoTrocar: (p: Papel) => void }) {
  const servidores = papel === SERVIDORES;
  return (
    <button role="menuitemcheckbox" aria-checked={servidores} aria-label="BU Servidores (desmarcado: VMware)"
      type="button" className="menuItem perfilBuAlternar" onClick={() => aoTrocar(servidores ? VMWARE : SERVIDORES)}>
      <span className={`perfilBuNome${servidores ? '' : ' ativo'}`}>VMware</span>
      <span className={`interruptor ${servidores ? 'on' : ''}`} aria-hidden="true"><i /></span>
      <span className={`perfilBuNome${servidores ? ' ativo' : ''}`}>Servidores</span>
    </button>
  );
}
