import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { atividadeTeste, dadosTeste, projetoTeste } from '../helpers/fixtures';
import type { Papel } from '../../src/lib/permissoes';
import { pode } from '../../src/lib/permissoes';

// Dublês dos contextos: testa a renderização do componente sem acessar Graph/SharePoint.
let papelAtual: Papel = 'PMO';
const projeto = projetoTeste({ codigo: 'TESTE-VM', tipo: 'VMware', farol: 'Vermelho' });
let dados = dadosTeste(projeto);
const mock = (caminho: string, exports: Record<string, unknown>) => {
  const resolvido = require.resolve(caminho);
  require.cache[resolvido] = { id: resolvido, filename: resolvido, loaded: true, exports } as NodeModule;
};
mock('../../src/state/PortalContext', { usePortal: () => ({
  dados, hoje: '2026-05-20', fonte: { modo: 'sharepoint' }, usuario: 'Patrocinador', email: 'patrocinador@systech.com.br',
}) });
mock('../../src/state/PapelContext', { usePapel: () => ({ papel: papelAtual, pode: (acao: Parameters<typeof pode>[1]) => pode(papelAtual, acao) }) });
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
const { PortfolioPage } = require('../../src/pages/PortfolioPage') as typeof import('../../src/pages/PortfolioPage');
const { EquipeVmwarePage } = require('../../src/pages/EquipeVmwarePage') as typeof import('../../src/pages/EquipeVmwarePage');

test('Equipe do patrocinador VMware reúne as duas especialidades ativas e só vincula projetos visíveis', () => {
  const dadosAntes = dados;
  const papelAntes = papelAtual;
  const ana = { nome: 'Ana VMware', email: 'ana@exemplo.com', funcao: 'VMware', ativo: true };
  const bruno = { nome: 'Bruno Servidor', email: 'bruno@exemplo.com', funcao: 'Servidor/VMware', ativo: true };
  const equipeAna = [{ nome: ana.nome, email: ' ANA@EXEMPLO.COM ', funcao: 'Técnico', empresa: 'Systech' }];
  const equipeBruno = [{ nome: 'Brúno Servidor', email: '', funcao: 'Técnico', empresa: 'Systech' }];
  dados = {
    ...dadosAntes,
    tecnicos: [
      ana, bruno,
      { ...ana, nome: 'Carla Disponível', email: 'carla@exemplo.com' },
      { ...ana, nome: 'Servidor exclusivo', funcao: 'Servidor' },
      { ...ana, nome: 'Técnico genérico', funcao: 'Técnico' },
      { ...ana, nome: 'VMware inativo', ativo: false },
    ],
    projetos: [
      projetoTeste({ codigo: 'VM-ATV', tipo: 'VMware', equipe: equipeAna }),
      projetoTeste({ codigo: 'OM-ATV', tipo: 'Omnissa', equipe: equipeBruno }),
      projetoTeste({ codigo: 'SV-ATV', tipo: 'Servidores', equipe: equipeBruno }),
      projetoTeste({ codigo: 'VM-ENC', tipo: 'VMware', situacaoCadastro: 'Encerrado', equipe: equipeAna }),
    ],
    atividades: {
      'VM-ATV': [atividadeTeste({ responsavel: ana.email })],
      'SV-ATV': [atividadeTeste({ responsavel: bruno.email })],
      'VM-ENC': [atividadeTeste({ responsavel: ana.email })],
    },
  };
  papelAtual = 'Patrocinador VMware';
  try {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(EquipeVmwarePage)));
    assert.match(html, /aria-label="VMware">[\s\S]*Ana VMware[\s\S]*href="\/projeto\/VM-ATV"[\s\S]*Carla Disponível[\s\S]*<b>0<\/b>/);
    assert.match(html, /aria-label="VMware e Servidores">[\s\S]*Bruno Servidor[\s\S]*href="\/projeto\/OM-ATV"/);
    assert.match(html, /3 técnicos · 2 em projeto · 1 disponível/);
    assert.match(html, /placeholder="Buscar técnico ou projeto"/);
    assert.match(html, /<option value="atraso">Com atraso/);
    assert.equal((html.match(/<table /g) || []).length, 2);
    assert.match(html, /Ana VMware[\s\S]*1 tarefa atrasada[\s\S]*Carla Disponível[\s\S]*>Disponível<\/span>/);
    assert.match(html, /Bruno Servidor[\s\S]*>Em projeto<\/span>/);
    assert.equal((html.match(/Ver agenda/g) || []).length, 2);
    assert.doesNotMatch(html, /Alocar|Servidor exclusivo|Técnico genérico|VMware inativo|SV-ATV|VM-ENC/);
  } finally {
    dados = dadosAntes;
    papelAtual = papelAntes;
  }
});

function renderizarPortfolio(url: string, listaCompleta = false, papel: Papel = 'Patrocinador VMware') {
  const dadosAntes = dados;
  const papelAntes = papelAtual;
  dados = { ...dadosAntes, atividades: {
    ...dadosAntes.atividades, 'A-VM': [atividadeTeste({ percentual: 62 })], 'B-VM': [atividadeTeste({ nome: 'Atraso do Órgão B' })],
  }, projetos: [
    projetoTeste({ codigo: 'A-VM', nome: 'Atualização do ambiente virtual', cliente: 'Órgão A', tipo: 'VMware', modeloFaturamento: 'Edital' }),
    projetoTeste({ codigo: 'A-OM', nome: 'Migração de desktops virtuais', cliente: 'ORGAO A', tipo: 'Omnissa', modeloFaturamento: 'Service Entitlement' }),
    projetoTeste({ codigo: 'B-VM', cliente: 'Órgão B', tipo: 'VMware', fase: 'Planejamento', modeloFaturamento: 'Sem receita' }),
    projetoTeste({ codigo: 'C-ENC', cliente: 'Órgão C', tipo: 'Omnissa', situacaoCadastro: 'Encerrado', modeloFaturamento: 'Edital' }),
    projetoTeste({ codigo: 'D-APR', cliente: 'Órgão D', tipo: 'VMware', situacaoCadastro: 'Em aprovação' }),
    projetoTeste({ codigo: 'E-STG', cliente: 'Órgão E', tipo: 'Storage' }),
    projetoTeste({ codigo: 'F-RAS', cliente: 'Órgão F', tipo: 'VMware', situacaoCadastro: 'Rascunho' }),
  ] };
  papelAtual = papel;
  try {
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [url] },
      createElement(PortfolioPage, { listaCompleta })));
  } finally {
    dados = dadosAntes;
    papelAtual = papelAntes;
  }
}

test('a página inicial do patrocinador VMware agrupa apenas clientes com projetos ativos visíveis', () => {
  const html = renderizarPortfolio('/');
  assert.match(html, /Clientes com projetos ativos/);
  assert.match(html, /href="\/\?cliente=orgao%20a"[^>]*><div class="portfolioClienteCabecalho"><span class="portfolioClienteNome">Órgão A<\/span><span class="portfolioClienteAtivos">2 projetos ativos/);
  assert.match(html, /portfolioClienteProjetoNome"[^>]*>Atualização do ambiente virtual/);
  assert.match(html, /portfolioClienteProjetoNome"[^>]*>Migração de desktops virtuais/);
  assert.match(html, /portfolioClienteProjetoMeta">VMware · Execução/);
  assert.match(html, /portfolioClienteProjetoMeta">Faturamento: <strong>Edital<\/strong>/);
  assert.match(html, /portfolioClienteProjetoMeta">Faturamento: <strong>Service Entitlement<\/strong>/);
  assert.match(html, /portfolioClienteTrilha" aria-hidden="true"><span style="width:62%"/);
  assert.match(html, /Órgão B/);
  assert.doesNotMatch(html, /Órgão [C-F]|href="\/projeto\//);
});

test('o cliente abre a visão atual do portfólio com projetos e marcos do próprio cliente', () => {
  const html = renderizarPortfolio('/?cliente=orgao%20a');
  assert.match(html, /<h1 class="portfolioTitulo">Órgão A<\/h1>/);
  assert.match(html, /Voltar aos clientes/);
  assert.match(html, /href="\/projeto\/A-VM"/);
  assert.match(html, /href="\/projeto\/A-OM\/cronograma"/);
  assert.match(html, /Tipo de projeto: <strong>Omnissa<\/strong>/);
  assert.match(html, /<th scope="col">Modelo de faturamento<\/th>/);
  assert.match(html, /<td class="ptCelFaturamento">Service Entitlement<\/td>/);
  assert.doesNotMatch(html, /class="ptMeta(?:Mobile)?"|Situação: <strong>Ativo<\/strong>/);
  assert.doesNotMatch(html, /B-VM|C-ENC|D-APR|E-STG|F-RAS/);
});

test('a aba de projetos do patrocinador VMware inclui ativos, em aprovação e encerrados no escopo do perfil', () => {
  const html = renderizarPortfolio('/projetos', true);
  for (const codigo of ['A-VM', 'A-OM', 'B-VM', 'C-ENC', 'D-APR']) {
    assert.ok(html.includes(`href="/projeto/${codigo}"`));
  }
  assert.match(html, /Situação: <strong>Encerrado<\/strong>/);
  assert.match(html, /Tipo de projeto: <strong>VMware<\/strong>/);
  const cabecalhos = [...html.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m => m[1]);
  assert.deepEqual(cabecalhos, ['Projeto', 'Modelo de faturamento', 'Fase', 'Arquiteto responsável', 'Avanço']);
  assert.doesNotMatch(html, /ptDadosProjeto">Modelo de faturamento|class="ptMeta(?:Mobile)?"|Situação: <strong>Ativo<\/strong>/);
  assert.match(html, /class="pjsLinhaFiltros"><label class="pjsBusca"/);
  assert.match(html, /class="pjsAtalhos" role="group" aria-label="Situação"/);
  assert.doesNotMatch(html, /E-STG|F-RAS|Clientes com projetos ativos/);
});

test('os filtros de faturamento distinguem os modelos cadastrados dos projetos sem classificação', () => {
  for (const [modelo, esperados] of [
    ['Edital', ['A-VM', 'C-ENC']],
    ['Service Entitlement', ['A-OM']],
    ['Sem receita', ['B-VM']],
    ['Não informado', ['D-APR']],
  ] as const) {
    const html = renderizarPortfolio(`/projetos?faturamento=${encodeURIComponent(modelo)}`, true);
    const links = [...html.matchAll(/href="\/projeto\/([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(links, esperados);
    assert.ok(html.includes(`<td class="ptCelFaturamento">${modelo}</td>`));
  }
});

test('a aba de projetos combina filtros de situação, faturamento, tecnologia, cliente e fase', () => {
  const filtros = new URLSearchParams({ situacao: 'Ativo', faturamento: 'Edital', tecnologia: 'VMware', cliente: 'orgao a', fase: 'Execução' });
  const html = renderizarPortfolio(`/projetos?${filtros}`, true);
  assert.deepEqual([...html.matchAll(/href="\/projeto\/([^"]+)"/g)].map(m => m[1]), ['A-VM']);
  assert.match(html, /1 de 5 projetos/);
  assert.match(html, /Limpar filtros/);

  const ativos = renderizarPortfolio('/projetos?situacao=Ativo&faturamento=Edital', true);
  assert.match(ativos, /situacaoProjeto-ativo" aria-pressed="true"><i[^>]*><\/i>Ativos<b>1<\/b>/);
  assert.match(ativos, /situacaoProjeto-encerrado" aria-pressed="false"><i[^>]*><\/i>Encerrados<b>1<\/b>/);
});

test('o portfólio do PMO agrupa clientes com projetos ativos e oferece acesso aos rascunhos', () => {
  const html = renderizarPortfolio('/', false, 'PMO');
  assert.match(html, /Clientes com projetos ativos/);
  assert.match(html, /href="\/\?cliente=orgao%20a"[^>]*><div class="portfolioClienteCabecalho"><span class="portfolioClienteNome">Órgão A<\/span><span class="portfolioClienteAtivos">2 projetos ativos/);
  assert.match(html, /href="\/\?cliente=orgao%20e"/);
  assert.match(html, /Faturamento: <strong>Edital<\/strong>/);
  // clientes na coluna principal; à direita, do mais urgente ao mais adiante (atrasadas, em andamento, próximos gates)
  assert.match(html, /<div class="cols portfolioClientesLayout">[\s\S]*Clientes com projetos ativos[\s\S]*<aside class="aside portfolioAtencao"[^>]*>[\s\S]*<h2 class="h3">Atrasadas<\/h2>[\s\S]*Em andamento agora[\s\S]*Próximos gates e marcos/);
  assert.doesNotMatch(html, /id="encerrados"/);
  assert.match(html, /Atraso do Órgão B/);
  assert.match(html, /id="rascunhos"/);
  assert.doesNotMatch(html, /href="\/\?cliente=orgao%20[cdf]"/);
});

test('o PMO abre o cliente com a tabela e os indicadores daquele cliente', () => {
  const html = renderizarPortfolio('/?cliente=orgao%20a', false, 'PMO');
  assert.match(html, /<h1 class="portfolioTitulo">Órgão A<\/h1>/);
  assert.match(html, /<th scope="col">Farol<\/th>/);
  assert.match(html, /href="\/projeto\/A-VM"/);
  assert.match(html, /href="\/projeto\/A-OM"/);
  assert.match(html, /<h2 class="h3">Atrasadas<\/h2>/);
  assert.match(html, /3\.0 · Instalar solução/);
  assert.doesNotMatch(html, /B-VM|C-ENC|D-APR|E-STG|Atraso do Órgão B|id="rascunhos"/);
});

test('a lista geral do PMO mantém ativos, aprovações, encerrados e rascunhos acessíveis', () => {
  const html = renderizarPortfolio('/projetos', true, 'PMO');
  for (const codigo of ['A-VM', 'A-OM', 'B-VM', 'C-ENC', 'D-APR', 'E-STG']) {
    assert.ok(html.includes(`href="/projeto/${codigo}"`));
  }
  assert.match(html, /6 de 6 projetos/);
  assert.match(html, /id="rascunhos"/);
  assert.doesNotMatch(html, /href="\/projeto\/F-RAS"|Clientes com projetos ativos|Acompanhamento dos projetos|Atraso do Órgão B/);
});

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
  assert.doesNotMatch(html, /ptLinhaAtivaVmware/);
});

test('tabela do PMO preserva as seis colunas e os indicadores existentes', () => {
  const projetos = [
    projeto,
    projetoTeste({ codigo: 'VM-ENC', tipo: 'VMware', situacaoCadastro: 'Encerrado' }),
    projetoTeste({ codigo: 'VM-APR', tipo: 'VMware', situacaoCadastro: 'Em aprovação' }),
    projetoTeste({ codigo: 'ST-ATV', tipo: 'Storage' }),
  ];
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(TabelaProjetos, { projetos })));
  const cabecalhos = [...html.matchAll(/<th\s+scope="col">([^<]+)<\/th>/g)].map(m => m[1]);
  assert.deepEqual(cabecalhos, ['Projeto', 'Fase', 'Farol', 'Avanço', 'Atenção', 'Próximo marco']);
  assert.doesNotMatch(html, /ptabelaPatrocinador/);
  assert.match(html, /class="ptLinha ptLinhaAtivaVmware"><td class="ptCelProjeto"><a[^>]+href="\/projeto\/TESTE-VM"/);
  assert.equal((html.match(/ptLinhaAtivaVmware/g) || []).length, 1);
});

test('Portfólio escolhe tabela para PMO e patrocinadores sem mudar cartões dos demais perfis', () => {
  const codigo = readFileSync('src/pages/PortfolioPage.tsx', 'utf8');
  assert.match(codigo, /papel === 'PMO' \|\| ehPatrocinador\(papel\)/);
  assert.match(codigo, /patrocinador=\{ehPatrocinador\(papel\)\}/);
  assert.match(codigo, /<CardProjeto key=\{p\.codigo\} projeto=\{p\} \/>/);
});

test('a tela inicial do Técnico VMware separa os rótulos dos dados do projeto', () => {
  const dadosAntes = dados;
  const papelAntes = papelAtual;
  dados = dadosTeste({ ...projeto, equipe: [
    { nome: 'Técnico de teste', funcao: 'Técnico', empresa: 'Systech', email: 'patrocinador@systech.com.br' },
  ] });
  const primeiro = dados.projetos[0];
  dados.projetos.push(
    { ...primeiro, codigo: 'VM-02', nome: 'Implantação do ambiente virtual no laboratório de homologação' },
    { ...primeiro, codigo: 'VM-03', nome: 'Piloto' },
    { ...primeiro, codigo: 'VM-04', nome: 'Ampliação' },
  );
  papelAtual = 'Técnico';
  try {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PortfolioPage)));
    assert.match(html, /class="grid2 gridProjetosTecnico"/);
    assert.match(html, /class="pcardTecRot">Cliente<\/div><div>Cliente Exemplo<\/div>/);
    assert.match(html, /class="pcardTecRot">Tipo do projeto<\/div><div>VMware<\/div>/);
    assert.match(html, /Abrir tarefas do projeto/);
    assert.deepEqual([...html.matchAll(/class="pcard pcardTec" href="\/projeto\/([^"]+)"/g)].map(m => m[1]),
      ['TESTE-VM', 'VM-02', 'VM-03', 'VM-04']);
  } finally {
    dados = dadosAntes;
    papelAtual = papelAntes;
  }
});

test('a equipe e a área de tarefas têm estilos para separar os dados em telas estreitas', () => {
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.fichaEquipeLista\s*\{[^}]*list-style:\s*none/);
  assert.match(css, /\.fichaEquipeTexto\s*\{[^}]*display:\s*grid;[^}]*overflow-wrap:\s*anywhere/);
  assert.match(css, /\.tecAreas\s*\{[^}]*display:\s*grid/);
  assert.match(css, /\.tecAreaN\s*\{[^}]*grid-area:\s*1 \/ 2 \/ span 2/);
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

test('aba Tarefas do técnico no modelo B: resumo, seções por prazo e cartões com a data', () => {
  const tela = readFileSync('src/components/projeto/ListaAtividadesTecnico.tsx', 'utf8');
  assert.match(tela, /secao\('Atrasadas', 'atrasada', atrasadas\)/);
  assert.match(tela, /secao\('Vencem nesta semana', 'semana', semana\)/);
  assert.match(tela, /secao\('Mais adiante', 'adiante', adiante\)/);
  // menos poluído: sem link por cartão nem bloco de prazos repetido na coluna da esquerda
  assert.doesNotMatch(tela, /tbAtualizar|tbPrazos/);
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.tbTopo \{[^}]*justify-content:\s*space-between/);
  assert.doesNotMatch(tela, /tbResumo/);
  assert.match(css, /\.tbCartao \{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 170px/);
  // sem o bloco grande de data: a data em texto e uma bolinha simples na cor do prazo
  assert.doesNotMatch(tela, /tbData/);
  assert.match(tela, /<span className="tbPonto" aria-hidden="true" \/>/);
  assert.match(css, /\.tbPonto \{[^}]*width:\s*8px;[^}]*border-radius:\s*50%/);
});
