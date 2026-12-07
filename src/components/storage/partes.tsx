import type { KeyboardEvent } from 'react';
import { dma } from '../../lib/datas';
import { ativo, diasSemAtualizacao, DIAS_SEM_ATUALIZACAO, grupoDoStatus, type GrupoStorage, type ProjetoStorage } from '../../lib/painelStorage';
import { barrasAtualizacao, siglaFabricante } from '../../lib/listaStorage';

/** Peças visuais comuns às páginas de Storage (Projetos, Equipe, Clientes). */
/** Atalhos de status: "Concluído" reúne concluídos e perdidos (cancelados/No-Go). */
export const ATALHOS: { id: string; rotulo: string; grupos: GrupoStorage[]; cor: GrupoStorage }[] = [
  { id: 'execucao', rotulo: 'Em execução', grupos: ['execucao'], cor: 'execucao' },
  { id: 'acompanhar', rotulo: 'Acompanhar', grupos: ['acompanhar'], cor: 'acompanhar' },
  { id: 'parado', rotulo: 'Parado', grupos: ['parado'], cor: 'parado' },
  { id: 'aberto', rotulo: 'Sem status', grupos: ['aberto'], cor: 'aberto' },
  { id: 'concluido', rotulo: 'Concluído', grupos: ['concluido', 'cancelado'], cor: 'concluido' },
];
export const atalhoDe = (g: GrupoStorage) => ATALHOS.find(a => a.grupos.includes(g))!;
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const haDias = (d: number) => (d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`);

export function Alerta({ dias }: { dias: number }) {
  return (
    <svg className="pjsAlerta" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" role="img"
      aria-label={`Sem atualização há ${dias} dias`}><title>{`Sem atualização há ${dias} dias (mais de ${DIAS_SEM_ATUALIZACAO})`}</title>
      <path d="M12 3 2 20h20L12 3z" /><path d="M12 10v4M12 17.5v.5" />
    </svg>
  );
}

export function Status({ p }: { p: ProjetoStorage }) {
  const g = grupoDoStatus(p.status);
  const a = atalhoDe(g);
  return (
    <span className="pjsStatus">
      <span className={`pjsChip g-${a.cor}`}><i className="stoSw" aria-hidden="true" />{a.rotulo}</span>
      {g === 'cancelado' && <span className="pjsPerdido">Perdido</span>}
    </span>
  );
}

export function Atualizacao({ p, hoje }: { p: ProjetoStorage; hoje: string }) {
  if (!p.modificado) return <span className="pjsSuave">—</span>;
  if (!ativo(p)) return <span className="pjsData">{dma(p.modificado)}</span>;
  return <Medidor data={p.modificado} hoje={hoje} />;
}

/** Barrinhas de sinal + "há N dias" a partir de uma data (AAAA-MM-DD). */
export function Medidor({ data, hoje }: { data: string; hoje: string }) {
  if (!data) return <span className="pjsSuave">sem data</span>;
  const d = diasSemAtualizacao({ modificado: data } as ProjetoStorage, hoje);
  const n = barrasAtualizacao(d);
  return (
    <span className={`pjsAtual n${n}`} title={`Atualizado em ${dma(data)}`}>
      <span className="pjsSinal" aria-hidden="true">{[1, 2, 3, 4].map(i => <i key={i} className={i <= n ? 'on' : undefined} />)}</span>
      {haDias(d)}
    </span>
  );
}

export function Fabricante({ nome }: { nome: string }) {
  if (!nome) return <span className="pjsSuave">—</span>;
  return <span className="pjsFab" title={nome}><b aria-hidden="true">{siglaFabricante(nome)}</b>{nome}</span>;
}

/** Enter ou espaço abrem o projeto, como o clique. */
export const teclado = (abrir: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } };
