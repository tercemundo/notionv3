# Notion Clone - Guía para Programador Jr

## Parte 1: Funcionalidades faltantes vs Notion real

### Características básicas ausentes

- [ ] **Comentarios en bloques** - Seleccionar texto y agregar comentarios tipo Google Docs
- [ ] **Historial de versiones** - Ver y restaurar versiones anteriores de una página
- [ ] **Slash command mejorado** - Faltan: `/image`, `/video`, `/embed`, `/file`, `/audio`, `/math`, `/template`, `/breadcrumb`, `/table-of-contents` (el actual es placeholder)
- [ ] **Drag & drop de imágenes** - Arrastrar imagen directamente al editor
- [ ] **Tablas básicas** (no database) - Tabla inline simple dentro de un bloque
- [ ] **Link preview** - Pegar URL y que genere preview con metadata (og:tags)
- [ ] **Color de texto y highlight** - Cambiar color de texto y fondo por bloque
- [ ] **Comentarios en línea** - Mención con `@` para notificar a usuarios
- [ ] **Backlinks** - Ver qué páginas referencian a la página actual
- [ ] **Full-text search** - Búsqueda en contenido de bloques (no solo títulos)

### Base de datos (database block)

- [ ] **Calendar view** - Vista de calendario para database
- [ ] **Timeline / Gantt view** - Vista de línea de tiempo
- [ ] **List view** - Vista de lista simple
- [ ] **Filtros combinados** - Múltiples filtros AND/OR
- [ ] **Sort** - Ordenar por columna
- [ ] **Rollup** - Campo que computa valores de páginas relacionadas
- [ ] **Formula** - Campo con fórmula (como Excel)
- [ ] **Relation** - Relacionar dos databases diferentes
- [ ] **Template button** - Botón que crea páginas desde una plantilla
- [ ] **Linked database** - Mostrar la misma database en múltiples páginas con diferentes vistas/filtros

### Colaboración

- [ ] **Multi-user real-time** - Varios usuarios editando la misma página simultáneamente
- [ ] **Permisos por página** - Compartir páginas específicas con usuarios específicos
- [ ] **Notificaciones** - Campanita con menciones, comentarios, cambios
- [ ] **Activity log** - Historial de cambios por página
- [ ] **Compartir con link** - Link público editable (hoy solo read-only)
- [ ] **Invitaciones por email** - Invitar usuarios al workspace desde la UI

### AI

- [ ] **AI autocomplete** - Sugerencias mientras escribís (hoy solo search + Gemini)
- [ ] **AI translate** - Traducir bloque/página a otro idioma
- [ ] **AI summarize** - Resumir página o bloque
- [ ] **AI fix spelling** - Corrector ortográfico
- [ ] **AI change tone** - Cambiar tono (formal, casual, etc.)
- [ ] **AI image generation** - Generar imágenes con AI
- [ ] **Custom Agents** - Agentes que automatizan tareas (Notion 3.4)

### UX/UI

- [ ] **Full page width toggle** - Alternar entre ancho completo y angosto
- [ ] **Tabs** - Múltiples páginas abiertas en tabs
- [ ] **Minimalist mode** - Ocultar sidebar
- [ ] **Board view inline** - Kanban dentro de la página (no solo database)
- [ ] **Print mode** - Vista previa de impresión
- [ ] **Mobile responsive** - Adaptación a pantallas chicas
- [ ] **Pinned pages** - Fijar páginas al tope del sidebar
- [ ] **Emoji picker completo** - Selector con búsqueda (hoy solo 24 emojis fijos)
- [ ] **Cover images desde Unsplash** - Buscar y elegir imágenes de portada
- [ ] **Code block con syntax highlighting** - Resaltado de sintaxis por lenguaje

### Técnicas

- [ ] **Web clipper** - Extensión de navegador para guardar páginas web
- [ ] **API pública** - REST API para integraciones externas (hoy es privada)
- [ ] **Import/Export** - Importar desde Markdown, HTML, Word; exportar a PDF, HTML
- [ ] **Templates** - Sistema de plantillas reutilizables
- [ ] **Formularios** - Crear forms que escriben en databases
- [ ] **Sites** - Publicar página como sitio web (Notion Sites)
- [ ] **Subtasks y dependencias** - En databases de proyectos
- [ ] **Recurring tasks** - Tareas que se repiten
- [ ] **Reminders** - Recordatorios con fecha/hora
- [ ] **Lock pages** - Bloquear página para evitar ediciones accidentales

---

## Parte 2: Prompt para Programador Jr

### Cómo usar este prompt

Copiá y pega cada sección en orden en tu asistente AI (Cursor, Copilot, ChatGPT, etc.). Cada sección es un paso incremental. Al finalizar cada paso, verificá que funciona antes de pasar al siguiente.

---

### Paso 1: Entender el proyecto

```
Tengo un clon de Notion hecho con FastAPI (Python) + React (Vite + MUI).
La estructura del proyecto:

notion3/
├── backend/
│   ├── main.py                    # FastAPI entry point, startup events
│   ├── app/
│   │   ├── api/endpoints/         # auth.py, pages.py, blocks.py, teamspaces.py, ai.py, admin.py, public.py
│   │   ├── core/                  # config.py (SECRET_KEY, DB_URL), security.py (JWT, bcrypt, roles)
│   │   ├── db/                    # database.py (SQLAlchemy engine), seed.py (default users)
│   │   ├── models/                # models.py (User, Workspace, Teamspace, Page, Block)
│   │   └── schemas/               # schemas.py (Pydantic request/response)
│   ├── alembic/                   # Migraciones SQL
│   └── notion_clone.db            # SQLite database
├── frontend/
│   ├── src/
│   │   ├── pages/                 # Login, Register, Dashboard, AdminPanel, PublicPage
│   │   ├── components/            # Sidebar, PageEditor, BlockItem, InlineToolbar, DatabaseBlock, QuickSearch
│   │   ├── services/              # api.js (Axios + interceptors)
│   │   └── theme/                 # MUI theme claro/oscuro
│   └── vite.config.js             # Proxy /api -> backend:8002
├── startup.sh
├── USERS.md
└── funcional.md (análisis completo)

LEE todos los archivos .py y .jsx del proyecto para entender el código actual.
Después explicame en 10 líneas cómo funciona el flujo de creación de una página y un bloque.
```

---

### Paso 2: Configurar entorno local

```
Dame los comandos exactos para:

1. Crear y activar el virtualenv de Python en backend/
2. Instalar requirements.txt
3. Inicializar la base de datos (SQLite) - se crea sola al iniciar
4. Iniciar backend: uvicorn main:app --reload --port 8002
5. En otra terminal, instalar npm en frontend/
6. Iniciar frontend: npm run dev -- --port 5173

Usuarios por defecto:
- admin@notion.com / Admin12345 (rol admin)
- editor@notion.com / Editor12345 (rol editor)

Endpoints:
- Backend: http://localhost:8002
- Frontend: http://localhost:5173
- Docs: http://localhost:8002/docs
```

---

### Paso 3: Agregar comentarios en bloques

```
Agrega un sistema de comentarios a los bloques del editor.

Backend:
1. Crear modelo Comment en models.py (id, block_id FK->blocks, user_id FK->users, content TEXT, created_at)
2. Crear endpoint CRUD en nuevo archivo app/api/endpoints/comments.py
3. Registrar en app/api/api.py
4. Migration para crear tabla comments

Frontend:
5. En BlockItem.jsx, agregar botón de comentario (💬) al lado del drag handle
6. Al hacer click, abrir panel lateral o popover con lista de comentarios
7. Input para nuevo comentario + submit
8. Cada comentario muestra: avatar/nombre de usuario, texto, timestamp
9. Los comentarios se cargan al abrir el panel

Usar:
- MUI Popover o Drawer para el panel
- El usuario actual viene de localStorage.getItem('user')
- Endpoints:
  GET /blocks/{block_id}/comments
  POST /blocks/{block_id}/comments  body: { content }
  DELETE /comments/{comment_id}
```

---

### Paso 4: Notificaciones y menciones @

```
Agrega sistema de notificaciones y menciones con @.

Backend:
1. Modelo Notification (id, user_id FK, type: "mention"|"comment"|"assign", 
   from_user_id FK, page_id FK nullable, block_id FK nullable, read bool, created_at)
2. Endpoints:
   GET /notifications?unread_only=true
   PATCH /notifications/{id}/read
   POST /users/search?q=... (buscar usuarios para autocomplete)
3. Al crear comentario o mencionar con @, crear Notification automáticamente

Frontend:
4. En App.jsx, agregar badge de notificaciones no leídas en el header
5. Campanita que abre dropdown con lista de notificaciones
6. En BlockItem.jsx, detectar "@texto" en el contenido del contentEditable
7. Al tipear @, abrir autocomplete con usuarios del workspace
8. Al seleccionar usuario, insertar @mention con link al perfil

Usar:
- MUI Badge + Popover para notificaciones
- Debounce en búsqueda de usuarios (300ms)
- El @mention renderiza como chip azul clickeable
```

---

### Paso 5: Historial de versiones

```
Agrega historial de versiones por página.

Backend:
1. Modelo PageVersion (id, page_id FK, title TEXT, blocks_json TEXT, created_by_id FK, created_at)
2. Cada vez que se guarda una página (PATCH /pages/{id}), crear un snapshot en PageVersion
   - Solo crear versión si pasaron > 5 minutos desde la última
   - Limitar a 50 versiones por página (eliminar las más viejas)
3. Endpoints:
   GET /pages/{id}/versions (listar versiones)
   GET /pages/{id}/versions/{version_id} (obtener versión específica)
   POST /pages/{id}/versions/{version_id}/restore (restaurar versión)

Frontend:
4. En PageEditor.jsx, agregar botón "⏱ Versiones" en la toolbar
5. Al hacer click, abrir panel lateral con lista de versiones (fecha, autor)
6. Cada versión muestra: timestamp, "Restaurar" button
7. Al restaurar, recargar la página con los datos de esa versión
8. Animar: mostrar diff entre versión actual y seleccionada (opcional)

Usar:
- MUI Drawer (anchor='right') para el panel
- El blocks_json guarda JSON.stringify de todos los bloques
- Debounce en snapshot: no crear versión si no hubo cambios
```

---

### Paso 6: Calendar view para databases

```
Agrega vista de calendario a DatabaseBlock.

Backend: (sin cambios, ya soporta propiedades date)

Frontend:
1. En DatabaseBlock.jsx, agregar botón "Calendar" al view switcher (Table | Kanban | Gallery | Calendar)
2. CalendarView es un nuevo componente que:
   - Usa MUI DateCalendar o @mui/x-date-pickers
   - Detecta columnas de tipo "date" en el schema
   - Muestra cada row como evento en el calendario según su fecha
   - Al hacer click en un día, filtrar rows de ese día
   - Al hacer click en un evento, navegar a la página
3. Integrar con los filtros existentes de database
4. Manejar: rows sin fecha (mostrar en sidebar "Sin fecha")

Requisito: instalar @mui/x-date-pickers
```

---

### Paso 7: Template button

```
Agrega bloque de tipo "template button" que crea páginas desde una plantilla.

Backend:
1. Al crear un template button, guardar el contenido del bloque como plantilla
2. Endpoint: POST /blocks/{id}/apply-template
   - Crear nueva página hija con el contenido de la plantilla
   - title = nombre de la plantilla + fecha
   - Copiar estructura de bloques de la plantilla

Frontend:
3. En BlockItem.jsx, agregar type "template_button" en SLASH_ITEMS
4. Al seleccionarlo, el bloque muestra un botón con nombre editable
5. Al hacer click en el botón:
   - Llamar POST /blocks/{id}/apply-template
   - Mostrar toast "Página creada"
   - Actualizar la página para mostrar la nueva página en el sidebar
6. Diseño: botón azul con icono +, nombre de la plantilla al lado
```

---

### Paso 8: Multi-column layout mejorado

```
Mejora el bloque de columnas actual.

El bloque columns actual es muy básico (2 columnas fijas). Mejorar:

1. Al crear bloque /columns, mostrar selector: "2 columnas" | "3 columnas" | "4 columnas"
2. Cada columna es un contentEditable independiente
3. Botón "+" entre columnas para agregar más
4. Botón "×" en cada columna para eliminarla
5. Drag handle en cada columna para reordenar
6. Las columnas deben ser responsivas (stack en mobile)
7. Cada columna puede contener múltiples bloques (no solo texto)
8. Persistir estructura en block.metadata JSON

Reestructurar el renderizado de columns para que use la metadata:
{
  columns: [
    { id: "col1", width: 1 },  // width es proporcional (1, 2, 3)
    { id: "col2", width: 1 },
  ],
  blocks: {
    "col1": [block1, block2],
    "col2": [block3]
  }
}
```

---

### Paso 9: Importar/Exportar

```
Agrega importación y exportación de páginas.

Export (ya existe Markdown, mejorarlo):
1. En PageEditor.jsx, expandir menú Exportar:
   - Markdown (.md) [ya existe]
   - HTML (.html)
   - Plain Text (.txt)
   - JSON (.json) - formato completo para re-importar

2. Para cada formato, generar el contenido apropiado:
   - HTML: estructura HTML semántica con estilos inline
   - TXT: texto plano, cada bloque separado por \n\n
   - JSON: dump completo de page + blocks

Import:
3. Botón "Importar" en la toolbar del editor
4. Soporte para:
   - Markdown (.md): parsear headers, lists, code blocks, etc.
   - JSON (.json): restaurar página exacta con bloques
   - Plain Text (.txt): cada línea es un bloque de texto
5. Usar <input type="file"> para seleccionar archivo
6. Preview antes de importar: mostrar qué se va a crear
7. Al confirmar, crear página con el contenido importado

Usar librerías:
- marked (para parsear Markdown)
- FileSaver (para descargar)
```

---

### Paso 10: Compartir páginas con edición

```
Mejora el sistema de compartir para permitir edición.

Backend:
1. En Page model, agregar campo: share_token (UUID, nullable)
2. Agregar campo: share_role ("viewer" | "editor", default "viewer")
3. Modificar GET /public/{token}:
   - Si share_role = "editor", permitir PATCH en la página pública
4. Endpoints:
   POST /pages/{id}/share  body: { role: "viewer"|"editor" }
   DELETE /pages/{id}/share  (desactivar sharing)

Frontend:
5. En PageEditor.jsx, al hacer click en Share:
   - Mostrar diálogo con toggle "Cualquiera con el link puede editar"
   - Mostrar link generado: http://localhost:5173/public/{token}
   - Botón "Copiar link"
   - Si está activo, mostrar cuántas personas lo vieron (contador simple)
6. En PublicPage.jsx:
   - Si share_role = "editor", mostrar el PageEditor completo (no solo lectura)
   - Si share_role = "viewer", mantener solo lectura actual
```

---

### Paso 11: Autocomplete AI (como Notion AI)

```
Agrega autocomplete AI mientras se escribe en un bloque.

Backend:
1. Endpoint POST /ai/complete
   body: { text: string, context: { page_title: string, blocks: string[] } }
   response: { completion: string }
2. Usar Gemini (si GEMINI_API_KEY está configurada) o algoritmo local:
   - Local: completar con texto predictivo simple basado en el contenido existente
   - Gemini: prompt "Completa el siguiente texto manteniendo el estilo: {text}"

Frontend:
3. En BlockItem.jsx, detectar cuando el usuario escribe " " (espacio) después de texto
4. Llamar a POST /ai/complete con el texto actual
5. Si hay sugerencia, mostrarla como ghost text (gris) al final del contenido
6. Al presionar Tab, aceptar la sugerencia
7. Al seguir escribiendo, ocultar la sugerencia
8. Indicador visual: texto fantasma con opacidad 0.4
```

---

### Paso 12: Modo presentación

```
Agrega modo presentación para mostrar páginas como slides.

Frontend:
1. Botón "Presentar" en PageEditor toolbar
2. Al hacer click, abrir pantalla completa (Fullscreen API)
3. Cada bloque heading1 es el inicio de una nueva slide
4. Los bloques entre headings son contenido de la slide actual
5. Navegación: flechas izquierda/derecha del teclado
6. Número de slide: "3 / 12" en esquina inferior
7. Botón "Salir" (ESC o click en X)
8. Animaciones: fade entre slides
9. Responsive: centrar contenido vertical y horizontalmente
10. Los bloques database y code se renderizan completos

Componente nuevo: PresentationMode.jsx
- Recibe pageId como prop
- Fetch de page + blocks
- Renderiza slides en pantalla completa
```

---

### Paso 13: Performance y errores

```
Mejora la performance y el manejo de errores.

1. Infinite scroll en sidebar:
   - Si hay más de 100 páginas, cargar de a 50
   - Scroll infinito al hacer scroll en el sidebar

2. Lazy loading de PageEditor:
   - No cargar PageEditor hasta que se seleccione una página
   - Usar React.lazy() + Suspense

3. Error boundaries:
   - Crear componente ErrorBoundary que capture errores de React
   - Mostrar "Algo salió mal" con botón "Recargar"
   - Envolver: Sidebar, PageEditor, AdminPanel

4. Reemplazar todos los .catch(() => {}) con manejo visible:
   - Mostrar Snackbar con mensaje de error
   - Botón "Reintentar" en casos de network error

5. Loading skeletons:
   - Mostrar esqueletos grises mientras cargan páginas y bloques
   - Usar MUI Skeleton component

6. Debounce en auto-save:
   - Ya existe (1.5s en blocks, 1s en título)
   - Verificar que no haya race conditions
   - Indicador "Guardando..." / "Guardado" en el editor

7. Cache de páginas:
   - Guardar últimas 10 páginas vistas en memoria (React context)
   - No re-fetch si ya está en caché y no pasaron > 30 segundos
```

---

### Paso 14: Deploy

```
Preparar el proyecto para producción.

Backend:
1. Crear Dockerfile:
   FROM python:3.12-slim
   WORKDIR /app
   COPY requirements.txt .
   RUN pip install -r requirements.txt
   COPY . .
   CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

2. Crear docker-compose.yml:
   services:
     backend:
       build: ./backend
       ports: ["8000:8000"]
       environment:
         - SECRET_KEY=prod-secret-key-cambiame
         - DATABASE_URL=postgresql://user:pass@db:5432/notion
     frontend:
       build: ./frontend
       ports: ["80:80"]
       depends_on: [backend]
     db:
       image: postgres:15
       environment:
         - POSTGRES_DB=notion
         - POSTGRES_USER=user
         - POSTGRES_PASSWORD=pass

3. Frontend Dockerfile:
   FROM node:20 AS build
   WORKDIR /app
   COPY package.json package-lock.json ./
   RUN npm ci
   COPY . .
   RUN npm run build
   FROM nginx:alpine
   COPY --from=build /app/dist /usr/share/nginx/html
   COPY nginx.conf /etc/nginx/conf.d/default.conf

4. Configurar variable de entorno VITE_API_URL para apuntar al backend
5. Cambiar SQLite a PostgreSQL
6. Migrar datos existentes

Seguridad:
7. Reemplazar SECRET_KEY por defecto
8. Agregar rate limiting (slowapi)
9. HTTPS (certbot o reverse proxy)
10. Logs estructurados (JSON)
```

---

### Resumen de prioridades

| Prioridad | Funcionalidad | Esfuerzo | Impacto |
|-----------|--------------|----------|---------|
| 🔴 Alta | Comentarios en bloques | 2 días | Alto |
| 🔴 Alta | Menciones @ + notificaciones | 3 días | Alto |
| 🟡 Media | Historial de versiones | 2 días | Alto |
| 🟡 Media | Calendar view database | 2 días | Medio |
| 🟡 Media | Template button | 1 día | Medio |
| 🟡 Media | Compartir con edición | 1 día | Alto |
| 🟢 Baja | Import/Export | 2 días | Medio |
| 🟢 Baja | Modo presentación | 1 día | Bajo |
| 🟢 Baja | AI autocomplete | 2 días | Medio |
| 🟢 Baja | Multi-column mejorado | 1 día | Bajo |
| ⚪ Infra | Error handling | 2 días | Alto |
| ⚪ Infra | Performance | 2 días | Alto |
| ⚪ Infra | Deploy | 2 días | Alto |
| ⚪ Infra | Tests | 3 días | Alto |
