$ErrorActionPreference = "Stop"
$Repo = "oniya-labs/core"
$Ver = if ($env:ONIYA_VERSION) { $env:ONIYA_VERSION } else { "latest" }
$Bin = "oniya-windows-amd64.exe"
$Url = if ($Ver -eq "latest") {
  "https://github.com/$Repo/releases/latest/download/$Bin"
} else {
  "https://github.com/$Repo/releases/download/$Ver/$Bin"
}
$Dir = if ($env:ONIYA_INSTALL_DIR) { $env:ONIYA_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA "Oniya\bin" }
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$Dest = Join-Path $Dir "oniya.exe"
Write-Host "Installing Oniya from $Url ..."
Invoke-WebRequest -Uri $Url -OutFile $Dest
$UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($UserPath -notlike "*$Dir*") {
  [Environment]::SetEnvironmentVariable("Path", "$UserPath;$Dir", "User")
  Write-Host "Added $Dir to user PATH (restart terminal to use 'oniya')."
}
Write-Host "Installed to $Dest. Run 'oniya init' to get started."
