import test from 'node:test';
import assert from 'node:assert/strict';
import { papelDaFuncao, nomePapel, ehTecnicoImplementacao, ehTecnicoNovaArea, pode } from '../../src/lib/permissoes';

test('App Roles técnicos do Entra são mapeados sem confundir Client com Cliente', () => {
  assert.equal(papelDaFuncao('Tecnico-VMware'), 'Técnico');
  assert.equal(nomePapel('Técnico'), 'Técnico VMware');
  assert.equal(papelDaFuncao('Tecnico-VMware-Servidor'), 'Técnico VMware/Servidor');
  assert.equal(papelDaFuncao('Tecnico-VMware-Servidores'), 'Técnico VMware/Servidor');
  assert.equal(papelDaFuncao('Tecnico-Storage'), 'Técnico Storage');
  assert.equal(papelDaFuncao('Tecnico-Client'), 'Técnico Client');
  assert.equal(papelDaFuncao('Cliente'), 'Cliente');
  assert.equal(papelDaFuncao('Tecnico'), 'Técnico');
  assert.equal(papelDaFuncao('Tecnico-Desconhecido'), null);
});
test('somente VMware e combinado herdam operações de implementação', () => {
  for (const p of ['Técnico', 'Técnico VMware/Servidor'] as const) {
    assert.ok(ehTecnicoImplementacao(p)); assert.ok(pode(p,'atualizarAtividade'));
    assert.equal(pode(p,'criarProjeto'),false);
  }
  for (const p of ['Técnico Storage','Técnico Client'] as const) {
    assert.ok(ehTecnicoNovaArea(p)); assert.ok(!ehTecnicoImplementacao(p));
    assert.equal(pode(p,'atualizarAtividade'),false); assert.equal(pode(p,'enviarDocumento'),false);
  }
});
