import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { atividadeTeste, dadosTeste, projetoTeste } from '../helpers/fixtures';
import type { Papel } from '../../src/lib/permissoes';

(globalThis as { window?: unknown }).window = { PORTAL_CONFIG: {} };
let papelAtual: Papel = 'PMO';
let podeAtualizar = false;
let identidadeAtual = { email: 'tecnico@example.com', nome: 'Técnico' };
let projetosDisponiveis: ReturnType<typeof projetoTeste>[] | undefined;
const projeto = projetoTeste({ codigo: 'COM-EXEC' });
const semExecucao = projetoTeste({ codigo: 'SEM-EXEC', fase: 'Planejamento', nome: 'Projeto somente planejamento' });
const dados = dadosTeste(projeto, [
  atividadeTeste({ codigo: '2.0', nome: 'Planejamento oculto', fase: 'Planejamento', inicio: '2026-01-01', termino: '2026-01-05', baselineInicio: '2026-01-01', baselineTermino: '2026-01-05' }),
  atividadeTeste({ codigo: '3.0', nome: 'Execução visível', responsavel: 'TECNICO@example.com', fase: 'Execução', inicio: '2026-11-20', termino: '2026-12-20', baselineInicio: '2026-11-20', baselineTermino: '2026-12-20' }),
  atividadeTeste({ codigo: '3.0.1', nome: 'Subatividade de execução', pai: '3.0', fase: 'Execução', inicio: '2026-11-21', termino: '2026-12-12', status: 'Em andamento' }),
  atividadeTeste({ codigo: '3.0.2', nome: 'Subatividade de outra fase', pai: '3.0', fase: 'Encerramento', inicio: '2026-11-21', termino: '2026-12-12', status: 'Em andamento' }),
]);
dados.projetos.push(semExecucao);
dados.atividades[semExecucao.codigo] = [atividadeTeste({ codigo: '2.0', nome: 'Só planejamento', fase: 'Planejamento' })];

const mock = (caminho: string, exports: Record<string, unknown>) => {
  const resolvido = require.resolve(caminho);
  require.cache[resolvido] = { id: resolvido, filename: resolvido, loaded: true, exports } as NodeModule;
};
mock('../../src/state/PortalContext', { useBloqueioSincronizacao: () => {}, usePortal: () => ({ dados, hoje: '2026-11-27', fonte: { modo: 'piloto' }, tarefasGravaveis: true }) });
mock('../../src/state/PapelContext', { usePapel: () => ({ papel: papelAtual, pode: (acao: string) => podeAtualizar && acao === 'atualizarAtividade' }) });
mock('../../src/state/useProjetosVisiveis', { useProjetosVisiveis: () => ({ projetos: projetosDisponiveis ?? dados.projetos, identidade: identidadeAtual }) });
mock('../../src/state/ToastContext', { useToast: () => () => {} });
const { AtualizacaoPage } = require('../../src/pages/AtualizacaoPage') as typeof import('../../src/pages/AtualizacaoPage');
const { CronogramasPage } = require('../../src/pages/CronogramasPage') as typeof import('../../src/pages/CronogramasPage');
const { AbaCronograma } = require('../../src/components/projeto/abas/AbaCronograma') as typeof import('../../src/components/projeto/abas/AbaCronograma');
const { LancarTarefas } = require('../../src/components/projeto/abas/LancarTarefas') as typeof import('../../src/components/projeto/abas/LancarTarefas');

const pagina = () => renderToStaticMarkup(<MemoryRouter><CronogramasPage /></MemoryRouter>);
const aba = (faseSel: 'Execução' | null = null) => renderToStaticMarkup(<MemoryRouter><AbaCronograma projeto={projeto} faseSel={faseSel} limparFase={() => undefined} /></MemoryRouter>);

for (const perfil of ['PMO', 'Patrocinador VMware', 'Patrocinador Geral', 'Técnico', 'Cliente'] as const) {
  test(`página geral de Cronogramas usa a visão de execução do PMO para ${perfil}`, () => {
    papelAtual = perfil;
    const html = pagina();
    assert.match(html, /COM-EXEC/);
    assert.match(html, /Cronogramas de execução/);
    assert.match(html, /Hoje é 27 de novembro de 2026\./);
    assert.doesNotMatch(html, /Cronogramas da execução|Só a fase de execução/);
    assert.match(html, /Janelas de execução/);
    assert.match(html, /Execução visível/);
    assert.match(html, /Quem executa, por semana/);
    assert.doesNotMatch(html, /Planejamento oculto|Só planejamento|SEM-EXEC|Filtrar por fase/);
    assert.doesNotMatch(html, /Subatividade de execução|Subatividade de outra fase/);
    if (perfil === 'Técnico') {
      assert.match(html, /href="\/projeto\/COM-EXEC\/tarefas"/);
      assert.doesNotMatch(html, /href="\/projeto\/COM-EXEC\/cronograma/);
    } else {
      assert.match(html, /href="\/projeto\/COM-EXEC\/cronograma\?fase=execucao&amp;atividade=3\.0"/);
    }
  });
}

test('cronograma distingue concluídas, em andamento (inclusive 0%) e atrasadas na legenda e nas barras', () => {
  papelAtual = 'PMO';
  const original = dados.atividades[projeto.codigo];
  dados.atividades[projeto.codigo] = [
    atividadeTeste({ codigo: '3.1', nome: 'Concluída', inicio: '2026-11-24', termino: '2026-12-05', status: 'Concluído', percentual: 100 }),
    atividadeTeste({ codigo: '3.2', nome: 'Em andamento zero', inicio: '2026-11-24', termino: '2026-12-05', status: 'Em andamento', percentual: 0 }),
    atividadeTeste({ codigo: '3.3', nome: 'Em andamento parcial', inicio: '2026-11-24', termino: '2026-12-05', status: 'Em andamento', percentual: 40 }),
    atividadeTeste({ codigo: '3.4', nome: 'Atrasada', inicio: '2026-11-24', termino: '2026-11-26', status: 'Em andamento', percentual: 30 }),
    atividadeTeste({ codigo: '3.5', nome: 'Planejada', inicio: '2026-11-24', termino: '2026-12-05', status: 'Planejado', percentual: 0 }),
  ];
  try {
    const html = pagina();
    assert.match(html, /class="ceLegFeito"[^>]*><\/i>Concluído/);
    assert.match(html, /class="ceLegAndamento"[^>]*><\/i>Em execução/);
    assert.match(html, /class="ceBarraAtv  concluida"/);
    assert.equal((html.match(/class="ceBarraAtv  emAndamento"/g) || []).length, 2);
    assert.match(html, /class="ceBarraAtv atrasada "/);
    assert.match(html, /class="ceBarraAtv  "/);
    assert.match(html, /class="ceBarraFeita" style="width:40%"/);
  } finally { dados.atividades[projeto.codigo] = original; }
});

test('Técnico vê somente atividades e subatividades lançadas atribuídas a ele, em todas as seções', () => {
  papelAtual = 'Técnico';
  const original = dados.atividades[projeto.codigo];
  dados.atividades[projeto.codigo] = [
    atividadeTeste({ codigo: '3.1', nome: 'Minha atividade', responsavel: 'TECNICO@example.com', inicio: '2026-11-26', termino: '2026-12-02' }),
    atividadeTeste({ codigo: '3.2', nome: 'Macro de outro técnico', responsavel: 'outro@example.com', inicio: '2026-11-26', termino: '2026-12-02', marco: true }),
    atividadeTeste({ codigo: '3.2.1', pai: '3.2', nome: 'Minha subatividade', responsavel: 'tecnico@example.com', lancada: true, inicio: '2026-11-27', termino: '2026-12-03' }),
    atividadeTeste({ codigo: '3.2.2', pai: '3.2', nome: 'Minha subatividade em preparação', responsavel: 'tecnico@example.com', lancada: false, inicio: '2026-11-27', termino: '2026-12-03' }),
    atividadeTeste({ codigo: '3.3', nome: 'Atividade sem responsável', inicio: '2026-11-27', termino: '2026-12-03' }),
    atividadeTeste({ codigo: '3.4', nome: 'Meu atraso antigo', responsavel: 'tecnico@example.com', inicio: '2026-11-01', termino: '2026-11-05' }),
    atividadeTeste({ codigo: '3.5', nome: 'Atraso antigo alheio', responsavel: 'outro@example.com', inicio: '2026-11-01', termino: '2026-11-05' }),
    atividadeTeste({ codigo: '2.1', nome: 'Meu planejamento', responsavel: 'tecnico@example.com', fase: 'Planejamento', inicio: '2026-11-27', termino: '2026-12-03' }),
  ];
  try {
    const html = pagina();
    assert.match(html, /Minha atividade/);
    assert.match(html, /Minha subatividade/);
    assert.match(html, /Meu atraso antigo/);
    assert.match(html, /0 de 3 atividades/);
    assert.match(html, /1 atividade atrasada antes deste período/);
    assert.doesNotMatch(html, /Macro de outro técnico|em preparação|Atividade sem responsável|Atraso antigo alheio|Meu planejamento/);
    assert.doesNotMatch(html, /atividade sem técnico responsável/);
    assert.match(html, /class="ceQuemN">4<\/span>/); // duas atividades conjuntas nesta semana
    papelAtual = 'PMO';
    const pmo = pagina();
    assert.match(pmo, /Macro de outro técnico|Atividade sem responsável/);
    assert.doesNotMatch(pmo, /Minha subatividade/);
  } finally { dados.atividades[projeto.codigo] = original; }
});

test('Técnico sem atividades atribuídas não vê projetos no cronograma', () => {
  papelAtual = 'Técnico';
  identidadeAtual = { email: 'outra-pessoa@example.com', nome: 'Outra pessoa' };
  try {
    const html = pagina();
    assert.match(html, /class="card ceVazio" aria-labelledby="ce-vazio-titulo"/);
    assert.match(html, /<h2 id="ce-vazio-titulo">Nenhum cronograma disponível<\/h2>/);
    assert.match(html, /Nenhuma atividade de execução em aberto atribuída a você/);
    assert.doesNotMatch(html, /COM-EXEC|Execução visível/);
  } finally { identidadeAtual = { email: 'tecnico@example.com', nome: 'Técnico' }; }
});

test('Técnico no piloto resolve o e-mail pela equipe do projeto sem mostrar atividades de terceiros', () => {
  papelAtual = 'Técnico';
  const equipeOriginal = projeto.equipe;
  projeto.equipe = [...equipeOriginal, { nome: 'Técnico Exemplo', email: 'tecnico@example.com', empresa: 'Systech', funcao: 'Técnico' }];
  identidadeAtual = { email: '', nome: 'Tecnico Exemplo' };
  try {
    assert.match(pagina(), /Execução visível/);
    identidadeAtual = { email: '', nome: 'Pessoa desconhecida' };
    assert.match(pagina(), /Nenhuma atividade de execução em aberto atribuída a você/);
  } finally {
    projeto.equipe = equipeOriginal;
    identidadeAtual = { email: 'tecnico@example.com', nome: 'Técnico' };
  }
});

test('cronograma compartilhado respeita a lista de projetos visíveis do perfil', () => {
  papelAtual = 'Cliente';
  projetosDisponiveis = [semExecucao];
  try {
    const html = pagina();
    assert.doesNotMatch(html, /COM-EXEC|Execução visível/);
    assert.match(html, /<h2 id="ce-vazio-titulo">Nenhum cronograma disponível<\/h2>/);
    assert.match(html, /Nenhum projeto ativo com atividades de execução em aberto/);
  } finally {
    projetosDisponiveis = undefined;
  }
});

test('Atualizar status do PMO não tem mais o kanban: só a lista (o kanban fica na aba Tarefas do projeto)', () => {
  papelAtual = 'PMO';
  podeAtualizar = true;
  projetosDisponiveis = [];
  try {
    const html = renderToStaticMarkup(<MemoryRouter><AtualizacaoPage /></MemoryRouter>);
    assert.doesNotMatch(html, />Kanban<\/button>/);
    assert.doesNotMatch(html, /Visualização das atividades/);
    assert.match(html, /class="card pad atvLista"/);
  } finally {
    podeAtualizar = false;
    projetosDisponiveis = undefined;
  }
});

test('Atualizar status renderiza slider de subatividade apenas para Técnico e respeita o Gate e conclusão', () => {
  const React = require('react') as typeof import('react');
  const useStateOriginal = React.useState;
  const atividadesOriginais = dados.atividades[projeto.codigo];
  const fasesOriginais = projeto.fases;
  const papelOriginal = papelAtual;
  const podeOriginal = podeAtualizar;
  const projetosOriginais = projetosDisponiveis;
  dados.atividades[projeto.codigo] = [atividadeTeste({
    codigo: '3.0.1', pai: '3.0', nome: 'Subatividade com progresso', responsavel: 'tecnico@example.com',
    lancada: true, status: 'Em andamento', percentual: 35, inicio: '2026-11-25', termino: '2026-12-05',
  })];
  projetosDisponiveis = [projeto];
  podeAtualizar = true;
  projeto.fases = [...fasesOriginais, { fase: 'Planejamento', gate: 'G2', nome: 'G2', situacao: 'Aprovado', data: '2026-11-24', info: 'Interno' }];
  const renderEditar = (concluir = false) => {
    let contador = 0;
    // Abre o formulário no SSR, sem alterar os demais estados ou acessar a fonte de dados.
    (React as { useState: typeof React.useState }).useState = ((inicial: unknown) => {
      const [v, set] = useStateOriginal(inicial as never);
      contador++;
      if (contador === 8) return [true, set]; // editando
      if (contador === 11 && concluir) return [{ ...(v as object), status: 'Concluído' }, set]; // formulário
      return [v, set];
    }) as typeof React.useState;
    try { return renderToStaticMarkup(<MemoryRouter><AtualizacaoPage /></MemoryRouter>); }
    finally { (React as { useState: typeof React.useState }).useState = useStateOriginal; }
  };
  try {
    papelAtual = 'Técnico';
    const html = renderEditar();
    const slider = html.match(/<input[^>]*type="range"[^>]*>/)?.[0];
    assert.ok(slider, 'a barra deve aparecer no formulário real do Técnico');
    assert.match(slider, /max="99"/);
    assert.match(slider, /value="35"/);
    assert.doesNotMatch(slider, /disabled/);
    assert.match(html, /<strong>35%<\/strong>/);
    const concluida = renderEditar(true).match(/<input[^>]*type="range"[^>]*>/)?.[0];
    assert.ok(concluida);
    assert.match(concluida, /value="100"/);
    assert.match(concluida, /disabled/);
    papelAtual = 'PMO';
    const pmo = renderEditar();
    assert.doesNotMatch(pmo, /type="range"/);
    assert.match(pmo, /Atualizada unicamente pelo técnico/);
    assert.match(pmo, /<input[^>]*type="number"[^>]*disabled[^>]*value="35"/);
    papelAtual = 'Técnico';
    projeto.fases = [...fasesOriginais, { fase: 'Planejamento', gate: 'G2', nome: 'G2', situacao: 'Pendente', data: '', info: 'Interno' }];
    const bloqueado = renderEditar().match(/<input[^>]*type="range"[^>]*>/)?.[0];
    assert.ok(bloqueado);
    assert.match(bloqueado, /disabled/);
  } finally {
    dados.atividades[projeto.codigo] = atividadesOriginais;
    projeto.fases = fasesOriginais;
    papelAtual = papelOriginal;
    podeAtualizar = podeOriginal;
    projetosDisponiveis = projetosOriginais;
  }
});

for (const perfil of ['PMO', 'Cliente', 'Patrocinador Geral'] as const) {
  test(`ciclo de vida do projeto: sem fase escolhida mostra todas as fases para ${perfil}`, () => {
    papelAtual = perfil;
    const html = aba(null);
    assert.match(html, /Execução visível/);
    assert.match(html, /Planejamento oculto/, 'o filtro de fase do ciclo de vida decide; sem filtro, todas aparecem');
    assert.doesNotMatch(html, /Mostrando só a fase/);
  });

  test(`ciclo de vida do projeto: com a fase Execução escolhida mostra só a Execução para ${perfil}`, () => {
    papelAtual = perfil;
    const html = aba('Execução');
    assert.match(html, /Execução visível/);
    assert.doesNotMatch(html, /Planejamento oculto|Subatividade de outra fase/);
    assert.match(html, /Mostrando só a fase Execução/);
  });
}

test('faixa de lançamento no Cronograma limita as subatividades à Execução', () => {
  papelAtual = 'PMO';
  const original = dados.atividades[projeto.codigo];
  dados.atividades[projeto.codigo] = [
    atividadeTeste({ codigo: '3.0.1', pai: '3.0', fase: 'Execução', lancada: false }),
    atividadeTeste({ codigo: '2.0.1', pai: '2.0', fase: 'Planejamento', lancada: false }),
  ];
  try {
    const html = renderToStaticMarkup(<LancarTarefas projeto={projeto} fase="Execução" />);
    assert.match(html, /1 tarefa\(s\) em preparação/);
    assert.doesNotMatch(html, /2 tarefa\(s\) em preparação/);
  } finally {
    dados.atividades[projeto.codigo] = original;
  }
});
