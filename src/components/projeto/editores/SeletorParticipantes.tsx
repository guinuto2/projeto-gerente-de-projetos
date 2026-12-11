import { useId, useState } from 'react';
import type { MembroEquipe } from '../../../types/models';
import { ehEmail, nomeParticipante, normalizarParticipantes } from '../../../lib/participantes';

/**
 * Escolha de quem participou da atividade: marca pessoas da equipe do projeto
 * e permite incluir quem não está na equipe (ex.: alguém do cliente), pelo nome.
 */
export function SeletorParticipantes({ equipe, valor, responsavel = '', aoMudar, desabilitado = false }: {
  equipe: MembroEquipe[]; valor: string[]; responsavel?: string; aoMudar: (v: string[]) => void; desabilitado?: boolean;
}) {
  const id = useId();
  const [outro, setOutro] = useState('');
  const membros = equipe.filter(m => m.email && m.email.toLowerCase() !== responsavel.toLowerCase());
  const marcado = (email: string) => valor.some(v => v.toLowerCase() === email.toLowerCase());
  const alternar = (email: string) =>
    aoMudar(marcado(email) ? valor.filter(v => v.toLowerCase() !== email.toLowerCase()) : normalizarParticipantes([...valor, email], responsavel));
  // quem não é da equipe (ou foi tirado dela depois) aparece como etiqueta removível
  const externos = valor.filter(v => !ehEmail(v) || !membros.some(m => m.email.toLowerCase() === v.toLowerCase()));
  const incluir = () => {
    const nome = outro.trim();
    if (!nome) return;
    const doTime = equipe.find(m => m.nome.trim().toLowerCase() === nome.toLowerCase() && m.email);
    aoMudar(normalizarParticipantes([...valor, doTime ? doTime.email : nome], responsavel));
    setOutro('');
  };

  return (
    <fieldset className="participantes" disabled={desabilitado}>
      <legend>Participantes <span className="sub">(além do responsável)</span></legend>
      {membros.length > 0 && (
        <div className="participantesEquipe" role="group" aria-label="Equipe do projeto">
          {membros.map(m => (
            <button key={m.email} type="button" className="participanteOpcao" aria-pressed={marcado(m.email)} onClick={() => alternar(m.email)}>
              <i aria-hidden="true">{marcado(m.email) ? '✓' : '+'}</i>{m.nome}<span>{m.funcao}</span>
            </button>
          ))}
        </div>
      )}
      {externos.length > 0 && (
        <ul className="participantesExternos" aria-label="Outras pessoas">
          {externos.map(v => (
            <li key={v}>{nomeParticipante(v, equipe)}
              <button type="button" aria-label={`Tirar ${nomeParticipante(v, equipe)}`} onClick={() => aoMudar(valor.filter(x => x !== v))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="participantesOutro">
        <label htmlFor={`${id}-outro`} className="sr-only">Outra pessoa (fora da equipe)</label>
        <input id={`${id}-outro`} className="ctl" value={outro} maxLength={120} placeholder="Outra pessoa (ex.: Ana, do cliente)"
          onChange={e => setOutro(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); incluir(); } }} />
        <button type="button" className="btn pq" onClick={incluir} disabled={!outro.trim()}>Adicionar</button>
      </div>
    </fieldset>
  );
}
