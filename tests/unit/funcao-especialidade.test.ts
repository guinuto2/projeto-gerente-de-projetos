import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { funcaoComEspecialidade, tecnicosParaImplementacao } from '../../src/lib/pessoas';

test('Função é a especialidade; a Especialidade antiga só vale para quem ainda não tem uma', () => {
  assert.equal(funcaoComEspecialidade('Storage', 'VMware'), 'Storage');
  assert.equal(funcaoComEspecialidade('Técnico', 'Storage'), 'Storage');
  assert.equal(funcaoComEspecialidade('', 'Servidores/VMware'), 'Servidor/VMware');
  assert.equal(funcaoComEspecialidade('Gerente de projeto', 'Client'), 'Gerente de projeto;Client');
  assert.equal(funcaoComEspecialidade('Técnico', undefined), 'Técnico');
});

test('técnico de Storage não aparece nos projetos de implementação VMware/Servidor', () => {
  const t = (nome: string, funcao: string) => ({ nome, email: `${nome}@x`, funcao, ativo: true });
  assert.deepEqual(tecnicosParaImplementacao([t('a', 'Storage'), t('b', 'VMware'), t('c', 'Servidor/VMware'), t('d', 'Client')]).map(x => x.nome), ['b', 'c']);
});

test('provisionamento tira a Especialidade e as funções administrativas de Portal Tecnicos em todos os modos', t => {
  // o verificador de mutações copia só o front-end
  if (!existsSync('provisionamento/provisionar-portal.ps1')) { t.skip('script de provisionamento fora da cópia'); return; }
  const ps = readFileSync('provisionamento/provisionar-portal.ps1', 'utf8');
  assert.doesNotMatch(ps, /Campo 'Portal Tecnicos' 'Especialidade'/);
  assert.match(ps, /\$FUNCOES_TECNICOS = \[string\[\]\]@\('VMware', 'Servidor', 'Client', 'Storage', 'Servidor\/VMware'\)/);
  const areas = ps.slice(ps.indexOf('function Provisionar-AreasTecnicas'));
  assert.match(areas.slice(0, 600), /Unificar-FuncaoEspecialidade/);
  assert.match(ps, /Remove-PnPField -List \$L -Identity 'Especialidade'/);
  assert.match(ps, /if \(\$FuncaoComoEspecialidade -or \$SomenteFuncoesTecnicos\)/);
});

test('provisionamento cria o cadastro de clientes e vincula os projetos existentes', t => {
  if (!existsSync('provisionamento/provisionar-portal.ps1')) { t.skip('script de provisionamento fora da cópia'); return; }
  const ps = readFileSync('provisionamento/provisionar-portal.ps1', 'utf8');
  assert.match(ps, /Lista \$L 'Lists\/PortalCadastroClientes'/);
  assert.match(ps, /CampoLookupArea \$L 'ClienteCadastro' 'Cliente \(cadastro\)' 'Portal Cadastro Clientes'/);
  // a lista de clientes precisa existir antes da coluna de vínculo nos projetos
  assert.ok(ps.indexOf("Lists/PortalCadastroClientes'") < ps.indexOf("ProjetoArea 'Portal Projetos Storage'"));
  assert.match(ps, /Vincular-ClientesProjetos \$area/);
  assert.match(ps, /-UpdateType SystemUpdate/);
});
