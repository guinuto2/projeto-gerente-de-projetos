import test from 'node:test';
import assert from 'node:assert/strict';
import { FonteSharePoint } from '../../src/services/FonteSharePoint';
import { bibliotecaWikiArea, listaWikiArea, fabricantesWikiArea, areaWiki, FABRICANTES } from '../../src/lib/wiki';
import type { AreaTecnica } from '../../src/lib/areasTecnicas';
import type { PortalConfig } from '../../src/config/config';
import type { Autenticador } from '../../src/services/auth';

const areas: (AreaTecnica | undefined)[] = [undefined, 'Storage', 'Client'];
const doc = { id: 'doc-1', titulo: 'Documento', descricao: '', secoes: [] };
function simularWiki() {
  const fonte = new FonteSharePoint({ sharepointHost: 'teste.example', sitePath: '/sites/Teste' } as PortalConfig, { email: () => 'teste@example.com' } as Autenticador);
  const chamadas: string[] = [];
  const graph = {
    async get(url: string) { chamadas.push(url); return { id: 'site' }; },
    async todos(url: string) {
      chamadas.push(url);
      if (url.endsWith('/lists?$select=id,displayName')) return [...areas.map((area, i) => ({ id: `lista-${i}`, displayName: listaWikiArea(area) })), { id: 'lista-antiga', displayName: 'Portal Wiki Servidores' }];
      if (url.endsWith('/drives?$select=id,name')) return [...areas.map((area, i) => ({ id: `drive-${i}`, name: bibliotecaWikiArea(area) })), { id: 'drive-antigo', name: 'Wiki Servidores' }];
      return [];
    },
    async post(url: string) { chamadas.push(url); return {}; },
    async pedir(url: string) { chamadas.push(url); return {}; },
    async enviar(url: string) { chamadas.push(url); return 'arq'; },
    async baixar(url: string) { chamadas.push(url); return new Blob(['teste']); },
  };
  Object.assign(fonte, { graph });
  return { fonte, chamadas, graph };
}

test('VMware e Servidores compartilham recursos; Storage e Client permanecem independentes após alternar perfil', async () => {
  const { fonte, chamadas } = simularWiki();
  for (const area of [...areas, 'Servidores' as const, 'Storage' as const, undefined, 'Servidores' as const]) {
    const i = areas.indexOf(areaWiki(area)); chamadas.length = 0;
    await fonte.wikiDocs(area);
    await fonte.salvarWikiDoc(doc, area);
    await fonte.arquivosWiki(area);
    await fonte.comprovacoesWiki(['fabricante-1'], area);
    await fonte.criarPastaWiki('Comprovacoes/fabricante-1', area);
    await fonte.enviarArquivoWiki({ name: 'teste.pdf' } as File, 'Descrição', '', area);
    await fonte.renomearItemWiki('arq', 'outro.pdf', area);
    await fonte.descreverItemWiki('arq', 'Nova descrição', area);
    await fonte.excluirItemWiki('arq', area);
    assert.equal(await (await fonte.baixarArquivoWiki('arq', area)).text(), 'teste');
    const listas = chamadas.filter(c => /\/lists\/lista-/.test(c));
    const drives = chamadas.filter(c => /\/drives\/drive-/.test(c));
    assert.ok(listas.length >= 3 && listas.every(c => c.includes(`/lists/lista-${i}/`)));
    assert.ok(drives.length >= 8 && drives.every(c => c.includes(`/drives/drive-${i}/`)));
  }
});

test('Wiki de BU não usa recursos VMware quando a lista ou biblioteca própria não existe', async () => {
  const { fonte, graph, chamadas } = simularWiki();
  graph.todos = async (url: string) => {
    chamadas.push(url);
    if (url.includes('/lists?')) return [{ id: 'vmware', displayName: 'Portal Wiki' }];
    if (url.includes('/drives?')) return [{ id: 'vmware', name: 'Wiki Tecnicos' }];
    return [];
  };
  assert.equal(await fonte.wikiDocs('Client'), null);
  assert.equal(await fonte.arquivosWiki('Client'), null);
  await assert.rejects(() => fonte.salvarWikiDoc(doc, 'Client'), /Portal Wiki Client/);
  await assert.rejects(() => fonte.excluirItemWiki('1', 'Client'), /Wiki Client/);
  assert.ok(chamadas.every(c => !c.includes('/vmware/')));
});

test('Wiki usa somente fabricantes cadastrados na área e mantém pasta ao mudar nome', () => {
  const storage = fabricantesWikiArea('Storage', [{ id: '1', nome: 'Dell' }, { id: '2', nome: 'NetApp' }]);
  const servidores = fabricantesWikiArea('Servidores', [{ id: '1', nome: 'Dell Technologies' }]);
  assert.deepEqual(storage.map(f => f.nome), ['Dell', 'NetApp', 'Comprovações para editais']);
  assert.equal(servidores, FABRICANTES);
  assert.equal(areaWiki('Servidores'), undefined);
  assert.equal(listaWikiArea('Servidores'), 'Portal Wiki');
  assert.equal(bibliotecaWikiArea('Servidores'), 'Wiki Tecnicos');
  assert.ok(storage[0].sites.length > 0);
  assert.ok(storage[0].sites.every(s => s.grupo !== 'SPEC RATE 2017'));
  assert.ok(servidores.some(f => f.sites.some(s => s.grupo === 'SPEC RATE 2017')));
  assert.deepEqual(storage[1].sites, []);
});
