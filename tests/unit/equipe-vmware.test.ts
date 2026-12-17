import test from 'node:test';
import assert from 'node:assert/strict';
import { equipeVmware, filtrarEquipeVmware } from '../../src/lib/equipeVmware';
import { herdarResponsavel } from '../../src/lib/responsavel';
import { atividadeTeste, projetoTeste } from '../helpers/fixtures';

const ana = { nome: 'Ana Sá', email: 'ana@example.org', funcao: 'VMware', ativo: true };
const rui = { ...ana, nome: 'Rui', email: 'rui@example.org', funcao: 'Servidor/VMware' };
const livre = { ...ana, nome: 'Bia', email: 'bia@example.org' };
const equipe = [ana, rui].map(t => ({ ...t, empresa: 'Systech' }));
const projeto = projetoTeste({ codigo: 'VM-LAB', nome: 'Migração', tipo: 'VMware', equipe });
const hoje = '2026-05-20';

test('a agenda conta apenas tarefas abertas do técnico, sem duplicar a principal nem incluir as não lançadas', () => {
  const tarefas = herdarResponsavel([
    atividadeTeste({ codigo: '1', responsavel: ' ANA@EXAMPLE.ORG ' }),
    atividadeTeste({ codigo: '1.1', pai: '1', termino: hoje }),
    atividadeTeste({ codigo: '1.2', pai: '1', termino: '2026-05-19' }),
    atividadeTeste({ codigo: '1.3', pai: '1', status: 'Concluído' }),
    atividadeTeste({ codigo: '1.4', pai: '1', status: 'Cancelado' }),
    atividadeTeste({ codigo: '1.5', pai: '1', lancada: false }),
    atividadeTeste({ codigo: '1.6', pai: '1', responsavel: rui.email }),
    atividadeTeste({ codigo: '2', responsavel: ana.email, termino: '' }),
  ]);
  const segundo = { ...projeto, codigo: 'VM-2' };
  const [membro] = equipeVmware([ana], [projeto, segundo], {
    'VM-LAB': tarefas,
    'VM-2': [atividadeTeste({ codigo: '3', responsavel: ana.email, termino: '2026-05-15' })],
  }, hoje);
  assert.equal(membro.projetos.length, 2);
  assert.equal(membro.atrasadas, 2);
  assert.deepEqual(membro.agenda.map(t => t.atividade.codigo), ['3', '1.2', '1.1', '2']);
});

test('filtros de equipe combinam nome, código ou título do projeto com a situação e preservam a carga', () => {
  const lista = equipeVmware([ana, rui, livre], [projeto, { ...projeto, codigo: 'VM-2', equipe: [equipe[0]] }],
    { 'VM-LAB': [atividadeTeste({ responsavel: ana.email })] }, hoje);
  const nomes = (busca: string, situacao = '') => filtrarEquipeVmware(lista, busca, situacao).map(m => m.nome);
  assert.deepEqual(nomes(' ANA sa '), [ana.nome]);
  assert.deepEqual(nomes('vm-lab', 'atraso'), [ana.nome]);
  assert.deepEqual(nomes('migracao', 'em-projeto'), [ana.nome, rui.nome]);
  assert.deepEqual(nomes('', 'disponivel'), [livre.nome]);
  assert.deepEqual(nomes('vm-2', 'disponivel'), []);
  assert.equal(filtrarEquipeVmware(lista, 'vm-lab', 'atraso')[0].projetos.length, 2);
});
