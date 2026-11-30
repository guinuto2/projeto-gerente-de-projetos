import test from 'node:test';
import assert from 'node:assert/strict';
import { atividadeTeste } from '../helpers/fixtures';
import {
  agruparTarefasPatrocinador, alternarAtividadePrincipal, colunasKanbanTarefasPatrocinador, corLinhaTarefa, percentualTarefa, tarefaAtrasada,
  kanbanPorAndamento, prazoDoCartao, resumoKanbanPatrocinador,
} from '../../src/lib/tarefasPatrocinador';

const itens = [
  atividadeTeste({ codigo: '3.0', nome: 'Configurar vCenter', fase: 'Execução', responsavel: 'gestor@systech.com.br', percentual: 60, status: 'Em andamento', termino: '2026-12-10' }),
  atividadeTeste({ codigo: '3.0.1', pai: '3.0', nome: 'Implantar appliance', fase: 'Execução', percentual: 100, status: 'Concluído', responsavel: 'tec@systech.com.br', termino: '2026-11-20' }),
  atividadeTeste({ codigo: '3.0.2', pai: '3.0', nome: 'Configurar SSO', fase: 'Execução', percentual: 35, status: 'Em andamento', responsavel: 'tec@systech.com.br', termino: '2026-11-25' }),
  atividadeTeste({ codigo: '3.1', nome: 'Validar ambiente', fase: 'Execução', percentual: 0, status: 'Planejado', termino: '2026-12-20' }),
  atividadeTeste({ codigo: '2.0', nome: 'Planejar escopo', fase: 'Planejamento', percentual: 100, status: 'Concluído', termino: '2026-11-15' }),
];

test('tarefas do patrocinador ficam em fases, com atividades e respectivas subatividades ordenadas', () => {
  const grupos = agruparTarefasPatrocinador(itens, '2026-11-26');
  assert.deepEqual(grupos.map(g => g.fase), ['Planejamento', 'Execução']);
  assert.equal(grupos[0].total, 1);
  assert.equal(grupos[0].concluidas, 1);
  assert.deepEqual(grupos[1].atividades.map(x => x.principal.codigo), ['3.0', '3.1']);
  assert.deepEqual(grupos[1].atividades[0].subatividades.map(s => s.codigo), ['3.0.1', '3.0.2']);
  assert.equal(grupos[1].total, 2);
  assert.equal(grupos[1].concluidas, 0);
  assert.equal(itens[0].percentual, 60, 'o cálculo não muda os dados armazenados');
});

test('busca por subatividade e filtros de responsável e situação preservam a atividade principal', () => {
  const encontrados = agruparTarefasPatrocinador(itens, '2026-11-26', 'configurar sso', 'Atrasadas', 'tec@systech.com.br');
  assert.equal(encontrados.length, 1);
  assert.deepEqual(encontrados[0].atividades.map(x => x.principal.codigo), ['3.0']);
  assert.equal(encontrados[0].atividades[0].subatividades.length, 2, 'ao expandir mostra todas as subs, não só o filtro');
  assert.deepEqual(agruparTarefasPatrocinador(itens, '2026-11-26', 'inexistente'), []);
  assert.equal(agruparTarefasPatrocinador(itens, '2026-11-26', '', 'Concluídas').length, 2,
    'inclui a fase com subatividade concluída e a fase com atividade concluída');
});

test('percentuais respeitam o dado real e concluídas aparecem com 100%, sem ultrapassar limites', () => {
  assert.equal(percentualTarefa(itens[0]), 60);
  assert.equal(percentualTarefa(itens[1]), 100);
  assert.equal(percentualTarefa(atividadeTeste({ percentual: 125 })), 100);
  assert.equal(percentualTarefa(atividadeTeste({ percentual: -5 })), 0);
  assert.equal(tarefaAtrasada(itens[2], '2026-11-26'), true);
  assert.equal(tarefaAtrasada(itens[1], '2026-11-26'), false);
});

test('subatividade órfã continua disponível para consulta', () => {
  const solta = atividadeTeste({ codigo: '5.1', pai: '5.0', fase: 'Encerramento', nome: 'Aceite final' });
  const grupos = agruparTarefasPatrocinador([solta], '2026-11-26');
  assert.equal(grupos[0].fase, 'Encerramento');
  assert.equal(grupos[0].atividades[0].principal.nome, 'Aceite final');
});


test('amarelo exclusivo de atividades em andamento, mesmo quando atrasadas ou sem prazo', () => {
  const hoje = '2026-11-26';
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Em andamento', termino: '2026-11-25' }), hoje), 'andamento');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Planejado', termino: '2026-11-26' }), hoje), 'neutra');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Em andamento', termino: '2026-12-05' }), hoje), 'andamento');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Bloqueado', termino: '2026-12-05' }), hoje), 'neutra');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Planejado', termino: '2026-11-25' }), hoje), 'atrasada');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Em andamento', termino: '' }), hoje), 'andamento');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Concluído', termino: '2026-11-20' }), hoje), 'concluida');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Cancelado', termino: '2026-11-20' }), hoje), 'neutra');
  assert.equal(corLinhaTarefa(atividadeTeste({ status: 'Planejado', termino: '' }), hoje), 'neutra');
});


test('ao abrir outra atividade principal, a anterior fecha; clicar na mesma recolhe', () => {
  let aberta: string | null = null;
  aberta = alternarAtividadePrincipal(aberta, '3.0');
  assert.equal(aberta, '3.0');
  aberta = alternarAtividadePrincipal(aberta, '2.0');
  assert.equal(aberta, '2.0', 'deve manter somente a última atividade principal aberta');
  aberta = alternarAtividadePrincipal(aberta, '2.0');
  assert.equal(aberta, null, 'clicar novamente recolhe a atividade');
});


test('Kanban usa a mesma regra de cores da lista e não duplica atividades', () => {
  const atividades = agruparTarefasPatrocinador(itens, '2026-11-26').flatMap(grupo => grupo.atividades);
  const colunas = colunasKanbanTarefasPatrocinador(atividades, '2026-11-26');
  assert.deepEqual(colunas.map(c => c.titulo), ['Atrasadas', 'Em andamento', 'Concluídas', 'A fazer / Sem prazo / Canceladas']);
  assert.deepEqual(colunas.map(c => c.atividades.length), [0, 1, 1, 1]);
  assert.deepEqual(colunas[1].atividades.map(a => a.principal.codigo), ['3.0']);
  assert.deepEqual(colunas[2].atividades.map(a => a.principal.codigo), ['2.0']);
  assert.deepEqual(colunas[1].atividades[0].subatividades.map(s => s.codigo), ['3.0.1', '3.0.2']);
  assert.equal(atividades.length, 3, 'os dados originais permanecem na lista');
});

test('Kanban distingue atrasadas e tarefas sem prazo ou canceladas', () => {
  const extras = [
    atividadeTeste({ codigo: '1.0', status: 'Planejado', termino: '2026-11-25' }),
    atividadeTeste({ codigo: '1.1', status: 'Planejado', termino: '' }),
    atividadeTeste({ codigo: '1.2', status: 'Cancelado', termino: '2026-11-20' }),
  ];
  const principais = agruparTarefasPatrocinador(extras, '2026-11-26').flatMap(g => g.atividades);
  const colunas = colunasKanbanTarefasPatrocinador(principais, '2026-11-26');
  assert.equal(colunas[0].atividades.length, 1);
  assert.equal(colunas[3].atividades.length, 2);
  assert.equal(colunas.flatMap(c => c.atividades).length, 3);
});

test('filtro Concluídas do Kanban considera apenas atividades principais, nunca subatividades isoladas', () => {
  const concluidasLista = agruparTarefasPatrocinador(itens, '2026-11-26', '', 'Concluídas');
  assert.deepEqual(concluidasLista.flatMap(g => g.atividades.map(a => a.principal.codigo)), ['2.0', '3.0'],
    'a Lista preserva a busca por subatividade concluída');

  const concluidasKanban = agruparTarefasPatrocinador(itens, '2026-11-26', '', 'Concluídas', 'Todos', false);
  const principais = concluidasKanban.flatMap(g => g.atividades);
  assert.deepEqual(principais.map(a => a.principal.codigo), ['2.0']);
  assert.ok(principais.every(a => !a.principal.pai && a.principal.status === 'Concluído'));
  const colunas = colunasKanbanTarefasPatrocinador(principais, '2026-11-26');
  assert.deepEqual(colunas.map(c => c.atividades.length), [0, 0, 1, 0]);

  const todasKanban = agruparTarefasPatrocinador(itens, '2026-11-26', '', 'Todas', 'Todos', false);
  const principalEmAndamento = todasKanban.flatMap(g => g.atividades).find(a => a.principal.codigo === '3.0');
  assert.equal(principalEmAndamento?.subatividades.length, 2,
    'subatividades permanecem acessíveis ao expandir a atividade, mas não são cartões independentes');
});

test('kanban por andamento: colunas, ordem pelo término e textos de prazo', () => {
  const hoje = '2026-09-30';
  const t = (o: Parameters<typeof atividadeTeste>[0]) => ({ principal: atividadeTeste({ status: 'Planejado', percentual: 0, ...o }), subatividades: [] });
  const tarefas = [
    t({ codigo: '1.6', status: 'Concluído', termino: '2026-09-16' }),
    t({ codigo: '1.3', status: 'Concluído', termino: '2026-09-09' }),
    t({ codigo: 'T5', status: 'Em andamento', inicio: '2026-09-21', termino: '2026-09-25', percentual: 40 }),
    t({ codigo: '1.7', status: 'Em andamento', termino: '2026-09-30', percentual: 60 }),
    t({ codigo: 'M1', status: 'Em andamento', termino: '2026-11-05' }),
    t({ codigo: '1.9', inicio: '2026-10-13', termino: '2026-10-13' }),
    t({ codigo: 'T4', inicio: '2026-10-01', termino: '2026-10-02' }),
    t({ codigo: '9.9', termino: '' }),
    t({ codigo: 'A1', termino: '2026-09-20' }),
    t({ codigo: 'S1', status: 'Em andamento', termino: '' }),
    t({ codigo: '8.8', status: 'Cancelado', termino: '2026-09-01' }),
  ];
  const { colunas, outras } = kanbanPorAndamento(tarefas, hoje);
  assert.deepEqual(Object.fromEntries(colunas.map(c => [c.id, c.atividades.map(x => x.principal.codigo)])), {
    atrasadas: ['A1'], andamento: ['T5', '1.7', 'M1', 'S1'], aFazer: ['T4', '1.9'], concluidas: ['1.6', '1.3'],
  }, 'abertas pelo término; concluídas da mais recente para a mais antiga');
  assert.deepEqual(outras.map(x => x.principal.codigo), ['8.8', '9.9'], 'sem prazo e canceladas fora das colunas');
  const p = (codigo: string) => prazoDoCartao(tarefas.find(x => x.principal.codigo === codigo)!.principal, hoje);
  assert.deepEqual(p('1.7'), { texto: 'termina hoje', alerta: true });
  assert.deepEqual(p('M1'), { texto: 'até 05/11', alerta: false });
  assert.deepEqual(p('T4'), { texto: 'de 01/10 a 02/10', alerta: false });
  assert.deepEqual(p('1.9'), { texto: 'em 13/10', alerta: false });
  assert.deepEqual(p('T5'), { texto: 'atrasada desde 25/09', alerta: true });
  assert.deepEqual(p('S1'), { texto: 'sem prazo definido', alerta: false });
  assert.deepEqual(p('A1'), { texto: 'atrasada desde 20/09', alerta: true });
  assert.deepEqual(p('1.6'), { texto: 'concluída em 16/09', alerta: false });
  assert.deepEqual(resumoKanbanPatrocinador(tarefas, hoje), { atividades: 11, subatividades: 0, andamento: 4, andamentoAtrasadas: 1, terminamHoje: 1, atrasadas: 1, aFazer: 2, concluidas: 2 });
});
