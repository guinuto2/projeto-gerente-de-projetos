import { useMemo, useState } from 'react';
import type { MembroEquipe } from '../../types/models';
import { avisoFaseInicial, lerCronogramaJson, LIMITE_JSON_CRONOGRAMA, type CronogramaImportado } from '../../lib/importarCronograma';
import { Confirmacao } from '../ui/Confirmacao';
import { Mensagem } from '../ui/Mensagem';

interface Props { inicio: string; equipe: MembroEquipe[]; aviso: string; aoAplicar: (c: CronogramaImportado) => void | Promise<void> }
const EXEMPLO = JSON.stringify({ nome: 'Cronograma de exemplo', itens: [
  { codigo: '1.0', nome: 'Kick-off', fase: 'Iniciação', equipe: 'Systech/Cliente', inicio: 0, dias: 1, marco: false },
  { codigo: '3.0', nome: 'Implantação', fase: 'Execução', equipe: 'Systech', inicio: 1, dias: 2 },
  { codigo: '3.0.1', pai: '3.0', nome: 'Configuração', fase: 'Execução', equipe: 'Systech', inicio: 1, dias: 1 }
] }, null, 2);

export function ImportarCronograma({ inicio, equipe, aviso, aoAplicar }: Props) {
  const [aberto, setAberto] = useState(false);
  const [json, setJson] = useState('');
  const [arquivoNome, setArquivoNome] = useState('');
  const [previa, setPrevia] = useState<CronogramaImportado | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const alterar = (v: string, nomeArquivo = '') => {
    setJson(v);
    setArquivoNome(nomeArquivo);
    setPrevia(null);
    setErro('');
  };

  const fechar = () => {
    setAberto(false);
    alterar('');
  };

  const validar = () => {
    try {
      setPrevia(lerCronogramaJson(json, inicio, equipe));
      setErro('');
    } catch (e) {
      setPrevia(null);
      setErro((e as Error).message);
    }
  };

  const confirmar = async () => {
    if (!previa) { validar(); return; }
    setOcupado(true); setErro('');
    try { await aoAplicar(lerCronogramaJson(json, inicio, equipe)); fechar(); }
    catch (e) { setErro((e as Error).message); setPrevia(null); }
    finally { setOcupado(false); }
  };

  const todas = useMemo(() => previa ? previa.atividades.flatMap(a => [a, ...previa.tarefas.filter(t => t.pai === a.codigo)]) : [], [previa]);
  const concluidas = todas.filter(a => a.status === 'Concluído').length;
  const andamento = todas.filter(a => a.status === 'Em andamento').length;
  const planejadas = todas.length - concluidas - andamento;

  return <>
    <button type="button" className="btn pq" onClick={() => setAberto(true)}>Importar JSON</button>
    {aberto && <Confirmacao titulo="Importar cronograma e atividades" rotuloConfirmar={previa ? 'Aplicar cronograma' : 'Validar JSON'} ocupado={ocupado} erro={erro} aoCancelar={fechar} aoConfirmar={confirmar}>
      <div className="importCrono">
        <div className="importCronoArquivoCampo">
          <div className="importCronoBoxCab">
            <h3>Arquivo JSON</h3>
            <span className="dica">Até 1 MB</span>
          </div>
          <label className="importCronoArquivo">
            <input type="file" accept=".json,application/json" disabled={ocupado} onChange={async e => {
              const arquivo = e.target.files?.[0];
              e.target.value = '';
              if (!arquivo) return;
              if (arquivo.size > LIMITE_JSON_CRONOGRAMA) { alterar(''); setErro('O arquivo deve ter até 1 MB.'); return; }
              try { alterar(await arquivo.text(), arquivo.name); }
              catch { alterar(''); setErro('Não foi possível ler o arquivo.'); }
            }} />
            <span className="btn pq">Escolher arquivo</span>
            <span className="importCronoArquivoNome">{arquivoNome || 'Nenhum arquivo selecionado'}</span>
          </label>
        </div>

        <div className="importCronoEditor">
          <div className="importCronoBoxCab">
            <label htmlFor="import-crono-json">Ou cole o JSON</label>
            <button type="button" className="btn pq" disabled={ocupado} onClick={() => alterar(EXEMPLO)}>Carregar exemplo</button>
          </div>
          <textarea id="import-crono-json" className="ctl mono importCronoArea" rows={5} spellCheck={false} value={json} disabled={ocupado} onChange={e => alterar(e.target.value)} placeholder={'{ "nome": "Cronograma", "itens": [...] }'} />
        </div>

        <details className="importCronoAjuda">
          <summary>Formato aceito</summary>
          <ul className="ul importCronoLista">
            <li><b>Datas fixas:</b> use <code>inicio</code> e <code>termino</code> no formato AAAA-MM-DD.</li>
            <li><b>Datas relativas:</b> use <code>inicio</code> numérico (0 = primeiro dia útil) e <code>dias</code>.</li>
            <li><b>Subatividades:</b> informe <code>pai</code> com o código da atividade principal.</li>
            <li><b>Responsável:</b> o e-mail deve pertencer a alguém da equipe do projeto.</li>
            <li><b>Status opcionais:</b> <code>Planejado</code>, <code>Em andamento</code> e <code>Concluído</code>.</li>
          </ul>
        </details>

        {previa && <div className="importCronoPrevia">
          <Mensagem tipo="ok"><b>{previa.nome}</b> · {previa.atividades.length} atividade(s) e {previa.tarefas.length} subatividade(s).</Mensagem>
          <p className="dica importCronoAviso">{aviso}</p>

          <div className="importCronoResumo">
            <div className="importCronoKpi"><b>{previa.atividades.length}</b><span>atividades</span></div>
            <div className="importCronoKpi"><b>{previa.tarefas.length}</b><span>subatividades</span></div>
            <div className="importCronoKpi"><b>{concluidas}</b><span>concluídas</span></div>
            <div className="importCronoKpi"><b>{andamento}</b><span>em andamento</span></div>
            <div className="importCronoKpi"><b>{planejadas}</b><span>planejadas</span></div>
          </div>

          <Mensagem tipo="info"><b>Fase inicial do projeto</b><div>{avisoFaseInicial(todas)}</div></Mensagem>
          {todas.some(a => a.status === 'Concluído' || a.status === 'Em andamento') && <p className="dica">Ao aplicar, o PMO confirma o histórico importado. Horas realizadas não serão registradas.</p>}
          {todas.some(a => !a.inicio || !a.termino) && <Mensagem tipo="info">Existem datas a definir. Complete-as antes de criar ou ativar o projeto.</Mensagem>}

          <section className="importCronoBox importCronoTabelaBox">
            <div className="importCronoBoxCab">
              <div>
                <h3>Prévia da importação</h3>
                <p className="dica">Confira os itens antes de aplicar o cronograma.</p>
              </div>
            </div>
            <div className="twrap importCronoTabela"><table className="tbl"><thead><tr><th>Cód.</th><th>Atividade</th><th>Fase / Equipe</th><th>Início / Término</th><th>Status / %</th></tr></thead><tbody>{todas.map(a => <tr key={a.codigo}><td className="mono">{a.codigo}</td><td>{'pai' in a ? <span className="importCronoSubTag">Subatividade</span> : <span className="importCronoAtvTag">Atividade</span>}{a.nome}{a.responsavel && <div className="dica">{a.responsavel}</div>}{a.marco && <div className="dica">Marco</div>}</td><td>{a.fase}<br />{a.equipe}</td><td>{a.inicio || 'A definir'}<br />{a.termino || 'A definir'}</td><td>{a.status || 'Planejado'}<br />{a.status === 'Concluído' ? 100 : a.percentual ?? 0}%</td></tr>)}</tbody></table></div>
          </section>
        </div>}
      </div>
    </Confirmacao>}
  </>;
}
