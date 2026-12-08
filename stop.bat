@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================================
echo   Stopping MediSlot Servers (Ports 5000 and 5173)...
echo ============================================================
echo.

powershell -NoProfile -Command ^
  "$targets = New-Object System.Collections.Generic.HashSet[int]; " ^
  "$conns = Get-NetTCPConnection -LocalPort 5000, 5173 -State Listen -ErrorAction SilentlyContinue; " ^
  "foreach ($c in $conns) { " ^
  "  $procId = [int]$c.OwningProcess; " ^
  "  if ($procId -gt 0) { " ^
  "    [void]$targets.Add($procId); " ^
  "    $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $procId) -ErrorAction SilentlyContinue; " ^
  "    while ($p -and $p.ParentProcessId -gt 0) { " ^
  "      $parent = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $p.ParentProcessId) -ErrorAction SilentlyContinue; " ^
  "      if ($parent -and $parent.Name -eq 'cmd.exe' -and ($parent.CommandLine -match 'MediSlot-Backend-5000|MediSlot-Frontend-5173')) { " ^
  "        [void]$targets.Add([int]$parent.ProcessId); " ^
  "        break " ^
  "      } " ^
  "      if (-not $parent -or $parent.ProcessId -eq $p.ProcessId) { break }; " ^
  "      $p = $parent " ^
  "    } " ^
  "  } " ^
  "}; " ^
  "$cmds = Get-Process -Name 'cmd' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -in @('MediSlot-Backend-5000','MediSlot-Frontend-5173') }; " ^
  "foreach ($w in $cmds) { [void]$targets.Add([int]$w.Id) }; " ^
  "if ($targets.Count -eq 0) { Write-Output '[OK]   No active MediSlot servers or windows found.' } " ^
  "else { foreach ($id in $targets) { Write-Output ('[STOP] Closing PID ' + $id); Stop-Process -Id $id -Force -ErrorAction SilentlyContinue } }"

echo.
echo [DONE] Only MediSlot servers and MediSlot CMD windows were stopped.
if /I not "%~1"=="--no-pause" pause
