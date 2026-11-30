import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  gerarEmailAnalise, itensParaEmail, MODELOS_QUESTIONAMENTO, novaAnaliseEdital, pendenciasEmailAnalise,
  novoItemAnalise, novoQuestionamentoAnalise, referenciaPermitida, registrarEdicaoAnalise, RESULTADOS_ITEM, textoModeloQuestionamento,
  SITUACOES_ANALISE, somenteTecnicoPodeAnalisar, validarAnalise,
  type AnaliseEdital, type ItemAnaliseEdital,
} from '../lib/analiseEditais';
import { usePortal } from '../state/PortalContext';
import { usePapel } from '../state/PapelContext';
import { useToast } from '../state/ToastContext';
import { Mensagem } from '../components/ui/Mensagem';

const formatarData = (valor: string) => {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};
const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function AnaliseEditaisPage() {
  const { papel } = usePapel();
  const { fonte, email, usuario } = usePortal();
  const toast = useToast();
  const [analises, setAnalises] = useState<AnaliseEdital[]>([]);
  const [analise, setAnalise] = useState<AnaliseEdital | null>(null);
  const [origem, setOrigem] = useState<AnaliseEdital | null>(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('Todas');
  const [carregando, setCarregando] = useState(true);
  const [gravando, setGravando] = useState(false);
  const [ausente, setAusente] = useState(false);
  const [erro, setErro] = useState('');
  const [sujo, setSujo] = useState(false);
  const [previaAtiva, setPreviaAtiva] = useState(false);
  const [mostrarPendenciasEmail, setMostrarPendenciasEmail] = useState(false);
  const questionamentos = useMemo(() => analise ? itensParaEmail(analise) : [], [analise]);
  const pendenciasEmail = useMemo(() => analise ? pendenciasEmailAnalise(analise) : [], [analise]);
  // Enquanto a prévia estiver ativa, sempre reflete o rascunho atual, inclusive itens novos ou removidos.
  // Não mantém um texto antigo separado dos dados da análise.
  const previa = useMemo(() => {
    if (!previaAtiva || !analise || pendenciasEmail.length) return null;
    return gerarEmailAnalise(analise);
  }, [analise, pendenciasEmail, previaAtiva]);
  const campoPendente = (id: string) => mostrarPendenciasEmail && pendenciasEmail.some(p => p.campoId === id);
  const irParaCampo = (id: string) => {
    const campo = document.getElementById(id);
    if (campo) {
      campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      campo.focus({ preventScroll: true });
    }
  };

  const recarregar = useCallback(async (selecionarId?: string) => {
    setCarregando(true);
    try {
      const lista = await fonte.analisesEditais();
      setAusente(lista === null);
      const registros = lista || [];
      setAnalises(registros);
      if (selecionarId) {
        const registro = registros.find(a => a.id === selecionarId) || null;
        setAnalise(registro ? structuredClone(registro) : null);
        setOrigem(registro ? structuredClone(registro) : null);
        setSujo(false);
      }
      setErro('');
    } catch (e) { setErro((e as Error).message || 'Não foi possível carregar as análises.'); }
    finally { setCarregando(false); }
  }, [fonte]);

  useEffect(() => { if (somenteTecnicoPodeAnalisar(papel)) void recarregar(); }, [papel, recarregar]);

  const selecionados = useMemo(() => analises.filter(a => {
    const alvo = normalizar([a.orgao, a.edital, a.objeto, a.tecnologia].join(' '));
    return (filtro === 'Todas' || a.situacao === filtro) && alvo.includes(normalizar(busca.trim()));
  }), [analises, busca, filtro]);

  const mudar = (fn: (anterior: AnaliseEdital) => AnaliseEdital) => {
    setAnalise(a => a ? fn(a) : null);
    setSujo(true);
  };
  const alterar = (campo: 'orgao' | 'edital' | 'objeto' | 'tecnologia' | 'situacao', valor: string) => {
    mudar(a => ({ ...a, [campo]: valor }));
  };
  const editarItem = (id: string, campos: Partial<ItemAnaliseEdital>) => {
    mudar(a => ({ ...a, itens: a.itens.map(i => i.id === id ? { ...i, ...campos } : i) }));
  };
  const confirmarSaida = () => !sujo || window.confirm('Há alterações não salvas. Deseja descartá-las?');
  const selecionar = (registro: AnaliseEdital) => {
    if (!confirmarSaida()) return;
    setAnalise(structuredClone(registro));
    setOrigem(structuredClone(registro));
    setSujo(false);
    setPreviaAtiva(false);
    setMostrarPendenciasEmail(false);
    setErro('');
  };
  const iniciar = () => {
    if (!confirmarSaida()) return;
    setAnalise(novaAnaliseEdital());
    setOrigem(null);
    setSujo(true);
    setPreviaAtiva(false);
    setMostrarPendenciasEmail(false);
    setErro('');
  };
  const salvar = async () => {
    if (!analise || gravando) return;
    const falhas = validarAnalise(analise);
    if (falhas.length) { setErro(falhas.join(' ')); return; }
    setGravando(true);
    setErro('');
    try {
      const atualizado = registrarEdicaoAnalise(analise, origem, email || usuario || 'Técnico', new Date().toISOString());
      await fonte.salvarAnaliseEdital(atualizado);
      await recarregar(atualizado.id);
      toast('Análise de edital salva.');
    } catch (e) { setErro((e as Error).message || 'Não foi possível salvar.'); }
    finally { setGravando(false); }
  };
  const gerarPrevia = () => {
    if (!analise) return;
    setMostrarPendenciasEmail(true);
    if (pendenciasEmail.length) {
      setPreviaAtiva(false);
      setErro('');
      return;
    }
    // A prévia deriva sempre da análise atual e acompanha as edições posteriores.
    setPreviaAtiva(true);
    setErro('');
    setMostrarPendenciasEmail(false);
  };
  const copiar = async (conteudo: string) => {
    try { await navigator.clipboard.writeText(conteudo); toast('Texto copiado para a área de transferência.'); }
    catch { setErro('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.'); }
  };

  if (!somenteTecnicoPodeAnalisar(papel)) {
    return <main className="main"><Mensagem tipo="info">A análise de editais é exclusiva do perfil Técnico.</Mensagem></main>;
  }
  return (
    <main className="main editaisPagina">
      <div className="linha editaisTitulo">
        <div>
          <div className="migalha"><Link to="/">Central Systech</Link> › Análise de Editais</div>
          <h1 className="ptit" style={{ marginTop: 8 }}>Análise de Editais</h1>
          <p className="sub">Cadastre os requisitos, padronize questionamentos e reúna tudo em um e-mail para revisão antes do envio.</p>
        </div>
        <div className="linha">
          <Link className="btn pq" to="/wiki">Consultar Wiki técnica</Link>
          <button className="btn pri" type="button" onClick={iniciar} disabled={ausente}>+ Nova análise</button>
        </div>
      </div>
      {ausente && <Mensagem tipo="info">A lista <b>Portal Analises Editais</b> ainda não foi criada no SharePoint. Execute o provisionamento atualizado e recarregue a página.</Mensagem>}
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      <div className="editaisLayout">
        <aside className="card editaisLista">
          <div className="editaisBlocoTopo">
            <div className="linha">
              <h2 className="h3">Histórico de análises</h2>
              <button className="btn pq" type="button" disabled={carregando} onClick={() => {
                if (!confirmarSaida()) return;
                setAnalise(null); setOrigem(null); setSujo(false); setPreviaAtiva(false); setMostrarPendenciasEmail(false);
                void recarregar();
              }}>Atualizar</button>
            </div>
            <p className="sub">Análises salvas e compartilhadas entre os técnicos.</p>
            <label>Buscar edital
              <input type="search" value={busca} placeholder="Órgão, edital ou tecnologia" onChange={e => setBusca(e.target.value)} />
            </label>
            <label>Situação
              <select value={filtro} onChange={e => setFiltro(e.target.value)}>
                <option value="Todas">Todas</option>
                {SITUACOES_ANALISE.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <div className="editaisListaItens">
            {carregando ? <p className="sub">Carregando análises…</p> : selecionados.length === 0 ?
              <p className="sub">Nenhuma análise encontrada.</p> : selecionados.map(a => (
                <button type="button" key={a.id} className={`editaisRegistro ${analise?.id === a.id ? 'selecionado' : ''}`} onClick={() => selecionar(a)}>
                  <strong>{a.edital} · {a.orgao}</strong>
                  <span>{a.tecnologia || 'Tecnologia não informada'}</span>
                  <span className="editaisRegistroMeta"><span>{a.situacao}</span><time>{formatarData(a.atualizadoEm)}</time></span>
                </button>
              ))}
          </div>
        </aside>
        <section className="editaisEditor">
          {!analise ? <div className="card editaisVazio">
            <h2 className="h3">Selecione uma análise ou crie uma nova</h2>
            <p className="sub">Os registros ficam disponíveis no histórico para serem retomados e reutilizados.</p>
          </div> : <>
            <div className="card pad editaisFormulario">
              <div className="linha">
                <div>
                  <h2 className="h3">Dados do edital</h2>
                  <p className="sub">Informações comuns a todos os itens da análise.</p>
                </div>
                <div className="linha">
                  {sujo && <span className="editaisPendente">Alterações não salvas</span>}
                  <button className="btn pri" type="button" disabled={gravando || ausente} onClick={salvar}>{gravando ? 'Salvando…' : 'Salvar análise'}</button>
                </div>
              </div>
              <div className="editaisCampos">
                <label>Órgão / cliente *<input id="editais-orgao" aria-invalid={campoPendente('editais-orgao')} value={analise.orgao} onChange={e => alterar('orgao', e.target.value)} placeholder="Nome do órgão ou cliente" /></label>
                <label>Número do edital *<input id="editais-edital" aria-invalid={campoPendente('editais-edital')} value={analise.edital} onChange={e => alterar('edital', e.target.value)} placeholder="Ex.: PE 116/2026" /></label>
                <label className="editaisCampoLargo">Objeto da contratação <textarea rows={2} value={analise.objeto} onChange={e => alterar('objeto', e.target.value)} placeholder="Resumo do objeto do edital" /></label>
                <label>Fabricante / tecnologia <input value={analise.tecnologia} onChange={e => alterar('tecnologia', e.target.value)} placeholder="Ex.: VMware / Omnissa" /></label>
                <label>Situação
                  <select value={analise.situacao} onChange={e => alterar('situacao', e.target.value)}>
                    {SITUACOES_ANALISE.map(s => <option key={s}>{s}</option>)}
                  </select>
                </label>
              </div>
              <p className="sub">Rascunhos podem ser salvos antes de preencher todos os itens. Antes de mudar a situação para revisão, os dados devem estar completos.</p>
            </div>
            <div className="card pad editaisFormulario">
              <div className="linha">
                <div>
                  <h2 className="h3">Análise dos requisitos</h2>
                  <p className="sub">Os itens classificados como Questionamento serão incluídos no e-mail.</p>
                </div>
                <div className="linha editaisAcoesItens">
                  <button id="editais-adicionar-item" className="btn pq" type="button" onClick={() => mudar(a => ({ ...a, itens: [...a.itens, novoItemAnalise()] }))}>+ Adicionar item</button>
                  <button className="btn pri" type="button" onClick={() => mudar(a => ({ ...a, itens: [...a.itens, novoQuestionamentoAnalise()] }))}>+ Adicionar questionamento</button>
                </div>
              </div>
              {analise.itens.length === 0 && <p className="editaisPista">Adicione os itens do edital para registrar atendimento, dúvidas, justificativas e referências.</p>}
              {analise.itens.map((item, indice) => (
                <div className="editaisItem" key={item.id}>
                  <div className="linha">
                    <h3 className="h3">Item {indice + 1}</h3>
                    <button type="button" className="btn pq" onClick={() => {
                      if (window.confirm('Remover este item da análise?')) mudar(a => ({ ...a, itens: a.itens.filter(i => i.id !== item.id) }));
                    }}>Remover item</button>
                  </div>
                  <div className="editaisCampos">
                    <label>Número do requisito *<input id={`editais-item-${item.id}-numero`} aria-invalid={campoPendente(`editais-item-${item.id}-numero`)} value={item.numero} onChange={e => editarItem(item.id, { numero: e.target.value })} placeholder="Ex.: 7.25.21.1" /></label>
                    <label>Classificação
                      <select id={`editais-item-${item.id}-resultado`} aria-invalid={campoPendente(`editais-item-${item.id}-resultado`)} value={item.resultado} onChange={e => editarItem(item.id, { resultado: e.target.value as ItemAnaliseEdital['resultado'] })}>
                        {RESULTADOS_ITEM.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </label>
                    <label className="editaisCampoLargo">Requisito original *<textarea id={`editais-item-${item.id}-requisito`} aria-invalid={campoPendente(`editais-item-${item.id}-requisito`)} rows={3} value={item.requisito} onChange={e => editarItem(item.id, { requisito: e.target.value })} placeholder="Cole o texto exato do requisito do edital" /></label>
                    <label>Tipo de questionamento
                      <select value={item.modelo} onChange={e => editarItem(item.id, { modelo: e.target.value as ItemAnaliseEdital['modelo'] })}>
                        {MODELOS_QUESTIONAMENTO.map(m => <option key={m}>{m}</option>)}
                      </select>
                    </label>
                    <div className="editaisDica">
                      <button className="btn pq" type="button" onClick={() => {
                        if (item.pergunta.trim() && !window.confirm('Substituir a pergunta atual pela estrutura sugerida?')) return;
                        editarItem(item.id, { pergunta: textoModeloQuestionamento(item.modelo, item.numero) });
                      }}>Usar modelo de redação</button>
                    </div>
                    <label className="editaisCampoLargo">Justificativa / análise técnica<textarea id={`editais-item-${item.id}-justificativa`} aria-invalid={campoPendente(`editais-item-${item.id}-justificativa`)} rows={3} value={item.justificativa} onChange={e => editarItem(item.id, { justificativa: e.target.value })} placeholder="Justifique tecnicamente e cite evidências relevantes" /></label>
                    <label className="editaisCampoLargo">Questionamento ou solicitação<textarea id={`editais-item-${item.id}-pergunta`} aria-invalid={campoPendente(`editais-item-${item.id}-pergunta`)} rows={3} value={item.pergunta} onChange={e => editarItem(item.id, { pergunta: e.target.value })} placeholder="Escreva a pergunta que deseja encaminhar" /></label>
                    <label>Título da documentação de apoio<input value={item.referenciaTitulo} onChange={e => editarItem(item.id, { referenciaTitulo: e.target.value })} placeholder="Ex.: documentação oficial do fabricante" /></label>
                    <label>Link de referência (HTTP/HTTPS)
                      <input id={`editais-item-${item.id}-referenciaUrl`} aria-invalid={campoPendente(`editais-item-${item.id}-referenciaUrl`) || !referenciaPermitida(item.referenciaUrl)} type="url" value={item.referenciaUrl} onChange={e => editarItem(item.id, { referenciaUrl: e.target.value })} placeholder="https://..." />
                      {!referenciaPermitida(item.referenciaUrl) && <span className="editaisAvisoCampo">Link inválido. Utilize HTTP ou HTTPS.</span>}
                    </label>
                  </div>
                  {item.resultado === 'Questionamento' ?
                    <p className="editaisNota" role="status">Incluído no e-mail. Substitua os trechos entre colchetes do modelo e confirme todas as informações antes de gerar.</p> :
                    <div className="editaisNota editaisNotaExcluido">
                      <span>Este item não entra no e-mail porque está classificado como <strong>{item.resultado}</strong>.</span>
                      <button type="button" className="btn pq" onClick={() => editarItem(item.id, { resultado: 'Questionamento' })}>Incluir no e-mail</button>
                    </div>}
                </div>
              ))}
            </div>
            <div className="card pad editaisFormulario">
              <div className="linha">
                <div><h2 className="h3">E-mail padronizado</h2><p className="sub">{questionamentos.length} questionamento(s) selecionado(s) · sem envio automático.</p></div>
                <button className="btn pri" type="button" onClick={gerarPrevia}>{previaAtiva ? 'Atualizar e-mail' : 'Gerar e-mail'}</button>
              </div>
              <div className="editaisItensEmail" aria-live="polite">
                <strong>Itens que entrarão no e-mail</strong>
                {questionamentos.length ?
                  <ul>{questionamentos.map((item, indice) => <li key={item.id}>Q{indice + 1} — Item {item.numero.trim() || '(sem número)'}</li>)}</ul> :
                  <p>Nenhum item selecionado. Use <strong>Adicionar questionamento</strong> ou classifique um requisito como <strong>Questionamento</strong>.</p>}
                {analise.itens.length > questionamentos.length && <p>Os demais itens da análise não serão incluídos no e-mail.</p>}
              </div>
              {previaAtiva && previa && <p className="editaisPreviaAtual" role="status">Prévia sincronizada com os questionamentos atuais. Confira e copie novamente o texto após qualquer alteração.</p>}
              {(mostrarPendenciasEmail || previaAtiva) && pendenciasEmail.length > 0 && (
                <div className="editaisPendencias" role="alert" aria-live="polite">
                  <strong>Não foi possível gerar o e-mail: {pendenciasEmail.length} {pendenciasEmail.length === 1 ? 'informação pendente' : 'informações pendentes'}.</strong>
                  <p>Confira abaixo o que falta preencher. Selecione uma pendência para ir diretamente ao campo.</p>
                  <ul className="editaisPendenciasLista">
                    {pendenciasEmail.map((pendencia, indice) => (
                      <li key={`${pendencia.campoId}-${indice}`}>
                        <span><strong>{pendencia.grupo}:</strong> {pendencia.mensagem}</span>
                        <button type="button" className="btn pq" onClick={() => irParaCampo(pendencia.campoId)} aria-label={`Ir para campo: ${pendencia.grupo} — ${pendencia.mensagem}`}>
                          Ir para campo
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {mostrarPendenciasEmail && !previaAtiva && pendenciasEmail.length === 0 && (
                <p className="editaisPista" role="status">Todos os campos necessários estão preenchidos. Clique novamente em <strong>Gerar e-mail</strong> para visualizar o texto.</p>
              )}
              {previa ? <div className="editaisPrevia">
                <div className="linha"><strong>Assunto</strong><button type="button" className="btn pq" onClick={() => void copiar(previa.assunto)}>Copiar assunto</button></div>
                <input readOnly aria-label="Assunto do e-mail" value={previa.assunto} />
                <div className="linha"><strong>Corpo do e-mail</strong><button type="button" className="btn pq" onClick={() => void copiar(previa.corpo)}>Copiar texto</button></div>
                <textarea readOnly aria-label="Corpo do e-mail" rows={16} value={previa.corpo} />
                <button type="button" className="btn pq" onClick={() => void copiar(`Assunto: ${previa.assunto}\n\n${previa.corpo}`)}>Copiar e-mail completo</button>
              </div> : pendenciasEmail.length === 0 ? <p className="editaisPista">O e-mail será montado com os itens classificados como Questionamento, mantendo a justificativa e as referências informadas pelo técnico.</p> : null}
            </div>
            <div className="card pad editaisFormulario">
              <h2 className="h3">Histórico de alterações</h2>
              {analise.historico.length ? <ol className="editaisHistorico">
                {[...analise.historico].reverse().map((h, i) => <li key={`${h.quando}-${i}`}>
                  <strong>{h.resumo}</strong><span className="sub">{formatarData(h.quando)} · {h.por}</span>
                </li>)}
              </ol> : <p className="sub">O histórico será iniciado quando a análise for salva.</p>}
            </div>
          </>}
        </section>
      </div>
    </main>
  );
}
