import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste } from '../helpers/fixtures';
import { formVazio } from '../../src/components/novo/formulario';
import { tecnicosParaImplementacao } from '../../src/lib/pessoas';
const pessoa = (nome: string, funcao: string, ativo = true) => ({ nome, funcao, ativo, email: `${nome}@example.com` });
const dados = { ...dadosTeste(), tecnicos: [pessoa('VM-A', 'VMware'), pessoa('VM-B', 'Servidor/VMware'), pessoa('SV-A', 'Servidor'), pessoa('CL-A', 'Client'), pessoa('ST-A', 'Storage'), pessoa('VM-OFF', 'VMware', false), pessoa('LEGADO', 'Técnico'), pessoa('PAT-A', 'Patrocinador VMware')], pmos: [pessoa('PMO-A', 'PMO')] };
const modPortal = require.resolve('../../src/state/PortalContext');
require.cache[modPortal] = { id: modPortal, filename: modPortal, loaded: true, exports: { usePortal: () => ({ dados, pessoasApp: [{ nome: 'APP-A', email: 'app@example.com', papeis: ['Técnico'] }, { nome: 'ST-A', email: 'ST-A@example.com', papeis: ['Técnico'] }] }) } } as NodeModule;
const { PassoDadosGerais } = require('../../src/components/novo/PassoDadosGerais') as typeof import('../../src/components/novo/PassoDadosGerais');
const { EditorEquipe } = require('../../src/components/novo/EditorEquipe') as typeof import('../../src/components/novo/EditorEquipe');
const opcoes = (html: string, nome: string) => html.includes(`value="${nome}"`) || html.includes(`>${nome}</option>`);
test('somente funções VMware e Servidor/VMware ativas são elegíveis', () => {
  assert.deepEqual(tecnicosParaImplementacao(dados.tecnicos).map(t => t.nome), ['VM-A', 'VM-B']);
});
for (const tipo of ['VMware', 'Omnissa']) {
  test(`cadastro ${tipo}: tipos de implementação, arquiteto e técnico filtrados; PMO preservado`, () => {
    const gerais = renderToStaticMarkup(<PassoDadosGerais form={{ ...formVazio(), tipo }} mudar={() => {}} />);
    const equipe = renderToStaticMarkup(<EditorEquipe equipe={[{ nome: '', funcao: 'Técnico', empresa: 'Systech', email: '' }]} gerente="" arquiteto="" tipoProjeto={tipo} aoMudar={() => {}} />);
    for (const html of [gerais, equipe]) {
      for (const nome of ['VM-A', 'VM-B']) assert.ok(opcoes(html, nome), nome);
      for (const nome of ['SV-A', 'CL-A', 'ST-A', 'VM-OFF', 'LEGADO', 'PAT-A', 'APP-A']) assert.ok(!opcoes(html, nome), nome);
    }
    assert.ok(opcoes(gerais, 'PMO-A'));
    for (const nome of ['VMware', 'Omnissa']) assert.ok(opcoes(gerais, nome));
    for (const nome of ['Client', 'Storage', 'Servidores', 'Backup', 'Rede']) assert.ok(!opcoes(gerais, nome), nome);
  });
}
test('edição mantém tipo e arquiteto legados visíveis, sem permitir nova seleção', () => {
  const html = renderToStaticMarkup(<PassoDadosGerais edicao form={{ ...formVazio(), tipo: 'Storage', arquiteto: 'ST-A' }} mudar={() => {}} />);
  assert.match(html, /<option[^>]*disabled[^>]*>Storage \(fora da lista\)/);
  assert.match(html, /<option[^>]*disabled[^>]*>ST-A \(fora da lista\)/);
});
