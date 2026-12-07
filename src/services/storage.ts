import { fabricanteDaArea, tecnicoDaArea, listaProjetosArea, type AreaTecnica } from '../lib/areasTecnicas';
import type { GraphClient } from './graph';
import { validarProjetoStorage, type CadastrosStorage, type NovoProjetoStorage, type OpcaoStorage } from '../lib/projetosStorage';
import { chaveCliente, type ProjetoStorage } from '../lib/painelStorage';
import { funcaoComEspecialidade } from '../lib/pessoas';
const data = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');
const texto = (v: unknown) => (v === null || v === undefined ? '' : String(v)).trim();

type Campos = Record<string, unknown>;
interface Item { id: string; fields: Campos; lastModifiedDateTime?: string }
const LISTAS = { tecnicos: 'Portal Tecnicos', comerciais: 'Portal Comerciais', fabricantes: 'Portal Fabricantes', projetos: 'Portal Projetos Storage' } as const;
/** Cadastro de clientes (opcional até o provisionamento criar a lista): o projeto guarda o vínculo e o nome. */
const LISTA_CLIENTES = 'Portal Cadastro Clientes';
export { chaveCliente } from '../lib/painelStorage';
function opcoes(itens: Item[], filtro: (f: Campos) => boolean): OpcaoStorage[] {
  // "Ativo" em branco (itens criados antes da coluna) conta como ativo; só false tira da lista
  return itens.filter(i => i.fields.Ativo !== false && filtro(i.fields) && /^\d+$/.test(i.id) && Number(i.id) > 0)
    .map(i => ({ id: i.id, nome: String(i.fields.Title ?? '').trim() })).filter(i => i.nome)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
/** Não depende das listas ou da biblioteca de implementação VMware. */
export class ProjetosStorageSharePoint {
  constructor(private graph: GraphClient, private host: string, private caminho: string, private area: AreaTecnica = 'Storage') {}
  private async descobrir() {
    const site = await this.graph.get<{ id: string }>(`/sites/${this.host}:${this.caminho}`);
    const listas = await this.graph.todos<{ id: string; displayName: string }>(`/sites/${site.id}/lists?$select=id,displayName`);
    const url = (chave: keyof typeof LISTAS) => {
      const nome = chave === 'projetos' ? listaProjetosArea(this.area) : LISTAS[chave];
      const lista = listas.find(l => l.displayName === nome);
      if (!lista) throw new Error(`A lista "${nome}" não foi encontrada. Confira o provisionamento do SharePoint.`);
      return `/sites/${site.id}/lists/${lista.id}/items`;
    };
    const clientes = listas.find(l => l.displayName === LISTA_CLIENTES);
    return { tecnicos: url('tecnicos'), comerciais: url('comerciais'), fabricantes: url('fabricantes'), projetos: url('projetos'),
      clientes: clientes ? `/sites/${site.id}/lists/${clientes.id}/items` : '' };
  }
  private async ler(url: Awaited<ReturnType<ProjetosStorageSharePoint['descobrir']>>): Promise<CadastrosStorage> {
    const itens = (c: string) => this.graph.todos<Item>(`${c}?$expand=fields&$top=500`);
    const [t, c, f, cl] = await Promise.all([itens(url.tecnicos), itens(url.comerciais), itens(url.fabricantes), url.clientes ? itens(url.clientes) : Promise.resolve([])]);
    return this.catalogos(t, c, f, cl);
  }
  private catalogos(t: Item[], c: Item[], f: Item[], cl: Item[]): CadastrosStorage {
    return { clientes: opcoes(cl, () => true), tecnicos: opcoes(t, x => tecnicoDaArea(this.area, funcaoComEspecialidade(Array.isArray(x.Funcao) ? x.Funcao.join(';') : texto(x.Funcao), x.Especialidade))), comerciais: opcoes(c, () => true), fabricantes: opcoes(f, x => fabricanteDaArea(this.area, x.TipoFabricante)) };
  }
  async cadastros(): Promise<CadastrosStorage> { return this.ler(await this.descobrir()); }
  /** Todos os projetos da lista Portal Projetos Storage, com os vínculos traduzidos para nomes (para o painel). */
  async projetos(): Promise<ProjetoStorage[]> { return (await this.carregar()).projetos; }
  async carregar(): Promise<{ cadastros: CadastrosStorage; projetos: ProjetoStorage[] }> {
    const url = await this.descobrir();
    const itens = (c: string) => this.graph.todos<Item>(`${c}?$expand=fields&$top=500`);
    const [t, c, f, p, cl] = await Promise.all([itens(url.tecnicos), itens(url.comerciais), itens(url.fabricantes), itens(url.projetos), url.clientes ? itens(url.clientes) : Promise.resolve([])]);
    // nomes de todos os cadastros (inclusive inativos), para um projeto antigo continuar com o nome certo
    const nomes = (l: Item[]) => new Map(l.map(i => [String(i.id), texto(i.fields.Title)]));
    const [nt, nc, nf, ncl] = [nomes(t), nomes(c), nomes(f), nomes(cl)];
    const nome = (m: Map<string, string>, v: unknown) => (v === null || v === undefined || v === '' ? '' : m.get(String(v)) || '');
    return { cadastros: this.catalogos(t, c, f, cl), projetos: p.map(i => ({
      id: String(i.id),
      nome: texto(i.fields.Title),
      // vínculo com o cadastro de clientes; projetos antigos (sem vínculo) usam o nome digitado
      cliente: nome(ncl, i.fields.ClienteCadastroLookupId) || texto(i.fields.Cliente),
      clienteId: i.fields.ClienteCadastroLookupId ? String(i.fields.ClienteCadastroLookupId) : '',
      responsavel: nome(nt, i.fields.ResponsavelTecnicoLookupId),
      ...(i.fields.ResponsavelTecnicoLookupId ? { responsavelId: String(i.fields.ResponsavelTecnicoLookupId) } : {}),
      comercial: nome(nc, i.fields.ComercialLookupId),
      fabricante: nome(nf, i.fields.FabricanteLookupId),
      status: texto(i.fields.Status) || 'Aberto',
      abertura: data(i.fields.DataAbertura),
      prazo: data(i.fields.Prazo),
      modificado: data(i.fields.Modified) || data(i.lastModifiedDateTime),
      proximoMarco: texto(i.fields.ProximoMarco),
      resultado: texto(i.fields.Resultado),
      edital: data(i.fields.DataEdital),
      descricao: texto(i.fields.Descricao),
      solucao: texto(i.fields.SolucaoProposta),
      acompanhamento: texto(i.fields.Acompanhamento),
    })) };
  }
  async criar(p: NovoProjetoStorage): Promise<string> {
    const url = await this.descobrir();
    // Confere novamente os vínculos para não cadastrar com um profissional/fabricante desativado.
    const erros = validarProjetoStorage(p, await this.ler(url));
    if (erros.length) throw new Error(erros.join(' '));
    const vinculo = url.clientes ? await this.vincularCliente(url.clientes, p.cliente) : null;
    const fields = {
      Title: p.nome.trim(), Cliente: vinculo?.nome ?? p.cliente.trim(), ...(vinculo ? { ClienteCadastroLookupId: Number(vinculo.id) } : {}), ResponsavelTecnicoLookupId: Number(p.responsavel), ComercialLookupId: Number(p.comercial), FabricanteLookupId: Number(p.fabricante),
      Descricao: p.descricao.trim(), SolucaoProposta: p.solucao.trim(), Status: p.status, Resultado: p.resultado.trim(),
      DataAbertura: `${p.abertura}T12:00:00Z`, ...(p.prazo ? { Prazo: `${p.prazo}T12:00:00Z` } : {}), ProximoMarco: p.marco.trim(), Acompanhamento: p.acompanhamento.trim()
    };
    const item = await this.graph.post<{ id: string }>(url.projetos, { fields });
    if (!item.id) throw new Error('Não foi possível confirmar o cadastro. Confira a lista no SharePoint antes de tentar novamente.');
    return item.id;
  }
  /** Acha o cliente pelo nome (sem acento/pontuação) ou cria no cadastro; devolve o ID e o nome oficial. */
  private async vincularCliente(url: string, nome: string): Promise<{ id: string; nome: string }> {
    const alvo = chaveCliente(nome);
    const existentes = await this.graph.todos<Item>(`${url}?$expand=fields&$top=500`);
    const achado = existentes.find(i => chaveCliente(texto(i.fields.Title)) === alvo);
    if (achado) return { id: String(achado.id), nome: texto(achado.fields.Title) };
    const novo = await this.graph.post<{ id: string }>(url, { fields: { Title: nome.trim(), Ativo: true } });
    if (!novo.id) throw new Error('Não foi possível cadastrar o cliente. Confira a lista Portal Cadastro Clientes.');
    return { id: String(novo.id), nome: nome.trim() };
  }
}
