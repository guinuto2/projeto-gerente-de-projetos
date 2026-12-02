import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Chips } from '../../src/components/ui/Chips';

const filtro = (valor: string) => renderToStaticMarkup(createElement(Chips<string>, {
  opcoes: ['Todas', 'Systech', 'TRF1'], valor, aoMudar: () => {}, rotulo: 'Filtrar por equipe',
  formatar: (e: string) => (e === 'Todas' ? 'Todas as equipes' : e),
}));

test('filtros: abas no computador e, no celular, um botão que abre a janela de opções', () => {
  const html = filtro('Todas');
  assert.match(html, /class="chips" role="group" aria-label="Filtrar por equipe"/, 'as abas continuam (computador)');
  assert.match(html, /class="chipsBotao "[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"[^>]*aria-label="Filtrar por equipe: Todas as equipes"/);
  assert.doesNotMatch(html, /chipsJanela/, 'a janela só aparece ao tocar no botão');
});

test('filtros: com uma opção escolhida, o botão mostra a escolha e que há filtro aplicado', () => {
  const html = filtro('Systech');
  assert.match(html, /class="chipsBotao comFiltro"/);
  assert.match(html, /<span class="chipsBotaoTexto">Systech<\/span>/);
});

test('filtros: o CSS troca as abas pelo botão no celular (em pé ou deitado)', () => {
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.chipsBotao \{ display: none; \}/, 'no computador o botão fica escondido');
  // aceita quebras de linha do Windows (\r\n) ou do Linux (\n)
  assert.match(css, /@media \(max-width: 760px\), \(max-height: 560px\) and \(pointer: coarse\) \{\r?\n  \.chips \{ display: none; \}/);
  assert.match(css, /\.chipsJanela \{[^}]*position: fixed;[^}]*bottom: 0;/s, 'janela de baixo para cima');
});

test('abas do projeto: setas fora da lista de abas, contadores como número simples e "direita" fora da faixa que rola', async () => {
  const { Abas } = await import('../../src/components/ui/Abas');
  const html = renderToStaticMarkup(createElement(Abas, {
    abas: [{ id: 'ciclo', rotulo: 'Ciclo de vida', contagem: 23 }, { id: 'riscos', rotulo: 'Riscos', contagem: 16 }],
    ativa: 'riscos', aoMudar: () => {}, direita: createElement('button', { type: 'button' }, 'Exportar cronograma'),
  }));
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="tab"[^>]*aria-selected="true"[^>]*tabindex="0"[^>]*>Riscos/);
  assert.match(html, /aria-label="Ver mais abas"/);
  // a lista de abas só contém abas; o botão Exportar fica fora dela
  const lista = html.slice(html.indexOf('role="tablist"'), html.indexOf('class="abasSeta direita"'));
  assert.doesNotMatch(lista, /Exportar cronograma/);
  assert.match(html, /class="abasDireita"><button type="button">Exportar cronograma/);
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.aba \.cnt \{ background: transparent; border-radius: 0;/);
  assert.match(css, /\.maisEsquerda \.abasSeta\.esquerda, \.maisDireita \.abasSeta\.direita \{ display: flex; \}/);
});

test('barra lateral: botão de abrir e fechar só no computador; fechada fica com 72 px e só os ícones', () => {
  const css = readFileSync('src/styles/tema-mesa-de-controle.css', 'utf8');
  assert.match(css, /\.recolherLateral \{ display: none; \}/, 'no celular o botão não aparece');
  assert.match(css, /html\.lateralRecolhida #root:has\(> \.header\) \{ padding-left: 72px; \}/);
  assert.match(css, /html\.lateralRecolhida \.header \{ width: 72px;/);
  assert.match(css, /html\.lateralRecolhida \.nav \.navTxt/);
  const cabecalho = readFileSync('src/components/layout/Cabecalho.tsx', 'utf8');
  assert.match(cabecalho, /portal-pmo-lateral-recolhida/, 'a escolha fica guardada no navegador');
  assert.match(cabecalho, /aria-label=\{recolhida \? 'Abrir a barra lateral' : 'Fechar a barra lateral'\}/);
});
