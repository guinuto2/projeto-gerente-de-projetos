# Cria exclusivamente o cadastro Portal Gerentes, sem modificar outras listas.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$SiteUrl,
    [Parameter(Mandatory = $true)][string]$ClientId
)
$ErrorActionPreference = 'Stop'
Import-Module PnP.PowerShell -ErrorAction Stop
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

$L = 'Portal Gerentes'
$listas = @(Get-PnPList -ErrorAction Stop)
$existente = @($listas | Where-Object { $_.Title -ieq $L })
if ($existente.Count -gt 1) { throw 'Mais de uma lista com o nome Portal Gerentes. Confira o site.' }
$nova = $existente.Count -eq 0
if ($nova) {
    New-PnPList -Title $L -Url 'Lists/PortalGerentes' -Template GenericList -OnQuickLaunch | Out-Null
}
$lista = Get-PnPList -Identity $L -ErrorAction Stop
if ($lista.BaseTemplate -ne 100) { throw 'Portal Gerentes existe, mas não é uma lista personalizada. Nenhuma coluna foi alterada.' }

# Verifica os nomes internos e os tipos antes de adicionar colunas ausentes.
$esperados = @{ Title = 'Text'; Email = 'Text'; Ativo = 'Boolean' }
$campos = @(Get-PnPField -List $L -ErrorAction Stop)
foreach ($nome in $esperados.Keys) {
    $campo = $campos | Where-Object { $_.InternalName -ceq $nome } | Select-Object -First 1
    if ($campo -and $campo.TypeAsString -ne $esperados[$nome]) {
        throw "A coluna $nome tem tipo incompatível em $L. Confira a lista antes de continuar."
    }
}
if ($nova) {
    Set-PnPField -List $L -Identity 'Title' -Values @{ Title = 'Nome' } | Out-Null
}
if (-not ($campos | Where-Object { $_.InternalName -ceq 'Email' })) {
    Add-PnPField -List $L -InternalName 'Email' -DisplayName 'E-mail' -Type Text -Required -AddToDefaultView | Out-Null
}
if (-not ($campos | Where-Object { $_.InternalName -ceq 'Ativo' })) {
    Add-PnPFieldFromXml -List $L -FieldXml "<Field Type='Boolean' DisplayName='Ativo' Name='Ativo' StaticName='Ativo'><Default>1</Default></Field>" | Out-Null
}
# Cria uma exibição própria somente para a lista recém-criada.
if ($nova) {
    Add-PnPView -List $L -Title 'Cadastro de gerentes' -Fields @('LinkTitle', 'Email', 'Ativo') -SetAsDefault | Out-Null
}
$confirmacao = @(Get-PnPField -List $L -ErrorAction Stop)
foreach ($nome in $esperados.Keys) {
    if (-not ($confirmacao | Where-Object { $_.InternalName -ceq $nome -and $_.TypeAsString -eq $esperados[$nome] })) {
        throw "Não foi possível confirmar a coluna $nome em $L."
    }
}
Write-Host 'Portal Gerentes provisionada. Colunas Title, Email e Ativo confirmadas.' -ForegroundColor Green
Write-Host 'Cadastre os gerentes reais com nome, e-mail e Ativo = Sim. Nenhum usuário foi copiado automaticamente.'
Write-Host 'Portal PMO, Portal Tecnicos, permissões e demais listas não foram modificados.'
