# scripts/start-emulator.ps1
# Cold-start the Android emulator from a clean, predictable state.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File .\scripts\start-emulator.ps1
#
# Options:
#   powershell -ExecutionPolicy Bypass -File .\scripts\start-emulator.ps1 -WipeData
#   powershell -ExecutionPolicy Bypass -File .\scripts\start-emulator.ps1 -AvdName Pixel_8a
#   powershell -ExecutionPolicy Bypass -File .\scripts\start-emulator.ps1 -Foreground

param(
  [string]$AvdName = "Pixel_8a",
  [switch]$WipeData,
  [switch]$Foreground,
  [int]$BootTimeoutSeconds = 180
)

$ErrorActionPreference = "Stop"

function Resolve-AndroidSdkPath {
  $candidates = @(
    $env:ANDROID_HOME,
    $env:ANDROID_SDK_ROOT,
    $(if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Android\Sdk" }),
    $(if ($env:USERPROFILE) { Join-Path $env:USERPROFILE "AppData\Local\Android\Sdk" })
  ) | Where-Object { $_ -and (Test-Path $_) }

  $candidateList = @($candidates)

  if ($candidateList.Count -eq 0) {
    throw "Android SDK not found. Set ANDROID_HOME or ANDROID_SDK_ROOT."
  }

  return (Resolve-Path $candidateList[0]).Path
}

function Stop-ProcessIfRunning {
  param([string[]]$Names)

  foreach ($name in $Names) {
    Get-Process -Name $name -ErrorAction SilentlyContinue | Stop-Process -Force
  }
}

$SdkPath = Resolve-AndroidSdkPath
$EmulatorExe = Join-Path $SdkPath "emulator\emulator.exe"
$AdbExe = Join-Path $SdkPath "platform-tools\adb.exe"

if (!(Test-Path $EmulatorExe)) {
  throw "emulator.exe not found at $EmulatorExe"
}

if (!(Test-Path $AdbExe)) {
  throw "adb.exe not found at $AdbExe"
}

Write-Host "Android SDK: $SdkPath"
Write-Host "AVD: $AvdName"

$AvailableAvds = & $EmulatorExe -list-avds
if ($AvailableAvds -notcontains $AvdName) {
  throw "AVD '$AvdName' was not found. Available AVDs: $($AvailableAvds -join ', ')"
}

Write-Host "Stopping stale emulator and ADB processes..."
try {
  & $AdbExe emu kill | Out-Null
} catch {
  # Ignore when no emulator is connected.
}

try {
  & $AdbExe kill-server | Out-Null
} catch {
  # Ignore stale/broken ADB server state. Process cleanup below is the fallback.
}

Stop-ProcessIfRunning -Names @("adb", "emulator", "qemu-system-x86_64")
Start-Sleep -Seconds 2

$emulatorArgs = @(
  "-avd", $AvdName,
  "-no-snapshot-load",
  "-no-snapshot-save"
)

if ($WipeData) {
  $emulatorArgs += "-wipe-data"
  Write-Host "Starting emulator with data wipe..."
} else {
  Write-Host "Starting emulator with a cold boot..."
}

if ($Foreground) {
  & $EmulatorExe @emulatorArgs
} else {
  Start-Process -FilePath $EmulatorExe -ArgumentList $emulatorArgs -WindowStyle Normal
}

Write-Host "Waiting for ADB device..."
$deadline = (Get-Date).AddSeconds($BootTimeoutSeconds)
$deviceReady = $false

while ((Get-Date) -lt $deadline) {
  try {
    $devices = & $AdbExe devices
    if ($devices -match "emulator-\d+\s+device") {
      $deviceReady = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 2
  }

  Start-Sleep -Seconds 2
}

if (!$deviceReady) {
  throw "Timed out waiting for emulator to appear in adb devices."
}

Write-Host "Waiting for Android boot completion..."
$bootReady = $false

while ((Get-Date) -lt $deadline) {
  try {
    $bootCompleted = (& $AdbExe shell getprop sys.boot_completed).Trim()
    $bootAnimation = (& $AdbExe shell getprop init.svc.bootanim).Trim()

    if ($bootCompleted -eq "1" -and $bootAnimation -eq "stopped") {
      $bootReady = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 2
  }

  Start-Sleep -Seconds 2
}

if (!$bootReady) {
  throw "Timed out waiting for Android to finish booting."
}

Write-Host "Emulator is ready."
& $AdbExe devices -l
