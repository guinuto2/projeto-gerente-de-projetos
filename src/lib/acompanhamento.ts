import { CAMPOS_RETRATO } from './historico';

type Retrato = Record<string, unknown>;
/** vazio, ausente e "Não" contam como a mesma coisa (não aparecem como mudança) */
const n = (v: unknown) => (v === undefined || v === null || v === '' || v === false ? null : v);
const mudou = (antes: Retrato, depois: Retrato, k: string) => JSON.stringify(n(antes[k])) !== JSON.stringify(n(depois[k]));
const br = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}` : '—');

/** As atualizações não são só semanais: os registros antigos "Atualização semanal" aparecem como "Atualização de status". */
export const rotuloAcao = (acao: string) => (acao === 'Atualização semanal' ? 'Atualização de status' : acao);

/** Dia de um registro: "Hoje", "Ontem" ou a data (dd/mm/aaaa), no fuso de quem vê. */
export function rotuloDia(iso: string, hoje: string): string {
  const d = new Date(iso);
  const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ontem = new Date(`${hoje}T12:00:00`); ontem.setDate(ontem.getDate() - 1);
  const diaOntem = `${ontem.getFullYear()}-${String(ontem.getMonth() + 1).padStart(2, '0')}-${String(ontem.getDate()).padStart(2, '0')}`;
  if (dia === hoje) return 'Hoje';
  if (dia === diaOntem) return 'Ontem';
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
}

/** Hora de um registro (HH:MM), no fuso de quem vê. */
export const horaRegistro = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export interface ResumoAtualizacao {
  /** mudanças curtas mostradas de cara: "25% → 50%", "Planejado → Em andamento", "previsão 09/10 → 12/10" */
  destaques: { rotulo: string; antes: string; depois: string }[];
  /** textos novos (só quando mudaram) */
  realizado?: string;
  observacao?: string;
  /** quantos campos mudaram no total (para "Ver todas as mudanças") */
  totalMudancas: number;
}

/** O que importa de uma atualização, para ler sem abrir a tabela de antes e depois. */
export function resumoAtualizacao(antes: Retrato | null, depois: Retrato | null): ResumoAtualizacao {
  if (!antes || !depois) return { destaques: [], totalMudancas: 0 };
  const destaques: ResumoAtualizacao['destaques'] = [];
  if (mudou(antes, depois, 'status')) destaques.push({ rotulo: 'Situação', antes: String(antes.status ?? '—'), depois: String(depois.status ?? '—') });
  if (mudou(antes, depois, 'percentual')) destaques.push({ rotulo: 'Concluído', antes: `${antes.percentual ?? 0}%`, depois: `${depois.percentual ?? 0}%` });
  if (mudou(antes, depois, 'termino')) destaques.push({ rotulo: 'Previsão', antes: br(antes.termino), depois: br(depois.termino) });
  const texto = (k: string) => (mudou(antes, depois, k) && typeof depois[k] === 'string' && (depois[k] as string).trim() ? (depois[k] as string).trim() : undefined);
  return {
    destaques,
    realizado: texto('realizado'),
    observacao: texto('observacao'),
    totalMudancas: CAMPOS_RETRATO.filter(([k]) => mudou(antes, depois, k as string)).length,
  };
}
