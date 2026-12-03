import test from 'node:test';
import assert from 'node:assert/strict';
import { resumoAtualizacao, rotuloAcao, rotuloDia } from '../../src/lib/acompanhamento';

test('acompanhamento: "Atualização semanal" aparece como "Atualização de status" (não são só semanais)', () => {
  assert.equal(rotuloAcao('Atualização semanal'), 'Atualização de status');
  assert.equal(rotuloAcao('Editou'), 'Editou');
});

test('acompanhamento: dia do registro como Hoje, Ontem ou a data', () => {
  assert.equal(rotuloDia('2026-12-01T15:41:00', '2026-12-01'), 'Hoje');
  assert.equal(rotuloDia('2026-11-30T09:00:00', '2026-12-01'), 'Ontem');
  assert.equal(rotuloDia('2026-11-20T09:00:00', '2026-12-01'), '20/11/2026');
});

test('acompanhamento: o essencial da atualização à vista, sem abrir a tabela', () => {
  const antes = { status: 'Planejado', percentual: 25, termino: '2026-10-09', realizado: 'texto antigo', observacao: 'utilizar kbs', impedimento: false };
  const depois = { status: 'Em andamento', percentual: 50, termino: '2026-10-12', realizado: 'integrações ao novo fqdn', observacao: 'utilizar kbs', impedimento: false };
  const r = resumoAtualizacao(antes, depois);
  assert.deepEqual(r.destaques, [
    { rotulo: 'Situação', antes: 'Planejado', depois: 'Em andamento' },
    { rotulo: 'Concluído', antes: '25%', depois: '50%' },
    { rotulo: 'Previsão', antes: '09/10', depois: '12/10' },
  ]);
  assert.equal(r.realizado, 'integrações ao novo fqdn', 'texto novo de "O que foi feito"');
  assert.equal(r.observacao, undefined, 'próximo passo igual ao anterior não se repete');
  assert.equal(r.totalMudancas, 4);
  assert.deepEqual(resumoAtualizacao(null, depois), { destaques: [], totalMudancas: 0 }, 'registro antigo sem retrato');
});
