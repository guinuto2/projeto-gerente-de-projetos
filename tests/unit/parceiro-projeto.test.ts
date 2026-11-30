import test from 'node:test';
import assert from 'node:assert/strict';
import { formVazio, montarProjeto, validar } from '../../src/components/novo/formulario';
import { FUNCOES_EQUIPE } from '../../src/lib/constantes';
import { faltasParceiro } from '../../src/lib/validacoes';
import { pendenciasRascunho } from '../../src/lib/rascunho';
import { atividadeTeste, dadosTeste, projetoTeste } from '../helpers/fixtures';

const hoje = '2026-11-30';
const pessoa = { nome: 'Contato externo', empresa: 'Empresa parceira', email: '', funcao: 'Parceiro' };
const falta = /função Parceiro/;

test('Parceiro é uma função da equipe; sem empresa parceira informada não é obrigatório', () => {
  assert.ok(FUNCOES_EQUIPE.includes('Parceiro'));
  for (const parceiro of [undefined, '', '   ']) assert.deepEqual(faltasParceiro({ parceiro, equipe: [] }), []);
});

test('campo Parceiro exige integrante identificado com a função correta, inclusive no cadastro', () => {
  const form = { ...formVazio(), parceiro: 'Empresa parceira' };
  for (const equipe of [[], [{ ...pessoa, nome: '  ' }], [{ ...pessoa, funcao: 'Técnico' }]]) {
    assert.match(faltasParceiro({ ...form, equipe }).join('; '), falta);
    assert.match(validar({ ...form, equipe }, dadosTeste(), hoje).join('; '), falta);
  }
  const completo = { ...form, equipe: [pessoa] };
  assert.deepEqual(faltasParceiro(completo), []);
  assert.doesNotMatch(validar(completo, dadosTeste(), hoje).join('; '), falta);
  assert.deepEqual(montarProjeto(completo, 'Ativo').projeto.equipe, [pessoa]);
});

test('rascunho não pode ser ativado com parceiro informado sem integrante correspondente', () => {
  const projeto = projetoTeste({ situacaoCadastro: 'Rascunho', parceiro: 'Empresa parceira' });
  const dados = dadosTeste(projeto, [atividadeTeste()]);
  assert.match(pendenciasRascunho(dados, projeto, hoje).join('; '), falta);
  assert.doesNotMatch(pendenciasRascunho(dados, { ...projeto, equipe: [...projeto.equipe, pessoa] }, hoje).join('; '), falta);
});
