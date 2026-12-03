import test from 'node:test';
import assert from 'node:assert/strict';
const React = require('react') as typeof import('react');
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste, projetoTeste, atividadeTeste } from '../helpers/fixtures';
import type { Dados, Projeto } from '../../src/types/models';

Object.assign(globalThis, { window: { PORTAL_CONFIG: { emailAoCriarProjeto: false }, location: { origin: 'https://portal.example' }, setTimeout, clearTimeout }, localStorage: { getItem: () => null, setItem: () => undefined } });
const modFonte = require.resolve('../../src/services/criarFonte');
require.cache[modFonte] = { id: modFonte, filename: modFonte, loaded: true, exports: { criarFonte: async () => { throw new Error('Não acessar a fonte real'); } } } as NodeModule;
const { PortalProvider, usePortal } = require('../../src/state/PortalContext') as typeof import('../../src/state/PortalContext');
const hoje = '2026-05-20';
function cenario(p: Projeto) {
  const d = dadosTeste(p, [atividadeTeste()]);
  d.tecnicos = [{ nome: 'Gerente Exemplo', email: 'gerente@exemplo.com', funcao: 'Gerente', ativo: true }];
  return d;
}
const completo = () => projetoTeste({ situacaoCadastro: 'Rascunho', fase: 'Iniciação', modeloFaturamento: 'Sem receita', equipe: [{ nome: 'Gerente Exemplo', funcao: 'Gerente de projeto', empresa: 'Systech', email: 'gerente@exemplo.com' }], fases: [{ fase: 'Iniciação', gate: 'G1', nome: 'G1', situacao: 'Pendente', data: '2026-05-01', info: '' }] });
function capturar(dados: Dados) {
  const gravacoes: { metodo: string; args: unknown[] }[] = [];
  const fonte = new Proxy({ modo: 'piloto', modoCliente: false, hoje: () => hoje, email: () => '', reuniaoGravavel: () => true, tarefasGravaveis: () => true } as Record<string, unknown>, {
    get(target, key) { if (key in target) return target[key as string]; return (...args: unknown[]) => { gravacoes.push({ metodo: String(key), args }); return Promise.resolve(key === 'criarGate' || key === 'criarAtividade' ? args[1] : undefined); }; },
  });
  let portal: ReturnType<typeof usePortal> | undefined;
  const Capturar = () => { portal = usePortal(); return null; };
  const original = React.useState;
  const efeitoOriginal = React.useEffect;
  React.useEffect = (efeito, deps) => { if (deps?.length === 1 && deps[0] === dados.tecnicos) efeito(); };
  let contador = 0;
  (React as unknown as { useState: typeof React.useState }).useState = ((inicial: unknown) => {
    const [v, set] = original(inicial as never);
    contador++;
    return contador === 1 ? [fonte, set] : contador === 2 ? [dados, set] : [v, set];
  }) as typeof React.useState;
  try { renderToStaticMarkup(React.createElement(PortalProvider, null, React.createElement(Capturar))); }
  finally { (React as unknown as { useState: typeof React.useState }).useState = original; React.useEffect = efeitoOriginal; }
  assert.ok(portal);
  return { portal, gravacoes };
}

import { lerCronogramaJson } from '../../src/lib/importarCronograma';
const macro = { codigo: '3.1', nome: 'Nova atividade', fase: 'Execução', equipe: 'Systech', inicio: '2026-05-11', termino: '2026-05-15' };
const filho = { ...macro, codigo: '3.1.1', pai: '3.1', nome: 'Nova tarefa' };
const importar = (p: Projeto, itens: unknown[]) => lerCronogramaJson(JSON.stringify({ itens }), p.inicio, p.equipe);

test('importação em projeto existente grava somente planejamento, macro antes da tarefa, sem mexer nos Gates', async () => {
  const p = { ...completo(), situacaoCadastro: 'Ativo' as const };
  const { portal, gravacoes } = capturar(cenario(p));
  await portal.importarCronograma(p.codigo, importar(p, [filho, macro]));
  const escritas = gravacoes.filter(g => g.metodo === 'criarAtividade').map(g => g.args[1] as import('../../src/types/models').Atividade);
  assert.deepEqual(escritas.map(a => a.codigo), ['3.1', '3.1.1']);
  assert.ok(escritas.every(a => a.status === 'Planejado' && a.percentual === 0));
  assert.equal(escritas[1].lancada, false);
  assert.equal(gravacoes.some(g => ['salvarProjeto', 'salvarGate', 'excluirAtividade', 'salvarAtividade'].includes(g.metodo)), false);
});
test('importação existente com colisão no último item não grava nada', async () => {
  const p = completo(); const { portal, gravacoes } = capturar(cenario(p));
  const c = importar(p, [macro, { ...macro, codigo: '3.0' }]);
  await assert.rejects(() => portal.importarCronograma(p.codigo, c), /já existe/);
  assert.equal(gravacoes.length, 0);
});
test('importação histórica existente preserva status e não aprova Gates; projeto encerrado continua bloqueado', async () => {
  const p = completo(); const { portal, gravacoes } = capturar(cenario(p));
  const c = importar(p, [macro]);
  Object.assign(c.atividades[0], { status: 'Concluído', percentual: 100 });
  await portal.importarCronograma(p.codigo, c);
  const at = gravacoes.find(g => g.metodo === 'criarAtividade')?.args[1] as import('../../src/types/models').Atividade;
  assert.equal(at.status, 'Concluído');
  assert.equal(at.percentual, 100);
  assert.ok(!gravacoes.some(g => ['salvarProjeto', 'salvarGate', 'criarGate'].includes(g.metodo)));
  const encerrado = { ...p, situacaoCadastro: 'Encerrado' as const };
  const outro = capturar(cenario(encerrado));
  await assert.rejects(() => outro.portal.importarCronograma(p.codigo, importar(encerrado,[macro])), /encerrado/i);
  assert.equal(outro.gravacoes.length, 0);
});
