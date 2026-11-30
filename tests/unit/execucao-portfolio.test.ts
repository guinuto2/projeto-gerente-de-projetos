import test from 'node:test';
import assert from 'node:assert/strict';
import {
  atividadesNoPeriodo, atrasadasAntesDoPeriodo, eventosDasSemanas, janelaExecucao, pontosDeAtencao, posicao, quemExecutaItem, quemExecutaPorSemana, segundaDaSemana, tarefasDePonta,
} from '../../src/lib/execucaoPortfolio';
import { atividadeTeste } from '../helpers/fixtures';

const hoje = '2026-09-30'; // quarta-feira
const exec = (o: Parameters<typeof atividadeTeste>[0]) => atividadeTeste({ fase: 'Execução', status: 'Planejado', percentual: 0, equipe: 'Systech', marco: false, ...o });
const atividades = [
  atividadeTeste({ codigo: '2.0', fase: 'Planejamento', inicio: '2026-08-01', termino: '2026-08-10', status: 'Concluído' }),
  exec({ codigo: '1.4', inicio: '2026-09-10', termino: '2026-09-11', status: 'Concluído', percentual: 100 }),
  exec({ codigo: 'T3', inicio: '2026-09-17', termino: '2026-09-30', status: 'Em andamento', percentual: 60, equipe: 'TRF1' }),
  exec({ codigo: '1.7', inicio: '2026-09-17', termino: '2026-09-30', status: 'Em andamento', percentual: 60 }),
  exec({ codigo: 'T4', inicio: '2026-10-01', termino: '2026-10-02', equipe: 'TRF1' }),
  exec({ codigo: '1.8', inicio: '2026-10-08', termino: '2026-10-09', responsavel: 'tec@systech.com.br', horasPlanejadas: 16 }),
  exec({ codigo: '1.10', inicio: '2026-10-14', termino: '2026-10-15', marco: true }),
  exec({ codigo: '1.20', inicio: '2026-09-01', termino: '2026-09-20', status: 'Cancelado' }),
];
const projetos = [{ codigo: 'TRF1-VCF', atividades }];

test('execução: segunda-feira da semana (domingo volta para a segunda anterior)', () => {
  assert.equal(segundaDaSemana('2026-09-30'), '2026-09-28');
  assert.equal(segundaDaSemana('2026-09-28'), '2026-09-28');
  assert.equal(segundaDaSemana('2026-10-04'), '2026-09-28');
});

test('execução: tarefas de ponta não contam a atividade junto com as subtarefas', () => {
  const itens = [exec({ codigo: '3.0' }), exec({ codigo: '3.0.1', pai: '3.0' }), exec({ codigo: '3.0.2', pai: '3.0' }), exec({ codigo: '4.0' })];
  assert.deepEqual(tarefasDePonta(itens).map(a => a.codigo), ['3.0.1', '3.0.2', '4.0']);
});

test('execução: janela do projeto só com a fase Execução (sem cancelados)', () => {
  const j = janelaExecucao(atividades, hoje)!;
  assert.equal(j.inicio, '2026-09-10');
  assert.equal(j.termino, '2026-10-15');
  assert.equal(j.total, 6, 'sem o item cancelado e sem o planejamento');
  assert.equal(j.concluidas, 1);
  assert.equal(j.previstasAteHoje, 3, 'término até hoje, inclusive');
  assert.equal(j.iniciada, true);
  assert.equal(j.terminada, false);
  assert.deepEqual(j.marcos.map(m => [m.codigo, m.data]), [['1.10', '2026-10-15']]);
  assert.equal(janelaExecucao([atividadeTeste({ fase: 'Planejamento' })], hoje), null, 'sem execução: sem janela');
});

test('execução: o que começa e o que termina nas próximas duas semanas', () => {
  const s = eventosDasSemanas(projetos, hoje, 2);
  assert.deepEqual(s.map(x => [x.segunda, x.sexta]), [['2026-09-28', '2026-10-02'], ['2026-10-05', '2026-10-09']]);
  assert.deepEqual(s[0].eventos.map(e => `${e.tipo} ${e.atividade.codigo} ${e.data}`), ['termina 1.7 2026-09-30', 'termina T3 2026-09-30', 'comeca T4 2026-10-01']);
  assert.deepEqual(s[1].eventos.map(e => `${e.tipo} ${e.atividade.codigo}`), ['comeca 1.8'], 'concluídas, canceladas e o que fica fora da janela não entram');
});

test('execução: pontos de atenção', () => {
  const p = Object.fromEntries(pontosDeAtencao(projetos, hoje, 2).map(x => [x.tipo, x.itens.map(i => i.atividade.codigo)]));
  assert.deepEqual(p.terminamHoje, ['T3', '1.7']);
  assert.deepEqual(p.cliente, ['T3', 'T4']);
  assert.deepEqual(p.semResponsavel, ['T3', '1.7', 'T4', '1.10']);
  assert.deepEqual(p.semHoras, ['T3', '1.7', 'T4', '1.10']);
  assert.equal(p.atrasadas, undefined, 'sem atrasadas: o ponto não aparece');
  const atrasada = pontosDeAtencao([{ codigo: 'X', atividades: [exec({ codigo: '9.1', inicio: '2026-09-01', termino: '2026-09-29' })] }], hoje);
  assert.deepEqual(atrasada.find(x => x.tipo === 'atrasadas')?.itens.map(i => i.atividade.codigo), ['9.1']);
});

test('execução: quem executa, pela coluna Equipe', () => {
  assert.deepEqual(quemExecutaItem('Systech'), { systech: true, outros: false });
  assert.deepEqual(quemExecutaItem('TRF1'), { systech: false, outros: true });
  assert.deepEqual(quemExecutaItem('Systech e TRF1'), { systech: true, outros: true });
  assert.deepEqual(quemExecutaItem('Systech/Broadcom/Cliente'), { systech: true, outros: true });
  assert.deepEqual(quemExecutaItem(''), { systech: true, outros: false });
});

test('execução: tarefas abertas por semana, separando Systech e cliente', () => {
  const q = quemExecutaPorSemana(projetos, hoje, 3);
  assert.deepEqual(q, [
    { segunda: '2026-09-28', systech: 1, outros: 2 },
    { segunda: '2026-10-05', systech: 1, outros: 0 },
    { segunda: '2026-10-12', systech: 1, outros: 0 },
  ]);
});

test('execução: posição de uma data na faixa, limitada às bordas', () => {
  assert.equal(posicao('2026-09-28', '2026-09-28', 56), 0);
  assert.equal(posicao('2026-10-26', '2026-09-28', 56), 50);
  assert.equal(posicao('2026-09-01', '2026-09-28', 56), 0);
  assert.equal(posicao('2027-01-01', '2026-09-28', 56), 100);
});

test('execução: atividades que caem nas oito semanas (inclusive as que atravessam o começo)', () => {
  // T3 e 1.7 começam no mesmo dia: o código decide
  const lista = atividadesNoPeriodo(atividades, '2026-09-28', '2026-11-22').map(a => a.codigo);
  assert.deepEqual(lista, ['1.7', 'T3', 'T4', '1.8', '1.10'], 'em ordem de início; sem a concluída de antes, a cancelada e o planejamento');
  const comSub = atividadesNoPeriodo([exec({ codigo: '3.0', inicio: '2026-10-01', termino: '2026-10-20' }), exec({ codigo: '3.0.2', pai: '3.0', inicio: '2026-10-05', termino: '2026-10-06' }), exec({ codigo: '3.0.1', pai: '3.0', inicio: '2026-10-01', termino: '2026-10-02' })], '2026-09-28', '2026-11-22');
  assert.deepEqual(comSub.map(a => a.codigo), ['3.0'], 'a página do PMO mostra só as atividades principais, sem subatividades');
});

test('execução: aviso das atrasadas que ficaram antes das oito semanas (o caso das 4 atividades do projeto)', () => {
  const projeto = [
    exec({ codigo: '3.0', inicio: '2026-09-09', termino: '2026-09-21', percentual: 20 }),
    exec({ codigo: '3.1', inicio: '2026-09-22', termino: '2026-10-05' }),
    exec({ codigo: '3.2', inicio: '2026-10-02', termino: '2026-12-18' }),
    exec({ codigo: '3.3', inicio: '2026-09-22', termino: '2027-01-08', marco: true }),
    exec({ codigo: '2.9', inicio: '2026-09-01', termino: '2026-09-10', status: 'Concluído', percentual: 100 }),
  ];
  const inicio = '2026-11-30';
  assert.deepEqual(atividadesNoPeriodo(projeto, inicio, '2027-01-24').map(a => a.codigo), ['3.3', '3.2'], 'nas oito semanas: só as que caem no período');
  assert.deepEqual(atrasadasAntesDoPeriodo(projeto, inicio).map(a => a.codigo), ['3.0', '3.1'], 'aviso: as abertas que terminavam antes; a concluída não entra');
});
