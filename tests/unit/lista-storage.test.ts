import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ProjetoStorage } from '../../src/lib/painelStorage';
import {
  barrasAtualizacao, csvLista, filtrosDaUrl, linkIndicadorStorage, filtrarLista, filtrarSemStatus, filtrosAtivos, FILTROS_VAZIOS, opcoesLista, ordenarLista, siglaFabricante,
} from '../../src/lib/listaStorage';

const hoje = '2026-12-07';
const p = (id: string, o: Partial<ProjetoStorage>): ProjetoStorage => ({
  id, nome: `Projeto ${id}`, cliente: 'Cliente', responsavel: 'Ana', comercial: 'Comercial Norte', fabricante: 'Dell', status: 'Em andamento',
  abertura: '2026-10-01', prazo: '', modificado: '2026-12-05', proximoMarco: '', resultado: '', edital: '', ...o,
});
const lista = [
  p('1', { cliente: 'Banco Áurea', proximoMarco: 'Reunião técnica' }),
  p('2', { status: 'Aguardando cliente', modificado: '2026-11-01', edital: '2026-12-20' }),
  p('3', { status: 'Aguardando fabricante', responsavel: 'Bruno', fabricante: 'NetApp', modificado: '2026-11-25' }),
  p('4', { status: 'Concluído', modificado: '2026-01-01' }),
  p('5', { status: 'Cancelado', resultado: 'Perdido para concorrente\nPreço', comercial: '' }),
];
const ids = (l: ProjetoStorage[]) => l.map(x => x.id);

test('busca em todos os campos, sem acento e com vários termos', () => {
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, busca: 'aurea reuniao' }, hoje)), ['1']);
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, busca: 'netapp' }, hoje)), ['3']);
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, busca: 'concorrente' }, hoje)), ['5']);
});

test('filtros por responsável, comercial, edital, atualização e resultado', () => {
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, responsavel: 'Bruno' }, hoje)), ['3']);
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, comercial: 'Sem comercial' }, hoje)), ['5']);
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, edital: 'com' }, hoje)), ['2']);
  assert.equal(filtrarLista(lista, { ...FILTROS_VAZIOS, edital: 'sem' }, hoje).length, 4);
  // concluído antigo não conta como "sem atualização"
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, atualizacao: 'mais15' }, hoje)), ['2']);
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, atualizacao: 'ate7' }, hoje)), ['1', '5']);
  assert.deepEqual(ids(filtrarLista(lista, { ...FILTROS_VAZIOS, resultado: 'Perdido para concorrente' }, hoje)), ['5']);
  assert.deepEqual(opcoesLista(lista).resultados, ['Perdido para concorrente', 'Sem resultado']);
});

test('atalhos de status filtram a lista, mas não a contagem dos atalhos', () => {
  const f = { ...FILTROS_VAZIOS, grupos: ['concluido', 'cancelado'] as const };
  assert.deepEqual(ids(filtrarLista(lista, { ...f, grupos: [...f.grupos] }, hoje)), ['4', '5']);
  assert.equal(filtrarSemStatus(lista, { ...f, grupos: [...f.grupos] }, hoje).length, 5);
  assert.equal(filtrosAtivos(FILTROS_VAZIOS), false);
  assert.equal(filtrosAtivos({ ...FILTROS_VAZIOS, busca: '  ' }), false);
  assert.equal(filtrosAtivos({ ...FILTROS_VAZIOS, edital: 'com' }), true);
});

test('ordena com os ativos primeiro, pela atualização mais antiga ou mais recente', () => {
  assert.deepEqual(ids(ordenarLista(lista, 'atualizacao', true, hoje)), ['2', '3', '1', '4', '5']);
  assert.deepEqual(ids(ordenarLista(lista, 'atualizacao', false, hoje)).slice(0, 3), ['1', '3', '2']);
  assert.deepEqual(ids(ordenarLista(lista, 'cliente', true, hoje))[0], '1');
});

test('medidor de atualização, sigla do fabricante e CSV da seleção', () => {
  assert.deepEqual([0, 7, 8, 15, 16, 30, 31].map(barrasAtualizacao), [4, 4, 3, 3, 2, 2, 1]);
  assert.equal(siglaFabricante('Dell'), 'DL');
  assert.equal(siglaFabricante('Pure Storage'), 'PS');
  assert.equal(siglaFabricante('HPE'), 'HPE');
  assert.equal(siglaFabricante(''), '—');
  const csv = csvLista([lista[1], lista[4]], hoje);
  assert.ok(csv.startsWith('﻿Cliente;Projeto;'));
  const linhas = csv.slice(1).split('\r\n');
  assert.equal(linhas.length, 3);
  assert.match(linhas[1], /;Parado;.*;20\/12\/2026;01\/11\/2026;36$/);
  assert.match(linhas[2], /;"Perdido para concorrente\nPreço";/);
});

test('página Projetos ligada à rota de Storage', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /path=\{`\$\{prefixo\}\/projetos`\} element=\{<ProjetosStoragePage area=\{area\} \/>\}/);
  const pagina = readFileSync('src/pages/ProjetosStoragePage.tsx', 'utf8');
  assert.match(pagina, /Exportar seleção/);
  assert.match(pagina, /to=\{`\$\{prefixoArea\(area\)\}\/novo`\}/);
});

test('projeto abre em painel lateral; painel sem os rótulos "Ver em tabela"; cores semânticas do painel', () => {
  const pagina = readFileSync('src/pages/ProjetosStoragePage.tsx', 'utf8');
  assert.match(pagina, /onClick=\{abrir\}/);
  assert.match(pagina, /<DetalheProjetoStorage area=\{area\} p=\{detalhe\}/);
  assert.match(readFileSync('src/components/storage/DetalheProjetoStorage.tsx', 'utf8'), /<Drawer aberto somenteLeitura/);
  assert.doesNotMatch(readFileSync('src/pages/PainelStoragePage.tsx', 'utf8'), /Ver (em tabela|os projetos)/);
  const css = readFileSync('src/components/storage/painel-storage.css', 'utf8');
  assert.match(css, /--st-execucao: #3568A8;/);
  assert.match(css, /--st-parado: var\(--g-atrasado\)/);
  assert.match(css, /--st-acompanhar: var\(--amarelo\)/);
  assert.match(css, /--st-concluido: var\(--g-concluido\)/);
  assert.match(css, /\.stoQuadro \{[^}]*border-radius: 0;/);
});

test('indicadores do painel abrem a lista da BU com a mesma contagem e recorte', () => {
  const painel = readFileSync('src/pages/PainelStoragePage.tsx', 'utf8');
  assert.match(painel, /<Link to=\{to\} className="stoKpi"/);
  assert.match(painel, /to=\{linkProjetoStorage\(q\.projeto\.id, area\)\}/);
  assert.match(painel, /titulo="Pulso de atualização"/);
  assert.match(painel, /titulo="Fabricantes"/);
  assert.doesNotMatch(painel, /Carteira ativa por responsável/);
  for (const indicador of ['ativos', 'execucao', 'acompanhar', 'parado', 'concluido', 'semAtualizacao']) {
    assert.ok(painel.includes(`<Kpi to={linkIndicador('${indicador}')}`), `Card sem link: ${indicador}`);
  }
  const registros = [...lista, p('6', { status: 'Aberto' }), p('7', { status: 'Cancelado', modificado: '2026-01-01' })];
  const esperados = { ativos: ['1', '2', '3', '6'], execucao: ['1'], acompanhar: ['3'], parado: ['2'], concluido: ['4'], semAtualizacao: ['2'] } as const;
  for (const area of ['Storage', 'Client', 'Servidores'] as const) {
    for (const indicador of Object.keys(esperados) as (keyof typeof esperados)[]) {
      const url = new URL(linkIndicadorStorage(area, indicador), 'https://teste.local');
      assert.equal(url.pathname, `/${area.toLowerCase()}/projetos`);
      assert.deepEqual(ids(filtrarLista(registros, filtrosDaUrl(url.searchParams), hoje)), esperados[indicador]);
    }
  }
  const url = new URL(linkIndicadorStorage('Storage', 'ativos', 'Bruno', 'NetApp'), 'https://teste.local');
  assert.deepEqual(ids(filtrarLista(registros, filtrosDaUrl(url.searchParams), hoje)), ['3']);
  assert.deepEqual(filtrosDaUrl(new URLSearchParams('grupos=invalido&atualizacao=invalida')).grupos, []);
  assert.equal(filtrosDaUrl(new URLSearchParams('atualizacao=invalida')).atualizacao, '');
  assert.equal(filtrosDaUrl(new URLSearchParams('responsavel=Ana&tecnico=123&cliente=Banco')).responsavelId, '123');
});
