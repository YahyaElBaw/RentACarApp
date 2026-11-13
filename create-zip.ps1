$staging = 'D:\Projects\RentCarApp\_package_temp\RentCarApp-Backend-Server'
$zipOut = 'D:\Projects\RentCarApp\RentCarApp-Backend-Server.zip'

if (Test-Path 'D:\Projects\RentCarApp\_package_temp') {
    Remove-Item 'D:\Projects\RentCarApp\_package_temp' -Recurse -Force
}
if (Test-Path $zipOut) {
    Remove-Item $zipOut -Force
}

New-Item -ItemType Directory -Path $staging -Force | Out-Null

# Copy Root Executables & Scripts
Copy-Item 'D:\Projects\RentCarApp\DJERBA RENT A CAR - Serveur Manager.exe' $staging -Force
Copy-Item 'D:\Projects\RentCarApp\console.bat' $staging -Force
Copy-Item 'D:\Projects\RentCarApp\CREER_RACCOURCI_BUREAU.bat' $staging -Force
Copy-Item 'D:\Projects\RentCarApp\ACTIVER_RESEAU_LAN.bat' $staging -Force
Copy-Item 'D:\Projects\RentCarApp\LISEZMOI_INSTALLATION.txt' $staging -Force

# Copy backend (excluding node_modules, .vercel, .git)
$beTarget = Join-Path $staging 'backend'
New-Item -ItemType Directory -Path $beTarget -Force | Out-Null
Get-ChildItem -Path 'D:\Projects\RentCarApp\backend' -Force | Where-Object { $_.Name -notin @('node_modules', '.git', '.vercel', 'backend-dev.log') } | ForEach-Object {
    Copy-Item $_.FullName $beTarget -Recurse -Force
}

# Copy tools/ServerManager (excluding bin, obj, publish)
$toolsTarget = Join-Path $staging 'tools\ServerManager'
New-Item -ItemType Directory -Path $toolsTarget -Force | Out-Null
Get-ChildItem -Path 'D:\Projects\RentCarApp\tools\ServerManager' -Force | Where-Object { $_.Name -notin @('bin', 'obj', 'publish') } | ForEach-Object {
    Copy-Item $_.FullName $toolsTarget -Recurse -Force
}

Write-Host 'Compressing into ZIP archive...'
Compress-Archive -Path $staging -DestinationPath $zipOut -CompressionLevel Optimal

Remove-Item 'D:\Projects\RentCarApp\_package_temp' -Recurse -Force

$zipItem = Get-Item $zipOut
Write-Host 'SUCCESS: ZIP file created successfully!' -ForegroundColor Green
Write-Host ("File: " + $zipItem.FullName + " (" + [math]::Round($zipItem.Length / 1MB, 2) + " MB)")

