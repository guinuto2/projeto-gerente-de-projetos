import test from 'node:test';
import assert from 'node:assert/strict';
import {
  carteiraPorResponsavel, contagem, filtrarStorage, grupoDoStatus, indicadoresStorage, marcasEixo, opcoesFiltros, porFabricante, pulsoStorage, resumoPrazosStorage, resumoResultadoStorage, type ProjetoStorage,
} from '../../src/lib/painelStorage';
import { projetosStorageDemonstracao } from '../../src/lib/storageDemonstracao';

const hoje = '2026-12-07';
const p = (id: string, o: Partial<ProjetoStorage>): ProjetoStorage => ({
  id, nome: `Projeto ${id}`, cliente: 'Cliente', responsavel: 'Ana', comercial: '', fabricante: 'Dell', status: 'Em andamento',
  abertura: '2026-10-01', prazo: '', modificado: '2026-12-05', proximoMarco: '', resultado: '', ...o,
});
const lista = [
  p('1', {}),
  p('2', { status: 'Aguardando cliente', modificado: '2026-11-01' }),        // parado e desatualizado (36 dias)
  p('3', { status: 'Aguardando fabricante', responsavel: 'Bruno', fabricante: 'NetApp' }),
  p('4', { status: 'Aberto', responsavel: '', fabricante: '' }),
  p('5', { status: 'Concluído', modificado: '2026-01-01' }),                  // concluído antigo não conta como desatualizado
  p('6', { status: 'Cancelado', fabricante: 'NetApp' }),
];

test('Storage: status da lista viram os grupos do painel', () => {
  assert.equal(grupoDoStatus('Em andamento'), 'execucao');
  assert.equal(grupoDoStatus('Aguardando fabricante'), 'acompanhar');
  assert.equal(grupoDoStatus('aguardando cliente'), 'parado');
  assert.equal(grupoDoStatus('Concluído'), 'concluido');
  assert.equal(grupoDoStatus(''), 'aberto', 'sem status: aberto');
  assert.deepEqual(contagem(lista), { execucao: 1, acompanhar: 1, parado: 1, aberto: 1, concluido: 1, cancelado: 1 });
});

test('Storage: indicadores (ativos, % da carteira e sem atualização há mais de 15 dias)', () => {
  const i = indicadoresStorage(lista, hoje);
  assert.equal(i.total, 6);
  assert.equal(i.ativos, 4);
  assert.equal(i.pctCarteira, 67);
  assert.equal(i.semAtualizacao, 1, 'só ativos contam; o concluído antigo não');
  assert.equal(i.maisAntigo, 36);
});

test('Storage: pulso por responsável, na ordem dos status, com os desatualizados marcados', () => {
  const pulso = pulsoStorage(lista, hoje);
  assert.deepEqual(pulso.map(r => [r.responsavel, r.projetos.map(q => `${q.grupo}${q.desatualizado ? '*' : ''}`)]), [
    ['Ana', ['execucao', 'parado*']],
    ['Bruno', ['acompanhar']],
    ['Sem responsável', ['aberto']],
  ]);
});

test('Storage: carteira ativa por responsável e fabricantes (ativos × concluídos, cancelados fora)', () => {
  assert.deepEqual(carteiraPorResponsavel(lista).map(r => [r.responsavel, r.total, r.segmentos.map(s => `${s.grupo}:${s.n}`)]),
    [['Ana', 2, ['execucao:1', 'parado:1']], ['Bruno', 1, ['acompanhar:1']], ['Sem responsável', 1, ['aberto:1']]]);
  assert.deepEqual(porFabricante(lista).map(f => [f.fabricante, f.ativos, f.concluidos]), [['Dell', 2, 1], ['NetApp', 1, 0], ['Sem fabricante', 1, 0]]);
});

test('Storage: fabricantes além do limite juntam-se em "Outros"', () => {
  const muitos = Array.from({ length: 10 }, (_, k) => p(String(k), { fabricante: `F${k}` }));
  const r = porFabricante(muitos, 4);
  assert.equal(r.length, 4);
  assert.equal(r[3].fabricante, 'Outros (7)');
  assert.equal(r[3].total, 7);
  assert.equal(r[3].outros?.length, 7);
});

test('Storage: filtros por responsável e fabricante, e as opções deles', () => {
  assert.deepEqual(filtrarStorage(lista, 'Ana', '').map(x => x.id), ['1', '2', '5', '6']);
  assert.deepEqual(filtrarStorage(lista, '', 'NetApp').map(x => x.id), ['3', '6']);
  assert.deepEqual(filtrarStorage(lista, 'Sem responsável', '').map(x => x.id), ['4']);
  assert.deepEqual(opcoesFiltros(lista), { responsaveis: ['Ana', 'Bruno', 'Sem responsável'], fabricantes: ['Dell', 'NetApp', 'Sem fabricante'] });
});

test('Storage: marcas do eixo são números redondos', () => {
  assert.deepEqual(marcasEixo(13), [0, 5, 10, 15]);
  assert.deepEqual(marcasEixo(8), [0, 2, 4, 6, 8]);
  assert.deepEqual(marcasEixo(0), [0]);
});

test('Storage: dados fictícios do piloto mostram todos os casos do painel', () => {
  const demo = projetosStorageDemonstracao(hoje);
  const i = indicadoresStorage(demo, hoje);
  assert.ok(i.execucao && i.acompanhar && i.parado && i.aberto && i.concluido && i.cancelado);
  assert.ok(i.semAtualizacao > 0);
  assert.deepEqual(projetosStorageDemonstracao(hoje), demo, 'sempre os mesmos');
});


test('Resultado comercial: somente ganhos e perdas explícitos; conclusão não implica venda', () => {
  assert.deepEqual(resumoResultadoStorage([
    p('1', { resultado: 'Projeto ganho', status: 'Concluído' }),
    p('2', { resultado: 'Perdido para concorrente', status: 'Concluído' }),
    p('3', { resultado: 'No-Go (teste)' }),
    p('4', { status: 'Concluído', resultado: 'Solução aprovada' }),
    p('5', { status: 'Cancelado' }),
    p('6', { resultado: 'Ainda não ganho' }),
    p('7', { resultado: 'Em negociação' }),
    p('8', { resultado: 'Ganho' }),
  ]), { ganho: 2, perdido: 2 });
  assert.deepEqual(resumoResultadoStorage([]), { ganho: 0, perdido: 0 });
});

test('Prazos: vencidos, hoje e sete dias, futuros e sem data; exclui encerrados', () => {
  assert.deepEqual(resumoPrazosStorage([
    p('1', { prazo: '2026-12-06' }), p('2', { prazo: hoje }),
    p('3', { prazo: '2026-12-14' }), p('4', { prazo: '2026-12-15' }),
    p('5', {}), p('6', { prazo: '2026-02-30' }),
    p('7', { prazo: '2026-11-01', status: 'Concluído' }),
    p('8', { status: 'Cancelado' }),
  ], hoje), { atrasado: 1, vence7: 2, noPrazo: 1, semPrazo: 2, total: 6 });
});
