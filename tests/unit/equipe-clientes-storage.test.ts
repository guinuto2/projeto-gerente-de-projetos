import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chaveCliente, clientesStorage, equipeStorage, type ProjetoStorage } from '../../src/lib/painelStorage';
import { filtrarLista, FILTROS_VAZIOS } from '../../src/lib/listaStorage';

const hoje = '2026-12-07';
const p = (id: string, o: Partial<ProjetoStorage>): ProjetoStorage => ({
  id, nome: `Projeto ${id}`, cliente: 'TRT2', responsavel: 'Ana', comercial: '', fabricante: 'Dell', status: 'Em andamento',
  abertura: '2026-10-01', prazo: '', modificado: '2026-12-05', proximoMarco: '', resultado: '', ...o,
});
const lista = [
  p('1', { clienteId: '7', cliente: 'Banco de Brasília' }),
  p('2', { cliente: 'banco de brasilia', responsavel: 'Bruno', fabricante: 'IBM', status: 'Aguardando cliente', modificado: '2026-10-01' }),
  p('3', { cliente: 'Banco de Brasília', status: 'Concluído', clienteId: '7' }),
  p('4', { cliente: 'SERPRO', responsavel: 'Bruno', status: 'Cancelado', modificado: '2026-12-06' }),
  p('5', { cliente: 'ANVISA', responsavel: 'Ex-técnico', status: 'Aguardando fabricante', modificado: '2026-11-01' }),
];

test('equipe: todos os pré-vendas do cadastro (mesmo sem projeto) e quem ainda responde por projeto ativo', () => {
  const eq = equipeStorage(lista, ['Ana', 'Bruno', 'Carla'], hoje);
  assert.deepEqual(eq.map(m => [m.nome, m.cadastrado]), [['Ana', true], ['Bruno', true], ['Carla', true], ['Ex-técnico', false]]);
  const ana = eq[0];
  assert.deepEqual([ana.ativos, ana.execucao, ana.parados, ana.concluidos, ana.ultima], [1, 1, 0, 1, '2026-12-05']);
  const bruno = eq[1];
  // concluídos inclui os perdidos; ativos do mais desatualizado ao mais recente
  assert.deepEqual([bruno.ativos, bruno.parados, bruno.concluidos, bruno.ultima], [1, 1, 1, '2026-12-06']);
  assert.deepEqual(eq[2].projetosAtivos, []);
  assert.equal(eq[2].ultima, '');
});

test('clientes: agrupa pelo vínculo do cadastro e junta o projeto antigo de mesmo nome', () => {
  const cl = clientesStorage(lista);
  const brb = cl.find(c => c.id === '7')!;
  assert.deepEqual(brb.projetos.map(x => x.id), ['1', '2', '3']);
  assert.equal(brb.nome, 'Banco de Brasília');
  assert.equal(brb.ativos, 2);
  assert.deepEqual(brb.responsaveis, ['Ana', 'Bruno']);
  assert.deepEqual(brb.fabricantes, ['Dell', 'IBM']);
  assert.deepEqual([brb.grupos.execucao, brb.grupos.parado, brb.grupos.concluido], [1, 1, 1]);
  assert.equal(brb.ultima, '2026-12-05');
  assert.equal(cl[0].id, '7');
  assert.equal(cl.find(c => c.nome === 'SERPRO')!.id, '');
  assert.equal(chaveCliente('  Banco  de Brasília. '), 'banco de brasilia');
});

test('lista de projetos filtrada pelo cliente vindo da página Clientes', () => {
  const f = { ...FILTROS_VAZIOS, cliente: chaveCliente('BANCO DE BRASILIA') };
  assert.deepEqual(filtrarLista(lista, f, hoje).map(x => x.id), ['1', '2', '3']);
});

test('rotas de Equipe e Clientes e painel lateral com estilo próprio', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /path=\{`\$\{prefixo\}\/equipe`\} element=\{<EquipeStoragePage area=\{area\} \/>\}/);
  assert.match(app, /path=\{`\$\{prefixo\}\/clientes`\} element=\{<ClientesStoragePage area=\{area\} \/>\}/);
  assert.match(readFileSync('src/components/storage/DetalheProjetoStorage.tsx', 'utf8'), /className=\{`stoDrawer g-/);
  assert.match(readFileSync('src/pages/EquipeStoragePage.tsx', 'utf8'), /prefixoArea\(area\)\}\/projetos\?responsavel=/);
  assert.match(readFileSync('src/pages/ClientesStoragePage.tsx', 'utf8'), /prefixoArea\(area\)\}\/projetos\?cliente=/);
});
