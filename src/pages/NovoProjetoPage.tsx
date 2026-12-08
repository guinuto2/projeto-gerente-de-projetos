import { useEffect, useState } from 'react';
import { sincronizarParceiroNaEquipe } from '../lib/parceiro';
import { Link, useNavigate } from 'react-router-dom';
import type { SituacaoCadastro } from '../types/models';
import { usePortal, useBloqueioSincronizacao } from '../state/PortalContext';
import { useToast } from '../state/ToastContext';
import { usePapel } from '../state/PapelContext';
import { config } from '../config/config';
import { Mensagem } from '../components/ui/Mensagem';
import { faltasParceiro } from '../lib/validacoes';
import { Confirmacao } from '../components/ui/Confirmacao';
import { PassoDadosGerais } from '../components/novo/PassoDadosGerais';
import { PassoEscopo } from '../components/novo/PassoEscopo';
import { datasDoItem, modeloPadrao, type ItemModelo, type ModeloProjeto } from '../lib/modelos';
import { diferencaDiasCorridos, somarDiasCorridos } from '../lib/datas';
import { avisoFaseInicial, type CronogramaImportado } from '../lib/importarCronograma';
import { PassoCronograma } from '../components/novo/PassoCronograma';
import { PassoRiscos } from '../components/novo/PassoRiscos';
import { EditorEquipe } from '../components/novo/EditorEquipe';
import { ConferenciaEquipe, useConferencia } from '../components/novo/ConferenciaEquipe';
import { formVazio, montarEquipe, montarProjeto, riscosModelo, validar, type FormProjeto, atualizarResponsavelEquipe, deslocarPeriodo, reprogramarCronograma, renumerarComTarefas } from '../components/novo/formulario';

const PASSOS = ['Dados gerais e termo de abertura', 'Escopo, premissas e restrições', 'Cronograma e marcos', 'Riscos'];

export function NovoProjetoPage() {
  const { dados, criarProjeto, enviarEmailCriacao, avisarPmoProjeto, usuario, fonte } = usePortal();
  const [confirmar, setConfirmar] = useState(false);
  const { pode, papel } = usePapel();
  const toast = useToast();
  const navegar = useNavigate();
  const [form, setForm] = useState<FormProjeto>(formVazio);
  const [passo, setPasso] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  useBloqueioSincronizacao('novo-projeto', true);

  const mudar = (c: keyof FormProjeto, v: string) => setForm(f => {
    // o parceiro escolhido entra na equipe com a função Parceiro e a empresa preenchida
    if (c === 'parceiro') return { ...f, parceiro: v, equipe: sincronizarParceiroNaEquipe(f.equipe, f.parceiro, v) };
    if (c !== 'inicio') return { ...f, [c]: v };
    // Se o início do projeto mudar após aplicar um modelo, todo o cronograma acompanha.
    const dias = diferencaDiasCorridos(f.inicio, v);
    if (dias === null || !dias) return { ...f, inicio: v };
    return { ...f, inicio: v, termino: somarDiasCorridos(f.termino, dias),
      atividades: f.atividades.map(a => deslocarPeriodo(a, dias)),
      tarefasModelo: f.tarefasModelo?.map(t => deslocarPeriodo(t, dias)) };
  });
  const mudarDataAtividade = (indice: number, campo: 'inicio' | 'termino', valor: string) => setForm(f => {
    const original = f.atividades[indice];
    if (!original) return f;
    const dias = diferencaDiasCorridos(original[campo], valor);
    const antes = [...f.atividades, ...(f.tarefasModelo || [])].map(a => a.termino).filter(Boolean).sort().pop() || '';
    const { atividades, tarefas } = reprogramarCronograma(f.atividades, f.tarefasModelo || [], indice, campo, valor);
    const depois = [...atividades, ...tarefas].map(a => a.termino).filter(Boolean).sort().pop() || '';
    // Mantém o término geral coerente com o cronograma, preservando um prazo maior
    // informado manualmente. Limpar temporariamente uma data não deve encurtá-lo.
    const recalcular = dias !== null && f.termino === antes;
    const termino = depois && (!f.termino || f.termino < depois || recalcular) ? depois : f.termino;
    return { ...f, atividades, tarefasModelo: tarefas, termino };
  });
  const hoje = fonte.hoje();
  const pendencias = validar(form, dados, hoje);

  // modelos de projeto: o padrão Systech + os salvos (lista Portal Modelos)
  const [modelos, setModelos] = useState<ModeloProjeto[]>([modeloPadrao()]);
  useEffect(() => { fonte.modelos?.().then(l => { if (l?.length) setModelos([modeloPadrao(), ...l]); }).catch(() => undefined); }, [fonte]);
  const aplicarModelo = (m: ModeloProjeto) => {
    if (!form.inicio) { toast('Informe o início previsto do projeto (etapa 1) antes de aplicar o modelo.'); return; }
    const preenchidas = form.atividades.filter(a => a.nome.trim()).length;
    if (preenchidas && !window.confirm(`Aplicar o modelo “${m.nome}” substitui as ${preenchidas} atividade(s) já preenchidas. Continuar?`)) return;
    const linha = (it: ItemModelo) => ({ codigo: it.codigo, nome: it.nome, fase: it.fase, equipe: it.equipe, ...datasDoItem(it, form.inicio), marco: !!it.marco,
      horasPlanejadas: it.horasPlanejadas, predecessoras: it.predecessoras, descricao: it.descricao });
    const principais = m.itens.filter(i => !i.pai).map(linha);
    const tarefas = m.itens.filter(i => i.pai).map(i => ({ ...linha(i), pai: i.pai! }));
    const fim = [...principais, ...tarefas].map(x => x.termino).sort().pop() || form.termino;
    setForm(f => ({ ...f, atividades: principais, tarefasModelo: tarefas, termino: !f.termino || f.termino < fim ? fim : f.termino }));
    toast(`Modelo “${m.nome}” aplicado: ${principais.length} atividade(s)${tarefas.length ? ` e ${tarefas.length} tarefa(s)` : ''} a partir de ${form.inicio.split('-').reverse().join('/')}.`);
  };

  const importarCronograma = (c: CronogramaImportado) => {
    const fim = [...c.atividades, ...c.tarefas].map(a => a.termino).filter(Boolean).sort().pop() || '';
    setForm(f => ({ ...f, atividades: c.atividades, tarefasModelo: c.tarefas,
      termino: fim && (!f.termino || f.termino < fim) ? fim : f.termino }));
    toast(`Cronograma importado: ${c.atividades.length} atividade(s) e ${c.tarefas.length} subatividade(s).`);
  };

  const avisoInicial = avisoFaseInicial([...form.atividades.filter(a => a.nome.trim()), ...(form.tarefasModelo || []).filter(t => t.nome.trim() && form.atividades.some(a => a.codigo === t.pai && a.nome.trim()))]);
  // O PMO confirma a fase inicial calculada pelo histórico.
  const ehPatrocinador = pode('criarProjeto');
  const conf = useConferencia(form);
  const enviar = async (situacao: SituacaoCadastro) => {
    // rascunho: basta código (sem repetir) e nome; o resto pode ser completado depois
    const faltas = situacao === 'Rascunho'
      ? pendencias.filter(p => /código|nome/.test(p))
      : pendencias;
    if (faltas.length) { setErro('Faltam dados: ' + faltas.join('; ') + '.'); setConfirmar(false); return; }
    if (situacao !== 'Rascunho' && conf.erros.length) { setErro('Corrija antes de gravar: ' + conf.erros.join('; ') + '.'); setConfirmar(false); return; }
    setEnviando(true); setErro('');
    try {
      // A fase inicial acompanha o histórico importado.
      const novo = montarProjeto(form, situacao, dados.tecnicos, dados.pmos, dados.gerentes);
      novo.projeto.criadoPor = fonte.modo === 'piloto' ? usuario : (fonte.email() || usuario);
      await criarProjeto(novo);
      toast(situacao === 'Rascunho' ? 'Rascunho salvo. Ele fica em “Rascunhos”, no portfólio.' : situacao === 'Ativo' ? `Projeto criado e ativo na fase de ${novo.projeto.fase}.` : 'Projeto enviado para aprovação do patrocinador.');
      navegar(`/projeto/${encodeURIComponent(novo.projeto.codigo)}`);
      // o projeto já está salvo; falha no e-mail só gera aviso
      if (situacao === 'Em aprovação' && config.emailAoSolicitarAprovacao) {
        avisarPmoProjeto(novo)
          .then(para => toast(`Patrocinador avisado por e-mail (${para}).`))
          .catch(e => toast(`Projeto enviado, mas o e-mail ao patrocinador não saiu: ${(e as Error).message}.`));
      } else if (situacao === 'Ativo' && config.emailAoCriarProjeto) {
        enviarEmailCriacao(novo)
          .then(para => toast(`Aviso de criação do projeto enviado para ${para}.`))
          .catch(e => toast(`Projeto salvo, mas o e-mail não foi enviado: ${(e as Error).message}.`));
      }
    } catch (e) { setErro((e as Error).message); setEnviando(false); }
  };

  if (!pode('criarProjeto')) {
    return <main className="main"><Mensagem tipo="info">O perfil <b>{papel}</b> não cadastra projetos. Só o PMO cadastra projetos.</Mensagem></main>;
  }

  return (
    <main className="main" style={{ maxWidth: 1200 }}>
      <div>
        <div className="migalha"><Link to="/">Central Systech</Link> › Novo projeto</div>
        <h1 className="ptit" style={{ marginTop: 8 }}>Cadastrar projeto</h1>
        <p className="pdesc" style={{ marginTop: 6 }}>{ehPatrocinador
          ? avisoInicial
          : 'O PMO preenche e envia. O projeto entra no portfólio depois que o patrocinador aprova o cadastro, que registra o gate G1.'}</p>
      </div>
      <div className="passos">
        {PASSOS.map((t, i) => (
          <button key={t} type="button" className={`passo ${i === passo ? 'on' : i < passo ? 'ok' : ''}`} aria-current={i === passo ? 'step' : undefined} onClick={() => { setPasso(i); setErro(''); }}>
            Etapa {i + 1}<b>{t}</b>
          </button>
        ))}
      </div>
      <section className="card" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {passo === 0 && <>
          <PassoDadosGerais form={form} mudar={mudar} aoEscolherArquiteto={(nome, email) => setForm(f => (f ? { ...f, arquiteto: nome, arquitetoEmail: email } : f))}
            aoEscolherPessoa={(funcao: string, nome: string, email: string) => setForm(f => (f ? { ...f, equipe: atualizarResponsavelEquipe(f.equipe, funcao as 'Gerente de projeto' | 'Arquiteto', nome, email) } : f))} />
          <h3 className="h3" style={{ fontSize: 15 }}>Equipe do projeto</h3>
          {faltasParceiro(form).map(msg => <div className="aviso" key={msg}>Para concluir o cadastro, {msg}.</div>)}
          <EditorEquipe equipe={form.equipe} gerente={form.gerente} arquiteto={form.arquiteto} tipoProjeto={form.tipo} aoMudar={e => setForm(f => ({ ...f, equipe: e }))} />
        </>}
        {passo === 1 && <PassoEscopo form={form} mudar={mudar} />}
        {passo === 2 && <PassoCronograma linhas={form.atividades} aoMudar={(l, renum) => setForm(f => { const r = renum ? renumerarComTarefas(l, f.tarefasModelo || []) : null; return { ...f, atividades: r?.atividades || l, tarefasModelo: r?.tarefas || f.tarefasModelo }; })} aoMudarData={mudarDataAtividade} modelos={modelos} tipo={form.tipo} tarefasDoModelo={(form.tarefasModelo || []).filter(t => form.atividades.some(a => a.codigo === t.pai)).length} aoAplicarModelo={aplicarModelo} inicioProjeto={form.inicio} equipeProjeto={montarEquipe(form, dados.tecnicos, false, dados.pmos, dados.gerentes)} aoImportar={importarCronograma} />}
        {passo === 3 && <PassoRiscos linhas={form.riscos} aoMudar={l => setForm(f => ({ ...f, riscos: l }))} aoUsarModelo={() => setForm(f => ({ ...f, riscos: riscosModelo() }))} />}
        {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
        <div className="linha" style={{ borderTop: '1px solid var(--borda2)', paddingTop: 16 }}>
          <button type="button" className="btn" disabled={passo === 0} onClick={() => setPasso(p => p - 1)}>Voltar</button>
          <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {passo < PASSOS.length - 1
              ? <button type="button" className="btn pri" onClick={() => setPasso(p => p + 1)}>Próxima etapa</button>
              : <>
                  <button type="button" className="btn" disabled={enviando} onClick={() => enviar('Rascunho')}>Salvar rascunho</button>
                  {ehPatrocinador
                    ? <button type="button" className="btn pri" disabled={enviando} onClick={() => { if (pendencias.length) { setErro('Faltam dados: ' + pendencias.join('; ') + '.'); return; } if (conf.erros.length) { setErro('Corrija antes de gravar: ' + conf.erros.join('; ') + '.'); return; } setConfirmar(true); }}>Criar projeto</button>
                    : <button type="button" className="btn pri" disabled={enviando} onClick={() => enviar('Em aprovação')}>{enviando ? 'Enviando…' : 'Enviar para aprovação do patrocinador'}</button>}
                </>}
          </span>
        </div>
        {passo === PASSOS.length - 1 && pendencias.length > 0 && <div className="aviso">Antes de enviar: {pendencias.join('; ')}.</div>}
        {passo === PASSOS.length - 1 && <ConferenciaEquipe conf={conf} />}
      </section>
      {confirmar && (
        <Confirmacao titulo={`Criar o projeto ${form.codigo.trim().toUpperCase()}?`} rotuloConfirmar="Confirmar criação" ocupado={enviando} erro={erro}
          aoCancelar={() => setConfirmar(false)} aoConfirmar={() => enviar('Ativo')}>
          {conf.avisos.length > 0 && <div style={{ marginBottom: 10 }}><ConferenciaEquipe conf={conf} /></div>}
          <ul className="ul" style={{ marginTop: 0 }}>
            <li><b>{form.nome}</b> · {form.cliente} · {form.tipo}</li>
            <li>GP: {form.gerente || '—'}{form.arquiteto ? ` · Arquiteto: ${form.arquiteto}` : ''}</li>
            <li>{form.atividades.filter(a => a.nome.trim()).length} atividades · {form.riscos.filter(r => r.descricao.trim()).length} riscos · {montarEquipe(form, dados.tecnicos, false, dados.pmos, dados.gerentes).length} pessoas na equipe</li>
          </ul>
          <div className="msg info">{avisoInicial}</div>
        </Confirmacao>
      )}
    </main>
  );
}
