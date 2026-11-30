# Análise de Editais — Central Systech

Esta funcionalidade está disponível em **Técnico → Análise de Editais** (`#/analise-editais`). O módulo oferece:

- cadastro do edital (órgão, número, objeto e tecnologia/fabricante);
- itens técnicos com classificação, texto original, justificativa, solicitação e link de documentação;
- três modelos de pergunta: esclarecimento técnico, revisão de requisito e comprovação de atendimento;
- histórico de análises compartilhado e trilha de alterações por registro;
- montagem de e-mail com **somente os itens classificados como Questionamento**, para revisão/cópia manual no Outlook.

O portal **não envia e-mails** desse módulo automaticamente e **não determina atendimento técnico**.
O status `Enviado`/`Respondido` é definido manualmente pelo técnico e não é uma confirmação de envio do Outlook.

## Preparar o SharePoint

Acesse a pasta `provisionamento` e execute no **PowerShell 7** (com `PnP.PowerShell`):

```powershell
.\instalar-analises-editais.ps1 -SiteUrl "https://gruposystech.sharepoint.com/sites/TesteProjetos" -ClientId "<ID-da-aplicacao-Entra>"
```

Esse script atualiza **somente** a lista `Portal Analises Editais` e suas colunas: `AnaliseId` (Texto), `Status` (Texto), `Conteudo` (Múltiplas linhas) e `AtualizadoPor` (Texto), além de `Title` padrão. O script completo `provisionar-portal.ps1` também foi atualizado para criá-la em novos provisionamentos.

**Permissões:** a rota é visível somente ao perfil `Técnico`. Como as requisições usam Microsoft Graph com token delegado, restringir dados de forma efetiva exige configurar as permissões da lista SharePoint para o grupo de técnicos e não conceder a outros perfis acesso direto aos itens. O front-end não é uma barreira de segurança para consultas Graph externas.

## Modo piloto

As análises ficam no `localStorage` do navegador, sem acesso ao SharePoint. Restaurar o piloto também limpa essas análises.

## Uso

1. Acesse `Análise de Editais`, crie um registro e informe ao menos órgão e número do edital para salvar o rascunho.
2. Adicione requisitos com `+ Adicionar item` (inicia como `Em análise`) ou use `+ Adicionar questionamento` quando ele deve entrar no e-mail.
3. Somente os itens classificados como `Questionamento` entram no e-mail. Na seção `E-mail padronizado`, confira a lista de itens selecionados. Para incluir um item já cadastrado, altere sua classificação para `Questionamento` ou clique em `Incluir no e-mail` no próprio item.
4. Preencha número, requisito, justificativa e pergunta dos questionamentos. Opcionalmente, adicione a referência oficial consultada na Wiki.
5. Clique em `Gerar e-mail`, revise o texto e copie assunto e corpo para o Outlook. **Depois da primeira geração, a prévia acompanha automaticamente as alterações**: adicionar, editar, mudar a classificação ou remover um questionamento. Se um item ficar incompleto, o portal mostra suas pendências em vez de manter um texto antigo. Não é necessário salvar antes de atualizar a prévia.
6. Salve a análise, altere sua situação conforme o andamento e consulte o histórico.

Os dados ficam no SharePoint depois da criação da lista. Não há novas dependências nem alterações no login, na agenda ou no envio de e-mails atual.
