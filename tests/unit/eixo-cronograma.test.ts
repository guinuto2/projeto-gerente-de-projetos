import test from 'node:test';
import assert from 'node:assert/strict';
import { rotulosEixo } from '../../src/lib/escalaCronograma';

const xs = (...v: number[]) => v.map((x, i) => ({ x, rotulo: String(i) }));

test('eixo: rótulos com espaço ficam normais, à direita da marca', () => {
  const r = rotulosEixo(xs(0, 20, 40, 60, 80, 90));
  assert.ok(r.every(m => m.mostrar && !m.final));
});

test('eixo: o último rótulo colado na borda vai para a esquerda quando não cobre o anterior', () => {
  const r = rotulosEixo(xs(0, 50, 80, 97));
  assert.deepEqual(r.at(-1), { x: 97, rotulo: '3', final: true, mostrar: true });
});

test('eixo: se o último rótulo cobriria o anterior, não é escrito (a linha da semana continua)', () => {
  const r = rotulosEixo(xs(0, 85, 90, 96));
  assert.equal(r.at(-1)!.mostrar, false, '96% − 90% é menos que dois rótulos: escrever cobriria o 90%');
  assert.equal(r.at(-2)!.mostrar, true, 'o anterior continua escrito');
});
