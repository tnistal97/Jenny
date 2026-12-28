<#
  Descarga una copia de seguridad de Jenny Rojas Makeup a esta PC, FUERA del repositorio.

    powershell -ExecutionPolicy Bypass -File ops\local\descargar-backup.ps1            # la última
    powershell -ExecutionPolicy Bypass -File ops\local\descargar-backup.ps1 -Copia 2027-01-15_052700
    powershell -ExecutionPolicy Bypass -File ops\local\descargar-backup.ps1 -Lista     # solo muestra las que hay

  La copia trae datos personales de clientas: queda en tu carpeta de usuario y no hay que subirla a
  ningún lado. Usa la clave SSH que ya está en esta PC.

  Cuando la descarga termina bien, borra de esa carpeta las copias de más de seis meses: es el plazo que
  promete la página de privacidad a quien pide que se borren sus datos.
#>
param(
  [string]$Copia = "",
  [switch]$Lista,
  [string]$Destino = (Join-Path $env:USERPROFILE "Copias-JennyRojasMakeup"),
  [string]$Servidor = "jennymakeup-deploy@jennymakeup.com",
  [string]$Clave = (Join-Path $env:USERPROFILE ".ssh\id_ed25519")
)
$ErrorActionPreference = "Stop"
$exportar = "sudo -n /usr/local/lib/jennymakeup/exportar-backup.sh"
$ssh = @("-i", $Clave, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=15", $Servidor)

# El tar de Windows, por su ruta: desde Git Bash se encontraría primero el de Git, que toma «C:» por el nombre de otra máquina.
$tar = Join-Path $env:SystemRoot "System32\tar.exe"

if (-not (Test-Path $Clave)) { throw "No está la clave SSH $Clave." }

if ($Lista) {
  & ssh @ssh "$exportar lista"
  exit $LASTEXITCODE
}

# Nunca dentro del repositorio: una copia no puede terminar en git.
$repo = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$destinoCompleto = [System.IO.Path]::GetFullPath($Destino)
if ($destinoCompleto.StartsWith($repo, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "El destino está dentro del repositorio. Elegí otra carpeta con -Destino."
}
New-Item -ItemType Directory -Force $destinoCompleto | Out-Null

if (-not $Copia) {
  # La respuesta entera y recién después el código de salida: «Select-Object -First» lo pisaría con un -1.
  $respuesta = @(& ssh @ssh "$exportar ultima")
  if ($LASTEXITCODE -ne 0 -or -not $respuesta) { throw "No se pudo saber cuál es la última copia." }
  $Copia = $respuesta[0].Trim()
}
if ($Copia -notmatch '^\d{4}-\d{2}-\d{2}_\d{6}$') { throw "Nombre de copia no válido: $Copia" }

$archivo = Join-Path $destinoCompleto "jennymakeup-$Copia.tar"
# Baja con otro nombre y recién lo cambia cuando está comprobada: una descarga cortada no parece una copia buena.
$parcial = "$archivo.parcial"
Write-Host "Descargando la copia $Copia a $archivo ..."
# ssh escribe directo al archivo (-o de cmd): PowerShell 5.1 dañaría los datos binarios si pasaran por su tubería.
$orden = "ssh " + (($ssh | ForEach-Object { '"' + $_ + '"' }) -join " ") + " `"$exportar $Copia`" > `"$parcial`""
cmd /c $orden
if ($LASTEXITCODE -ne 0) { Remove-Item -Force -LiteralPath $parcial -ErrorAction SilentlyContinue; throw "La descarga falló." }

# Comprobación: la huella de base.dump dentro del .tar tiene que ser la que anotó el servidor.
$respuesta = @(& ssh @ssh "$exportar huella $Copia")
$esperada = @($respuesta -match 'base\.dump$')[0]
if ($LASTEXITCODE -ne 0 -or -not $esperada) { Remove-Item -Force -LiteralPath $parcial; throw "No se pudo leer la huella en el servidor: la descarga se descartó." }
$esperada = ($esperada -split '\s+')[0]
$temporal = Join-Path ([System.IO.Path]::GetTempPath()) ("jen-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory $temporal | Out-Null
try {
  & $tar -xf $parcial -C $temporal "$Copia/base.dump"
  if ($LASTEXITCODE -ne 0) { Remove-Item -Force -LiteralPath $parcial; throw "El archivo descargado no se puede abrir: se descartó." }
  $real = (Get-FileHash -Algorithm SHA256 (Join-Path $temporal "$Copia\base.dump")).Hash.ToLower()
} finally {
  Remove-Item -Recurse -Force $temporal -ErrorAction SilentlyContinue
}
if ($real -ne $esperada) { Remove-Item -Force -LiteralPath $parcial; throw "La huella no coincide: la descarga se descartó." }
Move-Item -Force -LiteralPath $parcial -Destination $archivo

$tamano = "{0:N1} MB" -f ((Get-Item $archivo).Length / 1MB)
Write-Host "Listo: $archivo ($tamano). La huella de la base coincide con la del servidor."
Write-Host "Guardala también en un disco externo o en un lugar que no sea esta PC (y ahí borrá a mano las de más de seis meses)."

# Lo que sobra en la carpeta: las copias de más de seis meses (cuenta la fecha del nombre, que es la de la copia) y
# lo que haya dejado una descarga cortada. No toca la recién bajada ni nada que tenga otro nombre.
$limite = (Get-Date).AddMonths(-6)
foreach ($otro in Get-ChildItem -LiteralPath $destinoCompleto -File) {
  if ($otro.FullName -eq $archivo -or $otro.Name -notmatch '^jennymakeup-(\d{4}-\d{2}-\d{2})_\d{6}\.tar(\.parcial)?$') { continue }
  $cortada = $Matches[2] -and $otro.LastWriteTime -lt (Get-Date).AddDays(-1)
  $dia = [datetime]::MinValue
  $conFecha = [datetime]::TryParseExact($Matches[1], "yyyy-MM-dd", [cultureinfo]::InvariantCulture, "None", [ref]$dia)
  if ($cortada) { $motivo = "es una descarga que se cortó" }
  elseif ($conFecha -and $dia -lt $limite) { $motivo = "tiene más de seis meses" }
  else { continue }
  Remove-Item -Force -LiteralPath $otro.FullName
  Write-Host "Se borró $($otro.Name): $motivo."
}
