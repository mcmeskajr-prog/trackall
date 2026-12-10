# TrackAll Sync — envia jogos e visual novels do Playnite para o TrackAll (Worker /playnite).
# PowerShell 5.1 (o que o Playnite usa). Configuração em config.json (ao lado deste ficheiro, nunca vai para o GitHub).
$script:Dir = Split-Path -Parent $PSCommandPath
$script:SteamPlugin = "cb91dfc9-b977-43bf-8e70-55f46e410fab"

function Write-Log($msg) {
    try { Add-Content -Path (Join-Path $script:Dir "log.txt") -Value ("{0:yyyy-MM-dd HH:mm:ss}  {1}" -f (Get-Date), $msg) -Encoding UTF8 } catch {}
}

function Get-Config {
    $p = Join-Path $script:Dir "config.json"
    if (-not (Test-Path $p)) { return $null }
    try { $c = Get-Content $p -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
    if (-not $c.workerUrl -or -not $c.token -or $c.token -like "COLA_AQUI*") { return $null }
    return $c
}

# jogos cuja capa já foi enviada (para não repetir o envio das imagens)
function Get-SentCovers {
    $p = Join-Path $script:Dir "sent-covers.json"
    if (Test-Path $p) { try { return @(Get-Content $p -Raw | ConvertFrom-Json) } catch {} }
    return @()
}
function Add-SentCovers($ids) {
    $all = @(Get-SentCovers) + @($ids) | Select-Object -Unique
    ($all | ConvertTo-Json -Compress) | Set-Content (Join-Path $script:Dir "sent-covers.json") -Encoding UTF8
}

function Get-CoverBase64($game) {
    try {
        $ci = $game.CoverImage
        if (-not $ci -or $ci -match "^https?://") { return $null }
        $full = $null
        try { $full = $PlayniteApi.Database.GetFullFilePath($ci) } catch {}
        if (-not $full -or -not (Test-Path $full)) { $full = Join-Path $PlayniteApi.Paths.ConfigurationPath ("library\files\" + $ci) }
        if (-not (Test-Path $full)) { return $null }
        Add-Type -AssemblyName System.Drawing
        $img = [System.Drawing.Image]::FromFile($full)
        try {
            $w = [Math]::Min(300, $img.Width); $h = [int]($img.Height * $w / $img.Width)
            $bmp = New-Object System.Drawing.Bitmap $w, $h
            $g = [System.Drawing.Graphics]::FromImage($bmp)
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.DrawImage($img, 0, 0, $w, $h); $g.Dispose()
            $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
            $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
            $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 80L
            $ms = New-Object System.IO.MemoryStream
            $bmp.Save($ms, $enc, $ep); $bmp.Dispose()
            $bytes = $ms.ToArray(); $ms.Dispose()
        } finally { $img.Dispose() }
        if ($bytes.Length -gt 380000) { return $null }
        return [Convert]::ToBase64String($bytes)
    } catch { Write-Log "capa: $($_.Exception.Message)"; return $null }
}

function New-GameEvent($game, $sessionSeconds, $withCover) {
    $links = @(); foreach ($l in $game.Links) { if ($l.Url) { $links += [string]$l.Url } }
    $joined = $links -join " "
    $steamId = $null
    if ($joined -match "store\.steampowered\.com/app/(\d+)") { $steamId = [int]$Matches[1] }
    elseif ($game.PluginId.ToString().ToLower() -eq $script:SteamPlugin -and $game.GameId -match "^\d+$") { $steamId = [int]$game.GameId }
    $vndbId = $null
    if ($joined -match "vndb\.org/(v\d+)") { $vndbId = $Matches[1] }
    $genres = @(); foreach ($g in $game.Genres) { $genres += [string]$g.Name }
    $isVn = [bool]$vndbId -or ($genres -match "visual novel").Count -gt 0
    $platform = ""; foreach ($p in $game.Platforms) { $platform = [string]$p.Name; break }
    $year = $null; try { if ($game.ReleaseDate) { $year = [int]$game.ReleaseDate.Year } } catch {}
    $desc = ""; if ($game.Description) { $desc = ([regex]::Replace([string]$game.Description, "<[^>]+>", " ") -replace "\s+", " ").Trim() }
    if ($desc.Length -gt 400) { $desc = $desc.Substring(0, 400) }
    $folder = ""; if ($game.InstallDirectory) { $folder = Split-Path $game.InstallDirectory -Leaf }
    # o Playtime pode ainda não incluir a sessão que acabou de fechar
    $total = [int64]$game.Playtime
    if ($sessionSeconds -gt 0 -and $total -lt $sessionSeconds) { $total = $total + [int64]$sessionSeconds }
    $ev = [ordered]@{
        playniteId = $game.Id.ToString(); name = [string]$game.Name; folderName = $folder
        kind = $(if ($isVn) { "vn" } else { "game" })
        platform = $platform; description = $desc; genres = $genres; totalSeconds = $total
    }
    if ($steamId) { $ev.steamAppId = $steamId }
    if ($vndbId) { $ev.vndbId = $vndbId }
    if ($year) { $ev.year = $year }
    if ($game.LastActivity) { $ev.lastPlayedAt = ([datetime]$game.LastActivity).ToUniversalTime().ToString("o") }
    if ($withCover) { $b64 = Get-CoverBase64 $game; if ($b64) { $ev.coverB64 = $b64 } }
    return $ev
}

function Send-Games($games, $sessionSeconds) {
    $cfg = Get-Config
    if (-not $cfg) { Write-Log "sem config.json válido (workerUrl/token)"; return $false }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $sent = @(Get-SentCovers)
    $events = @(); $coverIds = @()
    foreach ($g in $games) {
        $withCover = ($sent -notcontains $g.Id.ToString())
        $events += (New-GameEvent $g $sessionSeconds $withCover)
        if ($withCover) { $coverIds += $g.Id.ToString() }
    }
    $body = [System.Text.Encoding]::UTF8.GetBytes((@{ events = $events } | ConvertTo-Json -Depth 6 -Compress))
    try {
        $r = Invoke-RestMethod -Method Post -Uri ($cfg.workerUrl.TrimEnd("/") + "/playnite") -Headers @{ Authorization = "Bearer " + $cfg.token } -ContentType "application/json; charset=utf-8" -Body $body -TimeoutSec 8
        Write-Log ("enviado {0} jogo(s): applied={1} adds={2} status={3} fila={4}" -f $events.Count, $r.applied, $r.adds, $r.statusChanges, $r.queue)
        if ($r.applied -and $coverIds.Count -gt 0) { Add-SentCovers $coverIds }
        return $true
    } catch { Write-Log ("falhou: " + $_.Exception.Message); return $false }
}

function OnGameStarted() {
    param($evnArgs)
    $null = Send-Games @($evnArgs.Game) 0
}

function OnGameStopped() {
    param($evnArgs)
    $null = Send-Games @($evnArgs.Game) ([int64]$evnArgs.ElapsedSeconds)
}

# Menu: Extensões → TrackAll → enviar os jogos selecionados (para jogos que já tinhas)
function SendSelected() {
    param($scriptMainMenuItemActionArgs)
    $sel = @($PlayniteApi.MainView.SelectedGames)
    if ($sel.Count -eq 0) { $PlayniteApi.Dialogs.ShowMessage("Seleciona primeiro um ou mais jogos."); return }
    $ok = $true
    for ($i = 0; $i -lt $sel.Count; $i += 10) {
        $batch = $sel[$i..([Math]::Min($i + 9, $sel.Count - 1))]
        if (-not (Send-Games $batch 0)) { $ok = $false; break }
    }
    $PlayniteApi.Dialogs.ShowMessage($(if ($ok) { "Enviado ($($sel.Count)). Vê o resultado em log.txt na pasta da extensão." } else { "Falhou. Vê log.txt na pasta da extensão." }))
}

function GetMainMenuItems() {
    param($getMainMenuItemsArgs)
    $m = New-Object Playnite.SDK.Plugins.ScriptMainMenuItem
    $m.Description = "TrackAll: enviar jogos selecionados"
    $m.FunctionName = "SendSelected"
    $m.MenuSection = "@"
    return $m
}
