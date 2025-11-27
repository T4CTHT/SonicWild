@echo off
echo Checking Administrator Privileges...
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Please run this script as Administrator!
    pause
    exit /b
)

echo Enabling WSL...
dism /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart

echo Installing WSL...
wsl --install

echo Verifying WSL installation...
wsl --list

echo Checking VLC installation...
if exist "C:\Program Files\VideoLAN\VLC\vlc.exe" (
    echo VLC is already installed.
) else (
    echo Installing VLC...
    powershell -Command "Start-Process -Wait -FilePath 'choco' -ArgumentList 'install vlc -y' -Verb RunAs"
)

echo Installation complete. Please restart your system if required.
pause