import type { AreaTecnica } from '../../lib/areasTecnicas';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mensagem } from '../ui/Mensagem';
import { usePortal, useBloqueioSincronizacao } from '../../state/PortalContext';
import { useToast } from '../../state/ToastContext';
import { novoProjetoStorage, STATUS_STORAGE, validarProjetoStorage, type NovoProjetoStorage as Formulario, type OpcaoStorage } from '../../lib/projetosStorage';
import { chaveCliente } from '../../lib/painelStorage';
import './novo-projeto-storage.css';

export function NovoProjetoStorage({ area = 'Storage' }: { area?: AreaTecnica } = {}) {
  const { fonte, hoje, cadastrosStorage: cadastros, erroCadastrosStorage, sincronizando, atualizar } = usePortal();
  const toast = useToast();
  const navegar = useNavigate();
  useBloqueioSincronizacao('novo-projeto-storage', true);
  const [p, setP] = useState(() => novoProjetoStorage(hoje));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const gravando = useRef(false);
  const mudar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) => setP(atual => ({ ...atual, [campo]: valor }));
  const salvar = async () => {
    if (gravando.current || !cadastros || !fonte.criarProjetoStorage) return;
    const erros = validarProjetoStorage(p, cadastros);
    if (erros.length) { setErro(erros.join(' ')); return; }
    gravando.current = true; setSalvando(true); setErro('');
    try {
      const id = await fonte.criarProjetoStorage(p, area);
      toast(`Projeto ${area} criado com sucesso (ID ${id}).`);
      await atualizar(true);
      navegar('/', { replace: true });
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
    finally { gravando.current = false; setSalvando(false); }
  };
  const select = (rotulo: string, campo: 'responsavel' | 'comercial' | 'fabricante', itens: OpcaoStorage[]) => <label className="campo">{rotulo} *
    <select className="ctl" required value={p[campo]} onChange={e => mudar(campo, e.target.value)} disabled={!itens.length}>
      <option value="">{itens.length ? 'Selecione' : 'Nenhum cadastro ativo disponível'}</option>
      {itens.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
    </select>
  </label>;
  const podeCadastrar = !!fonte.criarProjetoStorage && !!cadastros?.tecnicos.length && !!cadastros?.comerciais.length && !!cadastros?.fabricantes.length;
  return <main className="main novoStoragePage">
    <div>
      <div className="migalha"><Link to="/">Central Systech</Link> › BU {area} › Novo projeto</div>
      <h1 className="ptit" style={{ marginTop: 8 }}>Cadastrar projeto de {area}</h1>
    </div>
    <form className="card novoStorage" noValidate onSubmit={e => { e.preventDefault(); void salvar(); }}>
      {erroCadastrosStorage && <Mensagem tipo="erro">{erroCadastrosStorage}{cadastros ? ' Os últimos cadastros carregados continuam disponíveis; os vínculos serão conferidos ao salvar.' : ''}</Mensagem>}
      {!cadastros && !erroCadastrosStorage && <p className="sub">Cadastros de {area} indisponíveis.</p>}
      {(!cadastros || erroCadastrosStorage) && <button type="button" className="btn pq" disabled={sincronizando || salvando} onClick={() => void atualizar(true)}>{sincronizando ? 'Atualizando…' : 'Tentar novamente'}</button>}
      {cadastros && <fieldset disabled={salvando}>
        <section><h3>Identificação</h3><div className="fg2">
          <label className="campo">Cliente *<input className="ctl" maxLength={255} required list="clientesStorage" autoComplete="off" value={p.cliente} onChange={e => mudar('cliente', e.target.value)} />
            <datalist id="clientesStorage">{(cadastros.clientes || []).map(c => <option key={c.id} value={c.nome} />)}</datalist>
            {!!cadastros.clientes?.length && p.cliente.trim() && !cadastros.clientes.some(c => chaveCliente(c.nome) === chaveCliente(p.cliente)) && <span className="sub">Cliente novo: será incluído no cadastro de clientes ao salvar.</span>}
          </label>
          {select('Responsável pré-venda', 'responsavel', cadastros.tecnicos)}
          {select('Comercial', 'comercial', cadastros.comerciais)}
          {select('Fabricante', 'fabricante', cadastros.fabricantes)}
        </div>{(!cadastros.tecnicos.length || !cadastros.comerciais.length || !cadastros.fabricantes.length) && <p className="msg info">Complete os cadastros ativos de {area} no SharePoint antes de criar o projeto.</p>}</section>
        <section><h3>Projeto</h3><div className="fg2">
          <label className="campo storageInteira">Nome do projeto *<input className="ctl" required maxLength={255} value={p.nome} onChange={e => mudar('nome', e.target.value)} /></label>
          <label className="campo storageInteira">Descrição *<textarea className="ctl" required rows={3} value={p.descricao} onChange={e => mudar('descricao', e.target.value)} /></label>
          <label className="campo storageInteira">Solução proposta<textarea className="ctl" rows={3} value={p.solucao} onChange={e => mudar('solucao', e.target.value)} /></label>
        </div></section>
        <section><h3>Situação e prazos</h3><div className="fg2">
          <label className="campo">Status *<select className="ctl" value={p.status} onChange={e => mudar('status', e.target.value as Formulario['status'])}>{STATUS_STORAGE.map(s => <option key={s}>{s}</option>)}</select></label>
          <label className="campo">Data de abertura *<input className="ctl" type="date" required value={p.abertura} onChange={e => mudar('abertura', e.target.value)} /></label>
          <label className="campo">Prazo<input className="ctl" type="date" min={p.abertura} value={p.prazo} onChange={e => mudar('prazo', e.target.value)} /></label>
          <label className="campo">Última atualização<input className="ctl" value="Automática ao salvar" disabled /></label>
          <label className="campo storageInteira">Próximo marco<input className="ctl" maxLength={255} value={p.marco} onChange={e => mudar('marco', e.target.value)} /></label>
          <label className="campo storageInteira">Resultado<textarea className="ctl" rows={2} value={p.resultado} onChange={e => mudar('resultado', e.target.value)} /></label>
        </div></section>
        <section><h3>Acompanhamento</h3><label className="campo">Registro inicial<textarea className="ctl" rows={3} value={p.acompanhamento} onChange={e => mudar('acompanhamento', e.target.value)} /></label></section>
      </fieldset>}
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      <div className="linha novoStorageAcoes">
        <button type="button" className="btn" disabled={salvando} onClick={() => navegar('/')}>Cancelar</button>
        <button type="submit" className="btn pri" disabled={salvando || !podeCadastrar}>{salvando ? 'Salvando…' : 'Cadastrar projeto'}</button>
      </div>
    </form>
  </main>;
}
