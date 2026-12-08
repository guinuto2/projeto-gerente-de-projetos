import type { Atividade, Dados, Projeto } from '../types/models';
import { formVazio, validar } from '../components/novo/formulario';
import { conferirEquipe } from './conferencia';
import { pessoasDoCadastro } from './pessoas';

/** Mesma validação do cadastro inicial, aplicada ao projeto e cronograma já gravados. */
export function pendenciasCadastroPersistido(d: Dados, p: Projeto, atividades: Atividade[], hoje: string, existente: boolean): string[] {
  const form = {
    ...formVazio(), codigo: p.codigo, nome: p.nome, cliente: p.cliente, tipo: p.tipo,
    gerente: p.gerente, arquiteto: p.arquiteto, contrato: p.contrato, dataAssinatura: p.dataAssinatura || '',
    modeloFaturamento: p.modeloFaturamento || '', parceiro: p.parceiro || '', inicio: p.inicio,
    termino: p.terminoPrevisto || p.terminoBaseline, objetivo: p.objetivo, equipe: p.equipe,
    atividades: atividades.filter(a => !a.pai),
    tarefasModelo: atividades.filter(a => !!a.pai),
  };
  // O próprio código do rascunho já existe; os demais continuam sujeitos à regra de unicidade.
  const dadosCadastro = existente ? { ...d, projetos: d.projetos.filter(x => x.codigo !== p.codigo) } : d;
  const erros = validar(form, dadosCadastro, hoje);
  if (atividades.some(a => !a.nome.trim() || !a.inicio || !a.termino || a.termino < a.inicio)) {
    if (!erros.includes('confira as datas das atividades')) erros.push('confira os nomes e as datas das atividades e subatividades');
  }
  // Uma linha da equipe salva incompleta precisa ser identificada ou removida antes da ativação.
  if (p.equipe.some(m => !m.nome.trim())) erros.push('informe o nome das pessoas da equipe ou remova as linhas incompletas');
  return [...erros, ...conferirEquipe(form, pessoasDoCadastro(d), null, d.gerentes).erros];
}

/** O que ainda falta para um rascunho poder ser enviado para aprovação (ou ativado). */
export function pendenciasRascunho(d: Dados, p: Projeto, hoje: string): string[] {
  return pendenciasCadastroPersistido(d, p, d.atividades[p.codigo] || [], hoje, true);
}
