#!/bin/bash
echo "=== Iniciando Notion Clone ==="

echo "Iniciando backend..."
cd backend
if [ ! -d "venv" ]; then
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
else
    source venv/bin/activate
fi

uvicorn main:app --host 127.0.0.1 --port 8002 --reload &
BACKEND_PID=$!

sleep 3

echo "Iniciando frontend..."
cd ../frontend
npm install --silent
npm run dev -- --port 5173 &
FRONTEND_PID=$!

echo ""
echo "=== Servidores iniciados ==="
echo "Backend:  http://localhost:8002"
echo "Frontend: http://localhost:5173"
echo "API Docs: http://localhost:8002/docs"
echo ""
echo "Presiona Ctrl+C para detener ambos servidores"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM
wait
