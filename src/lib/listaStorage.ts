import { prefixoArea, type AreaTecnica } from './areasTecnicas';
import { ativo, chaveCliente, GRUPOS_ATIVOS, GRUPOS_STORAGE, diasSemAtualizacao, grupoDoStatus, rotuloGrupo, SEM_FABRICANTE, SEM_RESPONSAVEL, type GrupoStorage, type ProjetoStorage } from './painelStorage';

export type FaixaAtualizacao = '' | 'ate7' | 'ate15' | 'mais15';
export const FAIXAS_ATUALIZACAO: { id: FaixaAtualizacao; rotulo: string }[] = [
  { id: '', rotulo: 'Atualização: todas' },
  { id: 'ate7', rotulo: 'Atualizados até 7 dias' },
  { id: 'ate15', rotulo: 'Atualizados até 15 dias' },
  { id: 'mais15', rotulo: 'Sem atualização há +15 dias' },
];

export interface FiltrosLista {
  busca: string;
  responsavel: string;
  responsavelId?: string;
  comercial: string;
  fabricante: string;
  atualizacao: FaixaAtualizacao;
  resultado: string;
  edital: '' | 'com' | 'sem';
  /** chave do cliente (chaveCliente), vinda da página Clientes */
  cliente: string;
  /** status escolhidos nos atalhos (vazio = todos) */
  grupos: GrupoStorage[];
}
export const FILTROS_VAZIOS: FiltrosLista = { busca: '', responsavel: '', comercial: '', fabricante: '', atualizacao: '', resultado: '', edital: '', cliente: '', grupos: [] };

/** Atalhos do painel: os mesmos recortes usados nos indicadores, inclusive no celular. */
export type IndicadorPainel = 'ativos' | 'execucao' | 'acompanhar' | 'parado' | 'concluido' | 'semAtualizacao';
export function linkIndicadorStorage(area: AreaTecnica, indicador: IndicadorPainel, responsavel = '', fabricante = ''): string {
  const params = new URLSearchParams();
  if (responsavel) params.set('responsavel', responsavel);
  if (fabricante) params.set('fabricante', fabricante);
  if (indicador === 'semAtualizacao') params.set('atualizacao', 'mais15');
  else params.set('grupos', indicador === 'ativos' ? GRUPOS_ATIVOS.join(',') : indicador);
  return `${prefixoArea(area)}/projetos?${params}`;
}

export function filtrosDaUrl(params: URLSearchParams): FiltrosLista {
  const grupos = new Set((params.get('grupos') || '').split(','));
  const atualizacao = FAIXAS_ATUALIZACAO.find(f => f.id === params.get('atualizacao'))?.id || '';
  return { ...FILTROS_VAZIOS,
    responsavel: params.get('responsavel') || '', responsavelId: params.get('tecnico') || undefined,
    cliente: chaveCliente(params.get('cliente') || ''), fabricante: params.get('fabricante') || '',
    atualizacao, grupos: GRUPOS_STORAGE.filter(g => grupos.has(g.id)).map(g => g.id),
  };
}

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nomeOuSem = (v: string, padrao: string) => v.trim() || padrao;
export const SEM_COMERCIAL = 'Sem comercial';
export const SEM_RESULTADO = 'Sem resultado';
/** Resultado resumido (primeira linha, sem espaços extras) para o filtro. */
export const resultadoCurto = (p: ProjetoStorage) => p.resultado.split(/\r?\n/)[0].trim();

function passaAtualizacao(p: ProjetoStorage, faixa: FaixaAtualizacao, hoje: string): boolean {
  if (!faixa) return true;
  const d = diasSemAtualizacao(p, hoje);
  if (faixa === 'ate7') return d <= 7;
  if (faixa === 'ate15') return d <= 15;
  return ativo(p) && d > 15;
}

/** Aplica tudo, menos os atalhos de status (usado para contar os atalhos). */
export function filtrarSemStatus(lista: ProjetoStorage[], f: FiltrosLista, hoje: string): ProjetoStorage[] {
  const termos = sem(f.busca).split(/\s+/).filter(Boolean);
  return lista.filter(p => {
    if (f.responsavelId && p.responsavelId !== f.responsavelId) return false;
    if (!f.responsavelId && f.responsavel && nomeOuSem(p.responsavel, SEM_RESPONSAVEL) !== f.responsavel) return false;
    if (f.comercial && nomeOuSem(p.comercial, SEM_COMERCIAL) !== f.comercial) return false;
    if (f.fabricante && nomeOuSem(p.fabricante, SEM_FABRICANTE) !== f.fabricante) return false;
    if (f.resultado && (resultadoCurto(p) || SEM_RESULTADO) !== f.resultado) return false;
    if (f.cliente && chaveCliente(p.cliente) !== f.cliente) return false;
    if (f.edital === 'com' && !p.edital) return false;
    if (f.edital === 'sem' && p.edital) return false;
    if (!passaAtualizacao(p, f.atualizacao, hoje)) return false;
    if (termos.length) {
      const texto = sem([p.cliente, p.nome, p.responsavel, p.comercial, p.fabricante, p.status, rotuloGrupo(grupoDoStatus(p.status)), p.proximoMarco, p.resultado].join(' '));
      if (!termos.every(t => texto.includes(t))) return false;
    }
    return true;
  });
}
export function filtrarLista(lista: ProjetoStorage[], f: FiltrosLista, hoje: string): ProjetoStorage[] {
  const base = filtrarSemStatus(lista, f, hoje);
  return f.grupos.length ? base.filter(p => f.grupos.includes(grupoDoStatus(p.status))) : base;
}
export const filtrosAtivos = (f: FiltrosLista) => !!(f.busca.trim() || f.responsavelId || f.responsavel || f.comercial || f.fabricante || f.atualizacao || f.resultado || f.edital || f.cliente || f.grupos.length);

/** Opções dos filtros a partir dos projetos. */
export function opcoesLista(lista: ProjetoStorage[]) {
  const ord = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return {
    responsaveis: ord(lista.map(p => nomeOuSem(p.responsavel, SEM_RESPONSAVEL))),
    comerciais: ord(lista.map(p => nomeOuSem(p.comercial, SEM_COMERCIAL))),
    fabricantes: ord(lista.map(p => nomeOuSem(p.fabricante, SEM_FABRICANTE))),
    resultados: ord(lista.map(p => resultadoCurto(p) || SEM_RESULTADO)),
  };
}

export type Ordem = 'atualizacao' | 'cliente';
/** Ordenação: ativos primeiro; por última atualização (mais antiga primeiro, ou a mais recente) ou por cliente. */
export function ordenarLista(lista: ProjetoStorage[], ordem: Ordem, crescente: boolean, hoje: string): ProjetoStorage[] {
  const sinal = crescente ? 1 : -1;
  return [...lista].sort((a, b) => {
    const atv = Number(ativo(b)) - Number(ativo(a));
    if (atv) return atv;
    if (ordem === 'cliente') return sinal * (a.cliente.localeCompare(b.cliente, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'));
    return sinal * (diasSemAtualizacao(b, hoje) - diasSemAtualizacao(a, hoje)) || a.cliente.localeCompare(b.cliente, 'pt-BR');
  });
}

/** Medidor de atualização (0 a 4 barras cheias): até 7 dias 4; até 15, 3; até 30, 2; mais, 1. */
export function barrasAtualizacao(dias: number): number {
  if (dias <= 7) return 4;
  if (dias <= 15) return 3;
  if (dias <= 30) return 2;
  return 1;
}

/** CSV (separado por ";", com BOM para o Excel em português) da seleção atual. */
export function csvLista(lista: ProjetoStorage[], hoje: string): string {
  const cab = ['Cliente', 'Projeto', 'Responsável', 'Comercial', 'Fabricante', 'Status', 'Resultado', 'Próximo marco', 'Abertura', 'Prazo', 'Edital', 'Última atualização', 'Dias sem atualização'];
  const br = (d: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '');
  const campo = (v: string | number) => {
    const s = String(v ?? '');
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const linhas = lista.map(p => [p.cliente, p.nome, p.responsavel, p.comercial, p.fabricante, rotuloGrupo(grupoDoStatus(p.status)), p.resultado, p.proximoMarco,
    br(p.abertura), br(p.prazo), br(p.edital || ''), br(p.modificado), diasSemAtualizacao(p, hoje)].map(campo).join(';'));
  return '﻿' + [cab.join(';'), ...linhas].join('\r\n');
}

/** Sigla curta do fabricante para o selo (ex.: Dell → DL, Pure Storage → PS, IBM → IBM). */
export function siglaFabricante(nome: string): string {
  const n = nome.trim();
  if (!n || n === SEM_FABRICANTE) return '—';
  if (/^[A-Z0-9]{2,4}$/.test(n)) return n;
  const partes = n.split(/\s+/);
  if (partes.length > 1) return (partes[0][0] + partes[1][0]).toUpperCase();
  const consoantes = n.slice(1).replace(/[aeiouáéíóúãõâêô\s]/gi, '');
  return (n[0] + (consoantes[0] || n[1] || '')).toUpperCase();
}
