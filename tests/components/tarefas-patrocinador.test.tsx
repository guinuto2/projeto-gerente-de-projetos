import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { atividadeTeste, dadosTeste, projetoTeste } from '../helpers/fixtures';
import type { Papel } from '../../src/lib/permissoes';

// O projeto lê a configuração do navegador no carregamento dos módulos.
(globalThis as { window?: unknown }).window = { PORTAL_CONFIG: {} };
let papelAtual: Papel = 'Patrocinador Geral';
const projeto = projetoTeste({ codigo: 'VCF-01', tipo: 'VMware', situacaoCadastro: 'Ativo' });
const atividades = [
  atividadeTeste({ codigo: '3.0', nome: 'Configurar vCenter', percentual: 60, status: 'Em andamento' }),
  atividadeTeste({ codigo: '3.0.1', pai: '3.0', nome: 'Instalar appliance', percentual: 100, status: 'Concluído' }),
  atividadeTeste({ codigo: '3.0.2', pai: '3.0', nome: 'Validar integração', percentual: 30, status: 'Em andamento' }),
  atividadeTeste({ codigo: '2.0', nome: 'Definir escopo', fase: 'Planejamento', percentual: 100, status: 'Concluído' }),
];
const dados = dadosTeste(projeto, atividades);
const mock = (caminho: string, exports: Record<string, unknown>) => {
  const resolvido = require.resolve(caminho);
  require.cache[resolvido] = { id: resolvido, filename: resolvido, loaded: true, exports } as NodeModule;
};
mock('../../src/state/PortalContext', { usePortal: () => ({ dados, hoje: '2026-11-26', fonte: { modo: 'piloto' }, usuario: 'Teste', email: 'teste@systech.com.br' }) });
mock('../../src/state/PapelContext', { usePapel: () => ({ papel: papelAtual, pode: () => false }) });
mock('../../src/state/useProjetosVisiveis', { useProjetosVisiveis: () => ({ podeVer: () => true }) });
mock('../../src/state/ToastContext', { useToast: () => () => {} });
const { ProjetoPage } = require('../../src/pages/ProjetoPage') as typeof import('../../src/pages/ProjetoPage');
const { AbaTarefasPatrocinador, QuadroKanbanTarefasPatrocinador } = require('../../src/components/projeto/abas/AbaTarefasPatrocinador') as typeof import('../../src/components/projeto/abas/AbaTarefasPatrocinador');

const renderPagina = (caminho = '/projeto/VCF-01/tarefas') => renderToStaticMarkup(
  <MemoryRouter initialEntries={[caminho]}>
    <Routes><Route path="/projeto/:codigo/:aba?" element={<ProjetoPage />} /></Routes>
  </MemoryRouter>,
);
const titulosAbas = (html: string) => [...html.matchAll(/<button[^>]*role="tab"[^>]*>([\s\S]*?)<\/button>/g)]
  .map(([, conteudo]) => conteudo.replace(/<[^>]+>/g, '').replace(/\d+$/, ''));

for (const papel of ['Patrocinador VMware', 'Patrocinador Geral'] as const) {
  test(`somente leitura e abas corretas dentro do projeto para ${papel}`, () => {
    papelAtual = papel;
    const html = renderPagina();
    const abas = titulosAbas(html);
    assert.ok(abas.includes('Tarefas'));
    for (const removida of ['Dashboard', 'Riscos', 'Escopo e premissas']) {
      assert.ok(!abas.includes(removida), `${removida} não deve aparecer no ${papel}`);
    }
    assert.match(html, /Tarefas do projeto/);
    assert.match(html, /Configurar vCenter/);
    assert.match(html, /role="progressbar"[^>]*aria-valuenow="60"/);
    assert.doesNotMatch(html, /Consulta somente leitura/);
    assert.match(html, /ordenadas pelo término\./);
    assert.match(html, /role="tab"[^>]*>Tarefas<\/button>/);
    assert.doesNotMatch(html, /Exportar cronograma/); // botão exclusivo dos demais perfis
    assert.doesNotMatch(html, /Editar atividade|Salvar atividade|Nova atividade/);
  });
}

test('acesso a abas ocultas por URL retorna à aba visível, sem montar o conteúdo removido', () => {
  papelAtual = 'Patrocinador VMware';
  for (const aba of ['dashboard', 'riscos', 'escopo']) {
    const html = renderPagina(`/projeto/VCF-01/${aba}`);
    assert.match(html, /Ciclo de vida/);
    assert.ok(!titulosAbas(html).includes(aba));
    assert.doesNotMatch(html, /Escopo incluído|Riscos do projeto|Faixas de progresso/);
  }
});

test('PMO preserva Dashboard, Riscos, Escopo e premissas e recebe a aba Tarefas (kanban) depois do Ciclo de vida', () => {
  papelAtual = 'PMO';
  const html = renderPagina('/projeto/VCF-01/cronograma');
  const abas = titulosAbas(html);
  for (const id of ['Dashboard', 'Riscos', 'Escopo e premissas']) assert.ok(abas.includes(id));
  assert.match(html, /role="tab"[^>]*>Tarefas<\/button>/);
  assert.ok(abas.includes('Tarefas'), 'o PMO tem a mesma aba Tarefas dos patrocinadores');
  assert.ok(abas.indexOf('Ciclo de vida') < abas.indexOf('Tarefas'), 'Ciclo de vida continua antes (e é a aba padrão do PMO)');
  assert.match(html, /Exportar cronograma/); // botão continua disponível ao PMO
});

test('Técnico e Cliente mantêm o botão Exportar cronograma', () => {
  for (const papel of ['Técnico', 'Cliente'] as const) {
    papelAtual = papel;
    const html = renderPagina('/projeto/VCF-01');
    assert.match(html, /Exportar cronograma/, `O botão deve permanecer disponível para ${papel}`);
  }
});

test('subatividades são preparadas com progressos individuais, sem editar', () => {
  papelAtual = 'Patrocinador Geral';
  const html = renderToStaticMarkup(createElement(AbaTarefasPatrocinador, { projeto }));
  // o cartão do kanban abre a consulta da tarefa (formato do Atualizar status, só leitura)
  assert.match(html, /class="patTarefaKanbanBotao" aria-haspopup="dialog"/);
  assert.match(html, /2 subatividades/); // o resumo inclui as subatividades, que aparecem ao expandir a atividade
  assert.match(html, /role="progressbar"/);
});

test('a aba Tarefas (kanban) não é exibida para Técnico ou Cliente mesmo invocada diretamente', () => {
  for (const papel of ['Técnico', 'Cliente'] as const) {
    papelAtual = papel;
    const html = renderToStaticMarkup(createElement(AbaTarefasPatrocinador, { projeto }));
    assert.equal(html, '');
  }
});

for (const papel of ['Patrocinador VMware', 'Patrocinador Geral'] as const) {
  test(`ao entrar no projeto, ${papel} vê Tarefas por padrão e cabeçalho compacto`, () => {
    papelAtual = papel;
    const html = renderPagina('/projeto/VCF-01');
    assert.match(html, /<main class="main projetoPatrocinador"/);
    assert.match(html, /Tarefas do projeto/);
    assert.match(html, /Configurar vCenter/);
    assert.match(html, /<details class="cabFichaRecolhida"><summary>Informações do projeto<\/summary>/);
    assert.match(html, /Ciclo de vida do projeto/);
    // Os gates voltam à posição anterior, e Tarefas continua sendo a aba inicial.
    assert.deepEqual(titulosAbas(html).slice(0, 2), ['Tarefas', 'Ciclo de vida']);
    assert.ok(html.indexOf('Ciclo de vida do projeto') < html.indexOf('role="tablist"'));
    assert.ok(html.indexOf('Ciclo de vida do projeto') < html.indexOf('Tarefas do projeto'));
    assert.match(html, /aria-label="G1:/); // os gates continuam disponíveis
  });
}

test('ciclo de vida continua acessível ao patrocinador pela aba explícita', () => {
  papelAtual = 'Patrocinador Geral';
  const html = renderPagina('/projeto/VCF-01/cronograma');
  assert.match(html, /<main class="main projetoPatrocinador"/);
  assert.match(html, /Ciclo de vida do projeto/);
  assert.doesNotMatch(html, /Tarefas do projeto/);
});

test('PMO mantém o cabeçalho completo e abre o ciclo de vida, sem o layout compacto', () => {
  papelAtual = 'PMO';
  const html = renderPagina('/projeto/VCF-01');
  assert.match(html, /<main class="main projetoPmo"/);
  assert.match(html, /<div class="ficha">/);
  assert.doesNotMatch(html, /cabFichaRecolhida|projetoPatrocinador|Tarefas do projeto/);
  assert.match(html, /Ciclo de vida do projeto/);
  // PMO mantém a ordem de navegação anterior, com o ciclo de vida antes das abas.
  assert.ok(html.indexOf('Ciclo de vida do projeto') < html.indexOf('role="tablist"'));
});

test('tipografia compacta no PMO preserva a ficha e a descrição completa', () => {
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  assert.match(css, /\.projetoPmo \.ptit \{ font-size: 19px; line-height: 1\.25; \}/);
  assert.match(css, /\.projetoPmo \.pdesc \{ font-size: 12\.5px; line-height: 1\.4; \}/);
  // Sem truncamento: o texto completo permanece visível para o PMO.
  assert.doesNotMatch(css, /\.projetoPmo \.pdesc[^}]*line-clamp/);
});


test('bordas retas e trilha compacta são estilos exclusivos dos patrocinadores', () => {
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  assert.match(css, /\.projetoPatrocinador \.patTarefaTabela \{ border-radius: 3px; \}/);
  assert.match(css, /\.projetoPatrocinador \.patTarefaTrilho,/);
  assert.match(css, /\.projetoPatrocinador \.ciclo \.trilhaF \.fbtn/);
  assert.match(css, /\.projetoPatrocinador \.ptit \{ font-size: 19px;/);
});


test('PMO mantém os cinco indicadores com cartões menores e gates compactos', () => {
  papelAtual = 'PMO';
  const html = renderPagina('/projeto/VCF-01');
  for (const label of ['Avanço ponderado', 'SPI', 'Desvio no término', 'Riscos abertos', 'Próximo marco']) {
    assert.ok(html.includes(label), `${label} deve continuar disponível`);
  }
  assert.ok(html.indexOf('Avanço ponderado') < html.indexOf('Ciclo de vida do projeto'));
  assert.ok(html.indexOf('Ciclo de vida do projeto') < html.indexOf('role="tablist"'));
  assert.match(html, /aria-label="G1:/);
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  assert.match(css, /\.projetoPmo \.ind > div \{ padding: 8px 12px; border-radius: 5px; min-width: 0; \}/);
  assert.match(css, /\.projetoPmo \.ind \.v \{ font-size: 19px; line-height: 1\.1; margin-top: 3px; \}/);
  assert.match(css, /\.projetoPmo \.ciclo \.trilhaF \.fbtn \{/);
  assert.match(css, /\.projetoPmo \.ciclo \.gcol \{ width: 35px; \}/);
  assert.match(css, /\.projetoPmo \.ciclo \.los \{ width: 23px; height: 23px; border-radius: 2px; \}/);
});


test('patrocinadores veem tabela única de atividades com coluna Fase, sem divisões de fase', () => {
  papelAtual = 'Patrocinador Geral';
  // A Lista continua disponível via seletor; o Kanban passa a ser o modo inicial.
  const codigo = readFileSync(join(process.cwd(), 'src/components/projeto/abas/AbaTarefasPatrocinador.tsx'), 'utf8');
  assert.match(codigo, /visualizacao === 'lista' && <section className="patTarefaTabela"/);
  assert.match(codigo, /<span>Atividade<\/span><span>Fase<\/span><span>Responsável<\/span>/);
  assert.doesNotMatch(codigo, /patTarefaFaseTopo|patTarefaFaseNome|patTarefaFaseResumo/);
  assert.match(codigo, /patTarefaFaseValor/);
});

test('fonte de atividades concluídas nos gates é maior para PMO e patrocinadores', () => {
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  assert.match(css, /\.projetoPmo \.ciclo \.fprog \{ font-size: 11px; line-height: 1\.15; \}/);
  assert.match(css, /\.projetoPatrocinador \.ciclo \.fprog \{ font-size: 11px; line-height: 1\.15; \}/);
});


test('tarefas dos patrocinadores mantêm cores por situação sem busca ou filtro por responsável', () => {
  papelAtual = 'Patrocinador Geral';
  const anteriores = dados.atividades[projeto.codigo];
  dados.atividades[projeto.codigo] = [
    atividadeTeste({ codigo: '1.0', nome: 'Tarefa atrasada', status: 'Em andamento', termino: '2026-11-20' }),
    atividadeTeste({ codigo: '2.0', nome: 'Tarefa concluída', status: 'Concluído', termino: '2026-11-20' }),
    atividadeTeste({ codigo: '3.0', nome: 'Tarefa no prazo', status: 'Planejado', termino: '2026-12-20' }),
    atividadeTeste({ codigo: '4.0', nome: 'Tarefa sem prazo', status: 'Planejado', termino: '' }),
    atividadeTeste({ codigo: '5.0', nome: 'Tarefa cancelada', status: 'Cancelado', termino: '2026-11-01' }),
  ];
  try {
    const html = renderToStaticMarkup(createElement(AbaTarefasPatrocinador, { projeto }));
    for (const [classe, nome] of [
      ['andamento', 'Tarefa atrasada'],
      ['concluida', 'Tarefa concluída'],
      ['neutra', 'Tarefa no prazo'],
      ['neutra', 'Tarefa sem prazo'],
      ['neutra', 'Tarefa cancelada'],
    ]) {
      assert.match(html, new RegExp(String.raw`class="patTarefaItem patTarefaKanbanCartao patTarefaCor-${classe}"[\s\S]*?${nome}`));
    }
    assert.doesNotMatch(html, /Buscar atividade ou subatividade|Todos os responsáveis|placeholder="Nome, código ou descrição"/);
    // no kanban (modo inicial) a faixa de resumo mostra os totais; os filtros de situação ficam na Lista
    assert.match(html, /aria-label="Resumo das tarefas"/);
    assert.doesNotMatch(html, /patTarefaAlternada/);
  } finally {
    dados.atividades[projeto.codigo] = anteriores;
  }

  const codigo = readFileSync(join(process.cwd(), 'src/components/projeto/abas/AbaTarefasPatrocinador.tsx'), 'utf8');
  assert.ok(codigo.includes("sub ? 'patTarefaSub' : `patTarefaCor-${corLinhaTarefa(a, hoje)}`"),
    'subatividades não devem usar a cor de fundo do status');
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  for (const nome of ['atrasada', 'concluida', 'andamento']) {
    assert.ok(css.includes(`.patTarefaItem.patTarefaCor-${nome}`), `Falta o estilo de ${nome}`);
    assert.ok(css.includes(`--pat-fundo-${nome}:`));
  }
  assert.match(css, /:root\[data-theme="dark"\] \.patTarefaTabela/);
  assert.match(css, /\.patTarefaLinha:hover, \.patTarefaLinha:focus-visible/);
});


test('linhas de tarefas e subatividades possuem separação visível sem perder as cores de status', () => {
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  // Os divisores usam a superfície neutra dos dois temas, não uma cor fixa.
  assert.match(css, /\.projetoPatrocinador \.patTarefaPrincipal \+ \.patTarefaPrincipal \{ border-top: 6px solid var\(--cinza\); \}/);
  assert.match(css, /\.projetoPatrocinador \.patTarefaSub \+ \.patTarefaSub \{ border-top: 4px solid var\(--cinza\); \}/);
  assert.match(css, /\.patTarefaItem\.patTarefaCor-atrasada/);
  assert.match(css, /\.patTarefaItem\.patTarefaCor-concluida/);
  assert.match(css, /\.patTarefaItem\.patTarefaCor-andamento/);
  assert.match(css, /:root\[data-theme="dark"\] \.patTarefaTabela/);
});


test('patrocinadores expandem uma atividade principal por vez; subatividades não fecham as irmãs', () => {
  const codigo = readFileSync(join(process.cwd(), 'src/components/projeto/abas/AbaTarefasPatrocinador.tsx'), 'utf8');
  assert.match(codigo, /const \[atividadeExpandida, setAtividadeExpandida\] = useState<string \| null>\(null\)/);
  assert.match(codigo, /atividadeExpandida === principal\.codigo/);
  assert.match(codigo, /setAtividadeExpandida\(atual => alternarAtividadePrincipal\(atual, principal\.codigo\)\)/);
  assert.match(codigo, /setSubsExpandidas\(\{\}\)/);
  assert.match(codigo, /\[s\.codigo\]: !x\[s\.codigo\]/,
    'subatividades permanecem abertas independentemente dentro da mesma atividade');
});

test('subatividades possuem fundo e texto de status neutros; barras preservam suas cores', () => {
  const componente = readFileSync(join(process.cwd(), 'src/components/projeto/abas/AbaTarefasPatrocinador.tsx'), 'utf8');
  assert.ok(componente.includes("sub ? 'patTarefaSub' : `patTarefaCor-${corLinhaTarefa(a, hoje)}`"));
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  assert.match(css, /\.patTarefaSub \{[^}]*--pat-tarefa-linha-fundo: var\(--pat-fundo-neutra\)/s);
  assert.match(css, /\.patTarefaSub \.patTarefaStatus \{ color: var\(--medio\); \}/);
  assert.match(css, /\.patTarefaPreenchimento\.concluida \{ background: var\(--g-concluido\); \}/);
  assert.match(css, /\.patTarefaPreenchimento\.atrasada, \.patTarefaPreenchimento\.bloqueada \{ background: var\(--g-atrasado\); \}/);
  assert.match(css, /\.projetoPatrocinador \.patTarefaSub \+ \.patTarefaSub \{ border-top: 4px solid var\(--cinza\); \}/);
});


test('patrocinadores e PMO iniciam no Kanban e podem alternar para Lista sem perder a tabela existente', () => {
  for (const papel of ['Patrocinador VMware', 'Patrocinador Geral', 'PMO'] as const) {
    papelAtual = papel;
    const html = renderToStaticMarkup(createElement(AbaTarefasPatrocinador, { projeto }));
    assert.match(html, /aria-label="Visualização das tarefas"/);
    assert.match(html, /aria-pressed="false"[^>]*>Lista<\/button>/);
    assert.match(html, /aria-pressed="true"[^>]*>Kanban<\/button>/);
    assert.match(html, />Kanban<\/button><button[^>]*>Lista<\/button>/);
    assert.match(html, /aria-label="Kanban das tarefas do projeto"/);
    assert.doesNotMatch(html, /aria-label="Lista de tarefas do projeto"/);
    assert.match(html, /aria-label="Resumo das tarefas"/);
    assert.doesNotMatch(html, /Filtrar tarefas por situação/, 'no kanban as colunas já separam a situação');
    assert.doesNotMatch(html, /Buscar atividade ou subatividade|Todos os responsáveis/);
  }
  papelAtual = 'Técnico';
  assert.equal(renderToStaticMarkup(createElement(AbaTarefasPatrocinador, { projeto })), '');
});

test('Kanban por andamento: quatro colunas, concluídas em verde claro, atrasadas em vermelho claro e subatividades neutras com barras', () => {
  const todas = [
    atividadeTeste({ codigo: '1.0', nome: 'Atividade atrasada', fase: 'Execução', status: 'Em andamento', termino: '2026-11-20' }),
    atividadeTeste({ codigo: '2.0', nome: 'Atividade no prazo', fase: 'Execução', status: 'Planejado', termino: '2026-12-20' }),
    atividadeTeste({ codigo: '2.1', nome: 'Subatividade concluída', pai: '2.0', fase: 'Execução', status: 'Concluído', termino: '2026-11-20' }),
    atividadeTeste({ codigo: '2.2', nome: 'Subatividade pendente', pai: '2.0', fase: 'Execução', status: 'Em andamento', termino: '2026-11-25', percentual: 45 }),
    atividadeTeste({ codigo: '3.0', nome: 'Atividade concluída', fase: 'Execução', status: 'Concluído', termino: '2026-11-20' }),
    atividadeTeste({ codigo: '4.0', nome: 'Atividade sem prazo', fase: 'Execução', status: 'Planejado', termino: '' }),
    atividadeTeste({ codigo: '5.0', nome: 'Planejada vencida', fase: 'Execução', status: 'Planejado', termino: '2026-11-21' }),
  ];
  const tarefas = todas.filter(a => !a.pai).map(a => ({ principal: a, subatividades: todas.filter(s => s.pai === a.codigo) }));
  const html = renderToStaticMarkup(createElement(QuadroKanbanTarefasPatrocinador, {
    tarefas, hoje: '2026-11-26', nomeResponsavel: (email?: string) => email || '—',
    atividadeExpandida: '2.0', aoAlternarAtividade: () => {},
    subsExpandidas: { '2.1': true, '2.2': true }, aoAlternarSub: () => {},
  }));
  assert.match(html, /aria-label="Kanban das tarefas do projeto"/);
  assert.equal((html.match(/class="patTarefaKanbanColuna col-/g) || []).length, 4);
  for (const nome of ['Atrasadas', 'Em andamento', 'A fazer', 'Concluídas', 'Sem prazo ou canceladas']) assert.ok(html.includes(nome), `falta ${nome}`);
  assert.match(html, /aria-label="Resumo das tarefas"/);
  for (const cor of ['atrasada', 'andamento', 'concluida', 'neutra']) assert.match(html, new RegExp(`patTarefaKanbanCartao patTarefaCor-${cor}`));
  const emAndamento = html.split('class="patTarefaKanbanColuna col-andamento"')[1].split('class="patTarefaKanbanColuna col-aFazer"')[0];
  assert.match(emAndamento, /patTarefaKanbanCartao patTarefaCor-andamento[\s\S]*?Atividade atrasada[\s\S]*?class="alerta">atrasada desde 20\/11/);
  assert.match(html, /class="alerta">1 em atraso/);
  const aFazer = html.split('class="patTarefaKanbanColuna col-aFazer"')[1].split('class="patTarefaKanbanColuna col-concluidas"')[0];
  assert.match(aFazer, /patTarefaKanbanCartao patTarefaCor-neutra[\s\S]*?Atividade no prazo/);
  assert.match(html, /Subatividade concluída/);
  assert.match(html, /Subatividade pendente/);
  assert.match(html, /aria-label="Progresso de Subatividade concluída"[^>]*aria-valuenow="100"/);
  assert.match(html, /aria-label="Progresso de Subatividade pendente"[^>]*aria-valuenow="45"/);
  assert.match(html, /class="patTarefaKanbanSubItem"/);
  assert.match(html, /patTarefaKanbanSubStatus">Em andamento · 25\/11\/2026<span class="patTarefaAtraso"> · Em atraso/);
  assert.doesNotMatch(html, /Editar atividade|Salvar atividade|Arrastar/);
  const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
  assert.match(css, /\.patTarefaKanbanCartao \{[^}]*border-radius: 6px/s);
  assert.match(css, /--pat-fundo-concluida: #EDF7F1/, 'concluídas em verde claro');
  assert.match(css, /--pat-fundo-atrasada: #FCEDEC/, 'atrasadas em vermelho claro');
  assert.match(css, /--pat-fundo-andamento: #FFF1CC/, 'em andamento em amarelo');
  assert.match(css, /--pat-fundo-neutra: var\(--superficie\)/, 'as demais em branco');
  assert.match(css, /:root\[data-theme="dark"\] \.patTarefaKanban/);
  assert.match(css, /\.patTarefaKanbanSubItem \{[^}]*background: var\(--superficie\)/s);
});

test('Kanban dos patrocinadores desconsidera subatividade concluída ao filtrar cartões', () => {
  const componente = readFileSync(join(process.cwd(), 'src/components/projeto/abas/AbaTarefasPatrocinador.tsx'), 'utf8');
  // No kanban o filtro de situação não se aplica (a coluna vem da atividade principal); na Lista, sim.
  assert.match(componente, /agruparTarefasPatrocinador\(todas, hoje, '', visualizacao === 'lista' \? filtro : 'Todas', 'Todos', visualizacao === 'lista'\)/);
  assert.match(componente, /visiveis\.map\(\(\{ principal, subatividades \}\) =>/);
});

test('consulta da tarefa (cartão do kanban): tarefa e subatividades à esquerda, painel à direita, sem editar', () => {
  papelAtual = 'Patrocinador Geral';
  const { ConsultaTarefa } = require('../../src/components/projeto/ConsultaTarefa') as typeof import('../../src/components/projeto/ConsultaTarefa');
  const html = renderToStaticMarkup(createElement(ConsultaTarefa, { projeto, codigo: '3.0', aoFechar: () => {} }));
  assert.match(html, /role="dialog" aria-modal="true" aria-label="3\.0 · Configurar vCenter"/);
  assert.match(html, /somente consulta/);
  // a tarefa e as subatividades, como no Atualizar status
  const lista = html.slice(html.indexOf('consultaLista'), html.indexOf('consultaPainel'));
  for (const nome of ['Configurar vCenter', 'Instalar appliance', 'Validar integração']) assert.match(lista, new RegExp(nome));
  assert.match(lista, /Subatividades <span class="cnt">2<\/span>/);
  // painel: dados, documentos e acompanhamento
  assert.match(html, /Acompanhamento/);
  // nenhuma ação de edição ou atualização
  assert.doesNotMatch(html, /Atualizar status|Editar atividade|Nova subatividade|Salvar|Enviar documento/);
});
