<#
.SYNOPSIS
  Cria somente a lista "Portal Analises Editais" e as colunas utilizadas pela Central Systech.
  Não altera as listas de projetos ou técnicos e não modifica as permissões do site.
.EXAMPLE
  .\instalar-analises-editais.ps1 -SiteUrl 'https://exemplo.sharepoint.com/sites/TesteProjetos' -ClientId '<ID-da-App>'
#>
param(
  [Parameter(Mandatory = $true)][string] $SiteUrl,
  [Parameter(Mandatory = $true)][string] $ClientId
)
$ErrorActionPreference = 'Stop'
Import-Module PnP.PowerShell -ErrorAction Stop
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId
$nome = 'Portal Analises Editais'
if (-not (Get-PnPList -Identity $nome -ErrorAction SilentlyContinue)) {
  New-PnPList -Title $nome -Url 'Lists/PortalAnalisesEditais' -Template GenericList -OnQuickLaunch | Out-Null
  Write-Host "Lista criada: $nome" -ForegroundColor Green
} else { Write-Host "Lista existente: $nome" -ForegroundColor DarkGray }
$campos = @(
  @{ Nome = 'AnaliseId'; Rotulo = 'Identificador'; Tipo = 'Text' },
  @{ Nome = 'Status'; Rotulo = 'Situação'; Tipo = 'Text' },
  @{ Nome = 'Conteudo'; Rotulo = 'Dados da análise (JSON)'; Tipo = 'Note' },
  @{ Nome = 'AtualizadoPor'; Rotulo = 'Atualizado por'; Tipo = 'Text' }
)
foreach ($campo in $campos) {
  $existe = @(Get-PnPField -List $nome -ErrorAction Stop | Where-Object { $_.InternalName -eq $campo.Nome }).Count -gt 0
  if (-not $existe) {
    Add-PnPField -List $nome -InternalName $campo.Nome -DisplayName $campo.Rotulo -Type $campo.Tipo -AddToDefaultView | Out-Null
    Write-Host "  Coluna criada: $($campo.Nome)" -ForegroundColor Green
  }
}
try { Set-PnPField -List $nome -Identity 'AnaliseId' -Values @{ Indexed = $true } | Out-Null }
catch { Write-Warning "Não foi possível indexar AnaliseId: $($_.Exception.Message)" }
Write-Host 'Lista de análises de editais preparada. Confira as permissões de acesso dos técnicos.' -ForegroundColor Green
