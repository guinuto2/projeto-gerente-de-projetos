import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { atividadeTeste, dadosTeste, projetoTeste } from '../helpers/fixtures';
import type { Papel } from '../../src/lib/permissoes';

(globalThis as { window?: unknown }).window = { PORTAL_CONFIG: {} };
let papelAtual: Papel = 'PMO';
let podeAtualizar = false;
let projetosDisponiveis: ReturnType<typeof projetoTeste>[] | undefined;
const projeto = projetoTeste({ codigo: 'COM-EXEC' });
const semExecucao = projetoTeste({ codigo: 'SEM-EXEC', fase: 'Planejamento', nome: 'Projeto somente planejamento' });
const dados = dadosTeste(projeto, [
  atividadeTeste({ codigo: '2.0', nome: 'Planejamento oculto', fase: 'Planejamento', inicio: '2026-01-01', termino: '2026-01-05', baselineInicio: '2026-01-01', baselineTermino: '2026-01-05' }),
  atividadeTeste({ codigo: '3.0', nome: 'Execução visível', fase: 'Execução', inicio: '2026-11-20', termino: '2026-12-20', baselineInicio: '2026-11-20', baselineTermino: '2026-12-20' }),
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
mock('../../src/state/useProjetosVisiveis', { useProjetosVisiveis: () => ({ projetos: projetosDisponiveis ?? dados.projetos, identidade: { email: 'tecnico@example.com', nome: 'Técnico' } }) });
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

test('cronograma compartilhado respeita a lista de projetos visíveis do perfil', () => {
  papelAtual = 'Cliente';
  projetosDisponiveis = [semExecucao];
  try {
    const html = pagina();
    assert.doesNotMatch(html, /COM-EXEC|Execução visível/);
    assert.match(html, /Nenhum projeto ativo com atividades de execução em aberto/);
  } finally {
    projetosDisponiveis = undefined;
  }
});

test('Atualizar status do PMO apresenta Kanban antes de Lista, mantendo a visão inicial', () => {
  papelAtual = 'PMO';
  podeAtualizar = true;
  projetosDisponiveis = [];
  try {
    const html = renderToStaticMarkup(<MemoryRouter><AtualizacaoPage /></MemoryRouter>);
    assert.match(html, /aria-pressed="false"[^>]*>Kanban<\/button><button[^>]*aria-pressed="true"[^>]*>Lista<\/button>/);
  } finally {
    podeAtualizar = false;
    projetosDisponiveis = undefined;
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
