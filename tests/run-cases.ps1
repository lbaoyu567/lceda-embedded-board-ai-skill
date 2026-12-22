<#
.SYNOPSIS
  运行参赛测试案例入口。

.DESCRIPTION
  每个案例由 scripts/run-case.js 编排：建工程 → 放器件 → 连线标签 → DRC → 网表核对 →
  同步 PCB → 导出制造资料，产物落在 out/<案例>/。CLI 自动新建 headless 会话，结束后自动关闭。

.PARAMETER Case
  指定单个案例：case-1-led-board | case-2-mcu-minimal | case-3-revision；省略则按顺序运行已实现的案例。

.EXAMPLE
  pwsh -File tests/run-cases.ps1 -Case case-1-led-board
#>
[CmdletBinding()]
param(
  [ValidateSet('case-1-led-board', 'case-2-mcu-minimal', 'case-3-revision')]
  [string]$Case
)

$root = Split-Path -Parent $PSScriptRoot
$casesRoot = Join-Path $root 'cases'
$all = @('case-1-led-board', 'case-2-mcu-minimal', 'case-3-revision')
$targets = if ($Case) { @($Case) } else { $all }

$node = (Get-Command node -ErrorAction SilentlyContinue)
if (-not $node) {
  Write-Error '未找到 node，请先安装 Node.js 18+。'
  exit 1
}

Write-Output "工作目录: $root"
Write-Output "待运行案例: $($targets -join ', ')"

$failed = @()
foreach ($c in $targets) {
  $dir = Join-Path $casesRoot $c
  $parts = Join-Path $dir 'parts.json'
  Write-Output "`n===== $c ====="
  if (-not (Test-Path $dir)) { Write-Output "[跳过] 目录不存在: $dir"; continue }
  if (-not (Test-Path $parts)) { Write-Output "[跳过] 案例尚未实现（缺 parts.json）: $c"; continue }

  if ($c -eq 'case-3-revision') {
    $runner = Join-Path $root 'scripts/run-revision.js'
    & node $runner
  } else {
    $runner = Join-Path $root 'scripts/run-case.js'
    & node $runner --case $c
  }
  if ($LASTEXITCODE -ne 0) {
    Write-Output "[失败] $c 退出码 $LASTEXITCODE"
    $failed += $c
  } else {
    Write-Output "[完成] $c 产物见 out/$c/"
  }
}

if ($failed.Count -gt 0) {
  Write-Output "`n未通过案例: $($failed -join ', ')"
  exit 1
}
Write-Output "`n全部已实现案例通过。"
