import { useEffect, useId, useRef, useState } from 'react';

interface ChipsProps<T extends string> {
  opcoes: readonly T[];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
  formatar?: (v: T) => string;
}

/**
 * Grupo de filtros de seleção única.
 * No computador: as opções lado a lado (abas). No celular: um botão "Filtrar" com a opção escolhida, que abre uma janela
 * de baixo para cima com as opções (o CSS mostra uma forma ou a outra).
 */
export function Chips<T extends string>({ opcoes, valor, aoMudar, rotulo, formatar }: ChipsProps<T>) {
  const [aberto, setAberto] = useState(false);
  const texto = (o: T) => (formatar ? formatar(o) : o);
  // a primeira opção é a "sem filtro" (Todas, Todos…): com outra escolhida, o botão mostra que há filtro aplicado
  const comFiltro = valor !== opcoes[0];
  return (
    <>
      <div className="chips" role="group" aria-label={rotulo}>
        {opcoes.map(o => (
          <button key={o} type="button" className={`chip ${o === valor ? 'on' : ''}`} aria-pressed={o === valor} onClick={() => aoMudar(o)}>
            {texto(o)}
          </button>
        ))}
      </div>
      <button type="button" className={`chipsBotao ${comFiltro ? 'comFiltro' : ''}`} aria-haspopup="dialog" aria-expanded={aberto}
        aria-label={`${rotulo}: ${texto(valor)}`} onClick={() => setAberto(true)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z" /></svg>
        <span className="chipsBotaoTexto">{texto(valor)}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {aberto && <JanelaFiltro rotulo={rotulo} opcoes={opcoes} valor={valor} texto={texto}
        aoEscolher={o => { aoMudar(o); setAberto(false); }} aoFechar={() => setAberto(false)} />}
    </>
  );
}

function JanelaFiltro<T extends string>({ rotulo, opcoes, valor, texto, aoEscolher, aoFechar }: {
  rotulo: string; opcoes: readonly T[]; valor: T; texto: (o: T) => string; aoEscolher: (o: T) => void; aoFechar: () => void;
}) {
  const idTitulo = useId();
  const escolhida = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    escolhida.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [aoFechar]);
  return (
    <>
      <div className="fundoDr" onClick={aoFechar} />
      <div className="chipsJanela" role="dialog" aria-modal="true" aria-labelledby={idTitulo}>
        <div className="chipsJanelaTopo">
          <h2 id={idTitulo} className="h3">{rotulo}</h2>
          <button type="button" className="btn pq" onClick={aoFechar}>Fechar</button>
        </div>
        <div className="chipsJanelaOpcoes">
          {opcoes.map(o => (
            <button key={o} ref={o === valor ? escolhida : undefined} type="button" className="chipsOpcao" aria-pressed={o === valor} onClick={() => aoEscolher(o)}>
              <span>{texto(o)}</span>
              {o === valor && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
