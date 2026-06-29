import uvicorn
from backend.main import app
import os
import sys
import webbrowser
from threading import Timer

def open_browser():
    port = int(os.environ.get("PORT", 8000))
    webbrowser.open(f"http://127.0.0.1:{port}/")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    print(f"Starting NetZero LCA Agent on http://127.0.0.1:{port}")
    
    # Open browser automatically after 1.5 seconds once the server boots
    Timer(1.5, open_browser).start()
    
    uvicorn.run(app, host="127.0.0.1", port=port)
