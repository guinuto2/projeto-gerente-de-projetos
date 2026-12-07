import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AlternarPerfilServidor, podeAlternarPerfilServidor } from '../../src/components/layout/AlternarPerfilServidor';
import { expandirPapeis, PAPEIS, type Papel } from '../../src/lib/permissoes';

test('interruptor substitui o select apenas para os dois perfis da função combinada', () => {
  const dupla = expandirPapeis(['Técnico VMware/Servidor']);
  assert.equal(podeAlternarPerfilServidor(dupla), true);
  assert.equal(podeAlternarPerfilServidor([...dupla, 'PMO']), false);
  assert.equal(podeAlternarPerfilServidor(['Técnico']), false);
  assert.equal(podeAlternarPerfilServidor(['Técnico Servidores']), false);
  assert.equal(podeAlternarPerfilServidor(['Técnico Client', 'Técnico Storage']), false);
  assert.equal(podeAlternarPerfilServidor(PAPEIS), false);
});

test('interruptor indica a BU ativa e reutiliza o estilo do modo escuro', () => {
  for (const papel of ['Técnico VMware/Servidor', 'Técnico Servidores'] as const) {
    const servidores = papel === 'Técnico Servidores';
    const html = renderToStaticMarkup(<AlternarPerfilServidor papel={papel} aoTrocar={() => {}} />);
    assert.match(html, new RegExp(`aria-checked="${servidores}"`));
    assert.match(html, /VMware/);
    assert.match(html, /Servidores/);
    assert.equal(html.includes('class="interruptor on"'), servidores);
    assert.doesNotMatch(html, /<select/);
  }
});

test('interruptor solicita a troca nos dois sentidos', () => {
  const trocas: Papel[] = [];
  for (const papel of ['Técnico VMware/Servidor', 'Técnico Servidores'] as const) {
    const botao = AlternarPerfilServidor({ papel, aoTrocar: p => trocas.push(p) });
    botao.props.onClick();
  }
  assert.deepEqual(trocas, ['Técnico Servidores', 'Técnico VMware/Servidor']);
});


test('alternância mantém o menu aberto, navega diretamente e não exibe toast de perfil', () => {
  const cab = readFileSync('src/components/layout/Cabecalho.tsx', 'utf8');
  assert.match(cab, /<AlternarPerfilServidor papel=\{papel\} aoTrocar=\{aoTrocarPapel\}/);
  assert.match(cab, /if \(alternavel && local\.pathname !== '\/'\) navegar\('\/', \{ replace: true \}\)/);
  assert.doesNotMatch(cab, /toast\(`Perfil/);
  const css = readFileSync('src/styles/global.css', 'utf8');
  assert.match(css, /\.perfilBuAlternar \.interruptor\.on i \{[^}]*translateX\(14px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
