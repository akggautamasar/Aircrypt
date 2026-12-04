# Launch trusted VeraCrypt for native volumes; never supply passwords via CLI.
[CmdletBinding()]
param(
  [ValidateSet('Open','Create','Mount','Unmount')][string]$Action='Open',
  [string]$Volume,
  [ValidatePattern('^[A-Za-z]$')][string]$Letter='V',
  [switch]$ReadOnly,
  [string]$VeraCryptPath = (Join-Path $env:ProgramFiles 'VeraCrypt\VeraCrypt.exe')
)
$ErrorActionPreference='Stop'
if (-not (Test-Path -LiteralPath $VeraCryptPath -PathType Leaf)) { throw 'Install official VeraCrypt or specify a trusted executable path.' }
if ($Action -eq 'Open') { & $VeraCryptPath; exit }
if ($Action -eq 'Create') {
  $wizard=Join-Path (Split-Path -Parent $VeraCryptPath) 'VeraCrypt Format.exe'
  if (-not (Test-Path -LiteralPath $wizard -PathType Leaf)) { throw 'Volume creation wizard not found.' }
  & $wizard
  exit
}
if ($Action -eq 'Unmount') { & $VeraCryptPath /q /u $Letter /w; exit }
if (-not $Volume) { throw 'Specify an existing VeraCrypt container file using -Volume.' }
$path=(Get-Item -LiteralPath $Volume -ErrorAction Stop)
if ($path.PSIsContainer -or $path.Extension -eq '.aircrypt') { throw 'Native mode requires a VeraCrypt volume file, not an AirCrypt browser archive.' }
$argsList=@('/q','/v',$path.FullName,'/l',$Letter,'/a','/c','n','/h','n','/e')
if ($ReadOnly) { $argsList+=@('/m','ro') }
& $VeraCryptPath @argsList
