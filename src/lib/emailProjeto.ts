/**
 * E-mails do portal no "jeito Outlook": texto e tabelas simples, sem largura fixa (lê bem no celular),
 * mais um botão para abrir o portal. Estilos inline porque o Outlook ignora CSS externo.
 */
import type { Atividade, Gate, NovaReuniao, NovoProjeto, Projeto } from '../types/models';
import { config } from '../config/config';
import { dma } from './datas';

const esc = (s: string) => (s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Endereço do portal para os links: config.urlPortal ou o endereço aberto agora. */
export function urlDoPortal(): string {
  const base = (config.urlPortal || `${window.location.origin}${window.location.pathname}`).replace(/#.*$/, '');
  return base.endsWith('/') || base.endsWith('.html') ? base : base + '/';
}
export const linkProjeto = (cod: string) => `${urlDoPortal()}#/projeto/${encodeURIComponent(cod)}`;

const FONTE = "font-family:Aptos,Calibri,Arial,sans-serif;font-size:14px;color:#222222";
const BORDA = 'border:1px solid #D0D0D0';

interface Email {
  titulo: string;
  intro: string;
  dados: [string, string][];
  equipe?: Projeto['equipe'];
  observacao?: string;
  botao: { texto: string; url: string };
  rodape: string;
}

/**
 * Botão "à prova de Outlook": o Outlook do Windows (motor do Word) ignora padding e tamanho em links,
 * então recebe um retângulo VML; os demais (Outlook web/novo, celular, Gmail) recebem um link estilizado.
 */
function botao(texto: string, url: string): string {
  const largura = Math.max(200, Math.min(320, texto.length * 9 + 48));
  return `<div style="margin:20px 0 6px">
<!--[if mso]>
<v:rect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${url}" style="height:42px;v-text-anchor:middle;width:${largura}px;" stroke="f" fillcolor="#7E181C">
<w:anchorlock/>
<center style="color:#FFFFFF;font-family:Calibri,Arial,sans-serif;font-size:15px;font-weight:bold;">${esc(texto)}</center>
</v:rect>
<![endif]-->
<!--[if !mso]><!-- -->
<a href="${url}" target="_blank" style="display:inline-block;background:#7E181C;border:1px solid #7E181C;color:#FFFFFF;font-family:Aptos,Calibri,Arial,sans-serif;font-size:15px;font-weight:bold;line-height:20px;padding:11px 20px;text-decoration:none;border-radius:4px;mso-hide:all">${esc(texto)}</a>
<!--<![endif]-->
</div>`;
}

function montar(e: Email): string {
  const linhaDado = ([k, v]: [string, string]) =>
    `<tr><td style="${BORDA};padding:6px 10px;background:#F3F3F3;width:35%;vertical-align:top"><b>${esc(k)}</b></td><td style="${BORDA};padding:6px 10px;vertical-align:top">${esc(v) || '—'}</td></tr>`;
  const equipe = e.equipe && e.equipe.length
    ? `<p style="margin:18px 0 6px"><b>Equipe</b></p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:600px;${FONTE}">
${e.equipe.map(m => `<tr><td style="${BORDA};padding:6px 10px;vertical-align:top"><b>${esc(m.nome)}</b><br><span style="color:#555555">${esc([m.funcao, m.empresa].filter(Boolean).join(' · '))}</span>${m.email ? `<br><a href="mailto:${esc(m.email)}" style="color:#0563C1">${esc(m.email)}</a>` : ''}</td></tr>`).join('\n')}
</table>` : '';
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:12px;${FONTE}">
<p style="margin:0 0 4px;font-size:18px"><b>${esc(e.titulo)}</b></p>
<p style="margin:0 0 14px;line-height:1.5">${e.intro}</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:600px;${FONTE}">
${e.dados.map(linhaDado).join('\n')}
</table>
${e.observacao ? `<p style="margin:14px 0 0;line-height:1.5">${esc(e.observacao)}</p>` : ''}
${equipe}
${botao(e.botao.texto, e.botao.url)}
<p style="margin:0 0 16px;font-size:12px;color:#555555">Se o botão não abrir: <a href="${e.botao.url}" style="color:#0563C1">${esc(e.botao.url)}</a></p>
<p style="margin:0;font-size:12px;color:#777777">${esc(e.rodape)}</p>
</body></html>`;
}

const dadosProjeto = (p: Projeto): [string, string][] => [
  ['Projeto', `${p.codigo} · ${p.nome}`], ['Cliente', p.cliente], ['Tipo', p.tipo],
  ['Gerente de projeto', p.gerente], ['Arquiteto', p.arquiteto], ['Período', `${dma(p.inicio)} a ${dma(p.terminoPrevisto || p.terminoBaseline)}`]
];

/** Projeto criado (PMO) — vai para o destinatário de teste. */
export function emailNovoProjeto({ projeto: p }: NovoProjeto, autor: string) {
  return {
    assunto: `[Central Systech] Novo projeto ${p.codigo} · ${p.nome} · ${p.cliente}`,
    html: montar({
      titulo: `Novo projeto: ${p.nome}`,
      intro: `O projeto <b>${esc(p.codigo)}</b> foi cadastrado por ${esc(autor)} e está com a situação <b>${esc(p.situacaoCadastro)}</b>.`,
      dados: dadosProjeto(p), equipe: p.equipe, observacao: p.objetivo,
      botao: { texto: 'Abrir o projeto no portal', url: linkProjeto(p.codigo) },
      rodape: 'Mensagem automática da Central Systech.'
    })
  };
}

/** GP enviou um projeto novo para aprovação do PMO. */
export function emailSolicitacaoProjeto({ projeto: p, atividades, riscos }: NovoProjeto, autor: string) {
  return {
    assunto: `[Central Systech] Aprovação solicitada · novo projeto ${p.codigo} · ${p.cliente}`,
    html: montar({
      titulo: 'Aprovação de projeto solicitada',
      intro: `${esc(autor)} cadastrou o projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b> e pediu a aprovação do patrocinador. A aprovação registra o gate <b>G1</b> e coloca o projeto no portfólio.`,
      dados: [...dadosProjeto(p), ['Cronograma', `${atividades.length} atividades (${atividades.filter(a => a.marco).length} marcos)`], ['Riscos', `${riscos.length} registrados`]],
      equipe: p.equipe, observacao: p.objetivo,
      botao: { texto: 'Analisar no portal', url: linkProjeto(p.codigo) },
      rodape: 'No portal, abra o projeto e clique em "Analisar cadastro (G1)". Mensagem automática da Central Systech.'
    })
  };
}

/** GP pediu a aprovação de um gate. */
export function emailSolicitacaoGate(p: Projeto, g: Gate, progresso: { feitas: number; total: number }, autor: string) {
  return {
    assunto: `[Central Systech] Aprovação solicitada · ${g.gate} do projeto ${p.codigo} · ${p.cliente}`,
    html: montar({
      titulo: `Aprovação do ${g.gate} solicitada`,
      intro: `${esc(autor)} pediu a aprovação do gate <b>${esc(g.nome)}</b> no projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b>.`,
      dados: [
        ['Projeto', `${p.codigo} · ${p.nome}`], ['Cliente', p.cliente], ['Gerente de projeto', p.gerente],
        ['Gate', g.nome], ['Fase', g.fase === 'Encerramento' ? 'Monitoramento e Encerramento' : g.fase],
        ['Atividades da fase', `${progresso.feitas} de ${progresso.total} concluídas`],
        ['Data prevista do gate', dma(g.data)]
      ],
      observacao: g.info,
      botao: { texto: 'Analisar no portal', url: linkProjeto(p.codigo) },
      rodape: `No portal, abra o projeto, clique no losango ${g.gate} e em "Analisar pedido do PMO". Mensagem automática da Central Systech.`
    })
  };
}

/** Gate aprovado pelo PMO (G1 de projeto enviado pelo GP vira "Projeto aprovado"). */
export function emailGateAprovado(p: Projeto, g: Gate, extra: { por: string; em: string; parecer: string; proximaFase: string }) {
  const projetoAprovado = g.gate === 'G1' && p.situacaoCadastro !== 'Ativo';
  const encerrou = g.gate === 'G4';
  const titulo = projetoAprovado ? 'Projeto aprovado' : encerrou ? 'Projeto encerrado' : `${g.gate} aprovado`;
  const resultado = projetoAprovado
    ? `O projeto entrou no portfólio e está na fase de <b>${esc(extra.proximaFase)}</b>.`
    : encerrou ? 'O projeto foi encerrado e aparece em “Projetos encerrados” no portfólio.'
    : `O projeto avançou para a fase de <b>${esc(extra.proximaFase)}</b>.`;
  return {
    assunto: `[Central Systech] ${titulo} · ${p.codigo} · ${p.cliente}`,
    html: montar({
      titulo,
      intro: `${esc(extra.por)} aprovou o gate <b>${esc(g.nome)}</b> do projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b>. ${resultado}`,
      dados: [
        ['Projeto', `${p.codigo} · ${p.nome}`], ['Cliente', p.cliente], ['Gerente de projeto', p.gerente],
        ['Gate', g.nome], ['Aprovado por', extra.por], ['Data da aprovação', dma(extra.em)],
        ['Parecer do patrocinador', extra.parecer || '—'], ['Fase atual', encerrou ? 'Encerrado' : extra.proximaFase]
      ],
      botao: { texto: 'Abrir o projeto no portal', url: linkProjeto(p.codigo) },
      rodape: 'Mensagem automática da Central Systech.'
    })
  };
}

/** Projeto criado pelo PMO: fase inicial conforme o cadastro e histórico. */
export function emailProjetoCriadoPeloPmo({ projeto: p }: NovoProjeto, autor: string) {
  return {
    assunto: `[Central Systech] Novo projeto · ${p.codigo} · ${p.cliente}`,
    html: montar({
      titulo: 'Novo projeto criado',
      intro: `${esc(autor)} criou o projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b>. Ele está ativo no portfólio, na fase de <b>${esc(p.fase)}</b>${p.fase === 'Iniciação' ? ', com o G1 pendente de aprovação.' : '. Os Gates anteriores foram regularizados pelo histórico importado; isso não representa aprovação formal.'}`,
      dados: dadosProjeto(p), equipe: p.equipe, observacao: p.objetivo,
      botao: { texto: 'Abrir o projeto no portal', url: linkProjeto(p.codigo) },
      rodape: 'Mensagem automática da Central Systech.'
    })
  };
}

/** Texto do convite da reunião do Teams (o Outlook acrescenta o link "Ingressar" automaticamente). */
export function corpoReuniao(p: Projeto, a: Atividade, pauta: string, tipo?: string): string {
  const linha = (k: string, v: string) => `<tr><td style="${BORDA};padding:5px 10px;background:#F3F3F3"><b>${esc(k)}</b></td><td style="${BORDA};padding:5px 10px">${esc(v) || '—'}</td></tr>`;
  return `<div style="${FONTE}">
<p style="margin:0 0 10px">Reunião da atividade <b>${esc(a.codigo)} · ${esc(a.nome)}</b> do projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b>.</p>
${pauta ? `<p style="margin:0 0 10px"><b>Pauta</b><br>${esc(pauta).replace(/\n/g, '<br>')}</p>` : ''}
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;max-width:600px;${FONTE}">
${tipo ? linha('Tipo de reunião', tipo) : ''}${linha('Projeto', `${p.codigo} · ${p.nome}`)}${linha('Cliente', p.cliente)}${linha('Atividade', `${a.codigo} · ${a.nome}`)}${linha('Fase', a.fase)}${linha('Gerente do projeto', p.gerente)}
</table>
<p style="margin:12px 0 0;font-size:12px">Projeto no portal: <a href="${linkProjeto(p.codigo)}" style="color:#0563C1">${esc(linkProjeto(p.codigo))}</a></p>
</div>`;
}

const quandoReuniao = (r: NovaReuniao) => {
  const d = r.inicio.slice(0, 10), h = r.inicio.slice(11, 16);
  const dur = r.duracaoMin < 60 ? `${r.duracaoMin} min` : `${Math.floor(r.duracaoMin / 60)} h${r.duracaoMin % 60 ? ` ${r.duracaoMin % 60}` : ''}`;
  return `${dma(d)} às ${h} (${dur})`;
};

/** Resumo da alteração da reunião: o que era e o que ficou. */
export function emailReuniaoAlterada(p: Projeto, a: Atividade, antes: NovaReuniao, depois: NovaReuniao, joinUrl: string) {
  const mudou = (x: string, y: string) => (x === y ? y : `${y}  (antes: ${x})`);
  const entraram = depois.participantes.filter(e => !antes.participantes.includes(e));
  const sairam = antes.participantes.filter(e => !depois.participantes.includes(e));
  const dados: [string, string][] = [
    ['Reunião', mudou(antes.titulo, depois.titulo)],
    ['Tipo', mudou(antes.tipo || '—', depois.tipo || '—')],
    ['Data e horário', mudou(quandoReuniao(antes), quandoReuniao(depois))],
    ['Projeto', `${p.codigo} · ${p.nome}`],
    ['Atividade', `${a.codigo} · ${a.nome}`],
    ['Participantes', depois.participantes.join(', ') || '—']
  ];
  if (entraram.length) dados.push(['Entraram', entraram.join(', ')]);
  if (sairam.length) dados.push(['Saíram', sairam.join(', ')]);
  return {
    assunto: `[Central Systech] Reunião alterada · ${depois.titulo} · ${quandoReuniao(depois)}`,
    html: montar({
      titulo: 'Reunião do Teams alterada',
      intro: `A reunião <b>${esc(depois.titulo)}</b> do projeto <b>${esc(p.codigo)}</b> foi alterada. Confira as novas informações; o convite no seu calendário também foi atualizado.`,
      dados,
      observacao: depois.pauta ? `Pauta: ${depois.pauta}` : undefined,
      botao: { texto: 'Entrar na reunião do Teams', url: joinUrl || linkProjeto(p.codigo) },
      rodape: `Projeto no portal: ${linkProjeto(p.codigo)} · Mensagem automática da Central Systech.`
    })
  };
}

/** Projeto excluído: avisa a equipe, o PMO e o patrocinador. */
export function emailProjetoExcluido(p: Projeto, autor: string, quando: string, removidos: [string, number][], documentos: boolean) {
  return {
    assunto: `[Central Systech] Projeto excluído · ${p.codigo} · ${p.cliente}`,
    html: montar({
      titulo: 'Projeto excluído',
      intro: `${esc(autor)} excluiu o projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b> da Central Systech em ${esc(dma(quando))}. Ele não aparece mais no portfólio.`,
      dados: [
        ['Projeto', `${p.codigo} · ${p.nome}`], ['Cliente', p.cliente], ['Gerente de projeto', p.gerente],
        ['Fase em que estava', p.situacaoCadastro === 'Encerrado' ? 'Encerrado' : p.fase],
        ['Itens removidos', removidos.filter(([, n]) => n > 0).map(([t, n]) => `${n} ${t}`).join(', ') || '—'],
        ['Pasta de documentos', documentos ? 'Enviada para a lixeira do SharePoint (pode ser restaurada por até 93 dias)' : 'Mantida no SharePoint']
      ],
      equipe: p.equipe,
      botao: { texto: 'Abrir o portal', url: urlDoPortal() },
      rodape: 'Você recebeu esta mensagem por fazer parte da equipe do projeto. Mensagem automática da Central Systech.'
    })
  };
}

/** Atualização semanal empurrou a data prevista para depois da baseline: avisa o gerente do projeto. */
export function emailReprogramacao(p: Projeto, a: Atividade, novaData: string, info: { causa: string; observacao: string; impedimento: boolean; autor: string }) {
  return {
    assunto: `[Central Systech] Reprogramação · ${p.codigo} · ${a.codigo} ${a.nome}`,
    html: montar({
      titulo: 'Atividade reprogramada além da baseline',
      intro: `${esc(info.autor)} atualizou a atividade <b>${esc(a.codigo)} · ${esc(a.nome)}</b> do projeto <b>${esc(p.codigo)}</b> com uma data prevista posterior à linha de base. Avalie se é preciso uma solicitação de mudança.`,
      dados: [
        ['Projeto', `${p.codigo} · ${p.nome}`], ['Cliente', p.cliente], ['Atividade', `${a.codigo} · ${a.nome}`], ['Fase', a.fase],
        ['Término na baseline', dma(a.baselineTermino)], ['Nova data prevista', dma(novaData)],
        ['Causa do atraso', info.causa || 'não informada'], ['Impedimento', info.impedimento ? 'Sim' : 'Não'],
        ['Próximo passo / observação', info.observacao || '—']
      ],
      botao: { texto: 'Abrir o cronograma no portal', url: linkProjeto(p.codigo) },
      rodape: 'Mensagem automática da Central Systech.'
    })
  };
}

/** Status de uma subatividade mudou: avisa o PMO (gerente do projeto). */
export function emailStatusSubatividade(p: Projeto, a: Atividade, novo: Partial<Atividade>, autor: string) {
  const status = novo.status || a.status, pct = novo.percentual ?? a.percentual;
  const dados: [string, string][] = [
    ['Projeto', `${p.codigo} · ${p.nome}`], ['Subatividade', `${a.codigo} · ${a.nome}`], ['Atividade principal', a.pai],
    ['Status', `${a.status} → ${status}`], ['% concluído', `${a.percentual}% → ${pct}%`],
    ['Término previsto', dma(novo.termino || a.termino)], ['Atualizado por', autor]
  ];
  if (novo.horasRealizadas !== undefined) dados.push(['Horas realizadas', `${novo.horasRealizadas} h`]);
  if (novo.impedimento) dados.push(['Impedimento', 'Sim']);
  return {
    assunto: `[Central Systech] Subatividade ${a.codigo} · ${a.status} → ${status} · ${p.codigo}`,
    html: montar({
      titulo: `Subatividade ${status === 'Concluído' ? 'concluída' : 'atualizada'}`,
      intro: `${esc(autor)} mudou o status da subatividade <b>${esc(a.codigo)} · ${esc(a.nome)}</b> de <b>${esc(a.status)}</b> para <b>${esc(status)}</b>.`,
      dados,
      observacao: [novo.realizado ? `O que foi feito: ${novo.realizado}` : '', novo.observacao ? `Próximo passo: ${novo.observacao}` : ''].filter(Boolean).join(' · ') || undefined,
      botao: { texto: 'Abrir o projeto no portal', url: linkProjeto(p.codigo) },
      rodape: 'Mensagem automática da Central Systech.'
    })
  };
}

/** Atividades/subatividades que passaram a estar atrasadas no projeto: um e-mail ao PMO com a lista. */
export function emailAtrasos(p: Projeto, itens: { a: Atividade; dias: number; responsavel: string }[], paraTecnico = false) {
  const linhas = itens.map(({ a, dias, responsavel }) =>
    `<tr><td style="${BORDA};padding:6px 10px">${esc(a.codigo)}</td><td style="${BORDA};padding:6px 10px">${esc(a.nome)}${a.pai ? `<br><span style="color:#555555;font-size:12px">subatividade de ${esc(a.pai)}</span>` : ''}</td>` +
    `<td style="${BORDA};padding:6px 10px">${esc(responsavel || '—')}</td><td style="${BORDA};padding:6px 10px">${esc(dma(a.termino))}</td>` +
    `<td style="${BORDA};padding:6px 10px;color:#9A2E12;font-weight:bold">${dias} dia${dias > 1 ? 's' : ''} úte${dias > 1 ? 'is' : 'il'}</td><td style="${BORDA};padding:6px 10px">${esc(a.status)} · ${a.percentual}%</td></tr>`).join('');
  return {
    assunto: paraTecnico ? `[Central Systech] Você tem ${itens.length} tarefa(s) atrasada(s) · ${p.codigo}` : `[Central Systech] ${itens.length} atividade(s) atrasada(s) · ${p.codigo} · ${p.cliente}`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:12px;${FONTE}">
<p style="margin:0 0 4px;font-size:18px"><b>${paraTecnico ? 'Suas tarefas atrasadas' : 'Atividades atrasadas'}</b></p>
<p style="margin:0 0 14px;line-height:1.5">${paraTecnico ? `No projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b>, ${itens.length} tarefa(s) sob sua responsabilidade passaram da data de término prevista. Atualize o status (com a causa do atraso) ou combine uma nova data com o PMO.` : `O projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b> tem ${itens.length} atividade(s) que passaram da data de término prevista.`}</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:760px;${FONTE}">
<tr style="background:#F3F3F3"><th align="left" style="${BORDA};padding:6px 10px">Código</th><th align="left" style="${BORDA};padding:6px 10px">Atividade</th><th align="left" style="${BORDA};padding:6px 10px">Responsável</th><th align="left" style="${BORDA};padding:6px 10px">Previsto</th><th align="left" style="${BORDA};padding:6px 10px">Atraso</th><th align="left" style="${BORDA};padding:6px 10px">Situação</th></tr>
${linhas}
</table>
${botao('Abrir o cronograma no portal', linkProjeto(p.codigo))}
<p style="margin:0;font-size:12px;color:#777777">Cada atraso é avisado uma vez. Mensagem automática da Central Systech.</p>
</body></html>`
  };
}

/** Tarefas lançadas pelo PMO para um técnico. */
export function emailTarefasLancadas(p: Projeto, nome: string, tarefas: Atividade[], autor: string) {
  const linhas = tarefas.map(t => `<tr><td style="${BORDA};padding:6px 10px">${esc(t.nome)}</td><td style="${BORDA};padding:6px 10px">${esc(dma(t.inicio))}</td><td style="${BORDA};padding:6px 10px">${esc(dma(t.termino))}</td></tr>`).join('');
  return {
    assunto: `[Central Systech] ${tarefas.length === 1 ? 'Nova tarefa' : `${tarefas.length} novas tarefas`} para você · ${p.codigo}`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:12px;${FONTE}">
<p style="margin:0 0 4px;font-size:18px"><b>${tarefas.length === 1 ? 'Nova tarefa' : 'Novas tarefas'} para você</b></p>
<p style="margin:0 0 14px;line-height:1.5">Olá, ${esc(nome)}. ${esc(autor)} lançou ${tarefas.length === 1 ? 'uma tarefa' : `${tarefas.length} tarefas`} para você no projeto <b>${esc(p.codigo)} · ${esc(p.nome)}</b>.</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:640px;${FONTE}">
<tr style="background:#F3F3F3"><th align="left" style="${BORDA};padding:6px 10px">Tarefa</th><th align="left" style="${BORDA};padding:6px 10px">Início</th><th align="left" style="${BORDA};padding:6px 10px">Término previsto</th></tr>
${linhas}
</table>
${botao('Abrir em Atualizar status', `${linkProjeto(p.codigo).split('#')[0]}#/atualizar`)}
<p style="margin:0;font-size:12px;color:#777777">Mensagem automática da Central Systech.</p>
</body></html>`
  };
}
