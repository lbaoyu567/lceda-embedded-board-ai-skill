<#
.SYNOPSIS
  探测本机嘉立创 EDA 专业版（lceda-pro / easyeda-pro）安装与 CLI 桥接状态。

.DESCRIPTION
  只读探测：注册表卸载项 + 常见安装目录，定位可执行文件并读取版本；
  可选调用 doctor 探测桥接。进程通过 ProcessStartInfo 拉起（不使用 & 调用运算符，
  避免在部分 PowerShell 环境对 Electron 程序做参数绑定）。不启动、不关闭编辑器。

.PARAMETER Doctor
  额外运行 doctor，读取桥接 connected / versionMatch。

.PARAMETER Json
  输出 JSON（默认输出人类可读文本）。

.EXAMPLE
  pwsh -File cli/detect.ps1 -Doctor
#>
[CmdletBinding()]
param(
  [switch]$Doctor,
  [switch]$Json
)

$ErrorActionPreference = 'Stop'

function Find-Client {
  $candidates = New-Object System.Collections.Generic.List[object]

  $reg = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
  )
  foreach ($r in $reg) {
    Get-ItemProperty $r -ErrorAction SilentlyContinue |
      Where-Object { $_.DisplayName -match '嘉立创|EasyEDA|JLCEDA|lceda|easyeda' } |
      ForEach-Object {
        if ($_.InstallLocation) { $candidates.Add($_.InstallLocation.Trim().Trim('"')) }
      }
  }

  $roots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, 'I:\', 'M:\', 'L:\', 'D:\') |
    Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
  foreach ($root in $roots) {
    if (Test-Path $root) {
      Get-ChildItem $root -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match 'lceda|easyeda|jlc-?eda' } |
        ForEach-Object { $candidates.Add($_.FullName) }
    }
  }

  foreach ($rawBase in $candidates) {
    $base = $rawBase.TrimEnd('\', '/')
    foreach ($name in @('lceda-pro.exe', 'easyeda-pro.exe')) {
      $exe = Join-Path $base $name
      if (Test-Path -LiteralPath $exe -PathType Leaf) {
        $versionFile = Join-Path $base 'version'
        $build = if (Test-Path -LiteralPath $versionFile -PathType Leaf) {
          (Get-Content -LiteralPath $versionFile -TotalCount 1).Trim()
        } else { $null }
        return [pscustomobject]@{
          installDir = $base
          executable = $exe
          command    = [IO.Path]::GetFileNameWithoutExtension($name)
          buildId    = $build
          onPath     = [bool](Get-Command ([IO.Path]::GetFileNameWithoutExtension($name)) -ErrorAction SilentlyContinue)
        }
      }
    }
  }
  return $null
}

function Invoke-Cli {
  param([string]$Exe, [string[]]$Arguments, [int]$TimeoutSeconds = 20)
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $Exe
  $psi.Arguments = ($Arguments | ForEach-Object {
    if ($_ -match '\s') { '"' + $_ + '"' } else { $_ }
  }) -join ' '
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.CreateNoWindow = $true
  $psi.WorkingDirectory = Split-Path -Parent $Exe

  $process = [System.Diagnostics.Process]::Start($psi)
  $stdoutTask = $process.StandardOutput.ReadToEndAsync()
  $stderrTask = $process.StandardError.ReadToEndAsync()
  if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
    try { $process.Kill() } catch { }
    return [pscustomobject]@{ TimedOut = $true; StdOut = ''; StdErr = '' }
  }
  $out = $stdoutTask.Result
  $err = $stderrTask.Result
  $process.Dispose()
  return [pscustomobject]@{ TimedOut = $false; StdOut = $out; StdErr = $err }
}

$client = Find-Client

$result = [ordered]@{
  ok         = [bool]$client
  edition    = if ($client) { $client.command } else { $null }
  installDir = if ($client) { $client.installDir } else { $null }
  executable = if ($client) { $client.executable } else { $null }
  onPath     = if ($client) { $client.onPath } else { $null }
  buildId    = if ($client) { $client.buildId } else { $null }
  doctor     = $null
  warnings   = @()
}

if (-not $client) {
  $result.warnings += '未找到嘉立创 EDA 专业版，请安装桌面客户端 v4.1.70+。'
}
else {
  if (-not $client.onPath) { $result.warnings += '客户端未加入 PATH，请使用绝对可执行路径。' }

  if ($Doctor) {
    $run = Invoke-Cli -Exe $client.executable -Arguments @('doctor')
    if ($run.TimedOut) {
      $result.warnings += 'doctor 探测超时。'
    }
    else {
      try {
        $envelope = $run.StdOut | ConvertFrom-Json
        $result.doctor = [ordered]@{
          ok            = [bool]$envelope.ok
          connected     = [bool]$envelope.value.connected
          endpoint      = [string]$envelope.value.endpoint
          bridgeVersion = [string]$envelope.value.bridgeVersion
          versionMatch  = [bool]$envelope.value.versionMatch
        }
      }
      catch {
        $result.warnings += "doctor 输出解析失败: $($_.Exception.Message)"
      }
    }
  }
}

if ($Json) {
  $result | ConvertTo-Json -Depth 6
}
else {
  Write-Output '嘉立创 EDA 专业版 CLI 探测'
  if ($client) {
    Write-Output ("  edition    : {0}" -f $result.edition)
    Write-Output ("  installDir : {0}" -f $result.installDir)
    Write-Output ("  executable : {0}" -f $result.executable)
    Write-Output ("  on PATH    : {0}" -f $result.onPath)
    Write-Output ("  buildId    : {0}" -f $result.buildId)
    if ($result.doctor) {
      Write-Output ("  connected  : {0}" -f $result.doctor.connected)
      Write-Output ("  bridgeVer  : {0}" -f $result.doctor.bridgeVersion)
      Write-Output ("  verMatch   : {0}" -f $result.doctor.versionMatch)
    }
  }
  foreach ($w in $result.warnings) { Write-Output ("  warning    : {0}" -f $w) }
}
