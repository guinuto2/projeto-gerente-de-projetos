import test from 'node:test';
import assert from 'node:assert/strict';
import { lerCronogramaJson, atividadesImportadas, conferirImportacaoExistente, avisoFaseInicial, faseInicialImportada } from '../../src/lib/importarCronograma';
import { formVazio, montarProjeto, renumerarComTarefas, validar } from '../../src/components/novo/formulario';
import { dadosTeste, projetoTeste, atividadeTeste } from '../helpers/fixtures';
const p = projetoTeste();
const macro = { codigo: '3.0', nome: 'Implantação', fase: 'Execução', equipe: 'Systech', inicio: '2026-05-11', termino: '2026-05-15', marco: true };
const filho = { ...macro, codigo: '3.0.1', pai: '3.0', nome: 'Configuração', termino: '2026-05-12', responsavel: p.equipe[0].email, horasPlanejadas: 4 };
const ler = (itens: unknown[]) => lerCronogramaJson(JSON.stringify({ nome: 'Teste', itens }), p.inicio, p.equipe);

test('importa datas fixas, hierarquia, responsável e horas, sem registrar progresso', () => {
  const c = ler([filho, macro]);
  assert.equal(c.atividades[0].inicio, macro.inicio);
  assert.equal(c.tarefas[0].pai, macro.codigo);
  const at = atividadesImportadas(c);
  assert.deepEqual(at.map(a => a.codigo), ['3.0', '3.0.1']);
  assert.ok(at.every(a => a.status === 'Planejado' && a.percentual === 0));
  assert.equal(at[1].lancada, false);
  const novo = montarProjeto({ ...formVazio(), atividades: c.atividades, tarefasModelo: c.tarefas }, 'Ativo');
  assert.equal(novo.atividades[1].responsavel, filho.responsavel);
  assert.equal(novo.atividades[1].horasPlanejadas, 4);
  assert.ok(novo.projeto.fases.every(g => g.situacao === 'Pendente'));
});
test('modelo relativo usa os dias úteis do portal', () => {
  const { termino: _, ...m } = macro;
  const c = lerCronogramaJson(JSON.stringify({ itens: [{ ...m, inicio: 0, dias: 2 }] }), '2026-05-16', []);
  assert.equal(c.atividades[0].inicio, '2026-05-18');
  assert.equal(c.atividades[0].termino, '2026-05-19');
});
test('rejeita JSON inválido, datas inválidas, duplicação, fase, equipe, progresso inválido e responsável externo', () => {
  assert.throws(() => lerCronogramaJson('{', '', []), /JSON inválido/);
  for (const [itens, erro] of [
    [[macro, macro], /duplicado/], [[{ ...macro, inicio: '2026-02-30' }], /AAAA-MM-DD/],
    [[{ ...macro, fase: 'Iniciação' }], /fase inválida/], [[{ ...macro, equipe: 'Outra' }], /equipe inválida/],
    [[{ ...macro, status: 'Concluído', percentual: 20 }], /incompatível/], [[{ ...macro, responsavel: 'fora@example.com' }], /não está na equipe/],
    [[filho], /principal/], [[macro, { ...filho, termino: '2026-05-20' }], /fora do período/],
    [[{ ...macro, predecessoras: ['3.1'] }], /não existe/], [[{ ...macro, predecessoras: ['3.0'] }], /circular/],
    [[macro, { ...filho, predecessoras: ['3.0'] }], /principal não pode/],
    [[{ ...macro, predecessoras: ['3.0.1'] }, filho], /circular/],
  ] as const) assert.throws(() => ler([...itens]), erro);
});
test('permite macro sem datas no rascunho, mas exige completar datas no cadastro definitivo', () => {
  const c = ler([{ ...macro, inicio: '', termino: '' }]);
  const f = { ...formVazio(), atividades: c.atividades, tarefasModelo: c.tarefas };
  assert.ok(validar(f, dadosTeste(), '2026-05-01').some(e => e.includes('datas das atividades')));
  const novas = atividadesImportadas(c);
  assert.throws(() => conferirImportacaoExistente(p, [], novas), /informe início e término/);
  assert.doesNotThrow(() => conferirImportacaoExistente({ ...p, situacaoCadastro: 'Rascunho' }, [], novas));
});
test('importação em projeto existente valida todos os itens antes de gravar e não sobrescreve códigos', () => {
  const novas = atividadesImportadas(ler([macro, filho]));
  assert.doesNotThrow(() => conferirImportacaoExistente(p, [], novas));
  assert.throws(() => conferirImportacaoExistente(p, [atividadeTeste()], novas), /já existe/);
  assert.throws(() => conferirImportacaoExistente({ ...p, terminoPrevisto: '2026-05-12' }, [], novas), /fim previsto/);
  assert.throws(() => conferirImportacaoExistente({ ...p, situacaoCadastro: 'Encerrado' }, [], novas), /encerrado/);
});
test('renumeração mantém subatividade no pai correto e remapeia predecessoras', () => {
  const c = ler([macro, filho, { ...macro, codigo: '3.2', predecessoras: ['3.0.1'] }]);
  const r = renumerarComTarefas([{ ...c.atividades[0], fase: 'Planejamento' }, c.atividades[1]], c.tarefas);
  assert.equal(r.tarefas[0].pai, '2.0');
  assert.equal(r.tarefas[0].codigo, '2.0.1');
  assert.deepEqual(r.atividades[1].predecessoras, ['2.0.1']);
});

test('importa histórico concluído e em andamento, regularizando os Gates anteriores no cadastro', () => {
  const c = ler([{ ...macro, status: 'Concluído', percentual: 100 }, { ...filho, status: 'Concluído' }, { ...macro, codigo: '3.1', status: 'Em andamento' }]);
  for (const at of [atividadesImportadas(c), montarProjeto({ ...formVazio(), atividades: c.atividades, tarefasModelo: c.tarefas }, 'Ativo').atividades]) {
    assert.equal(at.find(a => a.codigo === '3.0')?.percentual, 100);
    assert.equal(at.find(a => a.codigo === '3.0.1')?.status, 'Concluído');
    assert.equal(at.find(a => a.codigo === '3.0.1')?.lancada, true);
    assert.equal(at.find(a => a.codigo === '3.1')?.status, 'Em andamento');
    assert.equal(at.find(a => a.codigo === '3.1')?.percentual, 0);
    assert.ok(at.every(a => a.horasRealizadas === undefined && a.dataReal === undefined));
  }
  const projeto = montarProjeto({ ...formVazio(), atividades: c.atividades, tarefasModelo: c.tarefas }, 'Ativo').projeto;
  assert.equal(projeto.fase, faseInicialImportada([...c.atividades, ...c.tarefas]));
  assert.equal(projeto.fases.find(g => g.gate === 'G4')?.situacao, 'Pendente');
  assert.ok(projeto.fases.filter(g => g.situacao === 'Aprovado').every(g => g.info.includes('Não representa aprovação formal') && !g.aprovadoPor && !g.dataAprovacao));
  assert.doesNotThrow(() => conferirImportacaoExistente(p, [], atividadesImportadas(c), '2026-05-20'));
  assert.throws(() => conferirImportacaoExistente(p, [], atividadesImportadas(c), '2026-05-01'), /início não futuro/);
});
test('rejeita progresso incoerente com status e hierarquia, sem aceitar horas realizadas ou Gates', () => {
  for (const [itens, erro] of [
    [[{ ...macro, status: 'Planejado', percentual: 10 }], /incompatível/],
    [[{ ...macro, status: 'Em andamento', percentual: 100 }], /incompatível/],
    [[{ ...macro, status: 'Concluído' }, filho], /incompatível/],
    [[macro, { ...filho, status: 'Concluído' }], /incompatível/],
    [[{ ...macro, horasRealizadas: 5 }], /não permitido/],
    [[{ ...macro, status: 'Bloqueado' }], /status deve/],
    [[{ ...macro, percentual: 20 }], /informe o status/],
  ] as const) assert.throws(() => ler([...itens]), erro);
});


test('aviso de importação informa a fase inicial, Gates regularizados e fases anteriores abertas', () => {
  const inicio = { ...macro, codigo: '1.0', fase: 'Iniciação' };
  const planejamento = { ...macro, codigo: '2.0', fase: 'Planejamento', status: 'Concluído' };
  const execucao = { ...macro, status: 'Em andamento' };
  const monitoramento = { ...macro, codigo: '4.0', fase: 'Monitoramento' };
  const encerramento = { ...macro, codigo: '5.0', fase: 'Encerramento', status: 'Em andamento' };
  const c = ler([inicio, planejamento, execucao, monitoramento, encerramento]);
  assert.match(avisoFaseInicial([...c.atividades, ...c.tarefas]), /iniciará na fase de Monitoramento e Encerramento.*G1, G2, G3.*2 atividade/);
  assert.match(avisoFaseInicial(ler([macro, filho]).atividades), /Iniciação.*todos os Gates pendentes/);
  const novo = montarProjeto({ ...formVazio(), atividades: c.atividades, tarefasModelo: c.tarefas }, 'Ativo');
  assert.equal(novo.projeto.fase, 'Encerramento');
  assert.deepEqual(novo.projeto.fases.map(g => g.situacao), ['Aprovado', 'Aprovado', 'Aprovado', 'Pendente']);
  assert.equal(novo.atividades.find(a => a.codigo === '5.0')?.status, 'Em andamento');
});
