# seed-test-user.ps1
# Membuat/memperbarui SATU akun uji di branch database uji (ep-steep-glade-aicehw3z).
# Cara jalan (dari folder apps\web):
#   powershell -ExecutionPolicy Bypass -File .\seed-test-user.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$expectHost = 'ep-steep-glade-aicehw3z-pooler.c-4.us-east-1.aws.neon.tech'
$prodHost   = 'ep-late-leaf-aiduqnpd'

if (-not (Test-Path .\.env.local)) {
    Write-Host 'DIHENTIKAN: .env.local tidak ada di folder ini.'
    exit 1
}

$line = Get-Content .\.env.local | Select-String '^DATABASE_URL=' | Select-Object -First 1
if (-not $line) {
    Write-Host 'DIHENTIKAN: DATABASE_URL tidak ada di .env.local.'
    exit 1
}
$dbUrl = ($line.Line -replace '^DATABASE_URL=', '').Trim('"').Trim("'")
$dbHost = ([uri]$dbUrl).Host

if ($dbHost -like "*$prodHost*") {
    Write-Host 'DIHENTIKAN: .env.local mengarah ke PRODUCTION. Perbaiki dulu.'
    exit 1
}
if ($dbHost -ne $expectHost) {
    Write-Host "DIHENTIKAN: host di .env.local ($dbHost) bukan branch uji."
    exit 1
}

$email = (Read-Host 'Email uji (bukan email admin/kontraktor sungguhan)').Trim()
$secure = Read-Host 'Password uji (minimal 8 karakter)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

$env:DATABASE_URL = $dbUrl
$env:TEST_DB_HOST = $expectHost
$env:TEST_EMAIL = $email
$env:TEST_PASSWORD = $plain
try {
    node .\seed-test-user.mjs
} finally {
    Remove-Item Env:DATABASE_URL, Env:TEST_DB_HOST, Env:TEST_EMAIL, Env:TEST_PASSWORD -ErrorAction SilentlyContinue
    $plain = $null
}
