import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { equipeStorage, linkCarteiraStorage, linkProjetoStorage } from '../../src/lib/equipeStorage';
import { filtrarLista, FILTROS_VAZIOS } from '../../src/lib/listaStorage';
import type { ProjetoStorage } from '../../src/lib/painelStorage';

const hoje = '2026-12-07';
const p = (id: string, campos: Partial<ProjetoStorage> = {}): ProjetoStorage => ({
  id, nome: `Projeto ${id}`, cliente: 'Cliente X', responsavel: 'Ana', responsavelId: '1', comercial: '', fabricante: '', status: 'Em andamento',
  abertura: '2026-10-01', prazo: '', modificado: '2026-12-07', proximoMarco: '', resultado: '', ...campos,
});

test('Equipe Storage: somente técnicos fornecidos pelo cadastro, incluindo carteira vazia, com contagens por ID', () => {
  const tecnicos = [{ id: '1', nome: 'Ana' }, { id: '2', nome: 'Ana' }, { id: '3', nome: 'Bruno' }];
  const projetos = [p('1'), p('2', { status: 'Aguardando cliente', modificado: '2026-11-01' }), p('3', { status: 'Concluído' }),
    p('4', { status: 'Cancelado' }), p('5', { responsavelId: '2' }), p('6', { responsavelId: '99' })];
  const [a, b, c] = equipeStorage(tecnicos, projetos, hoje);
  assert.deepEqual([a.ativos, a.execucao, a.atrasados, a.concluidos], [2, 1, 1, 1]);
  assert.equal(a.ultima, hoje);
  assert.deepEqual(a.segmentos, [{ grupo: 'execucao', n: 1 }, { grupo: 'parado', n: 1 }]);
  assert.deepEqual(a.projetos.map(x => x.id), ['2', '1']);
  assert.deepEqual([b.ativos, b.execucao, b.atrasados, b.concluidos], [1, 1, 0, 0]);
  assert.deepEqual([c.ativos, c.execucao, c.atrasados, c.concluidos, c.ultima], [0, 0, 0, 0, '']);
  assert.equal(c.projetos.length, 0);
});

test('Equipe Storage: lista compacta de até cinco ativos, sem confundir ausência de data com atraso', () => {
  const projetos = Array.from({ length: 7 }, (_, i) => p(String(i), { modificado: i === 6 ? '' : `2026-11-${String(i + 1).padStart(2, '0')}` }));
  const [r] = equipeStorage([{ id: '1', nome: 'Ana' }], projetos, hoje);
  assert.equal(r.ativos, 7);
  assert.equal(r.atrasados, 6);
  assert.deepEqual(r.projetos.map(x => x.id), ['0', '1', '2', '3', '4']);
  assert.equal(r.ultima, '2026-11-06');
});

test('Equipe Storage: demonstração sem ID usa o nome; link preserva acentos e filtro real distingue homônimos', () => {
  const [r] = equipeStorage([{ id: '', nome: 'João & Ana' }], [p('1', { responsavel: 'João & Ana', responsavelId: undefined })], hoje);
  assert.equal(r.ativos, 1);
  const url = new URL(linkCarteiraStorage({ id: '2', nome: 'João & Ana' }), 'https://exemplo.invalid');
  assert.equal(url.pathname, '/storage/projetos');
  assert.equal(url.searchParams.get('responsavel'), 'João & Ana');
  assert.equal(url.searchParams.get('tecnico'), '2');
  const filtrados = filtrarLista([p('1'), p('2', { responsavelId: '2' })], { ...FILTROS_VAZIOS, responsavel: 'Ana', responsavelId: '2' }, hoje);
  assert.deepEqual(filtrados.map(x => x.id), ['2']);
  assert.equal(new URL(linkProjetoStorage('10 & 2'), 'https://exemplo.invalid').searchParams.get('projeto'), '10 & 2');
});

test('Painel abre o detalhe por ID e Equipe navega para a carteira do responsável', () => {
  const painel = readFileSync('src/pages/PainelStoragePage.tsx', 'utf8');
  const equipe = readFileSync('src/pages/EquipeStoragePage.tsx', 'utf8');
  const projetos = readFileSync('src/pages/ProjetosStoragePage.tsx', 'utf8');
  assert.match(painel, /to=\{linkProjetoStorage\(q\.projeto\.id, area\)\}/);
  assert.match(equipe, /prefixoArea\(area\)\}\/projetos\?responsavel=/);
  assert.match(equipe, /cadastrosStorage\?\.tecnicos/);
  assert.match(projetos, /busca\.get\('projeto'\)/);
  assert.match(projetos, /projetos\?\.find\(p => p\.id === idDireto\)/);
  assert.match(projetos, /novos\.delete\('projeto'\)/);
  assert.match(projetos, /<DetalheProjetoStorage area=\{area\} p=\{detalhe\}/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /path=\{`\$\{prefixo\}\/equipe`\} element=\{<EquipeStoragePage area=\{area\} \/>\}/);
});


test('Equipe: cards compactos exibem todos os status, atualização e link, sem repetir a lista dos projetos', () => {
  const equipe = readFileSync('src/pages/EquipeStoragePage.tsx', 'utf8');
  const css = readFileSync('src/components/storage/equipe-storage.css', 'utf8');
  for (const campo of ['ativos', 'execucao', 'acompanhar', 'parados', 'semStatus', 'concluidos']) {
    assert.ok(equipe.includes(`m.${campo}`), campo);
  }
  assert.match(equipe, /Última atualização:/);
  assert.match(equipe, /Ver projetos/);
  assert.match(equipe, /m\.projetosAtivos\.filter/);
  assert.doesNotMatch(equipe, /m\.projetosAtivos\.map|<Medidor|className="eqsLista"/);
  assert.match(css, /grid-auto-rows: 1fr/);
});
