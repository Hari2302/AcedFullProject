#!/usr/bin/env python
"""
Run script to start the ACED OpenAI Chatbot server
"""
import sys
import uvicorn

def main():
    """Start the FastAPI server"""
    print("Starting ACED OpenAI Chatbot server...")
    
    # Configure uvicorn server
    config = uvicorn.Config(
        app="main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,  # Auto-reload on code changes (disable in production)
        log_level="info",
    )
    
    server = uvicorn.Server(config)
    
    try:
        print(f"Server running at http://localhost:8000")
        print("API docs available at http://localhost:8000/docs")
        server.run()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        sys.exit(0)

if __name__ == "__main__":
    main()
