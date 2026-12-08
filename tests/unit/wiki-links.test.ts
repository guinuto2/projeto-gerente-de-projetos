import test from 'node:test';
import assert from 'node:assert/strict';
import { FABRICANTES, fabricantesWikiArea, juntarDocumentos, juntarLinksWiki, linksWiki, salvarComoRegistroLinkWiki, urlLinkWiki, validarLinkWiki, type LinkWiki } from '../../src/lib/wiki';

const link: LinkWiki = { id: 'wiki-link:teste', fabricante: 'fabricante-1', titulo: ' Portal técnico ', url: 'https://example.com/suporte?a=1#docs', descricao: ' Referência da equipe ' };

test('link salvo mantém nome, URL e descrição, sem aparecer como documento', () => {
  const registro = salvarComoRegistroLinkWiki(link);
  const doc = { id: 'doc-teste', titulo: 'Documento da equipe', descricao: '', secoes: [] };
  assert.deepEqual(linksWiki([doc, registro]), [{ ...link, titulo: 'Portal técnico', descricao: 'Referência da equipe', grupo: 'Links cadastrados' }]);
  const documentos = juntarDocumentos([doc, registro]);
  assert.ok(documentos.some(d => d.id === doc.id));
  assert.ok(!documentos.some(d => d.id === link.id));
});

test('URLs inseguras ou inválidas não são gravadas nem renderizadas', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'ftp://example.com', '//example.com', 'example.com', 'https://', 'https://user:pass@example.com', 'https://example.com/a b', 'https://example.com\\x']) {
    assert.equal(urlLinkWiki(url), null, url);
    assert.throws(() => salvarComoRegistroLinkWiki({ ...link, url }), /URL válida/);
  }
  assert.equal(urlLinkWiki(' https://example.com '), 'https://example.com/');
  assert.equal(urlLinkWiki('http://example.com'), 'http://example.com/');
  assert.ok(validarLinkWiki({ ...link, titulo: ' ' }));
  assert.ok(validarLinkWiki({ ...link, fabricante: '' }));
  assert.ok(validarLinkWiki({ ...link, titulo: 'x'.repeat(251) }));
  const invalido = salvarComoRegistroLinkWiki(link);
  invalido.secoes[1].itens = ['javascript:alert(1)'];
  assert.deepEqual(linksWiki([invalido, { ...invalido, secoes: [] }]), []);
});

test('links pertencem ao fabricante escolhido, preservam o catálogo e permitem excluir somente registros adicionados', () => {
  const base = fabricantesWikiArea('Storage', [{ id: '1', nome: 'Dell' }, { id: '2', nome: 'NetApp' }]);
  const n = base[0].sites.length;
  const registro = salvarComoRegistroLinkWiki(link);
  const catalogo = juntarLinksWiki(base, linksWiki([registro]));
  assert.equal(catalogo[0].sites.length, n + 1);
  assert.equal(catalogo[0].sites.at(-1)?.id, link.id);
  assert.deepEqual(catalogo[1], base[1]);
  assert.equal(base[0].sites.length, n);
  assert.deepEqual(juntarLinksWiki(base, linksWiki([salvarComoRegistroLinkWiki(link, true)])), base);
  assert.throws(() => salvarComoRegistroLinkWiki({ ...link, id: 'doc-teste' }), /Identificador/);
  assert.deepEqual(juntarLinksWiki(FABRICANTES, linksWiki([registro])), FABRICANTES);
});
