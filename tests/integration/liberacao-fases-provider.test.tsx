/** Teste de integração do guard efetivo no PortalProvider com fonte isolada. */
import test from 'node:test';
import assert from 'node:assert/strict';
const React = require('react') as typeof import('react');
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste, projetoTeste, atividadeTeste } from '../helpers/fixtures';

// Não chama o login nem consulta o SharePoint. O carregamento por efeito não roda em SSR.
Object.assign(globalThis, { window: { PORTAL_CONFIG: {}, setTimeout, clearTimeout }, localStorage: { getItem: () => null, setItem: () => undefined } });
const criarFonteMod = require.resolve('../../src/services/criarFonte');
require.cache[criarFonteMod] = { id: criarFonteMod, filename: criarFonteMod, loaded: true, exports: { criarFonte: async () => { throw new Error('Não acessar a fonte real'); } } } as NodeModule;
const papelMod = require('../../src/state/PapelContext') as typeof import('../../src/state/PapelContext');
const { PortalProvider, usePortal } = require('../../src/state/PortalContext') as typeof import('../../src/state/PortalContext');

test('G2 pendente: PortalProvider impede gravação de início, conclusão, progresso e criação antecipada', async () => {
  const encerrado = projetoTeste({ fase: 'Planejamento' });
  const a = atividadeTeste();
  const sub = atividadeTeste({ codigo: '3.0.1', pai: a.codigo });
  const dados = dadosTeste(encerrado, [a, sub]);
  const operacoesChamadas: string[] = [];
  const fonte = new Proxy({
    modo: 'piloto', modoCliente: false, hoje: () => '2026-05-20', email: () => '', reuniaoGravavel: () => true, tarefasGravaveis: () => true,
  } as Record<string, unknown>, {
    get(target, key) {
      if (key in target) return target[key as string];
      return (...args: unknown[]) => { operacoesChamadas.push(`${String(key)}:${args.length}`); return Promise.resolve(); };
    },
  });
  let valor: ReturnType<typeof usePortal> | undefined;
  const Capturar = () => { valor = usePortal(); return null; };
  const useStateOriginal = React.useState;
  let contador = 0;
  // Injeta fonte e dados exclusivamente nos dois primeiros estados do PortalProvider.
  (React as unknown as { useState: typeof React.useState }).useState = ((inicial: unknown) => {
    const [v, set] = useStateOriginal(inicial as never);
    contador++;
    if (contador === 1) return [fonte, set];
    if (contador === 2) return [dados, set];
    return [v, set];
  }) as typeof React.useState;
  try {
    renderToStaticMarkup(React.createElement(PortalProvider, null, React.createElement(Capturar)));
  } finally {
    (React as unknown as { useState: typeof React.useState }).useState = useStateOriginal;
  }
  assert.ok(valor, 'o Provider deve fornecer as ações reais');
  const operacoes = [
    ['salvarAtividade', [encerrado.codigo, a.codigo, { status: 'Em andamento' }]],
    ['salvarAtividade', [encerrado.codigo, a.codigo, { status: 'Concluído' }]],
    ['atualizarSemanal', [encerrado.codigo, sub.codigo, { percentual: 50 }]],
    ['atualizarSemanal', [encerrado.codigo, sub.codigo, { status: 'Concluído' }]],
    ['criarAtividade', [encerrado.codigo, { ...sub, codigo: '3.0.2', status: 'Em andamento' }]],
  ] as const;
  for (const [nome, args] of operacoes) {
    const acao = (valor as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[nome];
    await assert.rejects(() => acao(...args), /aprovação do G2/, nome);
  }
  assert.deepEqual(operacoesChamadas, [], 'nenhuma gravação deve chegar à fonte');
});


test('percentual da subatividade: PMO só conclui, Técnico só edita por Atualizar status', async () => {
  const p = projetoTeste();
  p.fases.push({ fase: 'Planejamento', gate: 'G2', nome: 'G2', situacao: 'Aprovado', data: '2026-05-08', info: 'Interno' });
  const a = atividadeTeste({ termino: '2026-05-29' });
  const sub = atividadeTeste({ codigo: '3.0.1', pai: a.codigo, termino: '2026-05-29', status: 'Em andamento', percentual: 35 });
  const dados = dadosTeste(p, [a, sub]);
  const gravacoes: Array<{ codigo: string; campos: Partial<typeof sub> }> = [];
  const fonte = new Proxy({
    modo: 'piloto', modoCliente: false, hoje: () => '2026-05-20', email: () => '', reuniaoGravavel: () => true, tarefasGravaveis: () => true,
    enviarEmail: undefined,
    salvarAtividade: async (_cod: string, atv: typeof sub, campos: Partial<typeof sub>) => { gravacoes.push({ codigo: atv.codigo, campos }); },
  } as Record<string, unknown>, {
    get(target, key) { return key in target ? target[key as string] : async () => undefined; },
  });
  function capturar(papel: 'PMO' | 'Técnico') {
    let valor: ReturnType<typeof usePortal> | undefined;
    const Capturar = () => { valor = usePortal(); return null; };
    const useStateOriginal = React.useState;
    const usePapelOriginal = papelMod.usePapel;
    let contador = 0;
    (papelMod as { usePapel: typeof papelMod.usePapel }).usePapel = () => ({ papel, trocar: () => {}, pode: () => true, disponiveis: [papel], semPerfil: false, definirDisponiveis: () => {} });
    (React as unknown as { useState: typeof React.useState }).useState = ((inicial: unknown) => {
      const [v, set] = useStateOriginal(inicial as never);
      contador++;
      return contador === 1 ? [fonte, set] : contador === 2 ? [dados, set] : [v, set];
    }) as typeof React.useState;
    try { renderToStaticMarkup(React.createElement(PortalProvider, null, React.createElement(Capturar))); }
    finally {
      (React as unknown as { useState: typeof React.useState }).useState = useStateOriginal;
      (papelMod as { usePapel: typeof papelMod.usePapel }).usePapel = usePapelOriginal;
    }
    assert.ok(valor);
    return valor;
  }
  const pmo = capturar('PMO');
  await assert.rejects(() => pmo.salvarAtividade(p.codigo, sub.codigo, { percentual: 50 }), /só pode ser alterado pelo Técnico/);
  await assert.rejects(() => pmo.atualizarSemanal(p.codigo, sub.codigo, { percentual: 50 }), /só pode ser alterado pelo Técnico/);
  await assert.rejects(() => pmo.criarAtividade(p.codigo, { ...sub, codigo: '3.0.2', percentual: 20 }), /só pode ser alterado pelo Técnico/);
  const tecnico = capturar('Técnico');
  await assert.rejects(() => tecnico.salvarAtividade(p.codigo, sub.codigo, { percentual: 50 }), /só pode ser alterado pelo Técnico/);
  await assert.rejects(() => tecnico.atualizarSemanal(p.codigo, sub.codigo, { percentual: 100 }), /100%/);
  assert.equal(gravacoes.length, 0);
  await pmo.salvarAtividade(p.codigo, sub.codigo, { observacao: 'Ajuste de observação' });
  assert.equal('percentual' in gravacoes.at(-1)!.campos, false);
  await tecnico.atualizarSemanal(p.codigo, sub.codigo, { percentual: 60 });
  assert.equal(gravacoes.at(-1)!.campos.percentual, 60);
  await pmo.atualizarSemanal(p.codigo, sub.codigo, { status: 'Concluído', dataReal: '2026-05-20', horasRealizadas: 4 });
  assert.equal(gravacoes.find(g => g.codigo === sub.codigo && g.campos.status === 'Concluído')?.campos.percentual, 100);
});
