import type { AreaTecnica } from '../../lib/areasTecnicas';
import { Drawer } from '../ui/Drawer';
import { dma } from '../../lib/datas';
import { ativo, desatualizado, diasSemAtualizacao, grupoDoStatus, rotuloGrupo, type ProjetoStorage } from '../../lib/painelStorage';

/** Projeto de Storage em painel lateral, como a visão da atividade no projeto (só leitura). */
export function DetalheProjetoStorage({ area = 'Storage', p, hoje, aoFechar }: { area?: AreaTecnica; p: ProjetoStorage; hoje: string; aoFechar: () => void }) {
  const g = grupoDoStatus(p.status);
  const dias = diasSemAtualizacao(p, hoje);
  const linha = (rotulo: string, valor: React.ReactNode) => (
    <div className="visaoLinha"><span>{rotulo}</span><div>{valor || '—'}</div></div>
  );
  const texto = (rotulo: string, valor?: string) => (valor ? <div className="stoDrBloco"><div className="sub">{rotulo}</div><div className="visaoTexto">{valor}</div></div> : null);
  return (
    <Drawer aberto somenteLeitura salvando={false} aoFechar={aoFechar} aoSalvar={() => undefined} className={`stoDrawer g-${g === 'cancelado' ? 'concluido' : g}`}
      titulo={p.nome || 'Projeto sem nome'} subtitulo={`${p.cliente || 'Sem cliente'} · Projeto de ${area}`}>
      <div className="visao">
        <div className="visaoTopo stoDrTopo">
          <span className={`pjsChip g-${g === 'cancelado' ? 'concluido' : g}`}><i className="stoSw" aria-hidden="true" />{g === 'aberto' ? 'Sem status' : g === 'cancelado' ? 'Concluído' : rotuloGrupo(g)}</span>
          {g === 'cancelado' && <span className="pjsPerdido">Perdido</span>}
          {desatualizado(p, hoje) && <span className="stp tagErro">Sem atualização há {dias} dias</span>}
        </div>
        <div className="visaoGrade">
          {linha('Cliente', p.cliente)}
          {linha('Responsável pré-venda', p.responsavel)}
          {linha('Comercial', p.comercial)}
          {linha('Fabricante', p.fabricante)}
          {linha('Status no SharePoint', p.status)}
          {linha('Abertura', p.abertura ? dma(p.abertura) : '')}
          {linha('Prazo', p.prazo ? dma(p.prazo) : '')}
          {linha('Edital', p.edital ? dma(p.edital) : '')}
          {linha('Última atualização', p.modificado ? `${dma(p.modificado)}${ativo(p) ? ` (${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`})` : ''}` : '')}
          {p.resultado && linha('Resultado', p.resultado)}
        </div>
        {texto('Próximos passos', p.proximoMarco)}
        {texto('Descrição', p.descricao)}
        {texto('Solução proposta', p.solucao)}
        {texto('Acompanhamento', p.acompanhamento)}
      </div>
    </Drawer>
  );
}
