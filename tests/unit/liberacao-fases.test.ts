import test from 'node:test';
import assert from 'node:assert/strict';
import { bloqueioFaseAtividade, conferirLiberacaoAtividade } from '../../src/lib/validacoes';
import { atividadeTeste, projetoTeste } from '../helpers/fixtures';
import type { Fase, Gate } from '../../src/types/models';

const fases: Fase[] = ['Iniciação', 'Planejamento', 'Execução', 'Encerramento'];
const projetoNaFase = (fase: Fase, aprovados: number) => projetoTeste({ fase, fases: fases.map((f, i): Gate => ({ fase: f, gate: `G${i + 1}`, nome: `G${i + 1}`, data: '', info: '', situacao: i < aprovados ? 'Aprovado' : 'Pendente' })) });

test('a fase inicial é livre; cada gate libera a próxima fase, incluindo o bloco paralelo após G3', () => {
  const inicio = projetoNaFase('Iniciação', 0);
  assert.equal(bloqueioFaseAtividade(inicio, 'Iniciação'), '');
  assert.match(bloqueioFaseAtividade(inicio, 'Planejamento'), /G1/);
  const planejamento = projetoNaFase('Planejamento', 1);
  assert.equal(bloqueioFaseAtividade(planejamento, 'Planejamento'), '');
  assert.match(bloqueioFaseAtividade(planejamento, 'Execução'), /G2/);
  const execucao = projetoNaFase('Execução', 2);
  assert.equal(bloqueioFaseAtividade(execucao, 'Execução'), '');
  assert.match(bloqueioFaseAtividade(execucao, 'Monitoramento'), /G3/);
  assert.match(bloqueioFaseAtividade(execucao, 'Encerramento'), /G3/);
  for (const fase of ['Monitoramento', 'Encerramento'] as const) {
    const p = projetoNaFase(fase, 3);
    for (const liberada of [...fases, 'Monitoramento'] as const) assert.equal(bloqueioFaseAtividade(p, liberada), '');
  }
});

test('G2 aguardando aprovação ou pendente não libera execução, mesmo com fase incorreta no cadastro', () => {
  const p = projetoNaFase('Execução', 1);
  assert.match(bloqueioFaseAtividade(p, 'Execução'), /G2/);
  p.fases[1].situacao = 'Aguardando aprovação';
  assert.match(bloqueioFaseAtividade(p, 'Execução'), /G2/);
});

test('antes do G2 é possível cadastrar, planejar, reprogramar e cancelar, mas não executar ou concluir', () => {
  const p = projetoNaFase('Planejamento', 1);
  const a = atividadeTeste();
  for (const mudanca of [{ status: 'Em andamento' }, { status: 'Concluído', percentual: 100 }, { percentual: 15 }, { horasRealizadas: 2 }, { dataReal: '2026-05-12' }, { realizado: 'Instalação realizada' }] as const) {
    assert.match(conferirLiberacaoAtividade(p, a, { ...a, ...mudanca }).join(), /G2/);
    assert.match(conferirLiberacaoAtividade(p, undefined, { ...a, ...mudanca }).join(), /G2/);
  }
  assert.deepEqual(conferirLiberacaoAtividade(p, undefined, a), []);
  assert.deepEqual(conferirLiberacaoAtividade(p, a, { ...a, termino: '2026-05-22', observacao: 'Aguardando gate' }), []);
  assert.deepEqual(conferirLiberacaoAtividade(p, a, { ...a, status: 'Cancelado' }), []);
  assert.deepEqual(conferirLiberacaoAtividade(projetoNaFase('Execução', 2), a, { ...a, status: 'Concluído', percentual: 100 }), []);
});

test('subatividade não contorna o gate da principal e mudança de fase não transfere trabalho já iniciado', () => {
  const p = projetoNaFase('Planejamento', 1), pai = atividadeTeste();
  const sub = atividadeTeste({ codigo: '3.0.1', pai: pai.codigo, fase: 'Planejamento' });
  assert.match(conferirLiberacaoAtividade(p, sub, { ...sub, status: 'Em andamento' }, [pai, sub]).join(), /G2/);
  const a = atividadeTeste({ fase: 'Planejamento', status: 'Em andamento' });
  assert.match(conferirLiberacaoAtividade(p, a, { ...a, fase: 'Execução' }).join(), /G2/);
  const existente = atividadeTeste({ status: 'Concluído', percentual: 100 });
  assert.deepEqual(conferirLiberacaoAtividade(p, existente, { ...existente, observacao: 'Registro antigo' }), []);
});


test('mesmo com Gates aprovados, atividades anteriores em aberto bloqueiam novos registros de execução', () => {
  const p = projetoNaFase('Execução', 2);
  const a = atividadeTeste();
  const anterior = atividadeTeste({ codigo: '2.0', fase: 'Planejamento', status: 'Planejado' });
  const lista = [anterior, a];
  assert.match(bloqueioFaseAtividade(p, 'Execução', lista), /conclusão das fases anteriores: Planejamento/);
  assert.match(conferirLiberacaoAtividade(p, a, { ...a, status: 'Em andamento' }, lista).join(), /Planejamento/);
  assert.deepEqual(conferirLiberacaoAtividade(p, a, { ...a, observacao: 'Planejamento' }, lista), []);
  assert.deepEqual(conferirLiberacaoAtividade(p, a, { ...a, status: 'Em andamento' }, [{ ...anterior, status: 'Concluído', percentual: 100 }, a]), []);
  assert.deepEqual(conferirLiberacaoAtividade(p, a, { ...a, status: 'Em andamento' }, [{ ...anterior, status: 'Cancelado' }, a]), []);
  const paralelo = projetoNaFase('Encerramento', 3);
  assert.equal(bloqueioFaseAtividade(paralelo, 'Encerramento', [atividadeTeste({ fase: 'Monitoramento' })]), '');
});
