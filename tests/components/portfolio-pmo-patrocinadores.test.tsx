import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste, projetoTeste } from '../helpers/fixtures';
import type { Papel } from '../../src/lib/permissoes';

// Dublês dos contextos: testa a renderização do componente sem acessar Graph/SharePoint.
let papelAtual: Papel = 'PMO';
const projeto = projetoTeste({ codigo: 'TESTE-VM', tipo: 'VMware', farol: 'Vermelho' });
const dados = dadosTeste(projeto);
const mock = (caminho: string, exports: Record<string, unknown>) => {
  const resolvido = require.resolve(caminho);
  require.cache[resolvido] = { id: resolvido, filename: resolvido, loaded: true, exports } as NodeModule;
};
mock('../../src/state/PortalContext', { usePortal: () => ({ dados, hoje: '2026-05-20' }) });
mock('../../src/state/useProjetosVisiveis', { useProjetosVisiveis: () => ({ projetos: [projeto] }) });
mock('../../src/state/PapelContext', { usePapel: () => ({ papel: papelAtual }) });
const { IndicadoresPortfolio } = require('../../src/components/portfolio/IndicadoresPortfolio') as typeof import('../../src/components/portfolio/IndicadoresPortfolio');

for (const papel of ['Patrocinador VMware', 'Patrocinador Geral'] as const) {
  test(`indicadores do ${papel} não exibem faróis nem riscos altos`, () => {
    papelAtual = papel;
    const html = renderToStaticMarkup(createElement(IndicadoresPortfolio));
    assert.match(html, /class="kpis kpisPatrocinador"/);
    for (const indicador of ['Projetos ativos', 'Aprovações pendentes', 'Pendências abertas']) {
      assert.ok(html.includes(indicador), `Indicador ausente: ${indicador}`);
    }
    assert.doesNotMatch(html, /Farol do portfólio|Riscos altos abertos/);
    assert.equal((html.match(/class="kpi"/g) || []).length, 3);
  });
}

test('PMO mantém os cinco indicadores financeiros e operacionais', () => {
  papelAtual = 'PMO';
  const html = renderToStaticMarkup(createElement(IndicadoresPortfolio));
  assert.match(html, /Farol do portfólio/);
  assert.match(html, /Riscos altos abertos/);
  assert.doesNotMatch(html, /kpisPatrocinador/);
  assert.equal((html.match(/class="kpi"/g) || []).length, 5);
});

test('PMO destaca toda a linha e não sublinha o nome no hover nos dois temas', () => {
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.ptabela tr\.ptLinha:hover\s*>\s*td\s*,/);
  assert.match(css, /:root\[data-theme="dark"\] \.ptabela tr\.ptLinha:hover\s*>\s*td/);
  // foco pelo teclado destaca a linha; com :focus-within ela ficava marcada depois de um toque no celular
  assert.match(css, /\.ptabela tr\.ptLinha:has\(:focus-visible\)\s*>\s*td/);
  assert.doesNotMatch(css, /tr\.ptLinha:focus-within/);
  assert.doesNotMatch(css, /\.ptLink:hover\s+\.ptNome\s*\{[^}]*text-decoration:\s*underline/);
  assert.match(css, /\.ptabela \.ptLink:hover\s*\{[^}]*text-decoration:\s*none/);
});

// A tabela é compartilhada pelo PMO e pelos patrocinadores, com colunas específicas.
const { MemoryRouter } = require('react-router-dom') as typeof import('react-router-dom');
const { TabelaProjetos } = require('../../src/components/portfolio/TabelaProjetos') as typeof import('../../src/components/portfolio/TabelaProjetos');

test('tabela dos patrocinadores inclui Arquiteto responsável, mantendo a barra ampliada', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos: [projeto], patrocinador: true })));
  const cabecalhos = [...html.matchAll(/<th\s+scope="col">([^<]+)<\/th>/g)].map(m => m[1]);
  assert.deepEqual(cabecalhos, ['Projeto', 'Fase', 'Arquiteto responsável', 'Avanço']);
  assert.match(html, /class="ptabela ptabelaPatrocinador"/);
  assert.match(html, /class="ptLinha"/);
  assert.match(html, /href="\/projeto\/TESTE-VM"/);
  assert.match(html, /VMware/);
  assert.match(html, /class="ptCod"/);
  assert.match(html, /class="ptNome"/);
  assert.match(html, /class="ptMeta"/);
  assert.match(html, /class="ptFases"/);
  assert.match(html, /class="ptFaseNome"/);
  assert.match(html, /<td class="ptCelArquiteto">Arquiteto Exemplo<\/td>/);
  assert.doesNotMatch(html, /class="ptAtencao"/);
  assert.match(html, /class="ptProgressoPatrocinador" role="progressbar"/);
  assert.match(html, /aria-label="Avanço do projeto/);
  assert.match(html, /aria-valuemin="0" aria-valuemax="100" aria-valuenow="/);
  assert.match(html, /class="ptProgressoTrilha"/);
  assert.match(html, /class="ptProgressoValor">\d+%<\/span>/);
  assert.doesNotMatch(html, /class="ptPct"|class="ptBarra"/);
  assert.doesNotMatch(html, /<th scope="col">Farol|<th scope="col">Próximo marco|<th scope="col">Atenção|class="ptFarol"|class="ptCelMarco"/);
});

test('tabela do PMO preserva as seis colunas e os indicadores existentes', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos: [projeto] })));
  const cabecalhos = [...html.matchAll(/<th\s+scope="col">([^<]+)<\/th>/g)].map(m => m[1]);
  assert.deepEqual(cabecalhos, ['Projeto', 'Fase', 'Farol', 'Avanço', 'Atenção', 'Próximo marco']);
  assert.doesNotMatch(html, /ptabelaPatrocinador/);
});

test('Portfólio escolhe tabela para PMO e patrocinadores sem mudar cartões dos demais perfis', () => {
  const codigo = readFileSync('src/pages/PortfolioPage.tsx', 'utf8');
  assert.match(codigo, /papel === 'PMO' \|\| ehPatrocinador\(papel\)/);
  assert.match(codigo, /patrocinador=\{ehPatrocinador\(papel\)\}/);
  assert.match(codigo, /<CardProjeto key=\{p\.codigo\} projeto=\{p\} \/>/);
});

test('coluna Projeto dos patrocinadores mantém o alinhamento original à esquerda', () => {
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.ptabelaPatrocinador th:first-child\s*\{[^}]*text-align:\s*left/);
  assert.match(css, /\.ptabelaPatrocinador \.ptCelProjeto\s*\{[^}]*text-align:\s*left/);
  assert.match(css, /\.ptabelaPatrocinador \.ptLink\s*\{[^}]*align-items:\s*flex-start/);
  assert.match(css, /\.ptabelaPatrocinador \.ptMeta\s*\{[^}]*text-align:\s*left/);
  assert.match(css, /\.ptabelaPatrocinador td\s*\{[^}]*vertical-align:\s*middle;[^}]*text-align:\s*center/);
  assert.match(css, /\.ptabelaPatrocinador \.ptFases\s*\{[^}]*justify-content:\s*center/);
});

test('barra de avanço dos patrocinadores tem porcentagem visível e respeita tema escuro', () => {
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.ptabelaPatrocinador th:nth-child\(3\)\s*\{[^}]*width:\s*19%/);
  assert.match(css, /\.ptabelaPatrocinador th:nth-child\(4\)\s*\{[^}]*width:\s*31%/);
  assert.match(css, /\.ptProgressoTrilha\s*\{[^}]*height:\s*14px/);
  assert.match(css, /\.ptProgressoValor\s*\{[^}]*font-weight:\s*700/);
  assert.match(css, /\.ptabelaPatrocinador td\s*\{[^}]*vertical-align:\s*middle;[^}]*text-align:\s*center/);
  assert.match(css, /\.ptabelaPatrocinador th\s*\{[^}]*text-align:\s*center/);
  assert.match(css, /\.ptabelaPatrocinador \.ptFases\s*\{[^}]*justify-content:\s*center/);
  assert.match(css, /\.ptabelaPatrocinador \.ptProgressoPatrocinador\s*\{[^}]*margin-inline:\s*auto/);
  assert.match(css, /:root\[data-theme="dark"\] \.ptProgressoTrilha > span/);
});

test('arquiteto não informado aparece como A definir sem alterar o PMO', () => {
  const semArquiteto = projetoTeste({ codigo: 'TESTE-ARQ', arquiteto: '' });
  const htmlPatrocinador = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos: [semArquiteto], patrocinador: true })));
  assert.match(htmlPatrocinador, /<td class="ptCelArquiteto">A definir<\/td>/);
  const htmlPmo = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos: [semArquiteto] })));
  assert.doesNotMatch(htmlPmo, /ptCelArquiteto|Arquiteto responsável/);
});

test('portfólio dos patrocinadores usa layout móvel próprio, sem alterar o PMO', () => {
  const page = readFileSync('src/pages/PortfolioPage.tsx', 'utf8');
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(page, /main\$\{ehPatrocinador\(papel\) \? ' portfolioPatrocinador' : ''\}/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /\.main\.portfolioPatrocinador\s*\{/);
  assert.match(css, /\.portfolioPatrocinador \.kpis\.kpisPatrocinador\s*\{/);
  assert.match(css, /\.portfolioPatrocinador \.portfolioBusca\s*\{/);
  assert.match(css, /\.portfolioPatrocinador \.portfolioBarra \.chips\s*\{[^}]*overflow-x:\s*auto/);
  assert.match(css, /\.ptabela\.ptabelaPatrocinador,\s*\.ptabelaPatrocinador tbody\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.ptabelaPatrocinador tbody\s*\{\s*display:\s*grid; gap:\s*10px;/);
  assert.match(css, /\.ptabelaPatrocinador tr\.ptLinha\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0, 1fr\)\)/);
  assert.match(css, /\.ptabelaPatrocinador \.ptLinha > \.ptCelAvanco\s*\{[^}]*grid-column:\s*1 \/ -1/);
  assert.doesNotMatch(page, /className="main portfolioPatrocinador"/);
});

test('no celular o cartão do projeto mostra informações curtas e mantém os quatro campos', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos: [projeto], patrocinador: true })));
  assert.match(html, /class="ptabelaCaixa ptabelaCaixaPatrocinador"/);
  assert.match(html, /class="ptMetaMobile">[^<]*VMware<\/span>/);
  for (const coluna of ['Projeto', 'Fase', 'Arquiteto responsável', 'Avanço']) {
    assert.ok(html.includes(`<th scope="col">${coluna}</th>`), `${coluna} não pode desaparecer da tabela`);
  }
  assert.match(html, /class="ptProgressoPatrocinador" role="progressbar"/);
  const htmlPMO = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos: [projeto] })));
  assert.doesNotMatch(htmlPMO, /ptabelaCaixaPatrocinador|ptMetaMobile/);
});

test('celular: o layout de celular vale também deitado (tela baixa com toque) e a barra lateral só em telas altas ou com mouse', () => {
  const tema = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(tema, /@media \(max-width: 760px\), \(max-height: 560px\) and \(pointer: coarse\)/);
  assert.match(tema, /@media \(min-width: 761px\) and \(min-height: 561px\), \(min-width: 761px\) and \(pointer: fine\)/);
  assert.doesNotMatch(tema, /@media \(min-width: 761px\) \{/, 'a barra lateral não pode valer só pela largura (o celular deitado tem 844 px)');
  // efeitos de "passar o mouse" só com mouse (no toque ficavam presos): o build coloca cada :hover em @media (hover: hover)
  const vite = readFileSync('vite.config.ts', 'utf8');
  assert.match(vite, /params: '\(hover: hover\)'/);
});
