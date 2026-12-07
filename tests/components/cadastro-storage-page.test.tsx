import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { Papel } from '../../src/lib/permissoes';

let papel: Papel = 'Técnico Storage';
const moduloPapel = require.resolve('../../src/state/PapelContext');
require.cache[moduloPapel] = { id: moduloPapel, filename: moduloPapel, loaded: true, exports: { usePapel: () => ({ papel }) } } as NodeModule;
const { AreaTecnicaPage } = require('../../src/pages/AreaTecnicaPage') as typeof import('../../src/pages/AreaTecnicaPage');

test('novo projeto do painel Storage é um link para a página de cadastro', () => {
  papel = 'Técnico Storage';
  const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/']}><AreaTecnicaPage /></MemoryRouter>);
  assert.match(html, /<a[^>]*href="\/storage\/novo"[^>]*>/);
  assert.match(html, /Novo projeto<\/a>/);
  assert.doesNotMatch(html, /role="dialog"/);
  papel = 'Técnico Client';
  const client = renderToStaticMarkup(<MemoryRouter initialEntries={['/']}><AreaTecnicaPage /></MemoryRouter>);
  assert.doesNotMatch(client, /\/storage\/novo/);
});

test('rota de cadastro exclusiva da BU ativa, formulário em página e persistência preservada', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const pagina = readFileSync('src/components/storage/NovoProjetoStorage.tsx', 'utf8');
  const css = readFileSync('src/components/storage/novo-projeto-storage.css', 'utf8');
  assert.match(app, /path=\{`\$\{prefixo\}\/novo`\} element=\{<NovoProjetoStorage area=\{area\} \/>\}/); 
  assert.match(pagina, /<main className="main novoStoragePage">/);
  assert.match(pagina, /<form className="card novoStorage"/);
  assert.doesNotMatch(pagina, /<Confirmacao|role="dialog"/);
  assert.doesNotMatch(css, /\.modal|overflow-y|scrollbar-gutter/);
  for (const secao of ['Identificação', 'Projeto', 'Situação e prazos', 'Acompanhamento']) assert.ok(pagina.includes(`<h3>${secao}</h3>`));
  assert.match(pagina, /cadastrosStorage: cadastros/);
  assert.doesNotMatch(pagina, /fonte\.cadastrosStorage\(|useEffect\(|Carregando cadastros do SharePoint/);
  assert.match(pagina, /atualizar\(true\)/);
  assert.match(pagina, /validarProjetoStorage\(p, cadastros\)/);
  assert.match(pagina, /await fonte\.criarProjetoStorage\(p, area\)/);
  assert.match(pagina, /navegar\('\/', \{ replace: true \}\)/);
});
