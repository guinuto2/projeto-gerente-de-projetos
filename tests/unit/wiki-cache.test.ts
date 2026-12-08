import test from 'node:test';
import assert from 'node:assert/strict';
import { CacheWiki, wikiDoPapel, wikisDosPapeis, type EstadoWiki } from '../../src/state/cacheWiki';
import { FABRICANTES, juntarCoresWiki, salvarComoRegistroCorWiki, type ModeloSalvo } from '../../src/lib/wiki';
import type { FonteDados } from '../../src/services/FonteDados';
import type { AreaTecnica } from '../../src/lib/areasTecnicas';
import { readFileSync } from 'node:fs';

const cor = salvarComoRegistroCorWiki('dell', '#123456');
const corNova = salvarComoRegistroCorWiki('dell', '#ABCDEF');
function montar() {
  let estado: EstadoWiki = {};
  const cache = new CacheWiki(v => { estado = v; });
  return { cache, estado: () => estado };
}

test('pré-carrega apenas Wikis dos perfis autorizados e compartilha VMware/Servidores', () => {
  assert.deepEqual(wikisDosPapeis(['Técnico VMware/Servidor', 'Técnico Servidores', 'Técnico Storage', 'PMO']), ['VMware', 'Storage']);
  assert.deepEqual(wikisDosPapeis(['Técnico Client', 'Técnico Storage']), ['Client', 'Storage']);
  assert.deepEqual(wikisDosPapeis(['PMO', 'Cliente', 'Patrocinador Geral']), []);
  assert.equal(wikiDoPapel('Técnico Servidores'), 'VMware');
});

test('carrega em memória, deduplica leituras simultâneas e mantém Wikis isoladas', async () => {
  const { cache, estado } = montar();
  const chamadas: (AreaTecnica | undefined)[] = [];
  const fonte = { wikiDocs: async (area?: AreaTecnica) => { chamadas.push(area); return area ? [] : [cor]; } } as FonteDados;
  await Promise.all([cache.carregar(fonte, 'VMware'), cache.carregar(fonte, 'VMware'), cache.carregar(fonte, 'Storage'), cache.carregar(fonte, 'Client')]);
  assert.deepEqual(chamadas, [undefined, 'Storage', 'Client']);
  assert.equal(juntarCoresWiki(FABRICANTES, estado().VMware).find(f => f.id === 'dell')?.cor, '#123456');
  assert.deepEqual(estado().Storage, []);
  assert.deepEqual(estado().Client, []);
});

test('falhas na sincronização preservam cores; uma lista ausente pode ser descoberta depois', async () => {
  const { cache, estado } = montar();
  const fonte = { wikiDocs: async () => [cor] } as FonteDados;
  await cache.carregar(fonte, 'VMware');
  fonte.wikiDocs = async () => { throw new Error('Sem conexão'); };
  await cache.carregar(fonte, 'VMware');
  await cache.carregar(fonte, 'Storage');
  assert.deepEqual(estado().VMware, [cor]);
  assert.equal(estado().Storage, null);
  fonte.wikiDocs = async () => [corNova];
  await cache.carregar(fonte, 'Storage');
  assert.deepEqual(estado().Storage, [corNova]);
});

test('salva na Wiki correta, atualiza cache imediatamente e descarta consulta anterior à edição', async () => {
  const { cache, estado } = montar();
  const gravados: [ModeloSalvo, AreaTecnica | undefined][] = [];
  const fonte = { wikiDocs: async () => [cor], salvarWikiDoc: async (d: ModeloSalvo, a?: AreaTecnica) => { gravados.push([d, a]); } } as FonteDados;
  await cache.carregar(fonte, 'VMware');
  let resolver!: (v: ModeloSalvo[]) => void;
  fonte.wikiDocs = () => new Promise(r => { resolver = r; });
  const leitura = cache.carregar(fonte, 'VMware');
  await Promise.resolve();
  await cache.salvar(fonte, 'VMware', corNova);
  assert.deepEqual(estado().VMware, [corNova]);
  resolver([cor]); await leitura;
  assert.deepEqual(estado().VMware, [corNova]);
  assert.deepEqual(gravados, [[corNova, undefined]]);
  fonte.salvarWikiDoc = async () => { throw new Error('Falhou'); };
  await assert.rejects(() => cache.salvar(fonte, 'VMware', cor), /Falhou/);
  assert.deepEqual(estado().VMware, [corNova]);
});

test('integração: Provider pré-carrega antes de liberar o portal e Wiki não relê ao montar', () => {
  const provider = readFileSync('src/state/PortalContext.tsx', 'utf8');
  const carga = provider.slice(provider.indexOf('// carga inicial'), provider.indexOf('/** grava no estado as reuniões'));
  assert.match(carga, /await Promise\.all\(\[/);
  assert.ok(carga.indexOf('wikisDosPapeis(meus).map') < carga.indexOf('setDados(dadosAreaVazios())'));
  assert.match(provider, /chaveWiki \? cacheWiki\.carregar\(fonte, chaveWiki\)/);
  const wiki = readFileSync('src/pages/WikiPage.tsx', 'utf8');
  assert.match(wiki, /wikiDocs: salvos, salvarDocWiki/);
  assert.doesNotMatch(wiki, /fonte\.wikiDocs\(|fonte\.salvarWikiDoc!\(/);
});
