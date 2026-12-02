import { useState } from 'react';
import { sincronizarParceiroNaEquipe } from '../lib/parceiro';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Projeto } from '../types/models';
import { usePortal, useBloqueioSincronizacao } from '../state/PortalContext';
import { useToast } from '../state/ToastContext';
import { usePapel } from '../state/PapelContext';
import { linhas } from '../lib/datas';
import { Mensagem } from '../components/ui/Mensagem';
import { Vazio } from '../components/ui/Vazio';
import { PassoDadosGerais } from '../components/novo/PassoDadosGerais';
import { ConferenciaEquipe, useConferencia } from '../components/novo/ConferenciaEquipe';
import { faltasFaturamento } from '../lib/validacoes';
import { PassoEscopo } from '../components/novo/PassoEscopo';
import { montarEquipe, type FormProjeto, atualizarResponsavelEquipe } from '../components/novo/formulario';
import { gerentesParaCadastro, tecnicoPorNome } from '../lib/pessoas';
import { EditorEquipe } from '../components/novo/EditorEquipe';

const paraForm = (p: Projeto): FormProjeto => ({
  codigo: p.codigo, nome: p.nome, cliente: p.cliente, tipo: p.tipo, gerente: p.gerente, arquiteto: p.arquiteto,
  patrocinador: p.patrocinador, contrato: p.contrato, dataAssinatura: p.dataAssinatura || '', modeloFaturamento: p.modeloFaturamento || '', parceiro: p.parceiro || '', inicio: p.inicio, termino: p.situacaoCadastro === 'Rascunho' ? p.terminoPrevisto : p.terminoPrevisto || p.terminoBaseline,
  objetivo: p.objetivo, escopoIncluido: p.escopoIncluido.join('\n'), escopoExcluido: p.escopoExcluido.join('\n'),
  premissas: p.premissas.join('\n'), dependencias: p.dependencias.join('\n'), restricoes: p.restricoes.join('\n'),
  atividades: [], riscos: [], equipe: p.equipe.map(m => ({ ...m }))
});

/** Edição dos dados gerais e do escopo. Fase e situação mudam só pelos gates. */
export function EditarProjetoPage() {
  const { codigo = '' } = useParams();
  const { dados, editarProjeto } = usePortal();
  const toast = useToast();
  const navegar = useNavigate();
  const p = dados.projetos.find(x => x.codigo === codigo);
  const [form, setForm] = useState<FormProjeto | null>(p ? paraForm(p) : null);
  const [farol, setFarol] = useState<Projeto['farol']>(p?.farol || 'Verde');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const conf = useConferencia(form);   // antes dos retornos antecipados (regra dos hooks)
  useBloqueioSincronizacao('editar-projeto', true);
  const { pode, papel } = usePapel();
  if (!pode('editarProjeto')) return <main className="main"><Mensagem tipo="info">O perfil <b>{papel}</b> não edita projetos. Só o PMO edita projetos.</Mensagem></main>;

  if (!p || !form) return <main className="main"><Vazio>Projeto "{codigo}" não encontrado. <Link to="/">Voltar ao portfólio</Link></Vazio></main>;
  const rascunho = p.situacaoCadastro === 'Rascunho';
  const voltar = `/projeto/${encodeURIComponent(p.codigo)}`;
  const mudar = (c: keyof FormProjeto, v: string) => setForm(f => (!f ? f
    // o parceiro escolhido entra na equipe com a função Parceiro e a empresa preenchida
    : c === 'parceiro' ? { ...f, parceiro: v, equipe: sincronizarParceiroNaEquipe(f.equipe, f.parceiro, v) }
    : { ...f, [c]: v }));

  const salvar = async () => {
    // O nome identifica o rascunho na lista; as demais exigências são conferidas na criação definitiva.
    if (rascunho && !form.nome.trim()) { setErro('Informe o nome do projeto para salvar o rascunho.'); return; }
    if (!rascunho) {
      const faltas = [!form.nome.trim() && 'nome', !form.cliente.trim() && 'cliente', !form.modeloFaturamento && 'modelo de faturamento', !form.gerente.trim() && 'gerente do projeto', !form.inicio && 'início', !form.termino && 'término'].filter(Boolean);
      if (faltas.length) { setErro('Preencha: ' + faltas.join(', ') + '.'); return; }
      // Permite salvar outros dados em projetos antigos sem obrigar a trocar o gerente já existente.
      // Qualquer novo gerente, porém, precisa estar ativo e cadastrado com essa função.
      if (form.gerente !== p.gerente && !tecnicoPorNome(gerentesParaCadastro(dados.tecnicos || []), form.gerente)) {
        setErro('Selecione um gerente ativo com função Gerente no Portal Tecnicos.'); return;
      }
      if (conf.erros.length) { setErro('Corrija antes de gravar: ' + conf.erros.join('; ') + '.'); return; }
      const regras = faltasFaturamento(form);
      if (regras.length) { setErro('Corrija antes de gravar: ' + regras.join('; ') + '.'); return; }
      if (form.termino < form.inicio) { setErro('O término previsto é antes do início.'); return; }
      if (form.equipe.some(m => /^fiscal$/i.test(m.funcao.trim()) && !(m.telefone || '').trim())) { setErro('Informe o telefone do fiscal.'); return; }
    }
    setSalvando(true); setErro('');
    try {
      await editarProjeto(p.codigo, {
        nome: form.nome.trim(), cliente: form.cliente.trim(), tipo: form.tipo, contrato: form.contrato.trim(), dataAssinatura: form.dataAssinatura || undefined, modeloFaturamento: form.modeloFaturamento || '', parceiro: form.parceiro.trim() || '',
        gerente: form.gerente.trim(), arquiteto: form.arquiteto.trim(),
        inicio: form.inicio, terminoPrevisto: form.termino, ...(rascunho ? { terminoBaseline: form.termino } : {}), objetivo: form.objetivo.trim(), farol,
        escopoIncluido: linhas(form.escopoIncluido), escopoExcluido: linhas(form.escopoExcluido),
        premissas: linhas(form.premissas), dependencias: linhas(form.dependencias), restricoes: linhas(form.restricoes),
        equipe: montarEquipe(form, dados.tecnicos, rascunho)
      });
      toast(rascunho ? 'Rascunho salvo.' : 'Projeto atualizado.');
      navegar(voltar);
    } catch (e) { setErro((e as Error).message); setSalvando(false); }
  };

  return (
    <main className="main" style={{ maxWidth: 1200 }}>
      <div>
        <div className="migalha"><Link to="/">Central Systech</Link> › <Link to={voltar}>{p.codigo}</Link> › Editar</div>
        <h1 className="ptit" style={{ marginTop: 8 }}>Editar {p.codigo}</h1>
        <p className="pdesc" style={{ marginTop: 6 }}>
          A fase atual ({p.fase}) muda só pela aprovação dos gates, no ciclo de vida. A baseline de término ({p.terminoBaseline ? p.terminoBaseline.split('-').reverse().join('/') : '—'}) é atualizada quando o G2 congela a linha de base.
        </p>
      </div>
      <section className="card" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 className="h3">Dados gerais</h2>
        <PassoDadosGerais form={form} mudar={mudar} aoEscolherArquiteto={(nome, email) => setForm(f => (f ? { ...f, arquiteto: nome, arquitetoEmail: email } : f))} edicao
          aoEscolherPessoa={(funcao, nome, email) => setForm(f => (f ? { ...f, equipe: atualizarResponsavelEquipe(f.equipe, funcao as 'Gerente de projeto' | 'Arquiteto', nome, email) } : f))} />
        <label className="campo" style={{ maxWidth: 320 }}>Farol
          <select className="ctl" value={farol} onChange={e => setFarol(e.target.value as Projeto['farol'])}>
            <option>Verde</option><option>Amarelo</option><option>Vermelho</option>
          </select>
        </label>
      </section>
      <section className="card" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 className="h3">Equipe</h2>
        <EditorEquipe equipe={form.equipe} gerente={form.gerente} arquiteto={form.arquiteto} tipoProjeto={form.tipo} aoMudar={e => setForm(f => (f ? { ...f, equipe: e } : f))} />
        <ConferenciaEquipe conf={conf} />
      </section>
      <section className="card" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 className="h3">Escopo, premissas e restrições</h2>
        <PassoEscopo form={form} mudar={mudar} />
      </section>
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      <div className="linha">
        <Link className="btn" to={voltar}>Cancelar</Link>
        <button type="button" className="btn pri" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : rascunho ? 'Salvar rascunho' : 'Salvar alterações'}</button>
      </div>
    </main>
  );
}
