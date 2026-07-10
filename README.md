# NotionV3

Clon funcional de Notion.so — un editor de páginas con bloques enriquecidos, base de datos con múltiples vistas, colaboración en equipo, historial de versiones, comentarios, y más.

## Stack

### Backend
- **Python** + **FastAPI** — API RESTful con documentación automática (OpenAPI)
- **SQLAlchemy 2.0** — ORM con soporte SQLite (dev) y PostgreSQL (prod)
- **Alembic** — Migraciones de base de datos
- **JWT** + **bcrypt** — Autenticación y hash de contraseñas
- **TOTP (pyotp)** — Autenticación de dos factores
- **Google Gemini API** — Búsqueda inteligente y autocompletado

### Frontend
- **React 18** + **Vite 5** — SPA moderna con hot reload
- **Material UI 5** — Sistema de componentes con modo oscuro/claro
- **react-router-dom 6** — Enrutamiento del lado del cliente
- **@dnd-kit** — Arrastrar y soltar para bloques y sidebar
- **Axios** — Cliente HTTP con interceptores
- **dayjs** — Manejo de fechas
- **highlight.js** — Resaltado de sintaxis en bloques de código
- **html2pdf.js** — Exportación a PDF
- **emoji-mart** — Selector de emojis

## Funcionalidades principales

- **Editor por bloques** — 24 tipos de bloque (texto, títulos, listas, to-do, toggle, quote, callout, código, imagen, video, archivo, audio, math, tabla, columnas, base de datos, etc.)
- **Comandos `/`** y **Markdown shortcuts** — Escritura rápida
- **Barra de herramientas inline** — Negrita, cursiva, tachado, código, color, link
- **Base de datos** — 6 vistas (tabla, kanban, galería, calendario, timeline, lista), 10 tipos de columna, filtros, ordenamiento
- **Páginas jerárquicas** — Árbol de páginas anidadas con drag & drop, favoritos, pin
- **Historial de versiones** — Snapshots automáticos cada 1 minuto, restauración
- **Comentarios y @menciones** — Comentarios por bloque, autocomplete de usuarios, notificaciones
- **Notificaciones** — Campanita con badge, polling cada 30s
- **AI Assistant** — Preguntas al asistente + autocompletado con Gemini
- **Páginas públicas** — Compartir páginas via UUID o token, niveles view/edit
- **Import/Export** — PDF, HTML, Markdown, Plain Text, JSON. Import desde Markdown y JSON
- **Teamspaces** — Agrupación de páginas por equipo
- **Verificación de páginas** — Admin puede verificar páginas (caduca a los 30 días)
- **Portadas** — Gradients, fotos Unsplash, subida personalizada
- **Modo presentación** — Slides a pantalla completa navegando por headings
- **Búsqueda rápida (Ctrl+K)** — Búsqueda global con resultados potenciados por AI
- **Panel de administración** — CRUD de usuarios, roles, estado 2FA
- **Modo oscuro/claro** — Persistido en localStorage

## Inicio rápido

```bash
# Backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8002 --reload

# Frontend
cd frontend
npm install
npm run dev -- --port 5173
```

O usar el script todo-en-uno:

```bash
./startup.sh
```

## Variables de entorno

| Variable | Descripción |
|---|---|
| `SECRET_KEY` | Clave secreta para JWT |
| `DATABASE_URL` | URL de la base de datos (default: SQLite) |
| `GEMINI_API_KEY` | API key de Google Gemini (opcional) |

## Licencia

Uso interno.
