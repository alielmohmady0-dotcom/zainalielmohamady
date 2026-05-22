param(
    [int]$Port = 5500
)

$folder = Split-Path -Path $MyInvocation.MyCommand.Path -Parent
Push-Location $folder

$listener = New-Object System.Net.HttpListener

# Try to listen on all interfaces first (http://+:PORT/). This may require admin URL reservation.
$boundPrefix = $null
try {
    $wild = "http://+:$Port/"
    $listener.Prefixes.Add($wild)
    $boundPrefix = $wild
} catch {
    # Fallback to localhost only
    $local = "http://localhost:$Port/"
    $listener.Prefixes.Add($local)
    $boundPrefix = $local
}

try {
    $listener.Start()
    Write-Host "✅ Local server is running at $boundPrefix"
    if ($boundPrefix -like 'http://+:*') {
        Write-Host "ملاحظة: تم محاولة الاستماع على جميع الواجهات؛ قد تحتاج صلاحيات إدارية للوصول من أجهزة الشبكة الأخرى أو لإضافة استثناء في جدار الحماية."
    }
    Write-Host "افتح الملف index.html عبر هذا الرابط أو أي صفحة أخرى في المجلد."
    Write-Host "اضغط Ctrl+C لإيقاف السيرفر."

    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $requestUrl = $context.Request.Url.AbsolutePath.TrimStart('/')
        if ([string]::IsNullOrEmpty($requestUrl)) { $requestUrl = 'index.html' }

        $filePath = Join-Path $folder $requestUrl
        if (-not (Test-Path $filePath)) {
            $context.Response.StatusCode = 404
            $context.Response.StatusDescription = 'Not Found'
            $body = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
            $context.Response.OutputStream.Write($body, 0, $body.Length)
            $context.Response.Close()
            continue
        }

        $mimeType = switch ([System.IO.Path]::GetExtension($filePath).ToLower()) {
            '.html' { 'text/html' }
            '.htm'  { 'text/html' }
            '.js'   { 'application/javascript' }
            '.css'  { 'text/css' }
            '.json' { 'application/json' }
            '.png'  { 'image/png' }
            '.jpg'  { 'image/jpeg' }
            '.jpeg' { 'image/jpeg' }
            '.svg'  { 'image/svg+xml' }
            '.woff2'{ 'font/woff2' }
            '.woff' { 'font/woff' }
            '.ttf'  { 'font/ttf' }
            default { 'application/octet-stream' }
        }

        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $context.Response.ContentType = $mimeType
        $context.Response.ContentLength64 = $bytes.Length
        $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        $context.Response.Close()
    }
} finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
    Pop-Location
}
