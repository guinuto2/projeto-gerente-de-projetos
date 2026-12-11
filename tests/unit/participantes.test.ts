import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { lerParticipantes, nomeParticipante, nomesParticipantes, normalizarParticipantes } from '../../src/lib/participantes';
import { CAMPOS_RETRATO } from '../../src/lib/historico';
import type { MembroEquipe } from '../../src/types/models';

const equipe = [
  { nome: 'Ana Souza', funcao: 'Técnico', empresa: 'Systech', email: 'Ana@systech.com.br' },
  { nome: 'Bruno Lima', funcao: 'Arquiteto', empresa: 'Systech', email: 'bruno@systech.com.br' },
] as MembroEquipe[];

test('lê a coluna Participantes (uma pessoa por linha, também ";" e ",")', () => {
  assert.deepEqual(lerParticipantes('ana@systech.com.br\r\nCarlos (cliente);  bruno@SYSTECH.com.br ,'), ['ana@systech.com.br', 'Carlos (cliente)', 'bruno@systech.com.br']);
  assert.deepEqual(lerParticipantes(''), []);
  assert.deepEqual(lerParticipantes(null), []);
});

test('sem repetidos, sem vazios e sem o próprio responsável', () => {
  assert.deepEqual(normalizarParticipantes(['ANA@systech.com.br', 'ana@systech.com.br', ' ', 'Carlos  do cliente', 'carlos do cliente'], ''), ['ana@systech.com.br', 'Carlos do cliente']);
  assert.deepEqual(normalizarParticipantes(['bruno@systech.com.br', 'ana@systech.com.br'], 'Bruno@systech.com.br'), ['ana@systech.com.br']);
});

test('mostra o nome de quem é da equipe e o texto de quem não é', () => {
  assert.equal(nomeParticipante('ana@systech.com.br', equipe), 'Ana Souza');
  assert.equal(nomeParticipante('fulano@cliente.gov.br', equipe), 'fulano@cliente.gov.br');
  assert.deepEqual(nomesParticipantes({ participantes: ['bruno@systech.com.br', 'Carlos (cliente)'] }, equipe), ['Bruno Lima', 'Carlos (cliente)']);
  assert.deepEqual(nomesParticipantes({}, equipe), []);
});

test('participantes gravados no SharePoint, no histórico e nas telas da atividade', () => {
  const sp = readFileSync('src/services/FonteSharePoint.ts', 'utf8');
  assert.match(sp, /participantes: 'Participantes'/);
  assert.match(sp, /participantes: f\.Participantes \? lerParticipantes\(f\.Participantes\)/);
  assert.ok(CAMPOS_RETRATO.some(([k]) => k === 'participantes'));
  assert.match(readFileSync('src/components/projeto/editores/EditarAtividade.tsx', 'utf8'), /<SeletorParticipantes equipe=\{projeto\.equipe\}/);
  assert.match(readFileSync('src/pages/AtualizacaoPage.tsx', 'utf8'), /participantes: normalizarParticipantes\(f\.participantes/);
  assert.match(readFileSync('src/components/projeto/editores/VisaoAtividade.tsx', 'utf8'), /linha\('Participantes'/);
});

test('provisionamento cria a coluna Participantes em Portal Atividades', t => {
  if (!existsSync('provisionamento/provisionar-portal.ps1')) { t.skip('script de provisionamento fora da cópia'); return; }
  assert.match(readFileSync('provisionamento/provisionar-portal.ps1', 'utf8'), /Campo \$L 'Participantes' 'Participantes' 'Note'/);
});
