import test from 'node:test';
import assert from 'node:assert/strict';
import { areaDoPapel, tecnicoDaArea, fabricanteDaArea, avisoDaArea, listaProjetosArea } from '../../src/lib/areasTecnicas';
import { expandirPapeis, papelDaFuncao, ehTecnicoImplementacao, ehTecnicoNovaArea } from '../../src/lib/permissoes';
import { linkProjetoStorage, linkCarteiraStorage } from '../../src/lib/equipeStorage';

test('perfil combinado mantém VMware e ganha Servidores sem conceder outras áreas', () => {
  assert.deepEqual(expandirPapeis(['Técnico VMware/Servidor']), ['Técnico VMware/Servidor', 'Técnico Servidores']);
  assert.deepEqual(expandirPapeis(['Técnico']), ['Técnico']);
  assert.equal(papelDaFuncao('Tecnico-Servidor'), 'Técnico Servidores');
  assert.equal(ehTecnicoImplementacao('Técnico VMware/Servidor'), true);
  assert.equal(ehTecnicoImplementacao('Técnico Servidores'), false);
  assert.equal(ehTecnicoNovaArea('Técnico Servidores'), true);
  assert.equal(areaDoPapel('Cliente'), undefined);
});
test('funções e fabricantes não atravessam BUs', () => {
  for (const f of ['Servidor', 'Servidores', 'Servidor/VMware', 'Servidores / VMware']) assert.equal(tecnicoDaArea('Servidores', f), true);
  for (const f of ['Storage','Client','VMware']) assert.equal(tecnicoDaArea('Servidores', f), false);
  assert.equal(tecnicoDaArea('Client', 'Cliente'), false);
  assert.equal(fabricanteDaArea('Client', ['Storage','Client']), true);
  assert.equal(fabricanteDaArea('Servidores', ['Storage','Servidores']), true);
  assert.equal(fabricanteDaArea('Storage', ['Client']), false);
});
test('links e avisos usam a BU e não confundem IDs iguais', () => {
  for (const area of ['Client','Servidores','Storage'] as const) {
    const link = linkProjetoStorage('7', area);
    assert.equal(link, `/${area.toLowerCase()}/projetos?projeto=7`);
    assert.equal(avisoDaArea(area, { link }), true);
    assert.equal(avisoDaArea(area, { link: '/projeto/VMW-1' }), false);
    assert.match(linkCarteiraStorage({id:'2',nome:'Ana'},area), /tecnico=2/);
    assert.equal(listaProjetosArea(area), `Portal Projetos ${area}`);
  }
  assert.equal(avisoDaArea('Client', {link:'/storage/projetos?projeto=7'}), false);
});
