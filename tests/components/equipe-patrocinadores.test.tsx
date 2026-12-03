import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { dadosTeste } from '../helpers/fixtures';
import type { MembroEquipe } from '../../src/types/models';
const modPortal = require.resolve('../../src/state/PortalContext');
require.cache[modPortal] = { id: modPortal, filename: modPortal, loaded: true, exports: { usePortal: () => ({ dados: dadosTeste(), pessoasApp: [] }) } } as NodeModule;
const { EditorEquipe } = require('../../src/components/novo/EditorEquipe') as typeof import('../../src/components/novo/EditorEquipe');
const membro = (funcao: string): MembroEquipe => ({ nome: 'Pessoa Exemplo', funcao, empresa: 'Systech', email: 'pessoa@exemplo.com' });
const render = (tipo: string, funcao: string) => renderToStaticMarkup(<EditorEquipe equipe={[membro(funcao)]} gerente="" arquiteto="" tipoProjeto={tipo} aoMudar={() => {}} />);
for (const tipo of ['VMware', 'Omnissa', 'Servidores']) {
  test(`equipe ${tipo}: funções de patrocínio não estão disponíveis para inclusão`, () => {
    const html = render(tipo, 'Preposto');
    assert.doesNotMatch(html, /Patrocinador Geral|Patrocinador VMware/);
    assert.match(html, /Preposto/);
    assert.match(html, /Parceiro/);
  });
}
test('equipe antiga: patrocinador preservado como função anterior, sem opção selecionável de patrocínio', () => {
  for (const funcao of ['Patrocinador Geral', 'Patrocinador VMware']) {
    const html = render('VMware', funcao);
    assert.match(html, /<option[^>]*disabled[^>]*>Função anterior: Patrocinador/);
    assert.doesNotMatch(html, /<option[^>]*value="Patrocinador/);
    assert.match(html, /Pessoa Exemplo/);
  }
});
