@echo off
title Bar-Ako - Gestion Epicerie

echo.
echo ============================================
echo   Bar-Ako - Gestion Epicerie
echo ============================================
echo.

:: Installer les dependances si necessaire
if not exist "node_modules" (
    echo [1/4] Installation des dependances racine...
    call npm install
)

if not exist "server\node_modules" (
    echo [2/4] Installation du serveur...
    cd server
    call npm install
    cd ..
)

if not exist "client\node_modules" (
    echo [3/4] Installation du client...
    cd client
    call npm install
    cd ..
)

echo.
echo [4/4] Demarrage du serveur et de l'interface...
echo.
echo   App  : http://localhost:5173
echo   API  : http://localhost:3001/api/health
echo.
echo   Appuyez sur Ctrl+C pour tout arreter.
echo.

npx --yes concurrently -n server,client -c blue,green "cd server && npm run start" "cd client && npm run dev"

pause
