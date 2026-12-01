import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorTarefa } from '../../src/lib/agruparTarefas';
import { atividadeTeste, projetoTeste } from '../helpers/fixtures';

const p = projetoTeste({ codigo: 'TRF1-VCF' });
const todas = [
  atividadeTeste({ codigo: '1.8', nome: 'Backup e upgrade' }),
  atividadeTeste({ codigo: '1.8.1', pai: '1.8', nome: 'Backup' }),
  atividadeTeste({ codigo: '1.8.2', pai: '1.8', nome: 'Upgrade' }),
  atividadeTeste({ codigo: '1.9', nome: 'VCF Installer' }),
  atividadeTeste({ codigo: '2.0', nome: 'Outra' }),
  atividadeTeste({ codigo: '2.0.1', pai: '2.0', nome: 'Sub de outra' }),
  atividadeTeste({ codigo: '2.0.1.1', pai: '2.0.1', nome: 'Neta' }),
];
const dados = { atividades: { 'TRF1-VCF': todas } };
const item = (codigo: string) => ({ projeto: p, atividade: todas.find(a => a.codigo === codigo)! });

test('Atualizar status: a lista agrupa as subatividades pela tarefa (atividade principal), na ordem em que aparecem', () => {
  const g = agruparPorTarefa([item('1.8.2'), item('1.9'), item('1.8.1'), item('1.8')], dados);
  assert.deepEqual(g.map(x => [x.chave, x.principalNaLista, x.subs.map(s => s.atividade.codigo)]), [
    ['TRF1-VCF|1.8', true, ['1.8.2', '1.8.1']],
    ['TRF1-VCF|1.9', true, []],
  ]);
});

test('Atualizar status: a tarefa aparece mesmo quando só as subatividades estão na lista (técnico)', () => {
  const g = agruparPorTarefa([item('1.8.1'), item('1.8.2')], dados);
  assert.equal(g.length, 1);
  assert.equal(g[0].principal.codigo, '1.8');
  assert.equal(g[0].principalNaLista, false, 'a tarefa vem dos dados, para agrupar');
});

test('Atualizar status: subatividade de subatividade fica na tarefa de cima', () => {
  const g = agruparPorTarefa([item('2.0.1.1')], dados);
  assert.equal(g[0].principal.codigo, '2.0');
});
