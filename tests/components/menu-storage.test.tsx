import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MenuStorage, ROTAS_STORAGE } from '../../src/components/layout/MenuStorage';

test('menu Storage contém os seis itens solicitados, no mesmo formato dos links do portal', () => {
  const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/']}><MenuStorage /></MemoryRouter>);
  assert.deepEqual(ROTAS_STORAGE, ['/', '/storage/projetos', '/storage/equipe', '/storage/clientes', '/storage/wiki', '/storage/historico']);
  for (const nome of ['Painel', 'Projetos', 'Equipe', 'Clientes', 'Wiki', 'Histórico']) assert.ok(html.includes(`>${nome}</span>`));
  assert.equal((html.match(/<a /g) || []).length, 6);
  assert.equal((html.match(/class="navIco"/g) || []).length, 6);
  assert.equal((html.match(/class="navTxt"/g) || []).length, 6);
  assert.doesNotMatch(html, /<div|storageNav|BU Storage|Controle de projetos|Acompanhamento|Análise/);
  assert.doesNotMatch(html, /Pendências|Administração|>Dados<|Cronograma de execução/);
});

test('cada opção de Storage destaca somente a rota selecionada', () => {
  for (const rota of ROTAS_STORAGE) {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={[rota]}><MenuStorage /></MemoryRouter>);
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
    assert.match(html, new RegExp(`class="ativo"[^>]*href="${rota}"|href="${rota}"[^>]*class="ativo"`));
  }
});


test('menu Storage recolhido usa os mesmos títulos dos links do portal', () => {
  const html = renderToStaticMarkup(<MemoryRouter><MenuStorage recolhida /></MemoryRouter>);
  for (const nome of ['Painel', 'Projetos', 'Equipe', 'Clientes', 'Wiki', 'Histórico']) assert.ok(html.includes(`title="${nome}"`));
});

test('Storage reutiliza Agenda e Avisos e a barra recolhida usa o favicon oficial', async () => {
  const { readFileSync } = await import('node:fs');
  const cab = readFileSync('src/components/layout/Cabecalho.tsx', 'utf8');
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(cab, /className="marcaSystech"[^>]*favicon\.png/);
  assert.match(css, /html\.lateralRecolhida \.header \.marcaSystech \{ display: block;/);
  assert.match(cab, /papel !== 'Cliente' && <AgendaCabecalho mostrarAtividade=\{!novaArea\}/);
  assert.match(cab, /papel !== 'Cliente' && <Sino/);
});

for (const area of ['Client', 'Servidores'] as const) test(`menu de ${area} usa as rotas próprias e preserva todos os itens`, () => {
  const html = renderToStaticMarkup(<MemoryRouter initialEntries={[`/${area.toLowerCase()}/clientes`]}><MenuStorage area={area} /></MemoryRouter>);
  for (const item of ['projetos', 'equipe', 'clientes', 'wiki', 'historico']) assert.ok(html.includes(`href="/${area.toLowerCase()}/${item}"`));
  assert.doesNotMatch(html, /href="\/storage\//);
  assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
});
