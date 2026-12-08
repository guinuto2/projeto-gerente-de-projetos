import test from 'node:test';
import assert from 'node:assert/strict';
import { gerentesDeProjeto, gerentesDoCadastro, pessoasDoCadastro, tecnicosDoCadastro } from '../../src/lib/pessoas';
import { emailsPmo, emailsPatrocinio, emailsEquipeCadastro } from '../../src/lib/destinatariosAdministrativos';
import { formVazio, montarEquipe, validar } from '../../src/components/novo/formulario';
import { dadosTeste, projetoTeste } from '../helpers/fixtures';
import type { Tecnico } from '../../src/types/models';
const pessoa = (nome: string, email: string, funcao: string, ativo = true): Tecnico => ({ nome, email, funcao, ativo });
const d = {
  tecnicos: [pessoa('Gerente Exemplo', 'antigo@exemplo.com', 'Gerente'), pessoa('Pat antigo', 'antigopat@exemplo.com', 'Patrocinador Geral'), pessoa('Técnico', 'tec@exemplo.com', 'Técnico')],
  pmos: [pessoa('Gerente Exemplo', 'novo@exemplo.com', 'PMO'), pessoa('Outro PMO', 'outro@exemplo.com', ''), pessoa('Inativo', 'off@exemplo.com', 'PMO', false)],
  patrocinadores: [pessoa('VMware', 'vm@exemplo.com', 'Patrocinador VMware'), pessoa('Geral', 'geral@exemplo.com', 'Patrocinador Geral'), pessoa('Ambos', 'ambos@exemplo.com', 'Patrocinador VMware;Patrocinador Geral'), pessoa('Inativo', 'offpat@exemplo.com', 'Patrocinador Geral', false)]
};
const p = projetoTeste({ tipo: 'VMware', equipe: [
  { nome: 'Gerente Exemplo', email: 'antigo@exemplo.com', funcao: 'Gerente de projeto', empresa: 'Systech' },
  { nome: 'Pat antigo', email: 'antigopat@exemplo.com', funcao: 'Patrocinador Geral', empresa: 'Systech' },
  { nome: 'Inativo', email: 'offpat@exemplo.com', funcao: 'Patrocinador Geral', empresa: 'Systech' },
  { nome: 'Técnico', email: 'tec@exemplo.com', funcao: 'Técnico', empresa: 'Systech' }
] });
test('selects e conferência usam PMO separado; cadastro técnico não concede perfil administrativo', () => {
  assert.deepEqual(gerentesDoCadastro(d).map(t => t.email), ['novo@exemplo.com','outro@exemplo.com']);
  assert.ok(!tecnicosDoCadastro(d).some(t => t.email === 'antigopat@exemplo.com'));
  assert.ok(!pessoasDoCadastro(d).some(t => t.email === 'antigo@exemplo.com' && t.papeis.includes('PMO')));
  assert.deepEqual(pessoasDoCadastro(d).find(t => t.email === 'novo@exemplo.com')?.papeis, ['PMO']);
  assert.deepEqual(gerentesDoCadastro({...d, pmos: []}), []);
  assert.match(validar({...formVazio(), gerente:'Inativo'}, {...dadosTeste(), ...d}, '').join('; '), /Portal Gerentes/);
});
test('gerente recebe pelo endereço atual e PMOs ativos recebem avisos gerais; equipe não reintroduz endereço legado', () => {
  assert.deepEqual(emailsPmo(d,p), ['novo@exemplo.com']);
  assert.deepEqual(emailsPmo(d), ['novo@exemplo.com','outro@exemplo.com']);
  assert.deepEqual(emailsPmo({...d,pmos:[]},p,'fixo@exemplo.com'), []);
  assert.deepEqual(emailsEquipeCadastro(d,p), ['tec@exemplo.com']);
  assert.equal(montarEquipe({...formVazio(), gerente: p.gerente, equipe: p.equipe}, d.tecnicos,false,d.pmos)[0].email,'novo@exemplo.com');
});
test('patrocínio usa somente cadastros ativos e compatíveis com o tipo do projeto', () => {
  assert.deepEqual(emailsPatrocinio(d,p).sort(), ['ambos@exemplo.com','geral@exemplo.com','vm@exemplo.com']);
  assert.deepEqual(emailsPatrocinio(d,{...p,tipo:'Omnissa'}).sort(), ['ambos@exemplo.com','geral@exemplo.com','vm@exemplo.com']);
  assert.deepEqual(emailsPatrocinio(d,{...p,tipo:'Storage'}).sort(), ['ambos@exemplo.com','geral@exemplo.com']);
  assert.deepEqual(emailsPatrocinio({...d,patrocinadores:[]},p), []);
});

test('as cinco novas funções técnicas continuam elegíveis nos cadastros sem conceder papéis administrativos', () => {
  const funcoes = ['VMware', 'Servidor', 'Client', 'Storage', 'Servidor/VMware'];
  const tecnicos = funcoes.map((f, i) => pessoa(f, `tec${i}@exemplo.com`, f));
  const dados = { ...d, tecnicos: [...tecnicos, pessoa('Patrocinador legado', 'legado@exemplo.com', 'Patrocinador VMware')] };
  assert.deepEqual(tecnicosDoCadastro(dados), tecnicos);
  const papeis = [['Técnico'], ['Técnico Servidores'], ['Técnico Client'], ['Técnico Storage'], ['Técnico VMware/Servidor']];
  for (const [i,t] of tecnicos.entries()) assert.deepEqual(pessoasDoCadastro(dados).find(p => p.email === t.email)?.papeis, papeis[i]);
});


test('Portal Gerentes é a fonte de GP sem alterar PMO nem conceder perfil', () => {
  const gerentes = [pessoa('Gerente Exemplo', 'gp@exemplo.com', 'Gerente'), pessoa('Inativo', 'off@exemplo.com', '', false), pessoa('Sem email', '', '')];
  const dados = {...dadosTeste(), ...d, gerentes};
  assert.deepEqual(gerentesDeProjeto(dados).map(t => t.email), ['gp@exemplo.com']);
  assert.deepEqual(gerentesDeProjeto({...dados, gerentes: []}), []);
  assert.deepEqual(emailsPmo(dados), ['novo@exemplo.com','outro@exemplo.com']);
  assert.deepEqual(emailsPmo(dados,p), ['gp@exemplo.com']);
  assert.ok(!pessoasDoCadastro(dados).some(t => t.email === 'gp@exemplo.com'));
  assert.equal(montarEquipe({...formVazio(), gerente: p.gerente, equipe: p.equipe}, dados.tecnicos,false,dados.pmos,gerentes)[0].email,'gp@exemplo.com');
  assert.match(validar({...formVazio(), gerente:'Outro PMO'}, dados, '').join('; '), /Portal Gerentes/);
  assert.ok(!validar({...formVazio(), gerente:p.gerente}, dados, '').some(e => e.includes('Portal Gerentes')));
});
