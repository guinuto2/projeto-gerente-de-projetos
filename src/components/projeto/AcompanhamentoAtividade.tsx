import { Fragment, useEffect, useState } from 'react';
import type { Atividade, Projeto, RegistroHistorico } from '../../types/models';
import { usePortal } from '../../state/PortalContext';
import { CAMPOS_RETRATO } from '../../lib/historico';
import { horaRegistro, resumoAtualizacao, rotuloAcao, rotuloDia } from '../../lib/acompanhamento';
import { dma } from '../../lib/datas';
import { nomeParticipante } from '../../lib/participantes';

type Retrato = Record<string, unknown>;
const ler = (s?: string): Retrato | null => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

/** Valor de um campo do retrato, legível. */
function valor(k: string, v: unknown, p: Projeto): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (k === 'percentual') return `${v}%`;
  if (k === 'horasRealizadas') return `${v} h`;
  if (Array.isArray(v)) return v.length ? (k === 'participantes' ? v.map(x => nomeParticipante(String(x), p.equipe)) : v).join(', ') : '—';
  if (k === 'responsavel') return p.equipe.find(m => m.email.toLowerCase() === String(v).toLowerCase())?.nome || String(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return dma(v.slice(0, 10));
  return String(v);
}

/**
 * Acompanhamento de uma atividade/subatividade, agrupado por dia: cada atualização com a hora, quem fez,
 * o que mudou de cara (situação, % e previsão) e os textos novos ("O que foi feito", "Próximo passo").
 * A tabela completa de antes e depois e o retrato de como estava antes ficam a um clique.
 */
export function AcompanhamentoAtividade({ projeto: p, a, compacto = false }: { projeto: Projeto; a: Atividade; compacto?: boolean }) {
  const { fonte, hoje } = usePortal();
  const [lista, setLista] = useState<RegistroHistorico[] | null>(null);
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState<number | null>(null);      // retrato "como estava antes"
  const [expandido, setExpandido] = useState<number | null>(null);  // tabela completa da atualização
  // relê quando a atividade muda (uma atualização nova aparece logo)
  const versao = JSON.stringify([a.status, a.percentual, a.termino, a.dataUltimaAtualizacao, a.realizado, a.observacao, a.horasRealizadas]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      fonte.historico(p.codigo)
        .then(l => { setLista(l.filter(r => r.item === a.codigo || (!r.item && r.descricao.startsWith(`${a.codigo} ·`)))); setErro(''); })
        .catch(e => setErro((e as Error).message));
    }, 600);
    return () => window.clearTimeout(t);
  }, [fonte, p.codigo, a.codigo, versao]);

  const itens = (lista || []).slice(0, compacto ? 5 : undefined);
  return (
    <div className="acomp">
      <div className="h3" style={{ fontSize: 14 }}>Acompanhamento</div>
      {erro && <p className="sub">{erro}</p>}
      {!erro && lista === null && <p className="sub">Buscando as atualizações…</p>}
      {lista && !lista.length && <p className="sub">Nenhuma atualização registrada ainda.</p>}
      <ol className="acompLinha">
        {itens.map((r, i) => {
          const antes = ler(r.antes), depois = ler(r.depois);
          const resumo = resumoAtualizacao(antes, depois);
          const nn = (v: unknown) => (v === undefined || v === null || v === '' || v === false ? null : v);
          const mudancas = antes && depois ? CAMPOS_RETRATO.filter(([k]) => JSON.stringify(nn(antes[k])) !== JSON.stringify(nn(depois[k]))) : [];
          const dia = rotuloDia(r.quando, hoje);
          const novoDia = i === 0 || rotuloDia(itens[i - 1].quando, hoje) !== dia;
          return (
            <Fragment key={i}>
              {novoDia && <li className="acompDia" aria-hidden="false">{dia}</li>}
              <li className="acompItem">
                <div className="acompTopo">
                  <b>{rotuloAcao(r.acao)}</b>
                  <span className="sub">{horaRegistro(r.quando)} · {r.usuario}</span>
                </div>
                {resumo.destaques.length > 0 && (
                  <div className="acompDestaques">
                    {resumo.destaques.map(d => (
                      <span key={d.rotulo} className="acompDestaque"><span className="rot">{d.rotulo}</span> {d.antes} <span aria-hidden="true">→</span><span className="sr-only">para</span> <b>{d.depois}</b></span>
                    ))}
                  </div>
                )}
                {(resumo.realizado || resumo.observacao) && (
                  <dl className="acompTextos">
                    {resumo.realizado && <><dt>O que foi feito</dt><dd>{resumo.realizado}</dd></>}
                    {resumo.observacao && <><dt>Próximo passo</dt><dd>{resumo.observacao}</dd></>}
                  </dl>
                )}
                {!antes && <div className="sub">{r.descricao}</div>}
                {mudancas.length > 0 && (
                  <button type="button" className="linkBtn" aria-expanded={expandido === i} onClick={() => { setExpandido(expandido === i ? null : i); setAberto(null); }}>
                    {expandido === i ? 'Esconder as mudanças' : `Ver todas as mudanças (${mudancas.length})`}
                  </button>
                )}
                {expandido === i && (
                  <>
                    <table className="acompTab">
                      <thead><tr><th>Campo</th><th>Antes</th><th>Depois</th></tr></thead>
                      <tbody>{mudancas.map(([k, rot]) => (
                        <tr key={k}><td>{rot}</td><td className="antes">{valor(k, antes![k], p)}</td><td className="depois">{valor(k, depois![k], p)}</td></tr>
                      ))}</tbody>
                    </table>
                    {antes && (
                      <>
                        <button type="button" className="linkBtn" onClick={() => setAberto(aberto === i ? null : i)}>{aberto === i ? 'Esconder' : 'Como estava antes'}</button>
                        {aberto === i && (
                          <div className="retrato">{CAMPOS_RETRATO.map(([k, rot]) => (
                            <div key={k}><span>{rot}</span><b>{valor(k, antes[k], p)}</b></div>
                          ))}</div>
                        )}
                      </>
                    )}
                  </>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
      {compacto && lista && lista.length > 5 && <p className="sub">Mais {lista.length - 5} atualização(ões) na aba Acompanhamento do projeto.</p>}
    </div>
  );
}
