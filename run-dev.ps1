# Run both backend and frontend dev servers in separate PowerShell windows
$base = Split-Path -Parent $MyInvocation.MyCommand.Path
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$base\\backend'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$base\\webapp'; npm run dev"
