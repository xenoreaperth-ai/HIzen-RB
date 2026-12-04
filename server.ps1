param(
    [int]$Port = 8787,
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Net.Http

$rootDir = [System.IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar
$httpClient = New-Object System.Net.Http.HttpClient
$httpClient.Timeout = [TimeSpan]::FromSeconds(15)
$httpClient.DefaultRequestHeaders.UserAgent.ParseAdd("HizenRobloxServerFinder/1.0")

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
}

$statusReasons = @{
    200 = "OK"
    204 = "No Content"
    400 = "Bad Request"
    403 = "Forbidden"
    404 = "Not Found"
    405 = "Method Not Allowed"
    429 = "Too Many Requests"
    500 = "Internal Server Error"
    502 = "Bad Gateway"
}

function Parse-QueryParams {
    param([string]$Query)
    $map = @{}
    if ([string]::IsNullOrWhiteSpace($Query)) { return $map }
    $trimmed = $Query.TrimStart("?")
    foreach ($part in ($trimmed -split "&")) {
        if ([string]::IsNullOrEmpty($part)) { continue }
        $idx = $part.IndexOf("=")
        if ($idx -ge 0) {
            $k = [System.Uri]::UnescapeDataString($part.Substring(0, $idx).Replace("+", " "))
            $v = [System.Uri]::UnescapeDataString($part.Substring($idx + 1).Replace("+", " "))
            $map[$k] = $v
        } else {
            $k = [System.Uri]::UnescapeDataString($part.Replace("+", " "))
            $map[$k] = ""
        }
    }
    return $map
}

function Send-HttpResponse {
    param(
        [System.IO.Stream]$Stream,
        [int]$StatusCode,
        [byte[]]$BodyBytes,
        [string]$ContentType = "application/json; charset=utf-8"
    )
    $reason = if ($statusReasons.ContainsKey($StatusCode)) { $statusReasons[$StatusCode] } else { "Status" }
    $headerText = "HTTP/1.1 $StatusCode $reason`r`n" +
                  "Content-Type: $ContentType`r`n" +
                  "Content-Length: $($BodyBytes.Length)`r`n" +
                  "Access-Control-Allow-Origin: *`r`n" +
                  "Access-Control-Allow-Methods: GET, OPTIONS`r`n" +
                  "Access-Control-Allow-Headers: Content-Type`r`n" +
                  "Connection: close`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($BodyBytes.Length -gt 0) {
        $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
    }
    $Stream.Flush()
}

function Send-JsonError {
    param(
        [System.IO.Stream]$Stream,
        [int]$StatusCode,
        [string]$Message
    )
    $json = @{ error = $Message } | ConvertTo-Json -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    Send-HttpResponse -Stream $Stream -StatusCode $StatusCode -BodyBytes $bytes -ContentType "application/json; charset=utf-8"
}

function Invoke-UpstreamGet {
    param([string]$Url)
    $resp = $httpClient.GetAsync($Url).GetAwaiter().GetResult()
    try {
        $body = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        return @{
            StatusCode = [int]$resp.StatusCode
            Body       = $body
        }
    }
    finally {
        $resp.Dispose()
    }
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()

Write-Host "Roblox Low-Server Finder running at http://127.0.0.1:$Port/" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray

if ($OpenBrowser) {
    Start-Process "http://127.0.0.1:$Port/"
}

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 3000
            $client.SendTimeout = 5000
            $stream = $client.GetStream()
            $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)

            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($requestLine)) {
                continue
            }

            while ($true) {
                $headerLine = $reader.ReadLine()
                if ($null -eq $headerLine -or $headerLine -eq "") { break }
            }

            $parts = $requestLine.Split(" ")
            if ($parts.Length -lt 2) {
                Send-JsonError -Stream $stream -StatusCode 400 -Message "Malformed request"
                continue
            }

            $method = $parts[0].ToUpperInvariant()
            $rawTarget = $parts[1]

            if ($method -eq "OPTIONS") {
                Send-HttpResponse -Stream $stream -StatusCode 204 -BodyBytes ([byte[]]@())
                continue
            }

            if ($method -ne "GET") {
                Send-JsonError -Stream $stream -StatusCode 405 -Message "Method not allowed"
                continue
            }

            $uri = [System.Uri]::new("http://127.0.0.1$rawTarget")
            $path = $uri.AbsolutePath
            $query = Parse-QueryParams -Query $uri.Query

            if ($path -eq "/api/health") {
                $ok = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
                Send-HttpResponse -Stream $stream -StatusCode 200 -BodyBytes $ok
                continue
            }

            if ($path -eq "/api/servers") {
                $placeId = $query["placeId"]
                if ([string]::IsNullOrWhiteSpace($placeId) -or $placeId -notmatch '^\d+$') {
                    Send-JsonError -Stream $stream -StatusCode 400 -Message "Invalid placeId"
                    continue
                }

                $limit = $query["limit"]
                if ($limit -notin @("10", "25", "50", "100")) {
                    $limit = "100"
                }

                $upstream = "https://games.roblox.com/v1/games/$placeId/servers/Public?sortOrder=Asc&limit=$limit&excludeFullGames=true"
                $cursor = $query["cursor"]
                if (-not [string]::IsNullOrWhiteSpace($cursor)) {
                    $upstream += "&cursor=" + [System.Uri]::EscapeDataString($cursor)
                }

                $result = Invoke-UpstreamGet -Url $upstream
                $bytes = [System.Text.Encoding]::UTF8.GetBytes($result.Body)
                Send-HttpResponse -Stream $stream -StatusCode $result.StatusCode -BodyBytes $bytes
                continue
            }

            if ($path -eq "/api/game-info") {
                $placeId = $query["placeId"]
                if ([string]::IsNullOrWhiteSpace($placeId) -or $placeId -notmatch '^\d+$') {
                    Send-JsonError -Stream $stream -StatusCode 400 -Message "Invalid placeId"
                    continue
                }

                $uRes = Invoke-UpstreamGet -Url "https://apis.roblox.com/universes/v1/places/$placeId/universe"
                if ($uRes.StatusCode -ne 200) {
                    Send-JsonError -Stream $stream -StatusCode $uRes.StatusCode -Message "Failed to resolve universeId"
                    continue
                }

                $uData = $uRes.Body | ConvertFrom-Json
                $universeId = $uData.universeId
                if (-not $universeId) {
                    Send-JsonError -Stream $stream -StatusCode 404 -Message "Universe not found"
                    continue
                }

                $gRes = Invoke-UpstreamGet -Url "https://games.roblox.com/v1/games?universeIds=$universeId"
                $tRes = Invoke-UpstreamGet -Url "https://thumbnails.roblox.com/v1/games/icons?universeIds=$universeId&size=150x150&format=Png&isCircular=false"

                $gameObj = $null
                if ($gRes.StatusCode -eq 200) {
                    $gParsed = $gRes.Body | ConvertFrom-Json
                    if ($gParsed.data -and $gParsed.data.Count -gt 0) {
                        $gameObj = $gParsed.data[0]
                    }
                }

                $iconUrl = $null
                if ($tRes.StatusCode -eq 200) {
                    $tParsed = $tRes.Body | ConvertFrom-Json
                    if ($tParsed.data -and $tParsed.data.Count -gt 0) {
                        $iconUrl = $tParsed.data[0].imageUrl
                    }
                }

                $payload = @{
                    placeId    = $placeId
                    universeId = $universeId
                    name       = if ($gameObj) { $gameObj.name } else { $null }
                    creator    = if ($gameObj -and $gameObj.creator) { $gameObj.creator.name } else { $null }
                    playing    = if ($gameObj) { $gameObj.playing } else { $null }
                    maxPlayers = if ($gameObj) { $gameObj.maxPlayers } else { $null }
                    iconUrl    = $iconUrl
                } | ConvertTo-Json -Compress

                $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
                Send-HttpResponse -Stream $stream -StatusCode 200 -BodyBytes $bytes
                continue
            }

            $relPath = if ($path -eq "/") { "index.html" } else { $path.TrimStart("/") }
            $fullPath = [System.IO.Path]::GetFullPath((Join-Path $rootDir $relPath))
            if (-not $fullPath.StartsWith($rootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-JsonError -Stream $stream -StatusCode 403 -Message "Forbidden"
                continue
            }

            if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
                Send-JsonError -Stream $stream -StatusCode 404 -Message "Not found"
                continue
            }

            $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
            $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
            $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
            Send-HttpResponse -Stream $stream -StatusCode 200 -BodyBytes $fileBytes -ContentType $contentType
        }
        catch {
            try {
                if ($stream) {
                    Send-JsonError -Stream $stream -StatusCode 500 -Message $_.Exception.Message
                }
            } catch {}
        }
        finally {
            if ($reader) { $reader.Dispose() }
            if ($stream) { $stream.Dispose() }
            $client.Close()
        }
    }
}
finally {
    $listener.Stop()
    $httpClient.Dispose()
}
