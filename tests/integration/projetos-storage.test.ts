import test from 'node:test';
import assert from 'node:assert/strict';
import { ProjetosStorageSharePoint } from '../../src/services/storage';
import { GraphClient } from '../../src/services/graph';
import type { Autenticador } from '../../src/services/auth';
import { novoProjetoStorage, validarProjetoStorage } from '../../src/lib/projetosStorage';

const fetchOriginal = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = fetchOriginal; });
function simular(comClientes = false) {
  const gravados: { url: string; body: unknown }[] = [];
  const nomes = ['Portal Tecnicos', 'Portal Comerciais', 'Portal Fabricantes', 'Portal Projetos Storage', ...(comClientes ? ['Portal Cadastro Clientes'] : [])];
  const item = (id: string, fields: Record<string, unknown>) => ({ id, fields });
  const registros = [
    [item('1', { Title: 'Técnico Storage', Funcao: 'Storage', Ativo: true }), item('2', { Title: 'VMware', Funcao: 'VMware', Ativo: true }), item('3', { Title: 'Inativo', Funcao: 'Storage', Ativo: false }), item('9', { Title: 'Sem marcação de ativo', Funcao: 'Storage' }), item('11', { Title: 'Ainda com Especialidade', Funcao: 'Técnico', Especialidade: 'Storage' }), item('12', { Title: 'VMware com Especialidade antiga', Funcao: 'VMware', Especialidade: 'Storage' })],
    [item('4', { Title: 'Comercial', Ativo: true }), item('5', { Title: 'Inativo', Ativo: false })],
    [item('6', { Title: 'Dell', TipoFabricante: ['Storage', 'Servidores'], Ativo: true }), item('7', { Title: 'Outro', TipoFabricante: ['Client'], Ativo: true }), item('8', { Title: 'Inativo', TipoFabricante: ['Storage'], Ativo: false })], [],
    [item('20', { Title: 'Tribunal Regional Federal', Ativo: true })]
  ];
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    const responder = (dados: unknown) => new Response(JSON.stringify(dados), { headers: { 'Content-Type': 'application/json' } });
    if (url.includes('/sites/exemplo:/sites/teste')) return responder({ id: 'site' });
    if (url.endsWith('/lists?$select=id,displayName')) return responder({ value: nomes.map((displayName, i) => ({ displayName, id: `lista${i}` })) });
    const match = url.match(/\/lists\/lista(\d)\/items/);
    assert.ok(match, `URL inesperada: ${url}`);
    if (init?.method === 'POST') { gravados.push({ url, body: JSON.parse(String(init.body)) }); return responder({ id: '42' }); }
    return responder({ value: registros[Number(match[1])] });
  }) as typeof fetch;
  const graph = new GraphClient({ token: async () => 'teste' } as Autenticador);
  return { servico: new ProjetosStorageSharePoint(graph, 'exemplo', '/sites/teste'), gravados };
}
const projeto = () => ({ ...novoProjetoStorage('2026-12-04'), cliente: 'Cliente teste', nome: 'Projeto teste', descricao: 'Descrição', responsavel: '1', comercial: '4', fabricante: '6' });
test('Storage consulta apenas as listas da área e filtra cadastros ativos', async () => {
  const { servico } = simular();
  assert.deepEqual(await servico.cadastros(), { tecnicos: [{ id: '11', nome: 'Ainda com Especialidade' }, { id: '9', nome: 'Sem marcação de ativo' }, { id: '1', nome: 'Técnico Storage' }], comerciais: [{ id: '4', nome: 'Comercial' }], fabricantes: [{ id: '6', nome: 'Dell' }], clientes: [] });
});
test('Storage grava somente na lista própria com IDs dos lookups e datas sem alteração da última atualização', async () => {
  const { servico, gravados } = simular();
  assert.equal(await servico.criar({ ...projeto(), prazo: '2026-12-10', marco: 'Entrega' }), '42');
  assert.equal(gravados.length, 1);
  assert.match(gravados[0].url, /\/lists\/lista3\/items$/);
  assert.deepEqual(gravados[0].body, { fields: { Title: 'Projeto teste', Cliente: 'Cliente teste', ResponsavelTecnicoLookupId: 1, ComercialLookupId: 4, FabricanteLookupId: 6, Descricao: 'Descrição', SolucaoProposta: '', Status: 'Aberto', Resultado: '', DataAbertura: '2026-12-04T12:00:00Z', Prazo: '2026-12-10T12:00:00Z', ProximoMarco: 'Entrega', Acompanhamento: '' } });
});
test('Storage recusa técnico de outra área ou cadastro inativo sem gravar', async () => {
  const { servico, gravados } = simular();
  await assert.rejects(servico.criar({ ...projeto(), responsavel: '2' }), /responsável de pré-venda/);
  await assert.rejects(servico.criar({ ...projeto(), fabricante: '8' }), /fabricante/);
  assert.equal(gravados.length, 0);
});
test('Storage valida datas e campos obrigatórios', async () => {
  const { servico } = simular();
  const c = await servico.cadastros();
  assert.deepEqual(validarProjetoStorage(projeto(), c), []);
  assert.ok(validarProjetoStorage({ ...projeto(), prazo: '2026-12-03', nome: ' ' }, c).length >= 2);
  assert.ok(validarProjetoStorage({ ...projeto(), abertura: '2026-02-30' }, c).length);
});

test('Storage: o painel lê os projetos da lista própria com os vínculos traduzidos para nomes', async () => {
  const fetchAnterior = globalThis.fetch;
  const nomes = ['Portal Tecnicos', 'Portal Comerciais', 'Portal Fabricantes', 'Portal Projetos Storage'];
  const registros = [
    [{ id: '1', fields: { Title: 'Ana', Ativo: true } }, { id: '3', fields: { Title: 'Técnico antigo', Ativo: false } }],
    [{ id: '4', fields: { Title: 'Comercial Sul', Ativo: true } }],
    [{ id: '6', fields: { Title: 'Dell', Ativo: true } }],
    [
      { id: '10', lastModifiedDateTime: '2026-12-01T10:00:00Z', fields: { Title: 'Backup', Cliente: 'Cliente X', ResponsavelTecnicoLookupId: 1, ComercialLookupId: 4, FabricanteLookupId: 6, Status: 'Em andamento', DataAbertura: '2026-11-01T12:00:00Z', Prazo: '2026-12-20T12:00:00Z', Modified: '2026-12-03T09:00:00Z', ProximoMarco: 'Kickoff' } },
      { id: '11', lastModifiedDateTime: '2026-11-02T10:00:00Z', fields: { Title: 'Antigo', ResponsavelTecnicoLookupId: 3 } },
    ],
  ];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const responder = (dados: unknown) => new Response(JSON.stringify(dados), { headers: { 'Content-Type': 'application/json' } });
    if (url.includes('/sites/exemplo:/sites/teste')) return responder({ id: 'site' });
    if (url.endsWith('/lists?$select=id,displayName')) return responder({ value: nomes.map((displayName, i) => ({ displayName, id: `lista${i}` })) });
    const m = url.match(/\/lists\/lista(\d)\/items/);
    assert.ok(m, `URL inesperada: ${url}`);
    return responder({ value: registros[Number(m[1])] });
  }) as typeof fetch;
  try {
    const graph = new GraphClient({ token: async () => 'teste' } as Autenticador);
    const l = await new ProjetosStorageSharePoint(graph, 'exemplo', '/sites/teste').projetos();
    assert.deepEqual(l[0], { id: '10', nome: 'Backup', cliente: 'Cliente X', responsavel: 'Ana', responsavelId: '1', comercial: 'Comercial Sul', fabricante: 'Dell', status: 'Em andamento', abertura: '2026-11-01', prazo: '2026-12-20', modificado: '2026-12-03', proximoMarco: 'Kickoff', resultado: '', clienteId: '', edital: '', descricao: '', solucao: '', acompanhamento: '' });
    assert.equal(l[1].responsavel, 'Técnico antigo', 'cadastro inativo continua com o nome');
    assert.equal(l[1].status, 'Aberto', 'sem status: Aberto');
    assert.equal(l[1].modificado, '2026-11-02', 'sem Modified: usa a data do item');
  } finally { globalThis.fetch = fetchAnterior; }
});

test('Storage vincula o projeto ao cadastro de clientes: acha pelo nome ou cria o cliente', async () => {
  const { servico, gravados } = simular(true);
  assert.deepEqual((await servico.cadastros()).clientes, [{ id: '20', nome: 'Tribunal Regional Federal' }]);
  await servico.criar({ ...projeto(), cliente: '  tribunal regional  FEDERAL ' });
  assert.equal(gravados.length, 1);
  assert.deepEqual([(gravados[0].body as { fields: Record<string, unknown> }).fields.Cliente, (gravados[0].body as { fields: Record<string, unknown> }).fields.ClienteCadastroLookupId], ['Tribunal Regional Federal', 20]);
  await servico.criar({ ...projeto(), cliente: 'Órgão Novo' });
  assert.equal(gravados.length, 3);
  assert.match(gravados[1].url, /\/lists\/lista4\/items$/);
  assert.deepEqual(gravados[1].body, { fields: { Title: 'Órgão Novo', Ativo: true } });
  assert.equal((gravados[2].body as { fields: Record<string, unknown> }).fields.ClienteCadastroLookupId, 42);
});

for (const [area, funcao] of [['Client', 'Client'], ['Servidores', 'Servidor/VMware']] as const) {
  test(`${area}: carga única da carteira própria, filtro e criação com cliente compartilhado`, async () => {
    const listas = ['Portal Tecnicos', 'Portal Comerciais', 'Portal Fabricantes', `Portal Projetos ${area}`, 'Portal Cadastro Clientes', 'Portal Projetos Storage'];
    const item = (id: string, fields: Record<string, unknown>) => ({ id, fields });
    const registros = [
      [item('1', { Title: 'Responsável da BU', Funcao: funcao, Ativo: true }), item('2', { Title: 'Storage', Funcao: 'Storage', Ativo: true })],
      [item('4', { Title: 'Comercial', Ativo: true })],
      [item('6', { Title: 'Fabricante da BU', TipoFabricante: [area], Ativo: true }), item('7', { Title: 'Storage', TipoFabricante: ['Storage'], Ativo: true })],
      [item('10', { Title: 'Projeto da BU', ClienteCadastroLookupId: 20, ResponsavelTecnicoLookupId: 1, ComercialLookupId: 4, FabricanteLookupId: 6 })],
      [item('20', { Title: 'Cliente compartilhado', Ativo: true })],
      [item('99', { Title: 'Projeto de Storage' })]
    ];
    const lidos: number[] = [], posts: { lista: number; fields: Record<string, unknown> }[] = [];
    globalThis.fetch = (async (input, init) => {
      const url = String(input);
      const resposta = (v: unknown) => new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } });
      if (url.includes('/sites/exemplo:/sites/teste')) return resposta({ id: 'site' });
      if (url.endsWith('/lists?$select=id,displayName')) return resposta({ value: listas.map((displayName, i) => ({ displayName, id: `lista${i}` })) });
      const m = url.match(/\/lists\/lista(\d)\/items/); assert.ok(m);
      const i = Number(m[1]);
      if (init?.method === 'POST') { posts.push({ lista: i, fields: JSON.parse(String(init.body)).fields }); return resposta({ id: '42' }); }
      lidos.push(i); return resposta({ value: registros[i] });
    }) as typeof fetch;
    const servico = new ProjetosStorageSharePoint(new GraphClient({ token: async () => 'teste' } as Autenticador), 'exemplo', '/sites/teste', area);
    const carga = await servico.carregar();
    assert.deepEqual(lidos.sort(), [0, 1, 2, 3, 4]);
    assert.deepEqual(carga.cadastros.tecnicos.map(x => x.id), ['1']);
    assert.deepEqual(carga.cadastros.fabricantes.map(x => x.id), ['6']);
    assert.deepEqual(carga.projetos.map(p => [p.id, p.cliente, p.responsavel]), [['10', 'Cliente compartilhado', 'Responsável da BU']]);
    await assert.rejects(servico.criar({ ...projeto(), responsavel: '2' }), /responsável de pré-venda/);
    await servico.criar({ ...projeto(), cliente: 'Cliente compartilhado' });
    assert.equal(posts.length, 1); assert.equal(posts[0].lista, 3);
    assert.equal(posts[0].fields.ClienteCadastroLookupId, 20);
    assert.equal(posts[0].fields.ResponsavelTecnicoLookupId, 1);
    assert.ok(!lidos.includes(5));
  });
}
