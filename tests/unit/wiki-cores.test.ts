import test from 'node:test';
import assert from 'node:assert/strict';
import { FABRICANTES, fabricantesWikiArea, juntarCoresWiki, juntarDocumentos, juntarLinksWiki, linksWiki, normalizarCorWiki, registroInternoWiki, salvarComoRegistroCorWiki, salvarComoRegistroLinkWiki, textoSobreCorWiki } from '../../src/lib/wiki';

test('personaliza apenas o fabricante escolhido e restaura o padrão sem alterar catálogo ou links', () => {
  const base = FABRICANTES;
  const original = base.find(f => f.id === 'dell')!;
  const link = salvarComoRegistroLinkWiki({ id: 'wiki-link:cor-teste', fabricante: 'dell', titulo: 'Suporte', url: 'https://example.com/', descricao: '' });
  const cor = salvarComoRegistroCorWiki('dell', '#abcdef');
  const resultado = juntarCoresWiki(juntarLinksWiki(base, linksWiki([link, cor])), [link, cor]);
  assert.equal(resultado.find(f => f.id === 'dell')?.cor, '#ABCDEF');
  assert.equal(resultado.find(f => f.id === 'dell')?.sites.at(-1)?.id, link.id);
  assert.equal(original.cor, '#0076CE');
  assert.equal(resultado.find(f => f.id === 'lenovo')?.cor, base.find(f => f.id === 'lenovo')?.cor);
  assert.deepEqual(juntarCoresWiki(base, [salvarComoRegistroCorWiki('dell', null)]), base);
  assert.ok(registroInternoWiki(cor));
  assert.ok(!juntarDocumentos([link, cor]).some(d => d.id === cor.id || d.id === link.id));
});

test('valida cores, ignora registros malformados e mantém contraste legível', () => {
  for (const cor of ['red', '#123', 'url(https://example.com)', '#12345678', '#GGGGGG', '']) {
    assert.equal(normalizarCorWiki(cor), null);
    assert.throws(() => salvarComoRegistroCorWiki('dell', cor), /hexadecimal/);
  }
  assert.equal(normalizarCorWiki(' #aBcDeF '), '#ABCDEF');
  assert.equal(textoSobreCorWiki('#FFFFFF'), '#000000');
  assert.equal(textoSobreCorWiki('#000000'), '#FFFFFF');
  const base = fabricantesWikiArea('Storage', [{ id: '1', nome: 'NetApp' }]);
  const registro = salvarComoRegistroCorWiki('fabricante-1', '#123456');
  assert.equal(juntarCoresWiki(base, [registro])[0].cor, '#123456');
  const invalido = { ...registro, secoes: [{ titulo: 'Cor', itens: ['red'] }] };
  assert.deepEqual(juntarCoresWiki(base, [invalido]), base);
  assert.deepEqual(juntarCoresWiki(base, [salvarComoRegistroCorWiki('dell', '#123456')]), base);
});
