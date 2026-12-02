# Servidor local minimo para La Boveda del 2036 (solo esta carpeta, solo localhost).
param([int]$Puerto = 2036, [switch]$SinNavegador)
$raiz = $PSScriptRoot
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
            '.woff2'='font/woff2'; '.svg'='image/svg+xml'; '.png'='image/png'; '.json'='application/json' }
$escucha = New-Object System.Net.HttpListener
$escucha.Prefixes.Add("http://localhost:$Puerto/")
$escucha.Start()
Write-Host "La Boveda del 2036 lista en http://localhost:$Puerto/  (Ctrl+C para cerrar)"
if (-not $SinNavegador) { Start-Process "http://localhost:$Puerto/" }
try {
  while ($escucha.IsListening) {
    $ctx = $escucha.GetContext()
    $res = $ctx.Response
    try {
      $ruta = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
      if ($ruta -eq '') { $ruta = 'index.html' }
      $archivo = [IO.Path]::GetFullPath((Join-Path $raiz $ruta))
      if ($archivo.StartsWith($raiz) -and (Test-Path -LiteralPath $archivo -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($archivo)
        $ext = [IO.Path]::GetExtension($archivo).ToLower()
        $res.ContentType = if ($tipos.ContainsKey($ext)) { $tipos[$ext] } else { 'application/octet-stream' }
        $res.Headers.Add('Cache-Control', 'no-store')
        $res.ContentLength64 = $bytes.Length
        if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
      } else { $res.StatusCode = 404 }
    } catch { Write-Host "Aviso: $($_.Exception.Message)" }
    try { $res.Close() } catch {}
  }
} finally { $escucha.Stop() }
