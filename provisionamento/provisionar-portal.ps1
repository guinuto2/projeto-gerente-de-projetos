<#
.SYNOPSIS
  Cria (ou atualiza) no site do SharePoint as listas e a biblioteca que o Portal do Escritório de Projetos usa como banco de dados.
  v3.2: corrige a coluna Gate, adiciona AprovadoPor/DataAprovacao/Parecer e repara gates antigos.
  v3.6: cria os gates G1..G4 que faltarem para cada projeto da lista.
  v3.7: aponta e (com -LimparGatesDuplicados) remove gates repetidos; cria a visão 'Por projeto'.
  v3.14: tipos de projeto VMware, Omnissa e Client (substitui 'VMware / EUC').
  v3.19: colunas da reunião do Teams em Portal Atividades.
  v3.23: coluna ReuniaoTipo (Implementação, Alinhamento, Interna, Execução).
  v3.24: lista Portal Tecnicos (Nome, E-mail, Função, Ativo) com os técnicos da Systech.
  v3.33: colunas da atualização semanal e do responsável em Portal Atividades.
  v3.37: lista Portal Historico (log de mudanças de cada projeto).
  v3.41: verificação de colunas pelo nome interno; coluna TipoMudanca no histórico ("Tipo" colidia com a coluna oculta DocIcon).
  v3.47: coluna DataAssinatura (assinatura do contrato) em Portal Projetos.
  v3.48: colunas TeveReuniao e Realizado em Portal Atividades.
  v3.50: colunas ItemCodigo, Antes e Depois em Portal Historico (acompanhamento das subatividades).
  v3.53: coluna AvisoAtraso em Portal Atividades (aviso de atraso ao PMO).
  v3.59: colunas Lancada e Predecessoras em Portal Atividades.
  v3.61: coluna ModeloFaturamento em Portal Projetos.
  v3.63: coluna HorasPlanejadas em Portal Atividades.
  v3.73: biblioteca "Wiki Tecnicos" com os arquivos da pasta wiki-arquivos (Wiki dos técnicos).
  v3.81: coluna Parceiro em Portal Projetos (terceirização).
  v3.82: lista Portal Wiki (documentos da Wiki editados pelos técnicos).
  v3.85: coluna Função de Portal Tecnicos aceita PMO e funções combinadas (preenchimento livre).
  v3.88: coluna Prazo em Portal Pendencias.
  v3.93: coluna Descricao na biblioteca Wiki Tecnicos.
  v4.5: listas Portal Notificacoes e Portal Modelos, coluna UltimoStatusReport, biblioteca Portal Clientes
        e liberação de um órgão:  -Cliente trf1.jus.br -UsuariosCliente 'fiscal@trf1.jus.br,gestor@trf1.jus.br'
  Áreas técnicas: especialidade em Portal Tecnicos, cadastros de comerciais e fabricantes,
        projetos simplificados por área e Wikis independentes de Storage e Client; Servidores compartilha a Wiki VMware.

.EXEMPLOS
  # cria apenas as listas e bibliotecas das Wikis de Storage e Client, sem copiar conteúdo
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -SomenteWikisBUs

  # somente as novas estruturas por área; não executa as rotinas de reparo ou carga de dados antigas
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -SomenteAreasTecnicas

  # cria as listas administrativas e copia os usuários, sem retirar as funções antigas
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -SomenteCadastrosAdministrativos

  # somente DEPOIS de atualizar e testar o front-end com as novas listas:
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -ConcluirSeparacaoFuncoes

  # restringe somente o tipo dos projetos na lista original, sem alterar registros
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -SomenteTiposProjetos

  # o mesmo que -FuncaoComoEspecialidade (separa PMO/patrocinadores, restringe a Função e tira a Especialidade)
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -SomenteFuncoesTecnicos

  # a Função de Portal Tecnicos passa a ser a especialidade: separa PMO/patrocinadores, tira essas funções e
  # "Gerente de projeto", copia a Especialidade técnica para a Função e remove a coluna Especialidade
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -FuncaoComoEspecialidade

  # cadastra apenas os fabricantes da BU Storage; preserva categorias e registros existentes
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -SomenteFabricantesStorage

  # só a estrutura (listas vazias)
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>"

  # remover gates repetidos do mesmo projeto (mantém o mais avançado)
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -LimparGatesDuplicados

  # estrutura + piloto TRF1 + upload do Design & Build na pasta 02 · Planejamento
  .\provisionar-portal.ps1 -SiteUrl "https://suaempresa.sharepoint.com/sites/TesteProjetos" -ClientId "<id do app PnP>" -Piloto -ArquivoDesignBuild "C:\docs\Design__Build-VMware_Cloud_Foundation-TRF1_v2.docx"

.REQUISITOS
  PowerShell 7.4+, Install-Module PnP.PowerShell -Scope CurrentUser e um app do PnP registrado no Entra ID
  (Register-PnPEntraIDAppForInteractiveLogin). Pode rodar mais de uma vez: o que já existe é mantido.
#>
param(
  [Parameter(Mandatory = $true)] [string] $SiteUrl,
  [Parameter(Mandatory = $true)] [string] $ClientId,
  [switch] $Piloto,
  [string] $ArquivoDesignBuild = '',
  # remove itens repetidos em Portal Gates (mesmo projeto e mesmo gate), mantendo o mais avançado
  [switch] $LimparGatesDuplicados,
  # v4.5: libera um órgão (domínio de e-mail, ex.: trf1.jus.br) na biblioteca Portal Clientes,
  # com leitura só para as pessoas informadas (e-mails separados por vírgula)
  [string] $Cliente = '',
  [string] $UsuariosCliente = '',
  # Modo legado, descontinuado para não reintroduzir funções administrativas.
  [switch] $SomenteFuncoesPatrocinadores,
  # Cria apenas as estruturas novas; mantém as listas e cadastros existentes.
  [switch] $SomenteAreasTecnicas,
  # Cria somente as listas e bibliotecas das Wikis de Storage e Client.
  [switch] $SomenteWikisBUs,
  # Cria Portal PMO e Portal Patrocinadores e copia os cadastros sem alterar a origem.
  [switch] $SomenteCadastrosAdministrativos,
  # Executar apenas após atualizar o front-end para ler as novas listas.
  [switch] $ConcluirSeparacaoFuncoes,
  # Restringe exclusivamente a coluna TipoProjeto da lista original.
  [switch] $SomenteTiposProjetos,
  # Restringe somente Funcao em Portal Tecnicos, sem reclassificar itens.
  [switch] $SomenteFuncoesTecnicos,
  # Popula exclusivamente Portal Fabricantes com os fabricantes da BU Storage.
  [switch] $SomenteFabricantesStorage,
  # Função de Portal Tecnicos = especialidade (VMware, Servidor, Client, Storage, Servidor/VMware); remove Especialidade técnica.
  [switch] $FuncaoComoEspecialidade
)
$ErrorActionPreference = 'Stop'
$modosIncrementais = @($SomenteAreasTecnicas, $SomenteWikisBUs, $SomenteCadastrosAdministrativos, $ConcluirSeparacaoFuncoes, $SomenteFuncoesPatrocinadores, $SomenteTiposProjetos, $SomenteFuncoesTecnicos, $SomenteFabricantesStorage, $FuncaoComoEspecialidade) | Where-Object { $_ }
if (@($modosIncrementais).Count -gt 1 -or (@($modosIncrementais).Count -gt 0 -and ($Piloto -or $LimparGatesDuplicados -or $Cliente -or $UsuariosCliente -or $ArquivoDesignBuild))) {
  throw 'Use apenas um modo incremental, sem os demais modos de provisionamento.'
}
if ($SomenteFuncoesPatrocinadores) {
  throw 'Modo descontinuado. Use -SomenteCadastrosAdministrativos para criar e copiar os cadastros separados.'
}
Import-Module PnP.PowerShell
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

$FASES = @('Iniciação', 'Planejamento', 'Execução', 'Monitoramento', 'Encerramento')
$PASTAS = @('01 · Iniciação', '02 · Planejamento', '03 · Execução', '04 · Monitoramento e controle', '05 · Encerramento')
$BIB = 'Documentos de Projetos'
# Opções da coluna Função. O nome legado "Patrocinador" foi retirado.
$FUNCOES_TECNICOS = [string[]]@('VMware', 'Servidor', 'Client', 'Storage', 'Servidor/VMware')
$FUNCOES_PATROCINADORES = [string[]]@('Patrocinador VMware', 'Patrocinador Geral')
$FUNCOES_ADMIN = [string[]]@('PMO', 'Patrocinador VMware', 'Patrocinador Geral')

function Lista([string]$Titulo, [string]$Url, [string]$Modelo = 'GenericList') {
  if (-not (Get-PnPList -Identity $Titulo -ErrorAction SilentlyContinue)) {
    Write-Host "Criando $Titulo" -ForegroundColor Cyan
    New-PnPList -Title $Titulo -Url $Url -Template $Modelo -OnQuickLaunch | Out-Null
  } else { Write-Host "$Titulo já existe" -ForegroundColor DarkGray }
}
# Compara só o NOME INTERNO: no SharePoint em português, colunas ocultas têm nomes de exibição genéricos
# (ex.: DocIcon aparece como "Tipo") e a busca por -Identity confundia as duas.
function Tem([string]$L, [string]$N) { [bool](@(Get-PnPField -List $L -ErrorAction SilentlyContinue) | Where-Object { $_.InternalName -eq $N }) }
function Campo([string]$L, [string]$N, [string]$Rot, [string]$Tipo, [string[]]$Opcoes = $null) {
  if (Tem $L $N) { return }
  if ($Tipo -eq 'Choice') { Add-PnPField -List $L -InternalName $N -DisplayName $Rot -Type Choice -Choices $Opcoes -AddToDefaultView | Out-Null }
  else { Add-PnPField -List $L -InternalName $N -DisplayName $Rot -Type $Tipo -AddToDefaultView | Out-Null }
}
function CampoData([string]$L, [string]$N, [string]$Rot) {
  if (Tem $L $N) { return }
  Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='DateTime' Format='DateOnly' DisplayName='$Rot' Name='$N' StaticName='$N' />" | Out-Null
}
# Troca as opções de uma coluna de escolha editando o esquema (SchemaXml) — funciona em qualquer versão do PnP.
function Atualizar-Opcoes([string]$Lista, [string]$Interno, [string[]]$Opcoes) {
  $campo = Get-PnPField -List $Lista -Identity $Interno
  $xml = [xml]$campo.SchemaXml
  $no = $xml.DocumentElement.SelectSingleNode('CHOICES')
  if (-not $no) { $no = $xml.CreateElement('CHOICES'); [void]$xml.DocumentElement.AppendChild($no) }
  $no.RemoveAll()
  foreach ($o in $Opcoes) { $c = $xml.CreateElement('CHOICE'); $c.InnerText = $o; [void]$no.AppendChild($c) }
  $campo.SchemaXml = $xml.OuterXml
  $campo.Update()
  Invoke-PnPQuery
  Write-Host "  opções de ${Interno}: $($Opcoes -join ', ')" -ForegroundColor DarkGray
}

# A lista original fica reservada a implementações VMware e Omnissa.
$TIPOS_PROJETOS_ORIGINAIS = [string[]]@('VMware', 'Omnissa')
function Restringir-TiposProjetos {
  $lista = 'Portal Projetos'
  $campo = Get-PnPField -List $lista -Identity 'TipoProjeto' -ErrorAction Stop
  [xml]$schema = $campo.SchemaXml
  if ($schema.DocumentElement.GetAttribute('Type') -ne 'Choice') {
    throw "A coluna TipoProjeto de '$lista' não é do tipo Choice. Nenhuma alteração foi feita."
  }
  # Informa registros legados sem editar, excluir ou transferir itens e seus vínculos.
  $legados = @(Get-PnPListItem -List $lista -PageSize 500 -Fields 'Codigo','TipoProjeto' | Where-Object {
    [string]$_['TipoProjeto'] -notin $TIPOS_PROJETOS_ORIGINAIS
  })
  foreach ($item in $legados) {
    Write-Warning "Projeto existente ID $($item.Id), código $($item['Codigo']), tipo '$($item['TipoProjeto'])': mantido sem alteração. Revise antes de editar seu cadastro."
  }
  $raiz = $schema.DocumentElement
  $no = $raiz.SelectSingleNode('CHOICES')
  if (-not $no) { $no = $schema.CreateElement('CHOICES'); [void]$raiz.AppendChild($no) }
  $no.RemoveAll()
  foreach ($tipo in $TIPOS_PROJETOS_ORIGINAIS) {
    $opcao = $schema.CreateElement('CHOICE'); $opcao.InnerText = $tipo; [void]$no.AppendChild($opcao)
  }
  $raiz.SetAttribute('FillInChoice', 'FALSE')
  $padrao = $raiz.SelectSingleNode('Default')
  if ($padrao -and $padrao.InnerText -and $padrao.InnerText -notin $TIPOS_PROJETOS_ORIGINAIS) { $padrao.InnerText = 'VMware' }
  $campo.SchemaXml = $schema.OuterXml
  $campo.Update()
  Invoke-PnPQuery
  $confirmacao = Get-PnPField -List $lista -Identity 'TipoProjeto' -ErrorAction Stop
  [xml]$final = $confirmacao.SchemaXml
  $opcoes = @($final.DocumentElement.SelectNodes('CHOICES/CHOICE') | ForEach-Object { $_.InnerText })
  if ($opcoes.Count -ne 2 -or ($opcoes -join '|') -ne ($TIPOS_PROJETOS_ORIGINAIS -join '|') -or $final.DocumentElement.GetAttribute('FillInChoice') -ne 'FALSE') {
    throw 'Não foi possível confirmar as opções restritas da coluna TipoProjeto.'
  }
  Write-Host 'Portal Projetos: somente VMware e Omnissa nas opções de Tipo.' -ForegroundColor Green
}

if ($SomenteTiposProjetos) {
  Restringir-TiposProjetos
  return
}

function Projeto([string]$L) {
  if (Tem $L 'Projeto') { return }
  $alvo = Get-PnPList -Identity 'Portal Projetos'
  Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='Lookup' DisplayName='Projeto' Name='Projeto' StaticName='Projeto' List='{$($alvo.Id)}' ShowField='Codigo' Indexed='TRUE' Required='TRUE' />" | Out-Null
}
function Titulo([string]$L, [string]$Rot) { Set-PnPField -List $L -Identity 'Title' -Values @{ Title = $Rot } | Out-Null }

# ------------------------------------------------------------ novas estruturas por área técnica
# A especialidade é independente de Funcao (papel/RBAC do portal).
# Não reclassifica técnicos existentes nem preenche cadastros automaticamente.
function CampoLookupArea([string]$L, [string]$N, [string]$Rot, [string]$Destino) {
  if (Tem $L $N) { return }
  $alvo = Get-PnPList -Identity $Destino -ErrorAction Stop
  Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='Lookup' DisplayName='$Rot' Name='$N' StaticName='$N' List='{$($alvo.Id)}' ShowField='Title' />" | Out-Null
}

function CampoAtivoArea([string]$L) {
  if (Tem $L 'Ativo') { return }
  Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='Boolean' DisplayName='Ativo' Name='Ativo' StaticName='Ativo'><Default>1</Default></Field>" | Out-Null
}

function VisaoArea([string]$L, [string]$Nome, [string[]]$Campos) {
  if (Get-PnPView -List $L -Identity $Nome -ErrorAction SilentlyContinue) { return }
  Add-PnPView -List $L -Title $Nome -Fields $Campos -SetAsDefault | Out-Null
}

function ProjetoArea([string]$L, [string]$Url) {
  Lista $L $Url
  Titulo $L 'Nome do projeto'
  # Identificação e fabricante: vínculos por ID com os cadastros compartilhados.
  Campo $L 'Cliente' 'Cliente' 'Text'
  # Vínculo com o cadastro de clientes (o texto Cliente continua com o nome, para leitura rápida na lista).
  CampoLookupArea $L 'ClienteCadastro' 'Cliente (cadastro)' 'Portal Cadastro Clientes'
  CampoLookupArea $L 'ResponsavelTecnico' 'Responsável pré-venda' 'Portal Tecnicos'
  Set-PnPField -List $L -Identity 'ResponsavelTecnico' -Values @{ Title = 'Responsável pré-venda' } -ErrorAction SilentlyContinue | Out-Null
  CampoLookupArea $L 'Comercial' 'Comercial' 'Portal Comerciais'
  CampoLookupArea $L 'Fabricante' 'Fabricante' 'Portal Fabricantes'
  # Projeto
  Campo $L 'Descricao' 'Descrição' 'Note'
  Campo $L 'SolucaoProposta' 'Solução proposta' 'Note'
  # Situação e prazos (sem Gates, fases ou atividades do projeto de implementação).
  Campo $L 'Status' 'Status' 'Choice' @('Aberto', 'Em andamento', 'Aguardando cliente', 'Aguardando fabricante', 'Concluído', 'Cancelado')
  Campo $L 'Resultado' 'Resultado' 'Note'
  CampoData $L 'DataAbertura' 'Data de abertura'
  # Modified é a coluna nativa do SharePoint: a última atualização é automática.
  CampoData $L 'Prazo' 'Prazo'
  # Data do edital (licitações); em branco quando o projeto não tem edital.
  CampoData $L 'DataEdital' 'Data do edital'
  Campo $L 'ProximoMarco' 'Próximo marco' 'Text'
  Campo $L 'Acompanhamento' 'Acompanhamento' 'Note'
  VisaoArea $L 'Projetos por área' @('Cliente', 'ResponsavelTecnico', 'Comercial', 'Fabricante', 'LinkTitle', 'Descricao', 'SolucaoProposta', 'Status', 'Resultado', 'DataAbertura', 'Modified', 'Prazo', 'DataEdital', 'ProximoMarco', 'Acompanhamento')
}

# ------------------------------------------------------------ cadastros administrativos separados
function Separar-PartesFuncao($Valor) {
  # Mesmo conjunto de separadores utilizado pelo front-end para funções combinadas.
  @($Valor | ForEach-Object { ([string]$_) -split '[,;|]+|(?<!Servidor)(?<!Servidores)/|/(?!(?:VMware)(?:$|[,;|/]))' -replace '^\s+|\s+$', '' } | Where-Object { $_ })
}

# Atualiza somente o esquema. Valores legados não são convertidos automaticamente.
function Restringir-FuncoesTecnicos {
  $L = 'Portal Tecnicos'
  $campo = Get-PnPField -List $L -Identity 'Funcao' -ErrorAction Stop
  [xml]$schema = $campo.SchemaXml
  $raiz = $schema.DocumentElement
  if ($raiz.GetAttribute('Type') -ne 'Choice') { throw 'A coluna Funcao deve ser Choice. Nenhuma alteração foi feita.' }
  $itens = @(Get-PnPListItem -List $L -PageSize 500 -Fields 'Title','Funcao')
  $admin = @($itens | Where-Object { @(Separar-PartesFuncao $_['Funcao'] | Where-Object { $_ -in $FUNCOES_ADMIN -or $_ -eq 'Patrocinador' }).Count -gt 0 })
  if ($admin.Count) { throw 'Ainda existem cadastros administrativos em Portal Tecnicos. Confira as novas listas e execute -ConcluirSeparacaoFuncoes antes de restringir as opções.' }
  foreach ($item in $itens) {
    if ([string]$item['Funcao'] -notin $FUNCOES_TECNICOS) {
      Write-Warning "Item $($item.Id) ($($item['Title'])) com função '$($item['Funcao'])': mantido. Selecione manualmente a especialidade correta."
    }
  }
  $no = $raiz.SelectSingleNode('CHOICES')
  if (-not $no) { $no = $schema.CreateElement('CHOICES'); [void]$raiz.AppendChild($no) }
  $no.RemoveAll()
  foreach ($funcao in $FUNCOES_TECNICOS) {
    $c = $schema.CreateElement('CHOICE'); $c.InnerText = $funcao; [void]$no.AppendChild($c)
  }
  $raiz.SetAttribute('FillInChoice', 'FALSE')
  $padrao = $raiz.SelectSingleNode('Default')
  if ($padrao -and $padrao.InnerText -notin $FUNCOES_TECNICOS) { [void]$raiz.RemoveChild($padrao) }
  $campo.SchemaXml = $schema.OuterXml
  $campo.Update()
  Invoke-PnPQuery
  $confirmacao = Get-PnPField -List $L -Identity 'Funcao' -ErrorAction Stop
  [xml]$final = $confirmacao.SchemaXml
  $opcoes = @($final.DocumentElement.SelectNodes('CHOICES/CHOICE') | ForEach-Object { $_.InnerText })
  if (($opcoes -join '|') -cne ($FUNCOES_TECNICOS -join '|') -or $final.DocumentElement.GetAttribute('FillInChoice') -ne 'FALSE') {
    throw 'Não foi possível confirmar as cinco opções da coluna Funcao.'
  }
  Write-Host 'Portal Tecnicos: VMware, Servidor, Client, Storage e Servidor/VMware.' -ForegroundColor Green
}


function Provisionar-CadastrosAdministrativos {
  $L = 'Portal PMO'; Lista $L 'Lists/PortalPMO'; Titulo $L 'Nome'
  Campo $L 'Email' 'E-mail' 'Text'
  Campo $L 'Funcao' 'Função' 'Choice' @('PMO')
  CampoAtivoArea $L
  VisaoArea $L 'Cadastro de PMO' @('LinkTitle', 'Email', 'Funcao', 'Ativo')

  $L = 'Portal Patrocinadores'; Lista $L 'Lists/PortalPatrocinadores'; Titulo $L 'Nome'
  Campo $L 'Email' 'E-mail' 'Text'
  if (-not (Tem $L 'Funcao')) {
    # Uma pessoa pode acumular os dois papéis, sem duplicar o cadastro por e-mail.
    Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='MultiChoice' DisplayName='Função' Name='Funcao' StaticName='Funcao' FillInChoice='FALSE'><CHOICES><CHOICE>Patrocinador VMware</CHOICE><CHOICE>Patrocinador Geral</CHOICE></CHOICES></Field>" | Out-Null
  }
  CampoAtivoArea $L
  VisaoArea $L 'Cadastro de patrocinadores' @('LinkTitle', 'Email', 'Funcao', 'Ativo')
}

function Conferir-CadastroAdministrativo([string]$L, $Origem, [string[]]$Papeis) {
  $email = ([string]$Origem['Email']).Trim()
  $nome = ([string]$Origem['Title']).Trim()
  if (-not $email -or -not $nome) { throw "Cadastro administrativo sem nome/e-mail em Portal Tecnicos (item $($Origem.Id)). Corrija antes de migrar." }
  $encontrados = @(Get-PnPListItem -List $L -PageSize 500 | Where-Object { ([string]$_['Email']).Trim() -eq $email })
  if ($encontrados.Count -gt 1) { throw "Mais de um cadastro para '$email' em '$L'. Corrija antes de continuar." }
  if ($encontrados.Count -eq 0) {
    if ($L -eq 'Portal PMO') { $funcao = 'PMO' } else { $funcao = [string[]]$Papeis }
    Add-PnPListItem -List $L -Values @{ Title = $nome; Email = $email; Funcao = $funcao; Ativo = [bool]$Origem['Ativo'] } -ErrorAction Stop | Out-Null
    $encontrados = @(Get-PnPListItem -List $L -PageSize 500 | Where-Object { ([string]$_['Email']).Trim() -eq $email })
  }
  if ($encontrados.Count -ne 1) { throw "Não foi possível confirmar a cópia de '$email' em '$L'." }
  $dest = $encontrados[0]
  $papeisDestino = @(Separar-PartesFuncao $dest['Funcao'])
  if (([string]$dest['Title']).Trim() -ne $nome -or [bool]$dest['Ativo'] -ne [bool]$Origem['Ativo'] -or @($Papeis | Where-Object { $_ -notin $papeisDestino }).Count -gt 0 -or @($papeisDestino | Where-Object { $_ -notin $Papeis }).Count -gt 0) {
    throw "Conflito de cadastro para '$email' em '$L'. Confira nome, estado Ativo e funções. Nenhum registro de origem será retirado nesta execução."
  }
}

function Migrar-CadastrosAdministrativos([switch]$RetirarOrigem) {
  $L = 'Portal Tecnicos'
  $lista = Get-PnPList -Identity $L -ErrorAction Stop
  $campo = Get-PnPField -List $L -Identity 'Funcao' -ErrorAction Stop
  if ($campo.TypeAsString -ne 'Choice') { throw 'A coluna Funcao de Portal Tecnicos deve ser Choice. Nenhuma origem será alterada.' }
  [xml]$schemaInicial = $campo.SchemaXml
  if (-not $schemaInicial.DocumentElement.SelectSingleNode('CHOICES')) { throw 'Esquema da coluna Funcao sem CHOICES.' }
  $itens = @(Get-PnPListItem -List $L -PageSize 500)
  $migracoes = @()
  foreach ($it in $itens) {
    $partes = @(Separar-PartesFuncao $it['Funcao'])
    if ($partes -contains 'Patrocinador') { throw "Função legada Patrocinador no item $($it.Id). Defina Patrocinador VMware ou Patrocinador Geral antes da migração." }
    $admin = @($FUNCOES_ADMIN | Where-Object { $_ -in $partes })
    if (-not $admin.Count) { continue }
    $tecnicas = @($partes | Where-Object { $_ -notin $FUNCOES_ADMIN })
    $migracoes += [pscustomobject]@{ Item = $it; Administrativas = $admin; Tecnicas = $tecnicas }
  }
  # Não resolve ambiguidades de identidade automaticamente.
  $duplicados = @($itens | Where-Object { ([string]$_['Email']).Trim() } | Group-Object { ([string]$_['Email']).Trim().ToLowerInvariant() } | Where-Object { $_.Count -gt 1 })
  foreach ($g in $duplicados) {
    if (@($migracoes | Where-Object { ([string]$_.Item['Email']).Trim() -eq $g.Name }).Count) { throw "E-mail duplicado em Portal Tecnicos: $($g.Name). Corrija antes de migrar." }
  }
  Provisionar-CadastrosAdministrativos
  foreach ($m in $migracoes) {
    if ($m.Administrativas -contains 'PMO') { Conferir-CadastroAdministrativo 'Portal PMO' $m.Item @('PMO') }
    $pat = @($m.Administrativas | Where-Object { $_ -in $FUNCOES_PATROCINADORES })
    if ($pat.Count) { Conferir-CadastroAdministrativo 'Portal Patrocinadores' $m.Item $pat }
  }
  if (-not $RetirarOrigem) {
    Write-Host 'Cadastros administrativos copiados e conferidos. Portal Tecnicos permanece intacto.' -ForegroundColor Green
    Write-Warning 'Atualize e teste o front-end para ler Portal PMO e Portal Patrocinadores antes de executar -ConcluirSeparacaoFuncoes.'
    return
  }

  # Preserva IDs de técnicos com funções mistas e impede reciclar responsáveis vinculados por Lookup.
  $idsRemover = @($migracoes | Where-Object { $_.Tecnicas.Count -eq 0 } | ForEach-Object { $_.Item.Id })
  if ($idsRemover.Count) {
    foreach ($outra in @(Get-PnPList)) {
      foreach ($f in @(Get-PnPField -List $outra.Id | Where-Object { $_.TypeAsString -in @('Lookup','LookupMulti') })) {
        [xml]$xml = $f.SchemaXml
        $alvo = $xml.DocumentElement.GetAttribute('List').Trim('{}')
        if ($alvo -ne [string]$lista.Id) { continue }
        foreach ($reg in @(Get-PnPListItem -List $outra.Id -PageSize 500 -Fields $f.InternalName)) {
          foreach ($v in @($reg[$f.InternalName])) {
            if ($v -and $v.LookupId -in $idsRemover) { throw "O técnico ID $($v.LookupId) está vinculado a '$($outra.Title)' (item $($reg.Id)). Revise o vínculo antes de concluir a separação." }
          }
        }
      }
    }
  }
  foreach ($m in $migracoes) {
    if ($m.Tecnicas.Count) {
      Set-PnPListItem -List $L -Identity $m.Item.Id -Values @{ Funcao = ($m.Tecnicas -join ';') } -ErrorAction Stop | Out-Null
    } else {
      # Lixeira, não exclusão definitiva. A cópia já foi confirmada pelo e-mail.
      Remove-PnPListItem -List $L -Identity $m.Item.Id -Recycle -Force -ErrorAction Stop | Out-Null
    }
  }
  # A separação mantém os registros técnicos, mas restringe as opções futuras.
  Restringir-FuncoesTecnicos
  Write-Host 'Separação concluída. Cadastros administrativos separados e opções técnicas restringidas.' -ForegroundColor Green
}

if ($SomenteCadastrosAdministrativos -or $ConcluirSeparacaoFuncoes) {
  Migrar-CadastrosAdministrativos -RetirarOrigem:$ConcluirSeparacaoFuncoes
  return
}

# Função = especialidade. Ordem: (1) separa PMO/patrocinadores para Portal PMO e Portal Patrocinadores e restringe as
# opções de Funcao às especialidades (tira PMO, patrocinadores e "Gerente de projeto"); (2) copia a Especialidade técnica
# para a Funcao de quem ainda não tem uma especialidade; (3) remove a coluna Especialidade só se tudo conferir.
# Cadastros só de PMO/patrocinador vão para a lixeira depois da cópia confirmada (como em -ConcluirSeparacaoFuncoes);
# nenhum técnico é excluído e quem ficar sem especialidade é listado para correção manual.
$MAPA_ESPECIALIDADE = @{ 'Servidores/VMware' = 'Servidor/VMware'; 'Servidor/VMware' = 'Servidor/VMware'; 'Servidores' = 'Servidor'; 'Servidor' = 'Servidor'; 'VMware' = 'VMware'; 'Storage' = 'Storage'; 'Client' = 'Client' }
function Unificar-FuncaoEspecialidade {
  $L = 'Portal Tecnicos'
  if (-not (Get-PnPList -Identity $L -ErrorAction SilentlyContinue)) { throw "A lista '$L' não existe." }
  Write-Host 'Etapa 1/3: separando PMO e patrocinadores e restringindo as opções de Função...' -ForegroundColor Cyan
  try { Migrar-CadastrosAdministrativos -RetirarOrigem }
  catch {
    Write-Warning "PMO/patrocinadores ainda não puderam sair de Portal Tecnicos: $($_.Exception.Message)"
    Write-Warning 'Corrija o item indicado e rode o script de novo. A remoção da Especialidade continua.'
  }
  $temEspecialidade = Tem $L 'Especialidade'
  Write-Host 'Etapa 2/3: copiando a especialidade para a Função...' -ForegroundColor Cyan
  $campos = @('Title', 'Funcao'); if ($temEspecialidade) { $campos += 'Especialidade' }
  $itens = @(Get-PnPListItem -List $L -PageSize 500 -Fields $campos)
  $conflitos = @(); $semEspecialidade = @(); $copiados = 0
  foreach ($it in $itens) {
    $funcao = ([string]$it['Funcao']).Trim()
    $esp = if ($temEspecialidade) { ([string]$it['Especialidade']).Trim() } else { '' }
    $alvo = if ($esp -and $MAPA_ESPECIALIDADE.ContainsKey($esp)) { $MAPA_ESPECIALIDADE[$esp] } else { '' }
    $partes = @(Separar-PartesFuncao $funcao)
    if ($partes.Count -and @($partes | Where-Object { $_ -notin $FUNCOES_TECNICOS }).Count -eq 0) {
      if ($alvo -and $alvo -notin $partes) { $conflitos += "Item $($it.Id) ($($it['Title'])): Função '$funcao' x Especialidade '$esp'" }
      continue
    }
    if ($alvo) {
      Set-PnPListItem -List $L -Identity $it.Id -Values @{ Funcao = $alvo } -ErrorAction Stop | Out-Null
      $copiados++
    } else {
      $semEspecialidade += "Item $($it.Id) ($($it['Title'])): função atual '$funcao'"
    }
  }
  Write-Host "Especialidade copiada para a Função em $copiados técnico(s)." -ForegroundColor Green
  foreach ($x in $semEspecialidade) { Write-Warning "Sem especialidade: $x. Escolha a Função (VMware, Servidor, Client, Storage ou Servidor/VMware) na lista." }
  if (-not $temEspecialidade) { Write-Host 'A coluna Especialidade técnica não existe; nada a remover.' -ForegroundColor Green; return }
  # Função e Especialidade diferentes: vale a Função (é ela a especialidade daqui para frente)
  foreach ($x in $conflitos) { Write-Warning "Mantida a Função (diferente da Especialidade): $x" }
  # confere de novo: quem não tinha especialidade na Função precisa ter recebido a da coluna Especialidade
  $pendentes = @(Get-PnPListItem -List $L -PageSize 500 -Fields 'Title','Funcao','Especialidade' | Where-Object {
    $e = ([string]$_['Especialidade']).Trim(); $f = @(Separar-PartesFuncao $_['Funcao'])
    $e -and $MAPA_ESPECIALIDADE.ContainsKey($e) -and (-not $f.Count -or @($f | Where-Object { $_ -notin $FUNCOES_TECNICOS }).Count -gt 0)
  })
  if ($pendentes.Count) { throw "Conferência falhou em $($pendentes.Count) técnico(s); a coluna Especialidade foi mantida." }
  Write-Host 'Etapa 3/3: removendo a coluna Especialidade técnica...' -ForegroundColor Cyan
  Remove-PnPField -List $L -Identity 'Especialidade' -Force -ErrorAction Stop
  Write-Host 'Portal Tecnicos: a Função agora é a especialidade. Coluna Especialidade técnica removida.' -ForegroundColor Green
}

if ($FuncaoComoEspecialidade -or $SomenteFuncoesTecnicos) {
  Unificar-FuncaoEspecialidade
  return
}

# Carga incremental do cadastro de fabricantes. Não altera o esquema das listas.
function Cadastrar-FabricantesStorage {
  $L = 'Portal Fabricantes'
  Write-Host "Cadastrando fabricantes Storage em $SiteUrl / $L ..." -ForegroundColor Cyan
  $listaFabricantes = Get-PnPList -Identity $L -ErrorAction Stop
  Write-Host "Lista encontrada: $($listaFabricantes.Title) (ID $($listaFabricantes.Id))"
  $campo = Get-PnPField -List $L -Identity 'TipoFabricante' -ErrorAction Stop
  $ativo = Get-PnPField -List $L -Identity 'Ativo' -ErrorAction Stop
  [xml]$schema = $campo.SchemaXml
  $opcoes = @($schema.DocumentElement.SelectNodes('CHOICES/CHOICE') | ForEach-Object { $_.InnerText })
  if ($campo.TypeAsString -ne 'MultiChoice' -or $ativo.TypeAsString -ne 'Boolean' -or 'Storage' -notin $opcoes) {
    throw "O cadastro '$L' não possui a estrutura esperada. Nenhum fabricante foi alterado."
  }
  $fabricantes = @('Dell', 'Lenovo', 'IBM', 'Hitachi', 'Commvault', 'Infinidat', 'Brocade', 'Huawei', 'Veeam', 'HPE', 'NetApp', 'Pure Storage')
  $itens = @(Get-PnPListItem -List $L -PageSize 500 -Fields 'Title','TipoFabricante','Ativo' -ErrorAction Stop)
  # Valida duplicidades e valores antes de efetuar qualquer gravação.
  $plano = @()
  foreach ($nome in $fabricantes) {
    $encontrados = @($itens | Where-Object { ([string]$_['Title']).Trim() -eq $nome })
    if ($encontrados.Count -gt 1) { throw "Fabricante duplicado: '$nome'. Revise o cadastro antes de continuar. Nenhum fabricante foi alterado." }
    if ($encontrados.Count -eq 0) {
      $plano += [pscustomobject]@{ Nome = $nome; Item = $null; Tipos = [string[]]@('Storage') }
      continue
    }
    $item = $encontrados[0]
    $tipos = [string[]]@($item['TipoFabricante'] | Where-Object { $_ -and ([string]$_).Trim() })
    if ('Storage' -in $tipos) { continue }
    if (@($tipos | Where-Object { $_ -notin $opcoes }).Count -gt 0) {
      throw "Fabricante '$nome' possui categorias fora do esquema. Revise o cadastro. Nenhum fabricante foi alterado."
    }
    $plano += [pscustomobject]@{ Nome = $nome; Item = $item; Tipos = [string[]](@($tipos) + @('Storage')) }
  }
  $criados = 0; $atualizados = 0
  foreach ($acao in $plano) {
    try {
      if ($null -eq $acao.Item) {
        $gravado = Add-PnPListItem -List $L -Values @{ Title = $acao.Nome; TipoFabricante = [string[]]$acao.Tipos; Ativo = $true } -ErrorAction Stop
        if (-not $gravado -or -not $gravado.Id) { throw 'A inclusão não retornou o ID do item.' }
        $id = $gravado.Id
      } else {
        # Preserva ID, nome, estado Ativo e categorias anteriores, inclusive vínculos Lookup.
        $id = $acao.Item.Id
        Set-PnPListItem -List $L -Identity $id -Values @{ TipoFabricante = [string[]]$acao.Tipos } -ErrorAction Stop | Out-Null
      }
      $conferido = Get-PnPListItem -List $L -Id $id -Fields 'Title','TipoFabricante','Ativo' -ErrorAction Stop
      $tiposGravados = @($conferido['TipoFabricante'])
      if (([string]$conferido['Title']).Trim() -ne $acao.Nome -or @($acao.Tipos | Where-Object { $_ -notin $tiposGravados }).Count -gt 0) {
        throw 'A leitura do item não confirmou o nome e todas as categorias esperadas.'
      }
      if ($null -eq $acao.Item) {
        if ($conferido['Ativo'] -ne $true) { throw 'A leitura não confirmou o novo fabricante como ativo.' }
        $criados++
        Write-Host "Criado e confirmado: $($acao.Nome) (ID $id)" -ForegroundColor Green
      } else {
        $atualizados++
        Write-Host "Categoria Storage confirmada: $($acao.Nome) (ID $id)" -ForegroundColor Green
      }
    } catch {
      throw "Falha ao cadastrar/conferir '$($acao.Nome)' em '$SiteUrl': $($_.Exception.Message). Confirmados até agora: $criados novos e $atualizados atualizados. É seguro repetir o modo incremental após corrigir a causa."
    }
  }
  # Nova leitura do servidor: não depende da visão atual da lista nem do retorno dos cmdlets de gravação.
  $final = @(Get-PnPListItem -List $L -PageSize 500 -Fields 'Title','TipoFabricante','Ativo' -ErrorAction Stop)
  $confirmados = 0
  foreach ($nome in $fabricantes) {
    $registros = @($final | Where-Object { ([string]$_['Title']).Trim() -eq $nome })
    if ($registros.Count -ne 1 -or 'Storage' -notin @($registros[0]['TipoFabricante'])) {
      Write-Warning "Não confirmado ou duplicado: $nome"
      continue
    }
    $confirmados++
    $registro = $registros[0]
    Write-Host "  $nome | ID $($registro.Id) | $(@($registro['TipoFabricante']) -join ', ') | Ativo: $($registro['Ativo'])"
    if ($registro['Ativo'] -ne $true) { Write-Warning "'$nome' está inativo; o estado existente foi preservado." }
  }
  if ($confirmados -ne $fabricantes.Count) { throw "Conferência incompleta: $confirmados de $($fabricantes.Count) fabricantes com Storage. Confira os avisos acima." }
  Write-Host "Fabricantes Storage: $confirmados/$($fabricantes.Count) confirmados no SharePoint ($criados novos, $atualizados atualizados, $($fabricantes.Count - $plano.Count) existentes)." -ForegroundColor Green
}

if ($SomenteFabricantesStorage) {
  Cadastrar-FabricantesStorage
  return
}

# Chave de comparação do nome do cliente: sem acento, sem pontuação, minúsculas e espaços simples
# (o mesmo critério do portal, em src/services/storage.ts).
function ChaveCliente([string]$v) {
  $n = ([string]$v).Normalize([Text.NormalizationForm]::FormD)
  $sb = New-Object Text.StringBuilder
  foreach ($ch in $n.ToCharArray()) { if ([Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -ne [Globalization.UnicodeCategory]::NonSpacingMark) { [void]$sb.Append($ch) } }
  return (($sb.ToString().ToLowerInvariant() -replace '[^a-z0-9]+', ' ').Trim())
}

# Liga os projetos que só têm o nome do cliente (texto) ao cadastro: acha pelo nome ou cria o cliente.
# Idempotente: projetos já vinculados não são tocados; nenhum item é excluído.
function Vincular-ClientesProjetos([string]$L) {
  if (-not (Get-PnPList -Identity $L -ErrorAction SilentlyContinue) -or -not (Tem $L 'ClienteCadastro')) { return }
  $C = 'Portal Cadastro Clientes'
  $mapa = @{}
  foreach ($c in @(Get-PnPListItem -List $C -PageSize 500 -Fields 'Title')) { $k = ChaveCliente $c['Title']; if ($k -and -not $mapa.ContainsKey($k)) { $mapa[$k] = $c.Id } }
  $criados = 0; $vinculados = 0
  foreach ($it in @(Get-PnPListItem -List $L -PageSize 500 -Fields 'Cliente', 'ClienteCadastro')) {
    if ($it['ClienteCadastro']) { continue }
    $nome = ([string]$it['Cliente']).Trim()
    $k = ChaveCliente $nome
    if (-not $k) { continue }
    if (-not $mapa.ContainsKey($k)) {
      $novo = Add-PnPListItem -List $C -Values @{ Title = $nome; Ativo = $true } -ErrorAction Stop
      $mapa[$k] = $novo.Id; $criados++
    }
    Set-PnPListItem -List $L -Identity $it.Id -Values @{ ClienteCadastro = $mapa[$k] } -UpdateType SystemUpdate -ErrorAction Stop | Out-Null
    $vinculados++
  }
  if ($vinculados) { Write-Host "${L}: $vinculados projeto(s) vinculado(s) ao cadastro de clientes ($criados cliente(s) novo(s))." -ForegroundColor Green }
}

# Servidores utiliza a Wiki original VMware. Não copia conteúdo, não altera permissões e não exclui estruturas antigas.
function Provisionar-WikisBUs {
  foreach ($area in @('Storage', 'Client')) {
    $L = "Portal Wiki $area"; Lista $L "Lists/PortalWiki$area"; Titulo $L 'Título'
    Campo $L 'DocId' 'Identificador' 'Text'
    Campo $L 'Descricao' 'Descrição' 'Note'
    Campo $L 'Conteudo' 'Conteúdo (JSON)' 'Note'
    Campo $L 'Excluido' 'Excluído' 'Boolean'
    Campo $L 'AtualizadoPor' 'Atualizado por' 'Text'
    $bib = "Wiki $area"; Lista $bib "Wiki$area" 'DocumentLibrary'
    Campo $bib 'Descricao' 'Descrição' 'Note'
  }
  Write-Host 'Wikis Storage e Client prontas. Servidores usa Portal Wiki e Wiki Tecnicos. Conteudo existente preservado.' -ForegroundColor Green
}
if ($SomenteWikisBUs) {
  Provisionar-WikisBUs
  return
}

function Provisionar-AreasTecnicas {
  if (-not (Get-PnPList -Identity 'Portal Tecnicos' -ErrorAction SilentlyContinue)) {
    throw "A lista 'Portal Tecnicos' não existe. Execute primeiro o provisionamento completo."
  }
  Provisionar-CadastrosAdministrativos
  # A especialidade fica na própria coluna Funcao de Portal Tecnicos: tira PMO/patrocinadores/Gerente de projeto
  # das opções e remove a coluna Especialidade técnica (copiando o valor para a Função antes).
  Unificar-FuncaoEspecialidade

  # Comerciais para preenchimento pela equipe; fabricantes Storage com carga inicial incremental.
  $L = 'Portal Comerciais'; Lista $L 'Lists/PortalComerciais'; Titulo $L 'Nome do comercial'
  Campo $L 'Email' 'E-mail' 'Text'
  CampoAtivoArea $L
  VisaoArea $L 'Cadastro de comerciais' @('LinkTitle', 'Email', 'Ativo')

  $L = 'Portal Fabricantes'; Lista $L 'Lists/PortalFabricantes'; Titulo $L 'Nome do fabricante'
  if (-not (Tem $L 'TipoFabricante')) {
    # Um fabricante pode atuar em mais de uma área, por exemplo Servidores e Storage.
    Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='MultiChoice' DisplayName='Tipo de fabricante' Name='TipoFabricante' StaticName='TipoFabricante' FillInChoice='FALSE'><CHOICES><CHOICE>VMware</CHOICE><CHOICE>Storage</CHOICE><CHOICE>Client</CHOICE><CHOICE>Servidores</CHOICE></CHOICES></Field>" | Out-Null
  }
  CampoAtivoArea $L
  VisaoArea $L 'Cadastro de fabricantes' @('LinkTitle', 'TipoFabricante', 'Ativo')
  Cadastrar-FabricantesStorage

  # Cadastro de clientes compartilhado pelas áreas: cada projeto aponta para um cliente (lookup ClienteCadastro).
  $L = 'Portal Cadastro Clientes'; Lista $L 'Lists/PortalCadastroClientes'; Titulo $L 'Nome do cliente'
  Campo $L 'Sigla' 'Sigla' 'Text'
  CampoAtivoArea $L
  VisaoArea $L 'Cadastro de clientes' @('LinkTitle', 'Sigla', 'Ativo')

  # A lista Portal Projetos (implementações atuais) e todas as listas relacionadas permanecem intactas.
  ProjetoArea 'Portal Projetos Storage' 'Lists/PortalProjetosStorage'
  ProjetoArea 'Portal Projetos Client' 'Lists/PortalProjetosClient'
  ProjetoArea 'Portal Projetos Servidores' 'Lists/PortalProjetosServidores'
  foreach ($area in @('Portal Projetos Storage', 'Portal Projetos Client', 'Portal Projetos Servidores')) { Vincular-ClientesProjetos $area }

  Provisionar-WikisBUs
  Write-Host 'Estruturas por área técnica prontas. Fabricantes Storage conferidos. Preencha as especialidades, os comerciais e as demais categorias de fabricantes.' -ForegroundColor Green
}

# Modo incremental: nenhuma migração, reparo de Gates ou carga de dados do provisionamento original.
if ($SomenteAreasTecnicas) {
  Restringir-TiposProjetos
  Provisionar-AreasTecnicas
  return
}

# ------------------------------------------------------------ Portal Projetos
$L = 'Portal Projetos'; Lista $L 'Lists/PortalProjetos'; Titulo $L 'Nome do projeto'
Campo $L 'Codigo' 'Código' 'Text'
Campo $L 'Cliente' 'Cliente' 'Text'
Campo $L 'TipoProjeto' 'Tipo' 'Choice' $TIPOS_PROJETOS_ORIGINAIS
Restringir-TiposProjetos
Campo $L 'Fase' 'Fase' 'Choice' $FASES
Campo $L 'Farol' 'Farol' 'Choice' @('Verde', 'Amarelo', 'Vermelho')
Campo $L 'Situacao' 'Situação do cadastro' 'Choice' @('Rascunho', 'Em aprovação', 'Ativo', 'Encerrado')
Campo $L 'Gerente' 'Gerente de projeto' 'Text'
Campo $L 'Arquiteto' 'Arquiteto' 'Text'
Campo $L 'Patrocinador' 'Patrocinador' 'Text'
Campo $L 'Contrato' 'Contrato / pedido' 'Text'
CampoData $L 'DataAssinatura' 'Assinatura do contrato'
# v4.5: data do último status report enviado (envio semanal automático)
CampoData $L 'UltimoStatusReport' 'Último status report'
# v3.61: modelo de faturamento
Campo $L 'ModeloFaturamento' 'Modelo de faturamento' 'Choice' @('Edital', 'Service Entitlement', 'Sem receita')
# v3.81: parceiro (terceirização)
Campo $L 'Parceiro' 'Parceiro (terceirização)' 'Text'
CampoData $L 'DataInicio' 'Início'
CampoData $L 'DataTerminoBaseline' 'Término (baseline)'
CampoData $L 'DataTerminoPrevista' 'Término previsto'
Campo $L 'Objetivo' 'Objetivo' 'Note'
Campo $L 'EscopoIncluido' 'No escopo (um por linha)' 'Note'
Campo $L 'EscopoExcluido' 'Fora do escopo (um por linha)' 'Note'
Campo $L 'Premissas' 'Premissas (uma por linha)' 'Note'
Campo $L 'Dependencias' 'Dependências (uma por linha)' 'Note'
Campo $L 'Restricoes' 'Restrições (uma por linha)' 'Note'
Campo $L 'Equipe' 'Equipe (Nome | Função | Empresa | Email)' 'Note'

# ------------------------------------------------------------ Portal Atividades
$L = 'Portal Atividades'; Lista $L 'Lists/PortalAtividades'; Titulo $L 'Atividade'
Projeto $L
Campo $L 'Codigo' 'Código' 'Text'
Campo $L 'Fase' 'Fase' 'Choice' $FASES
Campo $L 'Equipe' 'Equipe' 'Text'
Campo $L 'Duracao' 'Duração (dias úteis)' 'Number'
CampoData $L 'DataInicio' 'Início previsto'
CampoData $L 'DataTermino' 'Término previsto'
CampoData $L 'DataBaselineInicio' 'Início baseline'
CampoData $L 'DataBaselineTermino' 'Término baseline'
Campo $L 'Status' 'Status' 'Choice' @('Planejado', 'Em andamento', 'Bloqueado', 'Concluído', 'Cancelado')
Campo $L 'Percentual' '% concluído' 'Number'
Campo $L 'Marco' 'Marco' 'Boolean'
Campo $L 'AtividadePai' 'Atividade pai (código)' 'Text'
Campo $L 'Descricao' 'Descrição' 'Note'
Campo $L 'Observacao' 'Observação' 'Note'
# v3.19: reunião do Teams ligada à atividade
Campo $L 'ReuniaoTeams' 'Reunião do Teams (link)' 'Note'
Campo $L 'ReuniaoInicio' 'Reunião · início' 'Text'
Campo $L 'ReuniaoId' 'Reunião · ID do evento' 'Text'
Campo $L 'ReuniaoTipo' 'Reunião · tipo' 'Text'
# v3.33: responsável e atualização semanal
Campo $L 'ResponsavelEmail' 'Responsável (e-mail)' 'Text'
# quem também participou da atividade: um por linha (e-mail de quem é da equipe ou nome de quem não é)
Campo $L 'Participantes' 'Participantes' 'Note'
CampoData $L 'DataReal' 'Data real'
Campo $L 'DependeRDM' 'Depende de RDM' 'Boolean'
Campo $L 'NumeroRDM' 'Nº da RDM' 'Text'
Campo $L 'Impedimento' 'Impedimento' 'Boolean'
Campo $L 'CausaAtraso' 'Causa do atraso' 'Choice' @('Cliente / acesso', 'Fabricante / entrega', 'Janela / RDM', 'Recurso interno', 'Técnica')
Campo $L 'HorasRealizadas' 'Horas realizadas' 'Number'
CampoData $L 'DataUltimaAtualizacao' 'Última atualização'
Campo $L 'AtualizadoPor' 'Atualizado por' 'Text'
# v3.48: atualização semanal — teve reunião e o que foi feito
Campo $L 'TeveReuniao' 'Teve reunião no Teams' 'Boolean'
Campo $L 'Realizado' 'O que foi feito' 'Note'
# v3.53: término a que o último aviso de atraso ao PMO se referiu
Campo $L 'AvisoAtraso' 'Aviso de atraso (término avisado)' 'Text'
# v3.59: tarefas em preparação (lançadas para o técnico) e pré-requisitos
Campo $L 'Lancada' 'Lançada para o técnico' 'Boolean'
Campo $L 'Predecessoras' 'Pré-requisitos (códigos)' 'Text'
# v3.63: horas planejadas
Campo $L 'HorasPlanejadas' 'Horas planejadas' 'Number'
# status "A confirmar" na lista de opções
try { Atualizar-Opcoes $L 'Status' @('Planejado', 'Em andamento', 'Bloqueado', 'A confirmar', 'Concluído', 'Cancelado') } catch { Write-Warning "Opções de Status não atualizadas: $($_.Exception.Message)" }

# ------------------------------------------------------------ Portal Riscos
$L = 'Portal Riscos'; Lista $L 'Lists/PortalRiscos'; Titulo $L 'Risco'
Projeto $L
Campo $L 'Codigo' 'ID' 'Text'
Campo $L 'ImpactoProjeto' 'Impacto no projeto' 'Note'
Campo $L 'Cenarios' 'Cenários' 'Text'
Campo $L 'Probabilidade' 'Probabilidade' 'Choice' @('Baixo', 'Médio', 'Alto')
Campo $L 'Impacto' 'Impacto' 'Choice' @('Baixo', 'Médio', 'Alto')
Campo $L 'Mitigacao' 'Mitigação' 'Note'
Campo $L 'Contingencia' 'Contingência' 'Note'
Campo $L 'Responsavel' 'Responsável' 'Text'
Campo $L 'Situacao' 'Situação' 'Choice' @('Aberto', 'Em tratamento', 'Mitigado', 'Fechado')

# ------------------------------------------------------------ Portal Pendencias
$L = 'Portal Pendencias'; Lista $L 'Lists/PortalPendencias'; Titulo $L 'Pendência'
Projeto $L
Campo $L 'Codigo' 'ID' 'Text'
Campo $L 'Detalhe' 'Detalhamento' 'Note'
Campo $L 'Impacto' 'Impacto' 'Note'
Campo $L 'Situacao' 'Situação' 'Choice' @('Aberta', 'Respondida')
Campo $L 'Resposta' 'Resposta do cliente' 'Note'
# v3.88: prazo da pendência (aberta e vencida aparece em destaque)
CampoData $L 'Prazo' 'Prazo'

# ------------------------------------------------------------ Portal Gates
# O título NÃO pode se chamar "Gate": o PnP acharia que a coluna interna Gate já existe (bug da v1/v2 do script).
$L = 'Portal Gates'; Lista $L 'Lists/PortalGates'; Titulo $L 'Nome do gate'
Projeto $L
Campo $L 'Fase' 'Fase' 'Choice' $FASES
Campo $L 'Gate' 'Código do gate' 'Text'
Campo $L 'Situacao' 'Situação' 'Choice' @('Pendente', 'Aguardando aprovação', 'Aprovado')
CampoData $L 'DataPrevista' 'Data prevista'
Campo $L 'Info' 'Critério / informação' 'Note'
Campo $L 'AprovadoPor' 'Aprovado por' 'Text'
CampoData $L 'DataAprovacao' 'Data da aprovação'
Campo $L 'Parecer' 'Parecer do PMO' 'Note'

# Reparo: gates gravados sem o código G1..G4 recebem o código pela fase
$GATES = @{ 'Iniciação' = @('G1', 'G1 · Termo de abertura aprovado'); 'Planejamento' = @('G2', 'G2 · Linha de base aprovada');
            'Execução' = @('G3', 'G3 · Execução aceita (libera monitoramento e encerramento)'); 'Encerramento' = @('G4', 'G4 · Termo de aceite final') }
$reparados = 0
foreach ($it in (Get-PnPListItem -List $L -PageSize 500)) {
  $fase = [string]$it['Fase']
  if (-not $it['Gate'] -and $GATES.ContainsKey($fase)) {
    $v = @{ Gate = $GATES[$fase][0] }
    if (-not $it['Title'] -or ([string]$it['Title']) -match '^G\d$') { $v.Title = $GATES[$fase][1] }
    Set-PnPListItem -List $L -Identity $it.Id -Values $v | Out-Null
    $reparados++
  }
}
if ($reparados) { Write-Host "$reparados gate(s) reparado(s) com o código G1..G4." -ForegroundColor Green }

# Gates repetidos (mesmo projeto + mesmo gate): lista e, com -LimparGatesDuplicados, remove os extras
$pesoSit = @{ 'Aprovado' = 3; 'Aguardando aprovação' = 2; 'Pendente' = 1 }
$grupos = @(Get-PnPListItem -List $L -PageSize 500) | Where-Object { $_['Projeto'] } |
  Group-Object { "$($_['Projeto'].LookupId)|$(if ($_['Gate']) { $_['Gate'] } elseif ($GATES.ContainsKey([string]$_['Fase'])) { $GATES[[string]$_['Fase']][0] } else { $_['Fase'] })" } | Where-Object { $_.Count -gt 1 }
$extras = 0
foreach ($gr in $grupos) {
  $ordenados = $gr.Group | Sort-Object @{ Expression = { $pesoSit[[string]$_['Situacao']] }; Descending = $true }, @{ Expression = { $_.Id }; Descending = $false }
  $manter = $ordenados[0]
  foreach ($dup in ($ordenados | Select-Object -Skip 1)) {
    $extras++
    if ($LimparGatesDuplicados) {
      Remove-PnPListItem -List $L -Identity $dup.Id -Force | Out-Null
      Write-Host "  removido gate repetido: projeto $($manter['Projeto'].LookupValue) · $($dup['Gate']) (item $($dup.Id)); mantido item $($manter.Id)" -ForegroundColor Yellow
    }
  }
}
if ($extras -and -not $LimparGatesDuplicados) { Write-Host "$extras gate(s) repetido(s) encontrado(s). Rode de novo com -LimparGatesDuplicados para remover." -ForegroundColor Yellow }
elseif (-not $extras) { Write-Host 'Nenhum gate repetido.' -ForegroundColor DarkGray }

# Todo projeto precisa dos gates G1..G4: cria os que faltarem (situação coerente com a fase atual)
$ORDEMF = @('Iniciação', 'Planejamento', 'Execução', 'Monitoramento', 'Encerramento')
$gatesExistentes = @(Get-PnPListItem -List $L -PageSize 500)
$criados = 0
foreach ($proj in (Get-PnPListItem -List 'Portal Projetos' -PageSize 500)) {
  $idProj = $proj.Id
  # Monitoramento corre junto com o Encerramento
  $faseAtual = [string]$proj['Fase']; if ($faseAtual -eq 'Monitoramento') { $faseAtual = 'Encerramento' }
  $idxAtual = [array]::IndexOf($ORDEMF, $faseAtual)
  $situacaoProj = [string]$proj['Situacao']
  foreach ($f in @('Iniciação', 'Planejamento', 'Execução', 'Encerramento')) {
    $cod = $GATES[$f][0]
    $existe = $gatesExistentes | Where-Object {
      $_['Projeto'] -and $_['Projeto'].LookupId -eq $idProj -and (([string]$_['Gate']) -eq $cod -or ((-not $_['Gate']) -and ([string]$_['Fase']) -eq $f))
    }
    if ($existe) { continue }
    if ($situacaoProj -eq 'Encerrado' -or [array]::IndexOf($ORDEMF, $f) -lt $idxAtual) { $sit = 'Aprovado' }
    elseif ($f -eq 'Iniciação' -and $situacaoProj -eq 'Em aprovação') { $sit = 'Aguardando aprovação' }
    else { $sit = 'Pendente' }
    Add-PnPListItem -List $L -Values @{ Title = $GATES[$f][1]; Projeto = $idProj; Fase = $f; Gate = $cod; Situacao = $sit } | Out-Null
    $criados++
  }
}
if ($criados) { Write-Host "$criados gate(s) criado(s) para projetos que não tinham G1..G4." -ForegroundColor Green }
else { Write-Host 'Todos os projetos já têm os gates G1..G4.' -ForegroundColor DarkGray }

# Visão "Por projeto": a lista é uma só para todos os projetos; cada projeto tem seus G1..G4
if (-not (Get-PnPView -List $L -Identity 'Por projeto' -ErrorAction SilentlyContinue)) {
  Add-PnPView -List $L -Title 'Por projeto' -Fields 'Gate', 'Title', 'Fase', 'Situacao', 'DataPrevista', 'AprovadoPor', 'DataAprovacao' `
    -Query "<GroupBy Collapse='FALSE'><FieldRef Name='Projeto' /></GroupBy><OrderBy><FieldRef Name='Gate' /></OrderBy>" -SetAsDefault | Out-Null
  Write-Host "Visão 'Por projeto' criada em Portal Gates (agrupa os G1..G4 de cada projeto)." -ForegroundColor Green
}

# ------------------------------------------------------------ Portal Decisoes
$L = 'Portal Decisoes'; Lista $L 'Lists/PortalDecisoes'; Titulo $L 'Decisão'
Projeto $L
Campo $L 'Codigo' 'ID' 'Text'
Campo $L 'Descricao' 'Descrição' 'Note'
Campo $L 'Justificativa' 'Justificativa' 'Note'
Campo $L 'Impacto' 'Impacto / observação' 'Note'

# ------------------------------------------------------------ Portal Tecnicos (tabela de técnicos da Systech)
$L = 'Portal Tecnicos'; Lista $L 'Lists/PortalTecnicos'; Titulo $L 'Nome'
Campo $L 'Email' 'E-mail' 'Text'
Campo $L 'Funcao' 'Função' 'Choice' $FUNCOES_TECNICOS
# As opções antigas (PMO, patrocinadores, Gerente de projeto) e a Especialidade técnica saem em Provisionar-AreasTecnicas, logo abaixo.
Campo $L 'Ativo' 'Ativo' 'Boolean'
# cadastro inicial: inclui só quem ainda não está na lista (compara pelo e-mail)
$TECNICOS = @(
  @{ Nome = 'Guilherme Santos'; Email = 'guilherme.santos@systech.com.br' },
  @{ Nome = 'Felipe Cunha';     Email = 'felipe.cunha@systechtecnologia.com.br' },
  @{ Nome = 'Mario Junior';     Email = 'mario.junior@systechtecnologia.com.br' },
  @{ Nome = 'Leonardo Costa';   Email = 'leonardo.costa@systechtecnologia.com.br' }
)
$jaCadastrados = @(Get-PnPListItem -List $L -PageSize 500 | ForEach-Object { ([string]$_['Email']).Trim().ToLower() })
foreach ($cadastro in @('Portal PMO', 'Portal Patrocinadores')) {
  if (Get-PnPList -Identity $cadastro -ErrorAction SilentlyContinue) {
    $jaCadastrados += @(Get-PnPListItem -List $cadastro -PageSize 500 | ForEach-Object { ([string]$_['Email']).Trim().ToLower() })
  }
}
foreach ($t in $TECNICOS) {
  if ($jaCadastrados -contains $t.Email.ToLower()) { continue }
  # Não presume a área de atuação dos profissionais. Mantém o valor legado apenas se ainda permitido.
  [xml]$esquemaFuncao = (Get-PnPField -List $L -Identity 'Funcao').SchemaXml
  $opcoesFuncao = @($esquemaFuncao.DocumentElement.SelectNodes('CHOICES/CHOICE') | ForEach-Object { $_.InnerText })
  $valores = @{ Title = $t.Nome; Email = $t.Email; Ativo = $true }
  if ('Técnico' -in $opcoesFuncao) { $valores['Funcao'] = 'Técnico' }
  else { Write-Warning "Defina manualmente a função de $($t.Nome); cadastro inicial sem classificação técnica."; $valores['Funcao'] = '' }
  Add-PnPListItem -List $L -Values $valores | Out-Null
  Write-Host "  técnico cadastrado: $($t.Nome) <$($t.Email)>" -ForegroundColor Green
}

# Provisionamento completo: cria também as novas estruturas, após Portal Tecnicos.
Provisionar-AreasTecnicas

# ------------------------------------------------------------ Portal Historico (log de mudanças por projeto)
$L = 'Portal Historico'; Lista $L 'Lists/PortalHistorico'; Titulo $L 'Resumo'
if (-not (Tem $L 'ProjetoCodigo')) {
  # texto (e não lookup): o histórico continua existindo mesmo se o projeto for excluído
  Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='Text' Name='ProjetoCodigo' StaticName='ProjetoCodigo' DisplayName='Projeto' Indexed='TRUE' />" | Out-Null
}
Campo $L 'TipoMudanca' 'Tipo da mudança' 'Text'
Campo $L 'Acao' 'Ação' 'Text'
Campo $L 'Usuario' 'Usuário' 'Text'
if (-not (Tem $L 'Quando')) {
  Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='DateTime' Name='Quando' StaticName='Quando' DisplayName='Data e hora' Format='DateTime' Indexed='TRUE' />" | Out-Null
}
Campo $L 'Detalhe' 'Detalhe' 'Note'
# v3.50: acompanhamento das subatividades (item e retrato antes/depois)
Campo $L 'ItemCodigo' 'Atividade' 'Text'
Campo $L 'Antes' 'Antes da mudança' 'Note'
Campo $L 'Depois' 'Depois da mudança' 'Note'
if (-not (Get-PnPView -List $L -Identity 'Por projeto' -ErrorAction SilentlyContinue)) {
  try {
    Add-PnPView -List $L -Title 'Por projeto' -Fields 'Quando', 'Usuario', 'TipoMudanca', 'Acao', 'Detalhe' `
      -Query "<GroupBy Collapse='TRUE'><FieldRef Name='ProjetoCodigo' /></GroupBy><OrderBy><FieldRef Name='Quando' Ascending='FALSE' /></OrderBy>" -SetAsDefault | Out-Null
  } catch { Write-Warning "Visão 'Por projeto' do histórico não criada: $($_.Exception.Message)" }
}

# ------------------------------------------------------------ Wiki dos técnicos (arquivos para download)
# Biblioteca separada da dos projetos (para não aparecer como "pasta sem projeto"). O portal lista o que estiver nela:
# para incluir ou trocar arquivos, basta enviá-los por aqui ou direto pelo SharePoint.
# documentos da Wiki editados pelos técnicos no portal (um item por documento; o conteúdo vai em JSON)
$L = 'Portal Wiki'; Lista $L 'Lists/PortalWiki'; Titulo $L 'Título'
Campo $L 'DocId' 'Identificador' 'Text'
Campo $L 'Descricao' 'Descrição' 'Note'
Campo $L 'Conteudo' 'Conteúdo (JSON)' 'Note'
Campo $L 'Excluido' 'Excluído' 'Boolean'
Campo $L 'AtualizadoPor' 'Atualizado por' 'Text'
Lista 'Wiki Tecnicos' 'WikiTecnicos' 'DocumentLibrary'
# v3.93: descrição dos arquivos enviados pelos técnicos no portal
Campo 'Wiki Tecnicos' 'Descricao' 'Descrição' 'Note'
$pastaWiki = Join-Path $PSScriptRoot 'wiki-arquivos'
# os arquivos ficam no disco sem acento (o zip extraído no Windows quebrava os nomes) e sobem com o nome certo
$nomesWiki = [ordered]@{
  'instrucoes-trello.pdf'                         = 'Instruções TRELLO.pdf'
  'instrucoes-resposta-email-analise-edital.pdf'  = 'Instruções de resposta de E-mail para Análise de Edital.pdf'
  'modelo-pap.xlsx'                               = 'Modelo-PaP.xlsx'
  'resumo-cotacoes-servidores-hci.xlsx'           = 'Resumo de Cotações - Servidores-HCI.xlsx'
  'template-systech-apresentacao-clientes.pptx'   = 'Template SYSTECH - Apresentação para Clientes.pptx'
  'template-email.txt'                            = 'Template de E-Mail.txt'
  'template-sugestoes-corpo-email.xlsx'           = 'Template de Sugestões para o corpo do E-mail.xlsx'
  'template-sugestoes.xlsx'                       = 'Template de Sugestões.xlsx'
}
# remove (para a lixeira) os arquivos enviados antes com o nome quebrado
try {
  foreach ($velho in @(Get-PnPFolderItem -FolderSiteRelativeUrl 'WikiTecnicos' -ItemType File -ErrorAction Stop)) {
    if ($velho.Name -match '[\u2500-\u257F]|Ã|Â|#U00[0-9a-fA-F]{2}|\?') {
      Remove-PnPFile -ServerRelativeUrl $velho.ServerRelativeUrl -Recycle -Force -ErrorAction Stop
      Write-Host "  Wiki: removido (nome quebrado) $($velho.Name)" -ForegroundColor DarkYellow
    }
  }
} catch { Write-Warning "Não foi possível revisar os nomes da biblioteca Wiki Tecnicos: $($_.Exception.Message)" }
if (Test-Path $pastaWiki) {
  foreach ($arq in Get-ChildItem -Path $pastaWiki -File) {
    $nome = if ($nomesWiki.Contains($arq.Name)) { $nomesWiki[$arq.Name] } else { $arq.Name }
    try { Add-PnPFile -Path $arq.FullName -Folder 'WikiTecnicos' -NewFileName $nome | Out-Null; Write-Host "  Wiki: $nome" -ForegroundColor DarkGray }
    catch { Write-Warning "Arquivo da Wiki não enviado ($nome): $($_.Exception.Message)" }
  }
}

# ------------------------------------------------------------ biblioteca de documentos
# ------------------------------------------------------------ v4.5: notificações, modelos e dados por cliente
# avisos do sino (um item por destinatário)
$L = 'Portal Notificacoes'; Lista $L 'Lists/PortalNotificacoes'; Titulo $L 'Título'
Campo $L 'Para' 'Para (e-mail)' 'Text'
Campo $L 'Texto' 'Texto' 'Note'
Campo $L 'Link' 'Link no portal' 'Text'
Campo $L 'Tipo' 'Tipo' 'Text'
Campo $L 'Lida' 'Lida' 'Boolean'
try { Set-PnPField -List $L -Identity 'Para' -Values @{ Indexed = $true } | Out-Null } catch { Write-Warning "Não foi possível indexar a coluna Para: $($_.Exception.Message)" }
# modelos de projeto (cronograma com datas relativas, em JSON)
$L = 'Portal Modelos'; Lista $L 'Lists/PortalModelos'; Titulo $L 'Nome do modelo'
Campo $L 'ModeloId' 'Identificador' 'Text'
Campo $L 'TipoProjeto' 'Tipo de projeto' 'Text'
Campo $L 'Descricao' 'Descrição' 'Note'
Campo $L 'Conteudo' 'Conteúdo (JSON)' 'Note'
Campo $L 'AtualizadoPor' 'Atualizado por' 'Text'
# dados separados por cliente: uma pasta por órgão, com permissão só para as pessoas daquele órgão
Lista 'Portal Clientes' 'PortalClientes' 'DocumentLibrary'
if ($Cliente) {
  $dominio = $Cliente.Trim().ToLower()
  $pasta = "PortalClientes/$dominio"
  Resolve-PnPFolder -SiteRelativePath $pasta | Out-Null
  Write-Host "Pasta do cliente: $pasta" -ForegroundColor Cyan
  foreach ($u in ($UsuariosCliente -split '[,;]' | ForEach-Object { $_.Trim() } | Where-Object { $_ })) {
    try {
      # a primeira concessão quebra a herança (mantendo a equipe interna) e dá só leitura à pessoa do cliente
      Set-PnPFolderPermission -List 'Portal Clientes' -Identity $pasta -User $u -AddRole 'Read' | Out-Null
      Write-Host "  leitura liberada para $u" -ForegroundColor DarkGray
    } catch { Write-Warning "Não foi possível dar acesso a $u (a pessoa precisa existir no Entra ID; convidados externos devem ser convidados antes): $($_.Exception.Message)" }
  }
  Write-Host "Lembrete: tire as pessoas do cliente das permissões do SITE (Visitantes/Membros) para que vejam só esta pasta." -ForegroundColor Yellow
}

Lista $BIB 'DocumentosProjetos' 'DocumentLibrary'
Write-Host 'Estrutura pronta.' -ForegroundColor Green

if (-not $Piloto) { return }

# ------------------------------------------------------------ dados do piloto TRF1
$json = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'piloto-trf1.json') | ConvertFrom-Json
$D = { param($s) if ($s) { [datetime]::ParseExact($s, 'yyyy-MM-dd', $null).AddHours(12) } else { $null } }
$J = { param($a) if ($a) { ($a -join "`n") } else { '' } }

foreach ($p in $json.projetos) {
  if ([string]$p.tipo -notin $TIPOS_PROJETOS_ORIGINAIS) { throw "Tipo de projeto do piloto não permitido: $($p.tipo)." }
  $existe = Get-PnPListItem -List 'Portal Projetos' -Query "<View><Query><Where><Eq><FieldRef Name='Codigo'/><Value Type='Text'>$($p.codigo)</Value></Eq></Where></Query></View>"
  if ($existe) { Write-Host "Projeto $($p.codigo) já existe; dados do piloto não reinseridos." -ForegroundColor Yellow; continue }
  Write-Host "Inserindo $($p.codigo)..." -ForegroundColor Cyan
  $equipe = ($p.equipe | ForEach-Object { "$($_.nome) | $($_.funcao) | $($_.empresa) | $($_.email)" }) -join "`n"
  $item = Add-PnPListItem -List 'Portal Projetos' -Values @{
    Title = $p.nome; Codigo = $p.codigo; Cliente = $p.cliente; TipoProjeto = $p.tipo; Fase = $p.fase; Farol = $p.farol; Situacao = $p.situacaoCadastro
    Gerente = $p.gerente; Arquiteto = $p.arquiteto; Patrocinador = $p.patrocinador; Contrato = $p.contrato
    DataInicio = (& $D $p.inicio); DataTerminoBaseline = (& $D $p.terminoBaseline); DataTerminoPrevista = (& $D $p.terminoPrevisto)
    Objetivo = $p.objetivo; EscopoIncluido = (& $J $p.escopoIncluido); EscopoExcluido = (& $J $p.escopoExcluido)
    Premissas = (& $J $p.premissas); Dependencias = (& $J $p.dependencias); Restricoes = (& $J $p.restricoes); Equipe = $equipe
  }
  $id = $item.Id; $c = $p.codigo

  foreach ($a in $json.atividades.$c) {
    $v = @{ Title = $a.nome; Projeto = $id; Codigo = $a.codigo; Fase = $a.fase; Equipe = $a.equipe; Duracao = $a.duracao
      DataInicio = (& $D $a.inicio); DataTermino = (& $D $a.termino); DataBaselineInicio = (& $D $a.baselineInicio); DataBaselineTermino = (& $D $a.baselineTermino)
      Status = $a.status; Percentual = $a.percentual; Marco = [bool]$a.marco; AtividadePai = $a.pai; Descricao = $a.descricao; Observacao = $a.observacao }
    Add-PnPListItem -List 'Portal Atividades' -Values $v | Out-Null
  }
  foreach ($r in $json.riscos.$c) {
    Add-PnPListItem -List 'Portal Riscos' -Values @{ Title = $r.descricao; Projeto = $id; Codigo = $r.codigo; ImpactoProjeto = $r.impactoProjeto; Cenarios = $r.cenarios
      Probabilidade = $r.probabilidade; Impacto = $r.impacto; Mitigacao = $r.mitigacao; Contingencia = $r.contingencia; Responsavel = $r.responsavel; Situacao = $r.situacao } | Out-Null
  }
  foreach ($x in $json.pendencias.$c) {
    Add-PnPListItem -List 'Portal Pendencias' -Values @{ Title = $x.pergunta; Projeto = $id; Codigo = $x.codigo; Detalhe = $x.detalhe; Impacto = $x.impacto; Situacao = $x.situacao } | Out-Null
  }
  foreach ($x in $json.decisoes.$c) {
    Add-PnPListItem -List 'Portal Decisoes' -Values @{ Title = $x.decisao; Projeto = $id; Codigo = $x.codigo; Descricao = $x.descricao; Justificativa = $x.justificativa; Impacto = $x.impacto } | Out-Null
  }
  foreach ($g in ($p.fases | Where-Object { $_.gate })) {
    Add-PnPListItem -List 'Portal Gates' -Values @{ Title = $g.nome; Projeto = $id; Fase = $g.fase; Gate = $g.gate; Situacao = $g.situacao; DataPrevista = (& $D $g.data); Info = $g.info } | Out-Null
  }
  foreach ($pasta in $PASTAS) { Resolve-PnPFolder -SiteRelativePath "DocumentosProjetos/$c/$pasta" | Out-Null }
}

if ($ArquivoDesignBuild) {
  Add-PnPFile -Path $ArquivoDesignBuild -Folder "DocumentosProjetos/TRF1-VCF/02 · Planejamento" | Out-Null
  Write-Host 'Design & Build enviado para TRF1-VCF/02 · Planejamento.' -ForegroundColor Green
}
Write-Host 'Piloto TRF1 inserido.' -ForegroundColor Green
