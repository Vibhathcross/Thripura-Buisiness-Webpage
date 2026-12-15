$ErrorActionPreference = "SilentlyContinue"
$projectDir = "c:\Users\USER\OneDrive\Desktop\projects___\Thripura_webpage"
$url = "http://localhost:3010"

function Test-ServerUp {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $async = $client.BeginConnect("127.0.0.1", 3010, $null, $null)
    $ok = $async.AsyncWaitHandle.WaitOne(500, $false)
    if ($ok -and $client.Connected) {
      $client.EndConnect($async)
      $client.Close()
      return $true
    }
    $client.Close()
  } catch {}
  return $false
}

if (-not (Test-ServerUp)) {
  if (-not (Test-Path (Join-Path $projectDir ".next\BUILD_ID"))) {
    Start-Process -FilePath "cmd.exe" `
      -ArgumentList "/c cd /d `"$projectDir`" && npm.cmd run build && npx.cmd next start -p 3010" `
      -WorkingDirectory $projectDir
    exit 0
  }

  Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c npx.cmd next start -p 3010" `
    -WorkingDirectory $projectDir `
    -WindowStyle Hidden

  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-ServerUp) { break }
  }
}

Start-Process $url
