import os
import sys

# Asegurar que el backend está en el pyhton path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE_DIR, "backend"))

from backend.app import app
from waitress import serve
import webbrowser

if __name__ == '__main__':
    port = 5000
    host = '0.0.0.0'
    print(f"===========================================================")
    print(f"🚀 Iniciando servidor de producción en http://localhost:{port}")
    print(f"===========================================================")
    
    # Abre ventana en el navegador
    webbrowser.open(f'http://localhost:{port}')
    
    # Inicia el server de production Waitress
    serve(app, host=host, port=port)
