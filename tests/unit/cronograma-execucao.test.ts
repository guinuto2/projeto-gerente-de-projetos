import test from 'node:test';
import assert from 'node:assert/strict';
import { atividadesDaExecucao, daFaseExecucao } from '../../src/lib/cronogramaExecucao';
import { atividadeTeste } from '../helpers/fixtures';

test('cronograma preserva só atividades e subatividades da fase Execução', () => {
  const original = [
    atividadeTeste({ codigo: '1.0', nome: 'Iniciação', fase: 'Iniciação' }),
    atividadeTeste({ codigo: '2.0', nome: 'Planejamento', fase: 'Planejamento' }),
    atividadeTeste({ codigo: '3.0', nome: 'Execução', fase: 'Execução' }),
    atividadeTeste({ codigo: '3.0.1', nome: 'Subatividade da execução', fase: 'Execução', pai: '3.0' }),
    atividadeTeste({ codigo: '3.0.2', nome: 'Subatividade de outra fase', fase: 'Monitoramento', pai: '3.0' }),
    atividadeTeste({ codigo: '5.0', nome: 'Encerramento', fase: 'Encerramento' }),
  ];
  const filtrado = atividadesDaExecucao(original);
  assert.deepEqual(filtrado.map(a => a.codigo), ['3.0', '3.0.1']);
  assert.equal(original.length, 6, 'A filtragem não apaga dados da origem');
  assert.ok(filtrado.every(daFaseExecucao));
});

test('cronograma sem itens da fase Execução retorna uma lista vazia', () => {
  assert.deepEqual(atividadesDaExecucao([atividadeTeste({ fase: 'Planejamento' })]), []);
});
