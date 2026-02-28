# Tesseract OCR Installation Script for Windows
# Run this script as Administrator

Write-Host "`n═══════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  TESSERACT OCR INSTALLER" -ForegroundColor White
Write-Host "═══════════════════════════════════════════════════════`n" -ForegroundColor Cyan

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "⚠️  This script needs to run as Administrator!" -ForegroundColor Yellow
    Write-Host "Right-click and select 'Run as Administrator'`n" -ForegroundColor Yellow
    pause
    exit
}

Write-Host "Step 1: Creating download directory..." -ForegroundColor Yellow
$downloadDir = "$env:TEMP\tesseract"
New-Item -ItemType Directory -Force -Path $downloadDir | Out-Null
Write-Host "√ Created: $downloadDir`n" -ForegroundColor Green

Write-Host "Step 2: Downloading Tesseract installer..." -ForegroundColor Yellow
$url = "https://github.com/UB-Mannheim/tesseract/releases/download/v5.3.3.20231005/tesseract-ocr-w64-setup-5.3.3.20231005.exe"
$installerPath = "$downloadDir\tesseract-setup.exe"

try {
    Write-Host "URL: $url" -ForegroundColor White
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    
    # Try with Invoke-WebRequest first
    try {
        Invoke-WebRequest -Uri $url -OutFile $installerPath -UseBasicParsing
    } catch {
        # Fallback to .NET WebClient
        $webClient = New-Object System.Net.WebClient
        $webClient.Headers.Add("User-Agent", "PowerShell Script")
        $webClient.DownloadFile($url, $installerPath)
    }
    
    if (Test-Path $installerPath) {
        $fileSize = (Get-Item $installerPath).Length / 1MB
        Write-Host "√ Downloaded successfully! ($([math]::Round($fileSize, 2)) MB)`n" -ForegroundColor Green
    } else {
        throw "File not downloaded"
    }
} catch {
    Write-Host "✗ Download failed: $_" -ForegroundColor Red
    Write-Host "`nManual Installation:" -ForegroundColor Yellow
    Write-Host "1. Open: $url" -ForegroundColor Cyan
    Write-Host "2. Download the .exe file" -ForegroundColor White
    Write-Host "3. Run the installer" -ForegroundColor White
    Write-Host "4. Install to: C:\Program Files\Tesseract-OCR`n" -ForegroundColor White
    pause
    exit
}

Write-Host "Step 3: Installing Tesseract OCR..." -ForegroundColor Yellow
Write-Host "Installation directory: C:\Program Files\Tesseract-OCR" -ForegroundColor White

try {
    Start-Process -FilePath $installerPath -ArgumentList "/S", "/D=C:\Program Files\Tesseract-OCR" -Wait -NoNewWindow
    Write-Host "√ Installation completed!`n" -ForegroundColor Green
} catch {
    Write-Host "✗ Installation failed: $_" -ForegroundColor Red
    Write-Host "Please run the installer manually: $installerPath`n" -ForegroundColor Yellow
    pause
    exit
}

Write-Host "Step 4: Adding to System PATH..." -ForegroundColor Yellow
$tesseractPath = "C:\Program Files\Tesseract-OCR"

if (Test-Path $tesseractPath) {
    # Add to System PATH
    $currentPath = [Environment]::GetEnvironmentVariable("Path", [EnvironmentVariableTarget]::Machine)
    if ($currentPath -notlike "*$tesseractPath*") {
        [Environment]::SetEnvironmentVariable("Path", "$currentPath;$tesseractPath", [EnvironmentVariableTarget]::Machine)
        $env:Path += ";$tesseractPath"
        Write-Host "√ Added to System PATH`n" -ForegroundColor Green
    } else {
        Write-Host "√ Already in System PATH`n" -ForegroundColor Green
    }
    
    # Verify installation
    Write-Host "Step 5: Verifying installation..." -ForegroundColor Yellow
    try {
        $version = & "$tesseractPath\tesseract.exe" --version 2>&1 | Select-Object -First 1
        Write-Host "√ $version`n" -ForegroundColor Green
        
        Write-Host "═══════════════════════════════════════════════════════" -ForegroundColor Green
        Write-Host "  ✓ TESSERACT OCR INSTALLED SUCCESSFULLY!" -ForegroundColor White -BackgroundColor DarkGreen
        Write-Host "═══════════════════════════════════════════════════════`n" -ForegroundColor Green
        
        Write-Host "Next Steps:" -ForegroundColor Yellow
        Write-Host "1. Close and reopen your terminal" -ForegroundColor White
        Write-Host "2. Restart the AI Engine service" -ForegroundColor White
        Write-Host "3. Tesseract will now be used for OCR!`n" -ForegroundColor White
        
    } catch {
        Write-Host "⚠️  Installation completed but verification failed" -ForegroundColor Yellow
        Write-Host "You may need to restart your computer`n" -ForegroundColor Yellow
    }
} else {
    Write-Host "✗ Tesseract directory not found after installation" -ForegroundColor Red
}

Write-Host "Cleaning up..." -ForegroundColor Cyan
Remove-Item -Recurse -Force $downloadDir -ErrorAction SilentlyContinue
Write-Host "√ Done!`n" -ForegroundColor Green

pause
