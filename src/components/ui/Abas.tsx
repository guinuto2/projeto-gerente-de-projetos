import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface Aba { id: string; rotulo: string; contagem?: number }

/**
 * Abas com rolagem lateral quando não cabem (celular): setas ‹ › e esmaecido nas bordas só quando há mais abas
 * daquele lado, rolagem que encaixa nas abas e a aba escolhida sempre centralizada. O conteúdo "direita"
 * (ex.: Exportar cronograma) fica fora da faixa que rola.
 */
export function Abas({ abas, ativa, aoMudar, direita }: { abas: Aba[]; ativa: string; aoMudar: (id: string) => void; direita?: ReactNode }) {
  const faixa = useRef<HTMLDivElement>(null);
  const [lados, setLados] = useState({ esquerda: false, direita: false });

  const medir = useCallback(() => {
    const f = faixa.current;
    if (!f) return;
    setLados({ esquerda: f.scrollLeft > 4, direita: f.scrollLeft + f.clientWidth < f.scrollWidth - 4 });
  }, []);

  // a aba escolhida fica visível (centralizada) ao abrir e ao trocar de aba
  useEffect(() => {
    const f = faixa.current;
    const aba = f?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (f && aba) {
      const alvo = aba.offsetLeft - (f.clientWidth - aba.offsetWidth) / 2;
      if (typeof f.scrollTo === 'function') f.scrollTo({ left: Math.max(0, alvo), behavior: 'smooth' });
    }
    medir();
  }, [ativa, abas.length, medir]);

  useEffect(() => {
    const f = faixa.current;
    if (!f || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(medir);
    obs.observe(f);
    return () => obs.disconnect();
  }, [medir]);

  const rolar = (sentido: 1 | -1) => {
    const f = faixa.current;
    if (f) f.scrollBy({ left: sentido * Math.max(120, f.clientWidth * 0.7), behavior: 'smooth' });
  };

  // setas do teclado trocam de aba (padrão de acessibilidade de abas)
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    const i = abas.findIndex(a => a.id === ativa);
    const proxima = e.key === 'Home' ? 0 : e.key === 'End' ? abas.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length;
    e.preventDefault();
    aoMudar(abas[proxima].id);
    requestAnimationFrame(() => faixa.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };

  return (
    <div className={`abasCaixa ${lados.esquerda ? 'maisEsquerda' : ''} ${lados.direita ? 'maisDireita' : ''}`}>
      <div className="abasTrilho">
        <button type="button" className="abasSeta esquerda" aria-label="Ver abas anteriores" tabIndex={-1} onClick={() => rolar(-1)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <div className="abas" role="tablist" ref={faixa} onScroll={medir} onKeyDown={teclado}>
          {abas.map(a => (
            <button key={a.id} type="button" role="tab" className={`aba ${a.id === ativa ? 'on' : ''}`} aria-selected={a.id === ativa}
              tabIndex={a.id === ativa ? 0 : -1} onClick={() => aoMudar(a.id)}>
              {a.rotulo}{a.contagem !== undefined && <span className="cnt">{a.contagem}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="abasSeta direita" aria-label="Ver mais abas" tabIndex={-1} onClick={() => rolar(1)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
      </div>
      {direita && <div className="abasDireita">{direita}</div>}
    </div>
  );
}
