<#
.SYNOPSIS
  Remove os registros fictícios da carga popular-dados-teste-bus (v1 a v4).
.DESCRIPTION
  Sem -Aplicar: consulta o SharePoint e mostra o plano, sem gravar nada.
  Com -Aplicar: envia somente os itens confirmados para a lixeira do SharePoint.
  Não exclui listas, colunas, permissões, arquivos, modelos ou contas do Entra ID.
  Execute com o portal fechado e sem outros usuários editando os dados de teste.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$SiteUrl,
  [Parameter(Mandatory)][string]$ClientId,
  [switch]$Aplicar
)
$ErrorActionPreference = 'Stop'
$prefixo = '[TESTE-BU]'
Import-Module PnP.PowerShell -ErrorAction Stop
$conn = Connect-PnPOnline -Url $SiteUrl -ClientId $ClientId -Interactive -ReturnConnection -ErrorAction Stop
$web = Get-PnPWeb -Connection $conn -Includes Url
if ($web.Url.TrimEnd('/') -ne $SiteUrl.TrimEnd('/')) { throw "Site conectado diferente do solicitado: $($web.Url)" }
Write-Host "Limpeza TESTE-BU | $($web.Url)" -ForegroundColor Cyan

$areas = @('Storage','Client','Servidores')
$temas = @{
  Storage = @('Renovação de storage all-flash','Backup imutável','Expansão SAN','Replicação entre sites','Storage de objetos','Prova de conceito de backup')
  Client = @('Renovação de notebooks','Estações de trabalho','Desktop corporativo','Padronização de monitores','Computadores para laboratório','Dispositivos para trabalho remoto')
  Servidores = @('Renovação de servidores rack','Expansão de cluster','Servidor para banco de dados','Infraestrutura GPU','Consolidação de workloads','Ampliação de memória e CPU')
}
$marcas = @{ Storage=@('Array Alfa','Backup Beta','SAN Gama'); Client=@('Client Alfa','Client Beta','Client Gama'); Servidores=@('Server Alfa','Server Beta','Server Gama') }
$clientes = @('Cliente Alfa','Cliente Beta','Cliente Gama','Cliente Delta','Cliente Épsilon','Cliente Zeta') | ForEach-Object { "$prefixo $_" }
$codigos = @(1..4 | ForEach-Object { "TESTE-BU-IMPL-$_" })
$projetos = @('Portal Projetos') + @($areas | ForEach-Object { "Portal Projetos $_" })
$filhas = @('Portal Atividades','Portal Gates','Portal Riscos','Portal Pendencias','Portal Decisoes')
$cadastros = @('Portal Tecnicos','Portal Comerciais','Portal Fabricantes','Portal PMO','Portal Cadastro Clientes')
$ordem = $filhas + @('Portal Historico','Portal Notificacoes') + $projetos + $cadastros

# Mapeia os nomes exatos e os e-mails usados pela carga. Nenhum nome real entra no mapa.
$esperados = @{}
foreach ($l in $cadastros) { $esperados[$l] = @{} }
foreach ($area in $areas) {
  foreach ($n in 1..4) { $esperados['Portal Tecnicos']["$prefixo $area Técnico $n"] = "teste-bu-$($area.ToLowerInvariant())-$n@example.invalid" }
  foreach ($marca in $marcas[$area]) { $esperados['Portal Fabricantes']["$prefixo $marca"] = '' }
}
foreach ($n in 1..2) { $esperados['Portal Tecnicos']["$prefixo VMware Técnico $n"] = "teste-bu-vmware-$n@example.invalid" }
foreach ($n in 1..3) { $esperados['Portal Comerciais']["$prefixo Comercial $n"] = "teste-bu-comercial-$n@example.invalid" }
$esperados['Portal PMO']["$prefixo PMO de laboratório"] = 'teste-bu-pmo@example.invalid'
foreach ($nome in $clientes) { $esperados['Portal Cadastro Clientes'][$nome] = '' }

# Descobre as listas e os campos antes de qualquer exclusão.
$listas = @{}
foreach ($l in @(Get-PnPList -Connection $conn -ErrorAction Stop)) { $listas[$l.Title] = $l }
$campos = @{}
$camposLeitura = @{}
$itens = @{}
$plano = @{}
$protegidos = [System.Collections.Generic.List[string]]::new()
function Chave-Item([string]$Lista, [int]$Id) { return "$Lista|$Id" }
# Compara valores de identificação, não a representação textual de Modified.
# Lookups são comparados pelos IDs (e não pelo objeto CSOM ou pelo nome exibido).
function Valor-Conferencia($Valor) {
  if ($null -eq $Valor) { return 'null' }
  if ($Valor -is [array] -or $Valor -is [System.Collections.IList]) {
    $partes = @(foreach ($v in $Valor) { Valor-Conferencia $v })
    return (ConvertTo-Json -InputObject $partes -Compress)
  }
  if ($null -ne $Valor.PSObject.Properties['LookupId']) {
    return "lookup:$([int]$Valor.LookupId)"
  }
  if ($null -ne $Valor.PSObject.Properties['Url']) {
    return (ConvertTo-Json -InputObject @([string]$Valor.Url, [string]$Valor.Description) -Compress)
  }
  if ($Valor -is [datetime]) { return $Valor.ToString('o') }
  if ($Valor -is [string] -or $Valor -is [ValueType]) {
    return (ConvertTo-Json -InputObject $Valor -Compress)
  }
  throw "Tipo de campo inesperado na conferência: $($Valor.GetType().FullName). Nenhuma exclusão foi iniciada."
}
function Identidade-Item([string]$Lista, $Item) {
  $assinatura = @{}
  foreach ($campo in $camposLeitura[$Lista]) {
    if ($campo -eq 'Modified') { continue }
    if (-not $Item.FieldValues.ContainsKey($campo)) {
      throw "Campo $campo não retornado em $Lista / ID $($Item.Id). Nenhuma exclusão foi iniciada."
    }
    $assinatura[$campo] = Valor-Conferencia $Item[$campo]
  }
  return $assinatura
}
function Registrar([string]$Lista, $Item, [string]$Motivo) {
  $id = [int]$Item.Id
  if ($id -le 0) { throw "ID inválido em $Lista; nenhuma remoção foi iniciada." }
  $chave = Chave-Item $Lista $id
  $plano[$chave] = [pscustomobject]@{ Lista=$Lista; Id=$id; Titulo=[string]$Item['Title']; Modificado=[string]$Item['Modified']; Identidade=(Identidade-Item $Lista $Item); Motivo=$Motivo; Item=$Item }
}
function Proteger([string]$Chave, [string]$Motivo) {
  if ($plano.ContainsKey($Chave)) {
    $r = $plano[$Chave]
    $protegidos.Add("$($r.Lista) / ID $($r.Id) / $($r.Titulo): $Motivo")
    $plano.Remove($Chave)
  }
}
function Ler-Itens([string]$Lista, [string[]]$Nomes) {
  $f = @($Nomes | Select-Object -Unique)
  Get-PnPListItem -List $listas[$Lista].Id -Fields $f -PageSize 500 -Connection $conn -ErrorAction Stop
}
function Ids-Lookup($Valor) {
  foreach ($v in @($Valor)) {
    if ($null -eq $v) { continue }
    if ($null -eq $v.LookupId) { throw 'Formato de Lookup inesperado. Limpeza interrompida por segurança.' }
    if ([int]$v.LookupId -gt 0) { [int]$v.LookupId }
  }
}
foreach ($nome in $ordem) {
  if (-not $listas.ContainsKey($nome)) { Write-Warning "Lista não encontrada: $nome (ignorada)."; continue }
  $campos[$nome] = @(Get-PnPField -List $listas[$nome].Id -Connection $conn -ErrorAction Stop)
  $disponiveis = @($campos[$nome] | ForEach-Object { $_.InternalName })
  $desejados = @('Title','Modified','Codigo','Cliente','ClienteCadastro','Projeto','ProjetoCodigo','Email','Para','Link','Texto','Gerente','Arquiteto','Equipe','ResponsavelEmail','ResponsavelTecnico','Responsavel','Comercial','Fabricante')
  $f = @($desejados | Where-Object { $_ -in $disponiveis })
  $camposLeitura[$nome] = $f
  $itens[$nome] = @(Ler-Itens $nome $f)
}

# Projetos simplificados: título exato da carga e cliente fictício exato.
foreach ($area in $areas) {
  $l = "Portal Projetos $area"
  $nomes = @(0..11 | ForEach-Object { "$prefixo $area $(($_+1).ToString('00')) - $($temas[$area][$_ % 6])" })
  foreach ($p in @($itens[$l])) {
    if ($null -eq $p) { continue }
    if ([string]$p['Title'] -in $nomes -and [string]$p['Cliente'] -in $clientes) { Registrar $l $p 'Projeto fictício da carga' }
    elseif (([string]$p['Title']).StartsWith($prefixo)) { Write-Warning "Projeto com marcador mas sem identificação exata da carga, preservado: $l / ID $($p.Id)." }
  }
}
# Implementações: confirma simultaneamente código, título e cliente.
$idsTeste = @{}
$codigosBloqueados = @{}
foreach ($p in @($itens['Portal Projetos'])) {
  if ($null -eq $p) { continue }
  $cod = [string]$p['Codigo']
  if ($cod -notin $codigos) { continue }
  $n = [int]($cod -replace '^TESTE-BU-IMPL-','')
  $tipo = if ($n % 2 -eq 1) { 'VMware' } else { 'Omnissa' }
  if ([string]$p['Title'] -eq "$prefixo $tipo - Implantação laboratório $n" -and [string]$p['Cliente'] -in $clientes) {
    Registrar 'Portal Projetos' $p 'Implementação fictícia da carga'
    $idsTeste[[int]$p.Id] = $cod
  } else { $codigosBloqueados[$cod] = $true; Write-Warning "Código $cod sem confirmação do título/cliente de teste. ID $($p.Id) preservado." }
}
if ($codigosBloqueados.Count) { throw 'Há código de teste em conflito com projeto não confirmado. Revise os avisos; nenhuma exclusão foi iniciada.' }
# Dependências de implementação: somente se o Lookup aponta realmente para Portal Projetos.
foreach ($l in $filhas) {
  if (-not $listas.ContainsKey($l)) { continue }
  if (-not $listas.ContainsKey('Portal Projetos')) { throw "Não é possível validar o vínculo Projeto em $l." }
  $campo = @($campos[$l] | Where-Object { $_.InternalName -eq 'Projeto' })
  if ($campo.Count -ne 1) { throw "Coluna Projeto ausente em $l." }
  $xml = [xml]$campo[0].SchemaXml
  if ($xml.Field.Type -ne 'Lookup' -or [guid]$xml.Field.List -ne [guid]$listas['Portal Projetos'].Id) { throw "Lookup Projeto inválido em $l." }
  foreach ($p in $itens[$l]) {
    $ids = @(Ids-Lookup $p['Projeto'])
    if ($ids.Count -eq 1 -and $idsTeste.ContainsKey([int]$ids[0])) { Registrar $l $p 'Vinculado à implementação de teste confirmada' }
    elseif (([string]$p['Title']).StartsWith($prefixo)) { Write-Warning "Item com marcador sem vínculo confirmado a projeto de teste: $l / ID $($p.Id). Preservado para revisão." }
  }
}
# Registros secundários que o próprio portal pode ter criado durante os testes.
foreach ($p in @($itens['Portal Historico'])) {
  if ($null -ne $p -and [string]$p['ProjetoCodigo'] -in $codigos) { Registrar 'Portal Historico' $p 'Histórico de código reservado da carga' }
}
foreach ($p in @($itens['Portal Notificacoes'])) {
  if ($null -eq $p) { continue }
  $link = [uri]::UnescapeDataString([string]$p['Link'])
  $titulo = [string]$p['Title']
  $texto = [string]$p['Texto']
  if ($link -match '^/projeto/TESTE-BU-IMPL-[1-4](?:/|\?|$)' -or $link -match '^/atualizar\?item=TESTE-BU-IMPL-[1-4]\|' -or
      $titulo -match ' · TESTE-BU-IMPL-[1-4]$' -or $texto -match ' · TESTE-BU-IMPL-[1-4]\.$') { Registrar 'Portal Notificacoes' $p 'Aviso de implementação de teste' }
}
foreach ($l in $cadastros) {
  foreach ($p in @($itens[$l])) {
    if ($null -eq $p) { continue }
    $nome = [string]$p['Title']
    if (-not $esperados[$l].ContainsKey($nome)) { continue }
    $email = $esperados[$l][$nome]
    if ($email -and [string]$p['Email'] -ne $email) { Write-Warning "Cadastro de teste com e-mail alterado, preservado: $l / ID $($p.Id)."; continue }
    Registrar $l $p 'Cadastro fictício identificado pelo nome/e-mail exato'
  }
}

# Protege cadastros utilizados em registros reais, inclusive referências textuais antigas.
$fontesTexto = @('Portal Projetos','Portal Projetos Storage','Portal Projetos Client','Portal Projetos Servidores','Portal Atividades','Portal Riscos')
foreach ($r in @($plano.Values | Where-Object { $_.Lista -in $cadastros })) {
  $email = $esperados[$r.Lista][$r.Titulo]
  foreach ($l in $fontesTexto) {
    foreach ($p in @($itens[$l])) {
      if ($null -eq $p -or $plano.ContainsKey((Chave-Item $l ([int]$p.Id)))) { continue }
      $textos = @('Cliente','Gerente','Arquiteto','Equipe','ResponsavelEmail','Responsavel' | ForEach-Object { if ($p.FieldValues.ContainsKey($_)) { [string]$p[$_] } })
      if (@($textos | Where-Object { $_.IndexOf($r.Titulo,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or ($email -and $_.IndexOf($email,[StringComparison]::OrdinalIgnoreCase) -ge 0) }).Count) {
        Proteger (Chave-Item $r.Lista $r.Id) "referência textual em $l / ID $($p.Id)"
      }
    }
  }
}

# Verifica Lookups para os projetos e cadastros candidatos em todas as listas acessíveis do site.
# Um registro não planejado nunca perde o vínculo por ação desta limpeza.
$alvos = @{}
foreach ($r in $plano.Values) { $alvos[[string]$listas[$r.Lista].Id] = $r.Lista }
$referencias = [System.Collections.Generic.List[object]]::new()
if ($alvos.Count) {
  foreach ($l in @($listas.Keys | Sort-Object)) {
    $fs = if ($campos.ContainsKey($l)) { $campos[$l] } else { @(Get-PnPField -List $listas[$l].Id -Connection $conn -ErrorAction Stop) }
    foreach ($f in @($fs | Where-Object { $_.TypeAsString -in @('Lookup','LookupMulti') })) {
      $xml = [xml]$f.SchemaXml
      $dest = ([string]$xml.Field.List).Trim('{}')
      if (-not $alvos.ContainsKey($dest)) { continue }
      $alvo = $alvos[$dest]
      foreach ($p in @(Ler-Itens $l @('Title',$f.InternalName))) {
        foreach ($id in @(Ids-Lookup $p[$f.InternalName])) {
          $chave = Chave-Item $alvo $id
          if ($plano.ContainsKey($chave)) { $referencias.Add([pscustomobject]@{ Origem=(Chave-Item $l ([int]$p.Id)); Alvo=$chave; Local="$l / $($f.InternalName) / ID $($p.Id)" }) }
        }
      }
    }
  }
  # Reavalia até estabilizar, pois um cadastro preservado pode apontar para outro candidato.
  do {
    $antes = $plano.Count
    foreach ($ref in $referencias) {
      if ($plano.ContainsKey($ref.Alvo) -and -not $plano.ContainsKey($ref.Origem)) {
        $r = $plano[$ref.Alvo]
        if ($r.Lista -notin $cadastros) { throw "Registro de teste $($r.Lista) / ID $($r.Id) possui vínculo externo em $($ref.Local). Nenhuma exclusão iniciada." }
        Proteger $ref.Alvo "vínculo existente em $($ref.Local)"
      }
    }
  } while ($plano.Count -lt $antes)
}

# Mostra o plano real; IDs e nomes permitem auditoria antes da aplicação.
$acoes = @(foreach ($l in $ordem) { $plano.Values | Where-Object { $_.Lista -eq $l } | Sort-Object Id })
foreach ($l in $ordem) {
  $registros = @($acoes | Where-Object { $_.Lista -eq $l })
  if ($registros.Count) {
    Write-Host "${l}: $($registros.Count)" -ForegroundColor Cyan
    foreach ($r in $registros) { Write-Host "  ID $($r.Id) - $($r.Titulo)" }
  }
}
foreach ($m in $protegidos) { Write-Warning "Preservado: $m" }
Write-Host "Total identificado para reciclagem: $($acoes.Count). Preservados por vínculo: $($protegidos.Count)."
if (-not $Aplicar) { Write-Host 'SIMULAÇÃO: nada foi alterado. Use -Aplicar para enviar os itens à lixeira.' -ForegroundColor Yellow; return }
if (-not $acoes.Count) { Write-Host 'Nenhum item de teste confirmado para remoção.'; return }
# Revalida todos os itens antes da primeira remoção, usando a MESMA leitura
# paginada e os mesmos campos da identificação inicial. Modified sozinho não
# determina se o item é de teste. Qualquer mudança de identidade/vínculo bloqueia.
Write-Host 'Revalidando identificação e vínculos antes de remover...' -ForegroundColor Cyan
foreach ($l in $ordem) {
  $registros = @($acoes | Where-Object { $_.Lista -eq $l })
  if (-not $registros.Count) { continue }
  $atuais = @{}
  foreach ($p in @(Ler-Itens $l $camposLeitura[$l])) { $atuais[[int]$p.Id] = $p }
  foreach ($r in $registros) {
    if (-not $atuais.ContainsKey($r.Id)) {
      throw "Item não localizado na conferência: $l / ID $($r.Id). Nenhuma exclusão foi iniciada. Execute novamente."
    }
    $atual = $atuais[$r.Id]
    $identidade = Identidade-Item $l $atual
    foreach ($campo in $r.Identidade.Keys) {
      if ($identidade[$campo] -cne $r.Identidade[$campo]) {
        throw "Campo $campo alterado durante a conferência: $l / ID $($r.Id). Nenhuma exclusão foi iniciada. Feche o portal e execute novamente."
      }
    }
    if ([string]$atual['Modified'] -ne $r.Modificado) {
      Write-Host "  $l / ID $($r.Id): Modified diferente; identidade e vínculos conferidos." -ForegroundColor DarkYellow
    }
  }
}
# Confere novamente os vínculos de entrada antes da reciclagem. Se um novo
# registro externo apontar para um candidato, não remove nada nesta execução.
foreach ($l in @($listas.Keys | Sort-Object)) {
  $fs = if ($campos.ContainsKey($l)) { $campos[$l] } else { @(Get-PnPField -List $listas[$l].Id -Connection $conn -ErrorAction Stop) }
  foreach ($f in @($fs | Where-Object { $_.TypeAsString -in @('Lookup','LookupMulti') })) {
    $xml = [xml]$f.SchemaXml
    $dest = ([string]$xml.Field.List).Trim('{}')
    if (-not $alvos.ContainsKey($dest)) { continue }
    $alvo = $alvos[$dest]
    foreach ($p in @(Ler-Itens $l @('Title',$f.InternalName))) {
      if ($plano.ContainsKey((Chave-Item $l ([int]$p.Id)))) { continue }
      foreach ($id in @(Ids-Lookup $p[$f.InternalName])) {
        if ($plano.ContainsKey((Chave-Item $alvo $id))) {
          throw "Vínculo externo encontrado na conferência: $l / ID $($p.Id) / $($f.InternalName). Nenhuma exclusão foi iniciada. Execute novamente para recalcular os registros protegidos."
        }
      }
    }
  }
}
$removidos = 0
foreach ($r in $acoes) {
  Remove-PnPListItem -List $listas[$r.Lista].Id -Identity $r.Id -Recycle -Force -Connection $conn -ErrorAction Stop | Out-Null
  $removidos++
  Write-Host "Reciclado: $($r.Lista) / ID $($r.Id) - $($r.Titulo)" -ForegroundColor Green
}
# Confirma ausência dos IDs nas listas, sem esvaziar a lixeira.
foreach ($l in $ordem) {
  $ids = @($acoes | Where-Object { $_.Lista -eq $l } | ForEach-Object { $_.Id })
  if (-not $ids.Count) { continue }
  $restantes = @(Get-PnPListItem -List $listas[$l].Id -Fields 'ID' -PageSize 500 -Connection $conn -ErrorAction Stop | Where-Object { [int]$_.Id -in $ids })
  if ($restantes.Count) { throw "Conferência: ainda existem $($restantes.Count) itens previstos em $l." }
}
Write-Host "Limpeza concluída: $removidos itens enviados à lixeira e ausência confirmada nas listas." -ForegroundColor Green
Write-Host 'Atualize o portal. Os registros preservados e arquivos não foram excluídos.'
