@echo off
echo ========================================================
echo Iniciando Generador de Reportes (Produccion)
echo ========================================================

rem Activar el entorno virtual si existe
if exist ".venv\Scripts\activate.bat" (
    call ".venv\Scripts\activate.bat"
) else (
    echo [ADVERTENCIA] No se encontro el entorno virtual .venv
)

rem Instalar waitress si no esta instalado
python -c "import waitress" 2>NUL
if errorlevel 1 (
    echo Instalando servidor de produccion (waitress)...
    pip install waitress
)

rem Iniciar la aplicacion
python run_prod.py

pause
