<#
.SYNOPSIS
  Popula as BUs de Storage, Client, Servidores e os projetos de implementação VMware/Omnissa com dados fictícios.
.DESCRIPTION
  Requer as listas já provisionadas e PnP.PowerShell. Sem -Aplicar, apenas exibe a previsão.
  Não altera o esquema, não remove itens, não cria contas no Entra ID, não envia e-mails.
  ATENÇÃO: use em um site de testes. Automações externas podem reagir à criação de itens.
  Por padrão os projetos de implementação são rascunhos/encerrados. -AtivarImplementacoes permite
  criar dois projetos ativos, que podem disparar os avisos normais do portal futuramente.
  Os registros existentes (inclusive os fictícios) não são sobrescritos. Reexecução completa apenas itens ausentes.
.EXAMPLE
  .\popular-dados-teste-bus.ps1 -SiteUrl 'https://tenant.sharepoint.com/sites/TesteProjetos' -ClientId '<id>' -Aplicar
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$SiteUrl,
  [Parameter(Mandatory)][string]$ClientId,
  [switch]$Aplicar,
  [switch]$AtivarImplementacoes
)
$ErrorActionPreference = 'Stop'
$prefixo = '[TESTE-BU]'
$hoje = (Get-Date).Date
$areas = @('Storage','Client','Servidores')
$temas = @{
  Storage = @('Renovação de storage all-flash','Backup imutável','Expansão SAN','Replicação entre sites','Storage de objetos','Prova de conceito de backup')
  Client = @('Renovação de notebooks','Estações de trabalho','Desktop corporativo','Padronização de monitores','Computadores para laboratório','Dispositivos para trabalho remoto')
  Servidores = @('Renovação de servidores rack','Expansão de cluster','Servidor para banco de dados','Infraestrutura GPU','Consolidação de workloads','Ampliação de memória e CPU')
}
$marcas = @{ Storage = @('Array Alfa','Backup Beta','SAN Gama'); Client = @('Client Alfa','Client Beta','Client Gama'); Servidores = @('Server Alfa','Server Beta','Server Gama') }
$clientes = @('Cliente Alfa','Cliente Beta','Cliente Gama','Cliente Delta','Cliente Épsilon','Cliente Zeta')
$status = @('Aberto','Em andamento','Em andamento','Aguardando cliente','Aguardando fabricante','Concluído','Cancelado','Em andamento','Aguardando cliente','Concluído','Aberto','Aguardando fabricante')
$idades = @(0,3,21,35,7,18,45,1,16,8,2,29)
Write-Host "Carga de teste v4 | Destino: $SiteUrl" -ForegroundColor Cyan
Write-Host 'Previsão: 12 projetos por BU (Storage, Client e Servidores), 4 implementações VMware/Omnissa, cadastros e atividades de teste.'
Write-Host "Marcador: $prefixo | Sem exclusão ou alteração do esquema."
if ($AtivarImplementacoes) { Write-Warning 'Dois projetos VMware/Omnissa serão ativos; as automações de notificações existentes poderão enviar mensagens. Use somente em ambiente de testes.' }
if (-not $Aplicar) { Write-Host 'Simulação apenas. Acrescente -Aplicar para gravar.' -ForegroundColor Yellow; return }
if (-not (Get-Module -ListAvailable -Name PnP.PowerShell)) { throw 'Instale PnP.PowerShell antes de executar.' }
Import-Module PnP.PowerShell
Connect-PnPOnline -Url $SiteUrl -ClientId $ClientId -Interactive -ErrorAction Stop

# Confere todas as listas e campos ANTES de gravar qualquer registro.
$campos = @{
 'Portal Tecnicos' = @('Title','Email','Funcao','Ativo')
 'Portal Comerciais' = @('Title','Email','Ativo')
 'Portal Fabricantes' = @('Title','TipoFabricante','Ativo')
 'Portal PMO' = @('Title','Email','Funcao','Ativo')
 'Portal Projetos' = @('Title','Codigo','Cliente','TipoProjeto','Fase','Farol','Situacao','Gerente','Arquiteto','ModeloFaturamento','DataInicio','DataTerminoBaseline','DataTerminoPrevista','Objetivo','EscopoIncluido','EscopoExcluido','Premissas','Dependencias','Restricoes','Equipe')
 'Portal Atividades' = @('Title','Projeto','Codigo','Fase','Equipe','Duracao','DataInicio','DataTermino','DataBaselineInicio','DataBaselineTermino','Status','Percentual','Marco','AtividadePai','Descricao','ResponsavelEmail','Lancada','HorasPlanejadas','AvisoAtraso','DataReal')
 'Portal Gates' = @('Title','Projeto','Fase','Gate','Situacao','DataPrevista','Info','AprovadoPor','DataAprovacao')
 'Portal Riscos' = @('Title','Projeto','Codigo','Probabilidade','Impacto','Mitigacao','Responsavel','Situacao')
}
foreach ($a in $areas) { $campos["Portal Projetos $a"] = @('Title','Cliente','ResponsavelTecnico','Comercial','Fabricante','Descricao','SolucaoProposta','Status','Resultado','DataAbertura','Prazo','ProximoMarco','Acompanhamento','DataEdital','Modified') }
foreach ($l in $campos.Keys) {
  $null = Get-PnPList -Identity $l -ErrorAction Stop
  $existem = @(Get-PnPField -List $l | ForEach-Object { $_.InternalName })
  $faltam = @($campos[$l] | Where-Object { $_ -notin $existem })
  if ($faltam.Count) { throw "Lista '$l' sem campos: $($faltam -join ', '). Execute o provisionamento correto antes da carga." }
}
function Conferir-Escolhas([string]$Lista,[string]$Campo,[string[]]$Valores) {
  $f = Get-PnPField -List $Lista -Identity $Campo
  $opcoes = @($f.Choices)
  if (-not $opcoes.Count) { $null = Get-PnPProperty -ClientObject $f -Property Choices; $opcoes = @($f.Choices) }
  $faltam = @($Valores | Where-Object { $_ -notin $opcoes })
  if ($faltam.Count) { throw "Opções ausentes em $Lista / ${Campo}: $($faltam -join ', ')." }
}
# Verifica que as listas filhas realmente apontam para a lista de implementações.
$listaProjetos = Get-PnPList -Identity 'Portal Projetos' -ErrorAction Stop
foreach ($listaFilha in @('Portal Atividades','Portal Gates','Portal Riscos')) {
  $campoProjeto = Get-PnPField -List $listaFilha -Identity 'Projeto' -ErrorAction Stop
  $xmlProjeto = [xml]$campoProjeto.SchemaXml
  if ($xmlProjeto.Field.Type -ne 'Lookup' -or ([string]$xmlProjeto.Field.List).Trim('{}') -ne [string]$listaProjetos.Id) {
    throw "A coluna Projeto de '$listaFilha' não aponta para Portal Projetos. Nenhum registro foi gravado nesta execução."
  }
}
Conferir-Escolhas 'Portal Tecnicos' 'Funcao' @('Storage','Client','Servidor','Servidor/VMware','VMware')
Conferir-Escolhas 'Portal Fabricantes' 'TipoFabricante' @('Storage','Client','Servidores')
Conferir-Escolhas 'Portal Projetos' 'TipoProjeto' @('VMware','Omnissa')
foreach ($a in $areas) { Conferir-Escolhas "Portal Projetos $a" 'Status' ($status | Select-Object -Unique) }

# Cache para não reler uma lista inteira por item; compara chaves exatas, nunca altera itens existentes.
$cache = @{}
$criadas = @{}
function Itens([string]$Lista) {
  if (-not $cache.ContainsKey($Lista)) { $cache[$Lista] = @(Get-PnPListItem -List $Lista -PageSize 500 -Fields $campos[$Lista] -ErrorAction Stop) }
  return $cache[$Lista]
}
# Códigos de atividade, Gate e risco são únicos apenas dentro de um projeto.
$listasFilhas = @('Portal Atividades','Portal Gates','Portal Riscos')
$projetosTesteConfirmados = @{}
function Obter-IdProjetoVinculado($Item) {
  $lookup = $Item['Projeto']
  if ($null -eq $lookup -or $null -eq $lookup.LookupId -or [int]$lookup.LookupId -le 0) {
    throw "Não foi possível identificar o projeto vinculado ao item ID $($Item.Id). Nenhum item será sobrescrito."
  }
  return [int]$lookup.LookupId
}
# Consulta diretamente o SharePoint pelas chaves, sem depender do cache nem do
# formato de retorno de Add-PnPListItem. Materializa cada resposta individualmente.
function Buscar-ItensPorChave([string]$Lista,[string]$Chave,[string]$Valor,[int]$ProjetoId = 0) {
  if ($Chave -notin $campos[$Lista]) { throw "Campo de busca inválido: $Lista / $Chave." }
  $valorXml = [System.Security.SecurityElement]::Escape($Valor)
  $chaveXml = [System.Security.SecurityElement]::Escape($Chave)
  $where = "<Eq><FieldRef Name='$chaveXml'/><Value Type='Text'>$valorXml</Value></Eq>"
  if ($ProjetoId -gt 0) {
    $where = "<And><Eq><FieldRef Name='Projeto' LookupId='TRUE'/><Value Type='Lookup'>$ProjetoId</Value></Eq>$where</And>"
  }
  $viewFields = (@('ID') + @($campos[$Lista]) | Select-Object -Unique | ForEach-Object {
    "<FieldRef Name='$([System.Security.SecurityElement]::Escape($_))'/>"
  }) -join ''
  $query = "<View><Query><Where>$where</Where></Query><ViewFields>$viewFields</ViewFields></View>"
  $resultado = [System.Collections.Generic.List[object]]::new()
  Get-PnPListItem -List $Lista -Query $query -PageSize 500 -ErrorAction Stop | ForEach-Object {
    if ($null -ne $_) { $resultado.Add($_) }
  }
  # Confirma o resultado retornado pelo servidor; não aceita correspondências fora da chave.
  foreach ($registro in $resultado) {
    if ([string]$registro[$Chave] -ne $Valor -or ($ProjetoId -gt 0 -and (Obter-IdProjetoVinculado $registro) -ne $ProjetoId)) {
      throw "Consulta retornou registro fora da chave solicitada: $Lista / $Valor / projeto $ProjetoId. Nenhum registro será sobrescrito."
    }
  }
  return ,$resultado
}
function Confirmar-ProjetoTeste([string]$CodigoEsperado) {
  if ($CodigoEsperado -notmatch '^TESTE-BU-IMPL-[1-4]$') { throw "Código de teste inválido: $CodigoEsperado." }
  $registros = Buscar-ItensPorChave 'Portal Projetos' 'Codigo' $CodigoEsperado
  if ($registros.Count -ne 1) {
    throw "Projeto ${CodigoEsperado}: encontrados $($registros.Count) registros na consulta direta. Esperado exatamente um. Carga interrompida por segurança."
  }
  $registro = $registros[0]
  $idConfirmado = [int]$registro.Id
  if ($idConfirmado -le 0) {
    throw "Projeto $CodigoEsperado encontrado, mas sem ID válido (ID recebido: '$($registro.Id)'). Carga interrompida por segurança."
  }
  if ([string]$registro['Codigo'] -ne $CodigoEsperado -or -not ([string]$registro['Title']).StartsWith($prefixo)) {
    throw "Projeto ID $idConfirmado não confirmado como projeto de teste: $CodigoEsperado."
  }
  $projetosTesteConfirmados[$idConfirmado] = $CodigoEsperado
  Write-Host "Projeto de teste confirmado: $CodigoEsperado (ID $idConfirmado)" -ForegroundColor Cyan
  return ,$registro
}
function Garantir-Item([string]$Lista,[hashtable]$Valores,[string]$Chave = 'Title',[int]$ProjetoId = 0) {
  $valor = [string]$Valores[$Chave]
  $filha = $Lista -in $listasFilhas
  $implementacao = $Lista -eq 'Portal Projetos'
  if ($filha) {
    if ($ProjetoId -le 0 -or -not $projetosTesteConfirmados.ContainsKey($ProjetoId) -or -not $Valores.ContainsKey('Projeto') -or [int]$Valores['Projeto'] -ne $ProjetoId) {
      throw "Vínculo de projeto de teste inválido em $Lista / $valor. Carga interrompida por segurança."
    }
  } elseif ($ProjetoId -ne 0) {
    throw "ID de projeto inesperado em $Lista / $valor."
  }
  if ($filha -or $implementacao) {
    $encontrados = Buscar-ItensPorChave $Lista $Chave $valor $ProjetoId
  } else {
    $encontrados = @(Itens $Lista | Where-Object { [string]$_[$Chave] -eq $valor })
  }
  $contexto = if ($filha) { "${Lista} / $($projetosTesteConfirmados[$ProjetoId]) / $valor" } else { "$Lista / $valor" }
  if ($encontrados.Count -gt 1) { throw "Chave duplicada em $contexto. Nenhum registro será removido ou sobrescrito." }
  if ($encontrados.Count -eq 1) {
    $existente = $encontrados[0]
    if (-not ([string]$existente['Title']).StartsWith($prefixo)) {
      if (-not $filha) { throw "Chave de teste conflita com um registro sem o marcador: $contexto." }
      Write-Warning "Registro existente preservado (sem marcador no título): $contexto (ID $($existente.Id))."
    }
    if ([int]$existente.Id -le 0) { throw "Registro existente sem ID válido: $contexto." }
    return ,$existente
  }
  if ($filha -or $implementacao) {
    # Descarta o retorno da inclusão e confirma por chave diretamente no servidor.
    $null = Add-PnPListItem -List $Lista -Values $Valores -ErrorAction Stop
    $confirmados = Buscar-ItensPorChave $Lista $Chave $valor $ProjetoId
    if ($confirmados.Count -ne 1) { throw "Inclusão não confirmada em ${contexto}: encontrados $($confirmados.Count) registros. Confira o SharePoint antes de repetir." }
    $item = $confirmados[0]
    if ([int]$item.Id -le 0 -or -not ([string]$item['Title']).StartsWith($prefixo)) { throw "Item recém-criado não confirmado em $contexto." }
  } else {
    $item = Add-PnPListItem -List $Lista -Values $Valores -ErrorAction Stop
    if (-not $item -or -not $item.Id) { throw "Não foi possível confirmar inclusão em $contexto." }
    $item = Get-PnPListItem -List $Lista -Id $item.Id -Fields $campos[$Lista] -ErrorAction Stop
    $cache[$Lista] = @($cache[$Lista]) + @($item)
  }
  $criadas[$Lista] = 1 + [int]$criadas[$Lista]
  Write-Host "Criado: $contexto (ID $($item.Id))" -ForegroundColor DarkGreen
  return ,$item
}
function ObterDataTeste([int]$Dias) { return $hoje.AddDays($Dias).AddHours(12) }
function Catalogo([string]$Lista,[string]$Nome,[hashtable]$Extras) {
  $v = @{ Title = "$prefixo $Nome"; Ativo = $true }
  foreach ($k in $Extras.Keys) { $v[$k] = $Extras[$k] }
  return ,(Garantir-Item $Lista $v)
}
$comerciais = @(1..3 | ForEach-Object { Catalogo 'Portal Comerciais' "Comercial $_" @{ Email = "teste-bu-comercial-$_@example.invalid" } })
$tecnicos = @{}
foreach ($area in $areas) {
  $tecnicos[$area] = @(1..4 | ForEach-Object {
    $funcao = if ($area -eq 'Servidores') { if ($_ -eq 2) { 'Servidor/VMware' } else { 'Servidor' } } else { $area }
    Catalogo 'Portal Tecnicos' "$area Técnico $_" @{ Funcao = $funcao; Email = "teste-bu-$($area.ToLower())-$_@example.invalid" }
  })
  $fabricantes = @($marcas[$area] | ForEach-Object { Catalogo 'Portal Fabricantes' $_ @{ TipoFabricante = [string[]]@($area) } })
  $lista = "Portal Projetos $area"
  for ($i=0; $i -lt 12; $i++) {
    $n = $i + 1; $sit = $status[$i]; $cliente = "$prefixo $($clientes[$i % 6])"
    $nome = "$prefixo $area $($n.ToString('00')) - $($temas[$area][$i % 6])"
    $jaExiste = @(Itens $lista | Where-Object { [string]$_['Title'] -eq $nome }).Count -gt 0
    $prazo = if ($i % 4 -eq 0) { ObterDataTeste -2 } else { ObterDataTeste (5 + $i) }
    $marco = switch ($sit) { 'Aguardando cliente' {'Retorno do cliente'} 'Aguardando fabricante' {'Receber proposta'} 'Concluído' {''} 'Cancelado' {''} default {'Validar solução e proposta'} }
    $resultado = if ($sit -eq 'Concluído') { 'Solução aprovada (teste)' } elseif ($sit -eq 'Cancelado') { 'No-Go (teste)' } else { '' }
    $v = @{ Title=$nome; Cliente=$cliente; ResponsavelTecnico=[int]$tecnicos[$area][$i % 3].Id; Comercial=[int]$comerciais[$i % 3].Id; Fabricante=[int]$fabricantes[$i % 3].Id;
      Descricao="Projeto fictício de $($temas[$area][$i % 6]). Sem vínculo com cliente real."; SolucaoProposta="Proposta de demonstração da BU $area."; Status=$sit; Resultado=$resultado;
      DataAbertura=(ObterDataTeste (-60 - $i)); Prazo=$prazo; ProximoMarco=$marco; Acompanhamento="Registro fictício: $sit. Dados para validar o portal." }
    if ($i % 4 -eq 1) { $v['DataEdital'] = ObterDataTeste (12 + $i) }
    $item = Garantir-Item $lista $v
    # Simula a última atualização SOMENTE nos itens recém-criados; não altera projetos reais ou dados de teste editados depois.
    if (-not $jaExiste -and $idades[$i] -gt 0) {
      try {
        $d = ObterDataTeste (-$idades[$i]); Set-PnPListItem -List $lista -Identity $item.Id -Values @{ Modified=$d } -UpdateType UpdateOverwriteVersion -ErrorAction Stop | Out-Null
        $conf = Get-PnPListItem -List $lista -Id $item.Id -Fields 'Modified' -ErrorAction Stop
        if (([datetime]$conf['Modified']).Date -ne $d.Date) { Write-Warning "Data de atualização simulada não confirmada para $nome." }
      } catch { Write-Warning "Projeto criado; não foi possível simular Modified: $nome. $($_.Exception.Message)" }
    }
  }
}

# Implementações: mantêm a estrutura de fases, Gates, atividades e riscos que já existe.
$pmo = Catalogo 'Portal PMO' 'PMO de laboratório' @{ Funcao='PMO'; Email='teste-bu-pmo@example.invalid' }
$vm = @(1..2 | ForEach-Object { Catalogo 'Portal Tecnicos' "VMware Técnico $_" @{ Funcao='VMware'; Email="teste-bu-vmware-$_@example.invalid" } })
$fases = @('Iniciação','Planejamento','Execução','Monitoramento','Encerramento')
$nomesAtv = @('Kick-off do projeto','Planejar arquitetura','Implantar solução','Validar operação','Entregar documentação')
$nomesGate = @('Termo de abertura aprovado','Linha de base aprovada','Execução aceita','Termo de aceite final')
$idxGates = @(0,1,2,4)
for ($i=0; $i -lt 4; $i++) {
  $tipo = if ($i % 2 -eq 0) {'VMware'} else {'Omnissa'}
  $codigo = "TESTE-BU-IMPL-$($i+1)"
  $nome = "$prefixo $tipo - Implantação laboratório $($i+1)"
  $situacao = if ($i -eq 3) {'Encerrado'} elseif ($AtivarImplementacoes -and $i -lt 2) {'Ativo'} else {'Rascunho'}
  $fase = if ($situacao -eq 'Encerrado') {'Encerramento'} elseif ($situacao -eq 'Ativo') {'Execução'} else {'Iniciação'}
  $inicio = if ($situacao -eq 'Encerrado') {-40} elseif ($situacao -eq 'Ativo') {-14} else {0}
  $fim = $inicio+29
  $nomePmo=[string]$pmo['Title']; $nomeTec=[string]$vm[$i % 2]['Title']; $emailTec=[string]$vm[$i % 2]['Email']
  $equipe="$nomePmo | Gerente de projeto | Systech | $($pmo['Email'])`n$nomeTec | Técnico | Systech | $emailTec"
  $null = Garantir-Item 'Portal Projetos' @{ Title=$nome; Codigo=$codigo; Cliente="$prefixo $($clientes[$i])"; TipoProjeto=$tipo; Fase=$fase; Farol='Verde'; Situacao=$situacao;
    Gerente=$nomePmo; Arquiteto=$nomeTec; ModeloFaturamento='Sem receita'; DataInicio=(ObterDataTeste $inicio); DataTerminoBaseline=(ObterDataTeste $fim); DataTerminoPrevista=(ObterDataTeste $fim);
    Objetivo='Projeto fictício para validar as funcionalidades de implementação.'; EscopoIncluido="Planejar`nImplantar`nTestar"; EscopoExcluido='Produção'; Premissas='Laboratório isolado'; Dependencias='Infraestrutura disponível'; Restricoes='Somente teste'; Equipe=$equipe } 'Codigo'
  $p = Confirmar-ProjetoTeste -CodigoEsperado $codigo
  $id = [int]$p.Id
  # Em reexecução, não muda situação nem fase de projetos de teste já editados.
  $situacao=[string]$p['Situacao']; $fase=[string]$p['Fase']
  $inicioReal=([datetime]$p['DataInicio']).Date
  for ($j=0; $j -lt 5; $j++) {
    $ini=$inicioReal.AddDays($j*6).AddHours(12); $ter=$ini.AddDays(5)
    $s='Planejado'; $pct=0
    if ($situacao -eq 'Encerrado' -or ($situacao -eq 'Ativo' -and $j -lt 2)) { $s='Concluído'; $pct=100 }
    elseif ($situacao -eq 'Ativo' -and $j -eq 2 -and $fase -eq 'Execução') { $s='Em andamento'; $pct=50 }
    $base="$($j+1).0"
    $dados=@{ Title="$prefixo $($nomesAtv[$j])"; Projeto=$id; Codigo=$base; Fase=$fases[$j]; Equipe='Systech'; Duracao=5; DataInicio=$ini; DataTermino=$ter; DataBaselineInicio=$ini; DataBaselineTermino=$ter; Status=$s; Percentual=$pct; Marco=($j -eq 4); Descricao='Atividade fictícia.'; HorasPlanejadas=8 }
    if ($s -eq 'Concluído') { $dados['DataReal']=$ter }
    if ($s -ne 'Concluído' -and $ter.Date -lt $hoje) { $dados['AvisoAtraso']=$ter.ToString('yyyy-MM-dd') }
    $null=Garantir-Item -Lista 'Portal Atividades' -Valores $dados -Chave 'Codigo' -ProjetoId $id
    for ($k=1; $k -le 2; $k++) {
      $sub=$dados.Clone(); $sub['Title']="$prefixo $($nomesAtv[$j]) - tarefa $k"; $sub['Codigo']="$base.$k"; $sub['AtividadePai']=$base; $sub['ResponsavelEmail']=$emailTec; $sub['Lancada']=$true; $sub['Marco']=$false; $sub['HorasPlanejadas']=4
      if ($s -eq 'Em andamento') { if ($k -eq 1) { $sub['Status']='Concluído'; $sub['Percentual']=100; $sub['DataReal']=$hoje } else { $sub['Status']='Planejado'; $sub['Percentual']=0 } }
      $null=Garantir-Item -Lista 'Portal Atividades' -Valores $sub -Chave 'Codigo' -ProjetoId $id
    }
  }
  for ($g=0; $g -lt 4; $g++) {
    $j=$idxGates[$g]; $gate="G$($g+1)"; $dataGate=$inicioReal.AddDays($j*6+5).AddHours(12)
    $ok=$situacao -eq 'Encerrado' -or ($situacao -eq 'Ativo' -and $g -lt 2)
    $gv=@{ Title="$prefixo $gate - $($nomesGate[$g])"; Projeto=$id; Fase=$fases[$j]; Gate=$gate; Situacao=$(if($ok){'Aprovado'}else{'Pendente'}); DataPrevista=$dataGate; Info='Gate fictício de laboratório.' }
    if ($ok) { $gv['AprovadoPor']='Histórico fictício de teste'; $gv['DataAprovacao']=$dataGate }
    $null=Garantir-Item -Lista 'Portal Gates' -Valores $gv -Chave 'Gate' -ProjetoId $id
  }
  $null=Garantir-Item -Lista 'Portal Riscos' -Valores @{ Title="$prefixo Atraso na liberação do laboratório"; Projeto=$id; Codigo='R-1'; Probabilidade='Médio'; Impacto='Alto'; Mitigacao='Validar disponibilidade antecipadamente.'; Responsavel=$nomeTec; Situacao='Aberto' } -Chave 'Codigo' -ProjetoId $id
}
Write-Host 'Carga concluída. Itens novos nesta execução:' -ForegroundColor Green
foreach ($l in ($criadas.Keys | Sort-Object)) { Write-Host "  ${l}: $($criadas[$l])" }
Write-Host 'Atualize o portal. Registros de teste começam com [TESTE-BU] (códigos TESTE-BU-IMPL-*).'
