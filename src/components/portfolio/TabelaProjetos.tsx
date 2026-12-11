import { Link, useNavigate } from 'react-router-dom';
import type { Projeto } from '../../types/models';
import { usePortal } from '../../state/PortalContext';
import { avanco, faseAtual, pendenciasAbertas, proximoMarco, riscosAltos } from '../../lib/calculos';
import { FASES, normalizarTipo } from '../../lib/constantes';
import { dm } from '../../lib/datas';

const COR_FAROL: Record<string, string> = { Verde: 'var(--verde)', Amarelo: 'var(--amarelo)', Vermelho: 'var(--vermelho)' };

/**
 * Projetos do portfólio em tabela (PMO e patrocinadores). No PMO, mostra as informações do cartão de projeto
 * (fase, farol, avanço, atrasadas, horas, próximo marco e GP) e os riscos altos e pendências.
 * No patrocinador, mantém o mesmo layout, mas com Projeto, Fase, Arquiteto responsável e Avanço;
 * a coluna Avanço recebe maior destaque. O perfil VMware também vê o modelo de faturamento.
 * A linha inteira abre o projeto; pelo teclado, o nome do projeto é o link.
 */
export function TabelaProjetos({ projetos, patrocinador = false, patrocinadorVmware = false, mostrarSituacao = false }: {
  projetos: Projeto[]; patrocinador?: boolean; patrocinadorVmware?: boolean; mostrarSituacao?: boolean;
}) {
  const { dados, hoje } = usePortal();
  const navegar = useNavigate();
  const colunaFaturamento = patrocinador && patrocinadorVmware;
  const h = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return (
    <div className={`ptabelaCaixa${patrocinador ? ' ptabelaCaixaPatrocinador' : ''}`}>
      <table className={`ptabela${patrocinador ? ' ptabelaPatrocinador' : ''}${colunaFaturamento ? ' ptabelaComFaturamento' : ''}`}>
        <thead>
          {patrocinador ? (
            <tr>
              <th scope="col">Projeto</th>
              {colunaFaturamento && <th scope="col">Modelo de faturamento</th>}
              <th scope="col">Fase</th>
              <th scope="col">Arquiteto responsável</th>
              <th scope="col">Avanço</th>
            </tr>
          ) : (
            <tr>
              <th scope="col">Projeto</th>
              <th scope="col">Fase</th>
              <th scope="col">Farol</th>
              <th scope="col">Avanço</th>
              <th scope="col">Atenção</th>
              <th scope="col">Próximo marco</th>
            </tr>
          )}
        </thead>
        <tbody>
          {projetos.map(p => {
            const av = avanco(dados, p.codigo);
            const fase = faseAtual(dados, p);
            const i = FASES.indexOf(fase);
            const itens = (dados.atividades[p.codigo] || []).filter(a => a.status !== 'Cancelado');
            const abertas = itens.filter(a => a.status !== 'Concluído');
            const atrasadas = abertas.filter(a => a.termino && a.termino < hoje).length;
            const realizadas = itens.reduce((s, a) => s + (a.horasRealizadas || 0), 0);
            const planejadas = itens.reduce((s, a) => s + (a.horasPlanejadas || 0), 0);
            const riscos = patrocinador ? 0 : riscosAltos(dados, p.codigo).length;
            const pendencias = pendenciasAbertas(dados, p.codigo).length;
            const px = patrocinador ? null : proximoMarco(dados, p.codigo, hoje);
            const ativoVmware = !patrocinador && p.situacaoCadastro === 'Ativo' && normalizarTipo(p.tipo).trim().toLowerCase() === 'vmware';
            return (
              <tr key={p.codigo} className={`ptLinha${ativoVmware ? ' ptLinhaAtivaVmware' : ''}`}
                // a linha inteira abre o projeto (o clique no nome já é o link: não navega duas vezes)
                onClick={e => { if (!(e.target as HTMLElement).closest('a')) navegar(`/projeto/${encodeURIComponent(p.codigo)}`); }}>
                <td className="ptCelProjeto">
                  <Link className="ptLink" to={`/projeto/${encodeURIComponent(p.codigo)}`}>
                    <span className="ptCod">{p.codigo}</span>
                    <span className="ptNome">{p.nome}</span>
                  </Link>
                  {patrocinadorVmware ? (
                    <span className="ptDadosProjeto">Tipo de projeto: <strong>{p.tipo || '—'}</strong></span>
                  ) : (
                    <>
                      <span className="ptMeta">{p.cliente.split(' · ')[0]}, {p.tipo}, GP {p.gerente || 'a definir'}</span>
                      {patrocinador && <span className="ptMetaMobile">{p.cliente.split(' · ')[0]} · {p.tipo}</span>}
                    </>
                  )}
                  {mostrarSituacao && p.situacaoCadastro !== 'Ativo' && <span className="ptDadosProjeto">Situação: <strong>{p.situacaoCadastro}</strong></span>}
                </td>
                {colunaFaturamento && (
                  <td className="ptCelFaturamento">{p.modeloFaturamento?.trim() || 'Não informado'}</td>
                )}
                <td className={patrocinador ? 'ptCelFase' : undefined}>
                  <span className="ptFases" aria-hidden="true">
                    {FASES.map((f, k) => {
                      // Monitoramento acompanha o Encerramento
                      const emCurso = k === i || (i === 4 && k === 3);
                      return <i key={f} className={emCurso ? 'atual' : k < i ? 'feita' : ''} />;
                    })}
                  </span>
                  <span className="ptFaseNome">{fase}</span>
                </td>
                {patrocinador && (
                  <td className="ptCelArquiteto">{p.arquiteto?.trim() || 'A definir'}</td>
                )}
                {!patrocinador && (
                  <td>
                    {p.situacaoCadastro === 'Ativo'
                      ? <span className="ptFarol"><i style={{ background: COR_FAROL[p.farol] || COR_FAROL.Verde }} aria-hidden="true" />{p.farol}</span>
                      : <span className="sf tagAviso">{p.situacaoCadastro}</span>}
                  </td>
                )}
                <td className="ptCelAvanco">
                  {patrocinador ? (
                    <div className="ptProgressoPatrocinador" role="progressbar"
                      aria-label={`Avanço do projeto ${p.nome}`} aria-valuemin={0} aria-valuemax={100}
                      aria-valuenow={Math.min(100, Math.max(0, av))}>
                      <span className="ptProgressoTrilha" aria-hidden="true">
                        <span style={{ width: `${Math.min(100, Math.max(0, av))}%` }} />
                      </span>
                      <span className="ptProgressoValor">{av}%</span>
                    </div>
                  ) : (
                    <>
                      <span className="ptPct">{av}%</span>
                      <span className="ptBarra" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, av))}%` }} /></span>
                    </>
                  )}
                </td>
                {!patrocinador && (
                  <td className="ptAtencao">
                    <span className={atrasadas ? 'alerta' : ''} title="Atividades e tarefas abertas que passaram do término previsto">{atrasadas} atrasada{atrasadas === 1 ? '' : 's'}</span>
                    {riscos > 0 && <span className="alerta">{riscos} risco{riscos === 1 ? '' : 's'} alto{riscos === 1 ? '' : 's'}</span>}
                    {pendencias > 0 && <span>{pendencias} pendência{pendencias === 1 ? '' : 's'}</span>}
                    <span title="Horas realizadas / horas planejadas">{h(realizadas)}/{planejadas ? h(planejadas) : '—'} h</span>
                  </td>
                )}
                {!patrocinador && (
                  <td className="ptCelMarco">
                    {px ? <><span className="ptData">{dm(px.termino)}</span><span>{px.nome}</span></> : <span className="sub">Nenhum marco pendente</span>}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
