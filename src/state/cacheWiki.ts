import { areaDoPapel } from '../lib/areasTecnicas';
import { ehTecnicoImplementacao, type Papel } from '../lib/permissoes';
import { areaWiki, type AreaWiki, type ModeloSalvo } from '../lib/wiki';
import type { FonteDados } from '../services/FonteDados';

export type ChaveWiki = AreaWiki | 'VMware';
export type EstadoWiki = Partial<Record<ChaveWiki, ModeloSalvo[] | null>>;
export function wikiDoPapel(papel: Papel): ChaveWiki | undefined {
  const area = areaDoPapel(papel);
  if (area) return areaWiki(area) || 'VMware';
  return ehTecnicoImplementacao(papel) ? 'VMware' : undefined;
}
export const wikisDosPapeis = (papeis: readonly Papel[]): ChaveWiki[] => [...new Set(papeis.map(wikiDoPapel).filter((k): k is ChaveWiki => !!k))];
const areaDaWiki = (chave: ChaveWiki): AreaWiki | undefined => chave === 'VMware' ? undefined : chave;

/** Cache da sessão autenticada: uma leitura por Wiki, sem consultas ao montar páginas. */
export class CacheWiki {
  private estado: EstadoWiki = {};
  private leituras = new Map<ChaveWiki, Promise<void>>();
  private versoes = new Map<ChaveWiki, number>();
  constructor(private publicar: (estado: EstadoWiki) => void) {}

  private atualizar(chave: ChaveWiki, docs: ModeloSalvo[] | null) {
    this.estado = { ...this.estado, [chave]: docs };
    this.publicar(this.estado);
  }

  carregar(fonte: FonteDados, chave: ChaveWiki): Promise<void> {
    const pendente = this.leituras.get(chave);
    if (pendente) return pendente;
    const versao = this.versoes.get(chave) || 0;
    const leitura = Promise.resolve().then(async () => {
      try {
        const docs = fonte.wikiDocs ? await fonte.wikiDocs(areaDaWiki(chave)) : null;
        // Uma consulta iniciada antes de uma gravação não pode desfazer a edição local.
        if ((this.versoes.get(chave) || 0) !== versao) return;
        if (docs === null && this.estado[chave] != null) return;
        this.atualizar(chave, docs);
      } catch {
        // Uma falha temporária não apaga cores, links nem documentos já carregados.
        if ((this.versoes.get(chave) || 0) === versao && this.estado[chave] === undefined) this.atualizar(chave, null);
      }
    }).finally(() => { this.leituras.delete(chave); });
    this.leituras.set(chave, leitura);
    return leitura;
  }

  async salvar(fonte: FonteDados, chave: ChaveWiki, doc: ModeloSalvo): Promise<void> {
    if (!fonte.salvarWikiDoc || this.estado[chave] == null) throw new Error('A lista da Wiki ainda não está disponível.');
    await fonte.salvarWikiDoc(doc, areaDaWiki(chave));
    this.versoes.set(chave, (this.versoes.get(chave) || 0) + 1);
    this.atualizar(chave, [...(this.estado[chave] || []).filter(d => d.id !== doc.id), doc]);
  }
}
