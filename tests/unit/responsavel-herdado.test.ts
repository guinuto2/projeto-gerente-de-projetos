import test from 'node:test';
import assert from 'node:assert/strict';
import { comResponsavelHerdado, herdarResponsavel, subatividadesParaNovoResponsavel } from '../../src/lib/responsavel';
import { atividadeTeste } from '../helpers/fixtures';

const lista = [
  atividadeTeste({ codigo: '3.0', responsavel: 'leo@systech.com.br' }),
  atividadeTeste({ codigo: '3.0.1', pai: '3.0' }),                                      // sem responsável: herda
  atividadeTeste({ codigo: '3.0.2', pai: '3.0', responsavel: 'ana@systech.com.br' }),   // outro técnico: fica
  atividadeTeste({ codigo: '3.0.1.1', pai: '3.0.1' }),                                  // dois níveis: herda da principal
  atividadeTeste({ codigo: '4.0' }),
  atividadeTeste({ codigo: '4.0.1', pai: '4.0' }),                                      // principal sem responsável: nada a herdar
];

test('responsável: a subatividade sem responsável é do técnico da atividade principal', () => {
  const r = Object.fromEntries(herdarResponsavel(lista).map(a => [a.codigo, [a.responsavel || '', !!a.responsavelHerdado]]));
  assert.deepEqual(r['3.0.1'], ['leo@systech.com.br', true]);
  assert.deepEqual(r['3.0.1.1'], ['leo@systech.com.br', true], 'sobe a cadeia de atividades-pai');
  assert.deepEqual(r['3.0.2'], ['ana@systech.com.br', false], 'responsável próprio continua');
  assert.deepEqual(r['4.0.1'], ['', false]);
  assert.deepEqual(r['3.0'], ['leo@systech.com.br', false]);
});

test('responsável: sem nada para herdar, devolve a mesma lista (as telas não recalculam à toa)', () => {
  const semHeranca = [atividadeTeste({ codigo: '1.0' }), atividadeTeste({ codigo: '1.0.1', pai: '1.0', responsavel: 'x@y' })];
  assert.equal(herdarResponsavel(semHeranca), semHeranca);
  const dados = { atividades: { A: semHeranca } };
  assert.equal(comResponsavelHerdado(dados), dados);
  assert.equal(comResponsavelHerdado({ atividades: { A: lista } }).atividades.A[1].responsavel, 'leo@systech.com.br');
});

test('responsável: ao trocar o da principal, passam as subatividades que estavam com o anterior', () => {
  const comAnterior = [
    atividadeTeste({ codigo: '3.0', responsavel: 'leo@systech.com.br' }),
    atividadeTeste({ codigo: '3.0.1', pai: '3.0', responsavel: 'LEO@systech.com.br' }),  // explicitamente o anterior: passa
    atividadeTeste({ codigo: '3.0.2', pai: '3.0', responsavel: 'ana@systech.com.br' }),  // outro técnico: fica
    atividadeTeste({ codigo: '3.0.3', pai: '3.0', responsavel: 'leo@systech.com.br', responsavelHerdado: true }), // herdado: acompanha sozinho
  ];
  assert.deepEqual(subatividadesParaNovoResponsavel(comAnterior, '3.0', 'leo@systech.com.br', 'bia@systech.com.br').map(a => a.codigo), ['3.0.1']);
  assert.deepEqual(subatividadesParaNovoResponsavel(comAnterior, '3.0', 'leo@systech.com.br', 'leo@systech.com.br'), [], 'mesmo responsável: nada');
  assert.deepEqual(subatividadesParaNovoResponsavel(comAnterior, '3.0', '', 'bia@systech.com.br'), [], 'sem anterior: a herança já cuida');
});
