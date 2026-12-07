<# Corrige SOMENTE vinculos ausentes nos projetos ficticios gerados pela carga TESTE-BU.
   Nao cria ou exclui itens. Sem -Aplicar, apenas mostra o plano. #>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$SiteUrl,
  [Parameter(Mandatory)][string]$ClientId,
  [switch]$Aplicar
)
$ErrorActionPreference = 'Stop'
Import-Module PnP.PowerShell -ErrorAction Stop
Connect-PnPOnline -Url $SiteUrl -ClientId $ClientId -Interactive -ErrorAction Stop
$areas = @('Storage','Client','Servidores')
$prefixo = '[TESTE-BU]'
$temas = @{
  Storage = @('Renovação de storage all-flash','Backup imutável','Expansão SAN','Replicação entre sites','Storage de objetos','Prova de conceito de backup')
  Client = @('Renovação de notebooks','Estações de trabalho','Desktop corporativo','Padronização de monitores','Computadores para laboratório','Dispositivos para trabalho remoto')
  Servidores = @('Renovação de servidores rack','Expansão de cluster','Servidor para banco de dados','Infraestrutura GPU','Consolidação de workloads','Ampliação de memória e CPU')
}
$marcas = @{ Storage = @('Array Alfa','Backup Beta','SAN Gama'); Client = @('Client Alfa','Client Beta','Client Gama'); Servidores = @('Server Alfa','Server Beta','Server Gama') }
$destinos = @{ ResponsavelTecnico='Portal Tecnicos'; Comercial='Portal Comerciais'; Fabricante='Portal Fabricantes' }
$cadastros = @{}
$listaIds = @{}
$campos = @{ 'Portal Tecnicos'=@('Title','Email','Funcao','Ativo'); 'Portal Comerciais'=@('Title','Email','Ativo'); 'Portal Fabricantes'=@('Title','TipoFabricante','Ativo') }
foreach ($lista in $campos.Keys) {
  $l = Get-PnPList -Identity $lista -ErrorAction Stop
  $listaIds[$lista] = [guid]$l.Id
  $cadastros[$lista] = @(Get-PnPListItem -List $lista -PageSize 500 -Fields $campos[$lista] -ErrorAction Stop)
}
function Encontrar-IdTeste([string]$Lista,[string]$Nome,[string]$Email = '',[string]$Area = '') {
  $registros = @($cadastros[$Lista] | Where-Object { [string]$_['Title'] -eq "$prefixo $Nome" })
  if ($registros.Count -ne 1) { throw "Cadastro de teste '$Nome' em '$Lista': esperado 1, encontrado $($registros.Count). Nenhuma correção será iniciada." }
  $registro = $registros[0]
  $id = [int]$registro.Id
  if ($id -le 0 -or $registro['Ativo'] -ne $true) { throw "Cadastro '$Nome' sem ID válido ou inativo." }
  if ($Email -and [string]$registro['Email'] -ne $Email) { throw "E-mail inesperado no cadastro de teste '$Nome'." }
  if ($Lista -eq 'Portal Tecnicos') {
    $funcoes = if ($Area -eq 'Servidores') { @('Servidor','Servidor/VMware') } else { @($Area) }
    if ([string]$registro['Funcao'] -notin $funcoes) { throw "Função incompatível com $Area no cadastro '$Nome'." }
  }
  if ($Lista -eq 'Portal Fabricantes' -and $Area -notin @($registro['TipoFabricante'])) { throw "Fabricante '$Nome' não pertence à categoria $Area." }
  return $id
}
function Ler-LookupId($Item,[string]$Campo) {
  $valor = $Item[$Campo]
  if ($null -eq $valor) { return 0 }
  if ($valor -isnot [Microsoft.SharePoint.Client.FieldLookupValue]) { throw "Formato de Lookup inesperado: item $($Item.Id), campo $Campo." }
  return [int]$valor.LookupId
}
$plano = [System.Collections.Generic.List[object]]::new()
$verificados = 0
$camposProjeto = @('Title','Cliente','ResponsavelTecnico','Comercial','Fabricante')
# Toda a validacao e preparacao acontece antes da primeira gravacao.
foreach ($area in $areas) {
  $lista = "Portal Projetos $area"
  foreach ($campo in $destinos.Keys) {
    $f = Get-PnPField -List $lista -Identity $campo -ErrorAction Stop
    $xml = [xml]$f.SchemaXml
    if ($xml.Field.Type -ne 'Lookup' -or [guid]$xml.Field.List -ne $listaIds[$destinos[$campo]]) { throw "Lookup $lista / $campo não aponta para o cadastro esperado." }
  }
  $itens = @(Get-PnPListItem -List $lista -PageSize 500 -Fields $camposProjeto -ErrorAction Stop)
  for ($i=0; $i -lt 12; $i++) {
    $n = $i + 1
    $nome = "$prefixo $area $($n.ToString('00')) - $($temas[$area][$i % 6])"
    $projetos = @($itens | Where-Object { [string]$_['Title'] -eq $nome })
    if ($projetos.Count -eq 0) { Write-Warning "Projeto de teste não encontrado: $nome"; continue }
    if ($projetos.Count -ne 1) { throw "Projeto de teste duplicado: $nome" }
    $p = $projetos[0]
    if ([int]$p.Id -le 0 -or -not ([string]$p['Cliente']).StartsWith("$prefixo ")) { throw "Projeto não confirmado como teste: $nome" }
    $j = ($i % 3) + 1
    $valores = @{}
    foreach ($campo in $destinos.Keys) {
      $atual = Ler-LookupId $p $campo
      if ($atual -gt 0) {
        # Preserva vinculos existentes; reporta inconsistencias em vez de sobrescrever.
        $existente = @($cadastros[$destinos[$campo]] | Where-Object { [int]$_.Id -eq $atual })
        if ($existente.Count -ne 1) { Write-Warning "$nome / $campo possui ID $atual sem cadastro localizado; vínculo preservado." }
        continue
      }
      $id = switch ($campo) {
        'ResponsavelTecnico' { Encontrar-IdTeste 'Portal Tecnicos' "$area Técnico $j" "teste-bu-$($area.ToLower())-$j@example.invalid" $area }
        'Comercial' { Encontrar-IdTeste 'Portal Comerciais' "Comercial $j" "teste-bu-comercial-$j@example.invalid" }
        'Fabricante' { Encontrar-IdTeste 'Portal Fabricantes' $marcas[$area][$i % 3] '' $area }
      }
      if ([int]$id -le 0) { throw "ID inválido para $nome / $campo." }
      $valores[$campo] = [string]$id
    }
    $verificados++
    if ($valores.Count -gt 0) {
      $plano.Add([pscustomobject]@{ Lista=$lista; Id=[int]$p.Id; Nome=$nome; Valores=$valores })
      Write-Host "$nome : $($valores.Keys -join ', ')" -ForegroundColor Cyan
    }
  }
}
Write-Host "Projetos de teste verificados: $verificados. Projetos com vínculos faltantes: $($plano.Count)."
if (-not $Aplicar) { Write-Host 'Simulação: nada foi alterado. Use -Aplicar para corrigir.'; return }
$confirmados = 0
foreach ($acao in $plano) {
  $antes = Get-PnPListItem -List $acao.Lista -Id $acao.Id -Fields $camposProjeto -ErrorAction Stop
  if ([string]$antes['Title'] -ne $acao.Nome -or -not ([string]$antes['Cliente']).StartsWith("$prefixo ")) { throw "Projeto mudou desde a validação: $($acao.Nome)." }
  $gravar = @{}
  foreach ($campo in $acao.Valores.Keys) {
    if ((Ler-LookupId $antes $campo) -eq 0) { $gravar[$campo] = $acao.Valores[$campo] }
  }
  if ($gravar.Count -eq 0) { continue }
  # SystemUpdate preserva a data Modified, usada nos indicadores de atraso do Painel.
  Set-PnPListItem -List $acao.Lista -Identity $acao.Id -Values $gravar -UpdateType SystemUpdate -ErrorAction Stop | Out-Null
  $depois = Get-PnPListItem -List $acao.Lista -Id $acao.Id -Fields $camposProjeto -ErrorAction Stop
  foreach ($campo in $gravar.Keys) {
    if ((Ler-LookupId $depois $campo) -ne [int]$gravar[$campo]) { throw "Gravação não confirmada: $($acao.Nome) / $campo. ID esperado $($gravar[$campo])." }
  }
  $confirmados++
  Write-Host "Confirmado no SharePoint: $($acao.Nome)" -ForegroundColor Green
}
Write-Host "Concluído: $confirmados projetos corrigidos e conferidos. Nenhum registro real foi alterado." -ForegroundColor Green
if ($plano.Count -eq 0) { Write-Host 'Nenhum vínculo ausente encontrado nos projetos de teste localizados. Se o portal ainda mostra Sem responsável, confira se os nomes e IDs aparecem no SharePoint; pode ser necessário investigar a leitura pelo front-end.' }
