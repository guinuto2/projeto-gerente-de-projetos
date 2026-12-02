import test from 'node:test';
import assert from 'node:assert/strict';
import { PARCEIROS, sincronizarParceiroNaEquipe } from '../../src/lib/parceiro';
import type { MembroEquipe } from '../../src/types/models';

const gp: MembroEquipe = { nome: 'Frederico', funcao: 'Gerente de projeto', empresa: 'Systech', email: 'fred@systech.com.br' };

test('parceiro: as opções do cadastro são ContechWare e TripleS', () => {
  assert.deepEqual([...PARCEIROS], ['ContechWare', 'TripleS']);
});

test('parceiro: ao escolher, entra na equipe com a função Parceiro e a empresa (nome a preencher)', () => {
  assert.deepEqual(sincronizarParceiroNaEquipe([gp], '', 'ContechWare'), [gp, { nome: '', funcao: 'Parceiro', empresa: 'ContechWare', email: '' }]);
});

test('parceiro: trocar com a linha ainda vazia só troca a empresa', () => {
  const equipe = sincronizarParceiroNaEquipe([gp], '', 'ContechWare');
  assert.deepEqual(sincronizarParceiroNaEquipe(equipe, 'ContechWare', 'TripleS'), [gp, { nome: '', funcao: 'Parceiro', empresa: 'TripleS', email: '' }]);
});

test('parceiro: trocar quando já há uma pessoa do anterior mantém a pessoa e acrescenta o novo', () => {
  const ana: MembroEquipe = { nome: 'Ana', funcao: 'Parceiro', empresa: 'ContechWare', email: 'ana@contechware.com' };
  assert.deepEqual(sincronizarParceiroNaEquipe([gp, ana], 'ContechWare', 'TripleS'),
    [gp, ana, { nome: '', funcao: 'Parceiro', empresa: 'TripleS', email: '' }]);
});

test('parceiro: voltar para "sem parceiro" tira só a linha vazia; pessoas preenchidas ficam', () => {
  const vazia = sincronizarParceiroNaEquipe([gp], '', 'TripleS');
  assert.deepEqual(sincronizarParceiroNaEquipe(vazia, 'TripleS', ''), [gp]);
  const ana: MembroEquipe = { nome: 'Ana', funcao: 'Parceiro', empresa: 'TripleS', email: '' };
  assert.deepEqual(sincronizarParceiroNaEquipe([gp, ana], 'TripleS', ''), [gp, ana]);
});

test('parceiro: escolher uma empresa que já está na equipe como Parceiro não duplica', () => {
  const ana: MembroEquipe = { nome: 'Ana', funcao: 'Parceiro', empresa: 'TripleS', email: '' };
  assert.deepEqual(sincronizarParceiroNaEquipe([gp, ana], '', 'TripleS'), [gp, ana]);
  assert.equal(sincronizarParceiroNaEquipe([gp], 'TripleS', 'triples').length, 1, 'mesma empresa com outra caixa: nada muda');
});
