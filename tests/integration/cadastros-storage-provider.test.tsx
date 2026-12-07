/** Exercita a sincronização central de Storage com fonte simulada, sem autenticar no SharePoint. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const React = require('react') as typeof import('react');
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste } from '../helpers/fixtures';
import type { CadastrosStorage } from '../../src/lib/projetosStorage';
import type { Papel } from '../../src/lib/permissoes';
import type { CacheArea } from '../../src/state/cargaAreas';
import type { AreaTecnica } from '../../src/lib/areasTecnicas';

Object.assign(globalThis, { window: { PORTAL_CONFIG: {} }, localStorage: { getItem: () => null, setItem: () => undefined } });
const criarFonteMod = require.resolve('../../src/services/criarFonte');
require.cache[criarFonteMod] = { id: criarFonteMod, filename: criarFonteMod, loaded: true, exports: { criarFonte: async () => { throw new Error('Não acessar a fonte real'); } } } as NodeModule;
let papel: Papel = 'Técnico Storage';
const papelMod = require.resolve('../../src/state/PapelContext');
require.cache[papelMod] = { id: papelMod, filename: papelMod, loaded: true, exports: { usePapel: () => ({ papel, definirDisponiveis: () => undefined, semPerfil: false }) } } as NodeModule;
const { PortalProvider, usePortal } = require('../../src/state/PortalContext') as typeof import('../../src/state/PortalContext');
const cache: CadastrosStorage = { tecnicos: [{ id: '1', nome: 'Pré-venda' }], comerciais: [{ id: '2', nome: 'Comercial' }], fabricantes: [{ id: '3', nome: 'Dell' }] };
const novos: CadastrosStorage = { ...cache, fabricantes: [...cache.fabricantes, { id: '4', nome: 'IBM' }] };

function montar(perfil: Papel, falhar = false) {
  papel = perfil;
  const chamadas: string[] = [];
  const gravados: unknown[] = [];
  const cacheInicial = { Storage: { cadastros: cache, projetos: [], erroCadastros: '', erroProjetos: '' } };
  const fonte = { modo: 'sharepoint', hoje: () => '2026-12-04', email: () => '',
    carregarArea: async (area: AreaTecnica) => { chamadas.push(area); if (falhar) throw new Error('Falha de conexão'); return { cadastros: area === 'Storage' ? novos : { tecnicos: [], comerciais: [], fabricantes: [] }, projetos: [] }; },
    criarProjetoStorage: async () => '1',
    carregar: async () => { chamadas.push('vmware'); throw new Error('Não deve consultar VMware'); }
  };
  let valor: ReturnType<typeof usePortal> | undefined;
  const Capturar = () => { valor = usePortal(); return null; };
  const original = React.useState;
  let i = 0;
  (React as unknown as { useState: typeof React.useState }).useState = ((inicial: unknown) => {
    const [v, set] = original(inicial as never);
    i++;
    if (i === 1) return [fonte, set];
    if (i === 2) return [dadosTeste(), set];
    if (i === 6) return [cacheInicial, (novo: (p: Partial<Record<AreaTecnica, CacheArea>>) => unknown) => gravados.push(novo(cacheInicial))];
    return [v, set];
  }) as typeof React.useState;
  try { renderToStaticMarkup(React.createElement(PortalProvider, null, React.createElement(Capturar))); }
  finally { (React as unknown as { useState: typeof React.useState }).useState = original; }
  assert.ok(valor);
  return { valor, chamadas, gravados };
}

test('Storage recebe cadastros em memória e sincroniza apenas as listas da BU', async () => {
  const { valor, chamadas, gravados } = montar('Técnico Storage');
  assert.deepEqual(valor.cadastrosStorage, cache);
  assert.deepEqual(chamadas, [], 'ler o contexto não deve gerar consultas');
  await valor.atualizar(true);
  assert.deepEqual(chamadas, ['Storage']);
  assert.deepEqual(gravados, [{ Storage: { cadastros: novos, projetos: [], erroCadastros: '', erroProjetos: '' } }]);
});

test('Storage preserva último cadastro em caso de falha de sincronização', async () => {
  const { valor, chamadas, gravados } = montar('Técnico Storage', true);
  await valor.atualizar(true);
  assert.deepEqual(chamadas, ['Storage']);
  assert.deepEqual(gravados, [{ Storage: { cadastros: cache, projetos: [], erroCadastros: 'Falha de conexão', erroProjetos: 'Falha de conexão' } }]);
});

test('Client não recebe cadastros Storage e consulta somente Client ao atualizar', async () => {
  const { valor, chamadas } = montar('Técnico Client');
  assert.equal(valor.cadastrosStorage, null);
  await valor.atualizar(true);
  assert.deepEqual(chamadas, ['Client']);
});

test('a carga inicial aguarda cadastros Storage apenas para App Role autorizada antes de liberar o portal', () => {
  const fonte = readFileSync('src/state/PortalContext.tsx', 'utf8');
  const carga = fonte.slice(fonte.indexOf('// carga inicial'), fonte.indexOf('/** grava no estado as reuniões'));
  assert.match(carga, /AREAS_TECNICAS\.filter\(a => meus\.some\(p => areaDoPapel\(p\) === a\)\)/);
  assert.ok(carga.indexOf('await lerCargaArea(f, a)') < carga.indexOf('setDados(dadosAreaVazios())'));
  assert.match(fonte, /setInterval\(\(\) => \{ if \(!document\.hidden\) atualizar\(false\)/);
});

test('Servidores não utiliza cache de Storage nem consulta a implementação VMware', async () => {
  const { valor, chamadas } = montar('Técnico Servidores');
  assert.equal(valor.cadastrosStorage, null);
  await valor.atualizar(true);
  assert.deepEqual(chamadas, ['Servidores']);
});
