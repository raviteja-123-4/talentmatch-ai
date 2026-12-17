# Gracefully stop portable MySQL 8.0 (:3306), Flask (:5000), and Vite (:5173)
$MysqlAdmin = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqladmin.exe"
if (Test-Path $MysqlAdmin) {
    & $MysqlAdmin -u root shutdown 2>$null
}

foreach ($port in @(5000, 5173)) {
    $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "Stopped MySQL, Flask (:5000), and Vite (:5173)." -ForegroundColor Yellow
