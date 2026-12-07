import test from 'node:test';
import assert from 'node:assert/strict';
const React = require('react') as typeof import('react');
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste, projetoTeste, atividadeTeste } from '../helpers/fixtures';
import { formVazio, montarEquipe, montarProjeto } from '../../src/components/novo/formulario';
import { gatesFaltantes } from '../../src/lib/gates';
import { bloqueioFaseAtividade } from '../../src/lib/validacoes';
import { pendenciasRascunho } from '../../src/lib/rascunho';
import type { Dados, Projeto } from '../../src/types/models';

Object.assign(globalThis, { window: { PORTAL_CONFIG: { emailAoCriarProjeto: false }, location: { origin: 'https://portal.example' }, setTimeout, clearTimeout }, localStorage: { getItem: () => null, setItem: () => undefined } });
const { emailProjetoCriadoPeloPmo, emailGateAprovado } = require('../../src/lib/emailProjeto') as typeof import('../../src/lib/emailProjeto');
const modFonte = require.resolve('../../src/services/criarFonte');
require.cache[modFonte] = { id: modFonte, filename: modFonte, loaded: true, exports: { criarFonte: async () => { throw new Error('Não acessar a fonte real'); } } } as NodeModule;
const { PortalProvider, usePortal } = require('../../src/state/PortalContext') as typeof import('../../src/state/PortalContext');
const hoje = '2026-05-20';
function cenario(p: Projeto) {
  const d = dadosTeste(p, [atividadeTeste()]);
  d.tecnicos = [{ nome: 'Gerente Exemplo', email: 'gerente@exemplo.com', funcao: 'Gerente', ativo: true }];
  return d;
}
const completo = () => projetoTeste({ situacaoCadastro: 'Rascunho', fase: 'Iniciação', modeloFaturamento: 'Sem receita', equipe: [{ nome: 'Gerente Exemplo', funcao: 'Gerente de projeto', empresa: 'Systech', email: 'gerente@exemplo.com' }], fases: [{ fase: 'Iniciação', gate: 'G1', nome: 'G1', situacao: 'Pendente', data: '2026-05-01', info: '' }] });
function capturar(dados: Dados) {
  const gravacoes: { metodo: string; args: unknown[] }[] = [];
  const fonte = new Proxy({ modo: 'piloto', modoCliente: false, hoje: () => hoje, email: () => '', reuniaoGravavel: () => true, tarefasGravaveis: () => true } as Record<string, unknown>, {
    get(target, key) { if (key in target) return target[key as string]; return (...args: unknown[]) => { gravacoes.push({ metodo: String(key), args }); return Promise.resolve(key === 'criarGate' ? args[1] : undefined); }; },
  });
  let portal: ReturnType<typeof usePortal> | undefined;
  const Capturar = () => { portal = usePortal(); return null; };
  const original = React.useState;
  const efeitoOriginal = React.useEffect;
  React.useEffect = (efeito, deps) => { if (deps?.length === 1 && deps[0] === dados.tecnicos) efeito(); };
  let contador = 0;
  (React as unknown as { useState: typeof React.useState }).useState = ((inicial: unknown) => {
    const [v, set] = original(inicial as never);
    contador++;
    return contador === 1 ? [fonte, set] : contador === 2 ? [dados, set] : [v, set];
  }) as typeof React.useState;
  try { renderToStaticMarkup(React.createElement(PortalProvider, null, React.createElement(Capturar))); }
  finally { (React as unknown as { useState: typeof React.useState }).useState = original; React.useEffect = efeitoOriginal; }
  assert.ok(portal);
  return { portal, gravacoes };
}

test('rascunho: aceita gravar dados incompletos sem mudar situação e preserva integrante parcial', async () => {
  const p = completo(), { portal, gravacoes } = capturar(cenario(p));
  const equipe = [{ nome: '', funcao: 'Parceiro', empresa: 'Empresa externa', email: '', telefone: '123' }];
  assert.deepEqual(montarEquipe({ ...formVazio(), equipe }, [], true), equipe);
  assert.deepEqual(montarProjeto({ ...formVazio(), equipe }, 'Rascunho').projeto.equipe, equipe);
  const campos = { cliente: '', gerente: '', modeloFaturamento: '', inicio: '', terminoPrevisto: '', terminoBaseline: '', objetivo: '', equipe };
  await portal.editarProjeto(p.codigo, campos);
  const gravacao = gravacoes.find(g => g.metodo === 'salvarProjeto');
  assert.deepEqual(gravacao?.args[1], campos);
  assert.equal('situacaoCadastro' in (gravacao?.args[1] as object), false);
});

test('rascunho: campos obrigatórios, faturamento, fiscal, parceiro, gerente ativo, e-mail e cronograma impedem ativação', () => {
  const p = completo(), d = cenario(p);
  assert.deepEqual(pendenciasRascunho(d, p, hoje), []);
  for (const [campos, erro] of [
    [{ nome: '' }, /nome/], [{ cliente: '' }, /cliente/], [{ modeloFaturamento: '' }, /faturamento/],
    [{ modeloFaturamento: 'Edital', contrato: '', dataAssinatura: '' }, /assinatura/],
    [{ gerente: '' }, /gerente/], [{ gerente: 'Não cadastrado' }, /gerente ativo/],
    [{ inicio: '' }, /início/], [{ terminoPrevisto: '', terminoBaseline: '' }, /término/],
    [{ terminoPrevisto: '2026-04-01' }, /antes do início/], [{ objetivo: '' }, /objetivo/],
    [{ parceiro: 'Empresa externa' }, /Parceiro/],
    [{ equipe: [{ nome: 'Fiscal', funcao: 'Fiscal', empresa: 'Cliente', email: '' }] }, /telefone do fiscal/],
    [{ equipe: [{ nome: 'Fiscal', funcao: 'Fiscal', empresa: 'Cliente', email: 'invalido', telefone: '123' }] }, /não é válido/],
  ] as const) assert.match(pendenciasRascunho(d, { ...p, ...campos } as Projeto, hoje).join('; '), erro);
  assert.match(pendenciasRascunho({ ...d, atividades: {} }, p, hoje).join('; '), /ao menos uma atividade/);
  assert.match(pendenciasRascunho({ ...d, atividades: { [p.codigo]: [atividadeTeste({ termino: '' })] } }, p, hoje).join('; '), /datas das atividades/);
});

test('rascunho incompleto: nenhuma gravação de ativação, aprovação G1 ou alteração direta de situação chega à fonte', async () => {
  const p = { ...completo(), modeloFaturamento: '' }, d = cenario(p), { portal, gravacoes } = capturar(d);
  await assert.rejects(() => portal.submeterRascunho(p.codigo, 'ativar'), /faturamento/);
  await assert.rejects(() => portal.submeterRascunho(p.codigo, 'aprovacao'), /faturamento/);
  await assert.rejects(() => portal.aprovarCadastro(p.codigo), /faturamento/);
  await assert.rejects(() => portal.solicitarGate(p.codigo, 'G1'), /faturamento/);
  await assert.rejects(() => portal.editarProjeto(p.codigo, { situacaoCadastro: 'Ativo' }), /fluxo de criação/);
  await assert.rejects(() => portal.criarProjeto({ projeto: { ...p, codigo: 'NOVO-01', situacaoCadastro: 'Ativo' }, atividades: [atividadeTeste()], riscos: [] }), /faturamento/);
  assert.deepEqual(gravacoes, []);
});

test('rascunho completo: ativação grava projeto ativo em Iniciação sem aprovar G1', async () => {
  const p = completo(), { portal, gravacoes } = capturar(cenario(p));
  await portal.submeterRascunho(p.codigo, 'ativar');
  assert.deepEqual(gravacoes.find(g => g.metodo === 'salvarProjeto')?.args[1], { situacaoCadastro: 'Ativo', fase: 'Iniciação' });
  assert.equal((gravacoes.find(g => g.metodo === 'salvarGate')?.args[2] as { situacao: string }).situacao, 'Pendente');
  assert.equal(gravacoes.filter(g => g.metodo === 'criarGate').length, 3);
  assert.ok(gravacoes.filter(g => g.metodo === 'criarGate').every(g => (g.args[1] as { situacao: string }).situacao === 'Pendente'));
});


test('ativar rascunho: envia e-mail ao patrocinador correspondente mesmo fora da equipe', async () => {
  const { config } = require('../../src/config/config') as typeof import('../../src/config/config');
  const anterior = config.emailAoCriarProjeto;
  config.emailAoCriarProjeto = true;
  try {
    for (const tipo of ['VMware', 'Omnissa', 'Servidores']) {
      const p = { ...completo(), tipo }, d = cenario(p);
      d.tecnicos!.push({ nome: 'VM', email: 'vm@exemplo.com', funcao: 'Patrocinador VMware', ativo: true }, { nome: 'Geral', email: 'geral@exemplo.com', funcao: 'Patrocinador Geral', ativo: true });
      const { portal, gravacoes } = capturar(d);
      await portal.submeterRascunho(p.codigo, 'ativar');
      const emails = gravacoes.find(g => g.metodo === 'enviarEmail')?.args[2] as string;
      assert.ok(emails);
      assert.deepEqual(emails.split(', ').sort(), (tipo === 'Servidores' ? ['geral@exemplo.com', 'gerente@exemplo.com'] : ['geral@exemplo.com', 'gerente@exemplo.com', 'vm@exemplo.com']).sort());
    }
  } finally { config.emailAoCriarProjeto = anterior; }
});


test('criação direta: projeto ativo nasce em Iniciação, quatro gates pendentes e planejamento bloqueado', async () => {
  const p = completo(), d = cenario(p), { portal, gravacoes } = capturar(d);
  const form = { ...formVazio(), codigo: 'NOVO-01', nome: p.nome, cliente: p.cliente, tipo: p.tipo, gerente: p.gerente,
    inicio: p.inicio, termino: p.terminoPrevisto, objetivo: p.objetivo, modeloFaturamento: p.modeloFaturamento!, equipe: p.equipe, atividades: [atividadeTeste()] };
  const novo = montarProjeto(form, 'Ativo', d.tecnicos);
  assert.equal(novo.projeto.fase, 'Iniciação');
  assert.deepEqual(novo.projeto.fases.map(g => [g.gate, g.situacao]), ['G1', 'G2', 'G3', 'G4'].map(g => [g, 'Pendente']));
  assert.match(bloqueioFaseAtividade(novo.projeto, 'Planejamento'), /G1/);
  assert.equal(bloqueioFaseAtividade(novo.projeto, 'Iniciação'), '');
  await assert.rejects(() => portal.criarProjeto({ ...novo, projeto: { ...novo.projeto, fase: 'Planejamento' } }), /deve começar em Iniciação/);
  await assert.rejects(() => portal.criarProjeto({ ...novo, projeto: { ...novo.projeto, fases: novo.projeto.fases.map(g => ({ ...g, situacao: 'Aprovado' })) } }), /gates pendentes/);
  assert.deepEqual(gravacoes, []);
  await portal.criarProjeto(novo);
  assert.deepEqual(gravacoes.find(g => g.metodo === 'criarProjeto')?.args[0], novo);
  const email = emailProjetoCriadoPeloPmo(novo, 'PMO');
  assert.match(email.assunto, /Novo projeto/);
  assert.match(email.html, /Iniciação/);
  assert.match(email.html, /G1 pendente/);
});

test('ativar rascunho: limpa decisões antigas sem aprovar o G1', async () => {
  const p = completo();
  p.fases[0] = { ...p.fases[0], situacao: 'Aprovado', aprovadoPor: 'Antigo', dataAprovacao: hoje, parecer: 'Antigo' };
  p.fases.push(...gatesFaltantes(p));
  const { portal, gravacoes } = capturar(cenario(p));
  await portal.submeterRascunho(p.codigo, 'ativar');
  const gate = gravacoes.find(g => g.metodo === 'salvarGate')?.args[2];
  assert.deepEqual(gate, { situacao: 'Pendente', aprovadoPor: '', dataAprovacao: '', parecer: '', info: 'Aprovação do termo de abertura pelo PMO.' });
});

test('G1 manual: projeto ativo avança para Planejamento apenas na aprovação', async () => {
  const p = { ...completo(), situacaoCadastro: 'Ativo' as const };
  p.fases.push(...gatesFaltantes(p));
  const { portal, gravacoes } = capturar(cenario(p));
  await portal.decidirGate(p.codigo, 'G1', { aprovar: true, parecer: 'Termo aprovado' });
  const gate = gravacoes.find(g => g.metodo === 'salvarGate')?.args[2] as Partial<Projeto['fases'][number]>;
  const campos = gravacoes.find(g => g.metodo === 'salvarProjeto')?.args[1] as Partial<Projeto>;
  assert.equal(gate.situacao, 'Aprovado');
  assert.deepEqual(campos, { fase: 'Planejamento' });
  const atualizado = { ...p, ...campos, fases: p.fases.map(g => g.gate === 'G1' ? { ...g, ...gate } : g) };
  assert.equal(bloqueioFaseAtividade(atualizado, 'Planejamento'), '');
  assert.match(bloqueioFaseAtividade(atualizado, 'Execução'), /G2/);
  const email = emailGateAprovado(p, p.fases[0], { por: 'PMO', em: hoje, parecer: '', proximaFase: 'Planejamento' });
  assert.match(email.assunto, /G1 aprovado/);
  assert.match(email.html, /avançou para a fase/);
});

test('histórico importado: criação e ativação já em Execução, sem atribuir aprovação formal', async () => {
  const p = completo(), d = cenario(p);
  const atividades = [
    atividadeTeste({ codigo: '1.0', fase: 'Iniciação', status: 'Concluído', percentual: 100 }),
    atividadeTeste({ codigo: '2.0', fase: 'Planejamento', status: 'Concluído', percentual: 100 }),
    atividadeTeste({ codigo: '3.0', status: 'Em andamento', percentual: 0 }),
    atividadeTeste({ codigo: '4.0', fase: 'Monitoramento' }),
  ];
  const form = { ...formVazio(), codigo: 'NOVO-02', nome: p.nome, cliente: p.cliente, tipo: p.tipo, gerente: p.gerente,
    inicio: p.inicio, termino: p.terminoPrevisto, objetivo: p.objetivo, modeloFaturamento: p.modeloFaturamento!, equipe: p.equipe, atividades };
  const novo = montarProjeto(form, 'Ativo', d.tecnicos);
  assert.equal(novo.projeto.fase, 'Execução');
  assert.deepEqual(novo.projeto.fases.map(g => g.situacao), ['Aprovado', 'Aprovado', 'Pendente', 'Pendente']);
  assert.equal(bloqueioFaseAtividade(novo.projeto, 'Execução', novo.atividades), '');
  assert.match(bloqueioFaseAtividade(novo.projeto, 'Monitoramento', novo.atividades), /G3/);
  const direto = capturar(d);
  await direto.portal.criarProjeto(novo);
  assert.deepEqual(direto.gravacoes.find(g => g.metodo === 'criarProjeto')?.args[0], novo);
  assert.match(emailProjetoCriadoPeloPmo(novo, 'PMO').html, /Execução.*regularizados/);
  const rascunho = montarProjeto({ ...form, codigo: p.codigo }, 'Rascunho', d.tecnicos);
  const ativacao = capturar({ ...d, projetos: [rascunho.projeto], atividades: { [p.codigo]: rascunho.atividades } });
  await ativacao.portal.submeterRascunho(p.codigo, 'ativar');
  assert.deepEqual(ativacao.gravacoes.find(g => g.metodo === 'salvarProjeto')?.args[1], { situacaoCadastro: 'Ativo', fase: 'Execução' });
  const gates = ativacao.gravacoes.filter(g => g.metodo === 'salvarGate').map(g => g.args[2] as Partial<Projeto['fases'][number]>);
  assert.equal(gates.length, 2);
  assert.ok(gates.every(g => g.situacao === 'Aprovado' && !g.aprovadoPor && !g.dataAprovacao && g.info?.includes('Não representa aprovação formal')));
});


test('cadastros separados: ativação envia e-mail ao GP atual e aos patrocinadores oficiais, sem usar registros antigos', async () => {
  const { config } = require('../../src/config/config') as typeof import('../../src/config/config');
  const anterior = config.emailAoCriarProjeto;
  config.emailAoCriarProjeto = true;
  try {
    const p = { ...completo(), tipo: 'VMware' }, d = cenario(p);
    d.pmos = [{ nome: p.gerente, email: 'novo@exemplo.com', funcao: 'PMO', ativo: true }];
    d.patrocinadores = [{ nome: 'Oficial', email: 'oficial@exemplo.com', funcao: 'Patrocinador VMware', ativo: true }, { nome: 'Inativo', email: 'inativo@exemplo.com', funcao: 'Patrocinador Geral', ativo: false }];
    d.tecnicos.push({ nome: 'Antigo', email: 'antigo@exemplo.com', funcao: 'Patrocinador Geral', ativo: true });
    const { portal, gravacoes } = capturar(d);
    await portal.submeterRascunho(p.codigo, 'ativar');
    const emails = gravacoes.find(g => g.metodo === 'enviarEmail')?.args[2] as string;
    assert.deepEqual(emails.split(', ').sort(), ['novo@exemplo.com','oficial@exemplo.com']);
  } finally { config.emailAoCriarProjeto = anterior; }
});
