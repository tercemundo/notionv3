# Análisis Funcional - Notion Clone

## 1. Arquitectura General

```
notion3/
├── backend/          # FastAPI + SQLAlchemy + SQLite
│   ├── main.py       # Punto de entrada, startup, health check
│   ├── app/
│   │   ├── api/endpoints/   # 7 routers: auth, pages, blocks, teamspaces, ai, admin, public
│   │   ├── core/            # Configuración, seguridad (JWT, bcrypt, roles)
│   │   ├── db/              # Engine SQLAlchemy, seed de usuarios
│   │   ├── models/          # ORM: User, Workspace, Teamspace, Page, Block
│   │   └── schemas/         # Pydantic: request/response validation
│   ├── alembic/             # Migraciones (5 tablas)
│   └── notion_clone.db      # Base de datos SQLite
├── frontend/         # React + Vite + MUI
│   ├── src/
│   │   ├── pages/           # Login, Register, Dashboard, AdminPanel, PublicPage
│   │   ├── components/      # Sidebar, PageEditor, BlockItem, InlineToolbar, DatabaseBlock, QuickSearch
│   │   ├── services/        # Axios + interceptors
│   │   └── theme/           # Tema claro/oscuro
│   └── vite.config.js       # Proxy /api -> backend:8002
├── startup.sh               # Script de inicio
├── USERS.md                 # Credenciales por defecto
└── funcional.md             # Este archivo
```

---

## 2. Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Backend | Python 3.12+, FastAPI, SQLAlchemy 2.0, Alembic |
| Base de datos | SQLite (cambiable a PostgreSQL vía env var) |
| Autenticación | JWT (HS256, 24h expiry), bcrypt, Bearer token |
| Frontend | React 18, Vite 5, Material UI 5 |
| Drag & Drop | @dnd-kit/core + @dnd-kit/sortable |
| HTTP Client | Axios con interceptores |
| IA | Google Gemini (opcional, vía API key) |

---

## 3. Modelo de Datos

### User
| Campo | Tipo | Notas |
|-------|------|-------|
| id | Integer PK | |
| email | String | único, indexed |
| hashed_password | String | bcrypt |
| name | String | nullable |
| role | String | admin / editor / viewer |
| created_at | DateTime | |

### Workspace
| Campo | Tipo | Notas |
|-------|------|-------|
| id | Integer PK | |
| name | String | |
| user_id | FK -> User | CASCADE |
| created_at | DateTime | |

### Teamspace
| Campo | Tipo | Notas |
|-------|------|-------|
| id | Integer PK | |
| name | String | |
| icon | String | default "👥" |
| is_private | Boolean | |
| workspace_id | FK -> Workspace | CASCADE |

### Page
| Campo | Tipo | Notas |
|-------|------|-------|
| id | Integer PK | |
| title | String | default "Sin título" |
| icon | String | default "📄" |
| cover | String | nullable (file path o gradient CSS) |
| is_favorite | Boolean | |
| is_wiki | Boolean | |
| verified | Boolean | |
| verified_by_id | FK -> User | nullable |
| verification_expires_at | DateTime | nullable |
| owner_id | FK -> User | nullable |
| teamspace_id | FK -> Teamspace | nullable |
| public_id | String | UUID único para compartir |
| workspace_id | FK -> Workspace | CASCADE |
| parent_id | FK -> Page (self) | auto-referencia para anidamiento |
| properties | JSON | nullable (para database rows) |
| created_at / updated_at | DateTime | |

### Block
| Campo | Tipo | Notas |
|-------|------|-------|
| id | Integer PK | |
| type | String | text, heading1-3, bulleted_list, numbered_list, to_do, toggle, quote, callout, divider, code, toc, columns, database, page |
| content | Text | HTML interno del contentEditable |
| checked | Boolean | para to-do lists |
| order | Integer | posición en la página |
| meta | Text | JSON metadata (para page links y database schemas) |
| page_id | FK -> Page | CASCADE |
| created_at / updated_at | DateTime | |

---

## 4. Sistema de Autenticación

### Registro (`POST /auth/register`)
- Validación: email válido, password ≥ 8 chars, ≥ 1 letra, ≥ 2 dígitos
- Primer usuario registrado → rol `admin`
- Usuarios siguientes → rol `editor`
- Crea Workspace automático `"{name}'s Workspace"`

### Login (`POST /auth/login`)
- Form-encoded: email + password
- Devuelve JWT + datos del usuario
- JWT contiene: `{user_id, workspace_id, exp}`

### Roles y permisos

| Rol | Permisos |
|-----|----------|
| admin | Acceso total + panel de administración |
| editor | Crear/editar/eliminar páginas, bloques, teamspaces |
| viewer | Solo lectura (todo deshabilitado en UI + 403 en API) |

### Guards en backend
- `get_current_user`: cualquier usuario autenticado
- `require_editor_or_admin`: write access
- `require_admin`: solo admin

---

## 5. API Endpoints

### Auth (`/auth`)
| Método | URL | Auth | Descripción |
|--------|-----|------|-------------|
| POST | `/auth/register` | - | Registrar usuario |
| POST | `/auth/login` | - | Iniciar sesión |
| GET | `/auth/me` | Bearer | Perfil actual |
| GET | `/auth/users` | Bearer | Listar usuarios |

### Pages (`/workspaces/{ws_id}/pages`)
| Método | URL | Rol | Descripción |
|--------|-----|-----|-------------|
| GET | `` | any | Árbol jerárquico de páginas |
| POST | `` | editor/admin | Crear página |
| GET | `/{id}` | any | Página + bloques |
| PATCH | `/{id}` | editor/admin | Actualizar página. Si cambia parent_id, crea/elimina link block automáticamente |
| DELETE | `/{id}` | editor/admin | Eliminar página + bloques |
| POST | `/{id}/cover` | editor/admin | Subir imagen de portada (JPEG/PNG/GIF/WEBP/SVG, max 5MB) |
| POST | `/{id}/public` | editor/admin | Activar/desactivar sharing público |
| GET | `/{id}/blocks/reorder` | any | Obtener bloques ordenados |
| PUT | `/{id}/blocks/reorder` | editor/admin | Reordenar bloques |

### Blocks (`/pages/{page_id}/blocks`)
| Método | URL | Rol | Descripción |
|--------|-----|-----|-------------|
| POST | `` | editor/admin | Crear bloque |
| PATCH | `/{id}` | editor/admin | Actualizar bloque |
| DELETE | `/{id}` | editor/admin | Eliminar bloque |

### Teamspaces (`/workspaces/{ws_id}/teamspaces`)
| Método | URL | Rol | Descripción |
|--------|-----|-----|-------------|
| GET | `` | any | Listar teamspaces |
| POST | `` | editor/admin | Crear teamspace |
| PATCH | `/{id}` | editor/admin | Actualizar |
| DELETE | `/{id}` | editor/admin | Eliminar |

### AI (`/workspaces/{ws_id}/ai-ask`)
| Método | URL | Rol | Descripción |
|--------|-----|-----|-------------|
| GET | `?q=...` | any | Búsqueda local + consulta Gemini (opcional) |

### Admin (`/admin`)
| Método | URL | Rol | Descripción |
|--------|-----|-----|-------------|
| GET | `/users` | admin | Listar todos los usuarios |
| POST | `/users` | admin | Crear usuario |
| PATCH | `/users/{id}` | admin | Actualizar usuario |
| DELETE | `/users/{id}` | admin | Eliminar (no a sí mismo) |

### Public (`/public`)
| Método | URL | Auth | Descripción |
|--------|-----|------|-------------|
| GET | `/{public_id}` | No | Página pública por UUID |

---

## 6. Frontend - Páginas

### Login (`/login`)
- Formulario email + password
- Envío form-encoded
- Almacena token y user en localStorage
- Enlace a registro

### Register (`/register`)
- Formulario name + email + password
- Validación cliente: 8+ chars, 1 letra, 2 dígitos
- Envío JSON
- Almacena token y user en localStorage

### Dashboard (`/` y `/page/:pageId`)
- Layout: Sidebar + PageEditor
- Sincroniza URL con página seleccionada
- Ctrl+K abre búsqueda global
- Botón flotante de búsqueda

### Admin Panel (`/admin`)
- Tabla de usuarios con acciones CRUD
- Diálogos para crear/editar/eliminar
- Roles: admin (rojo), editor (azul), viewer (default)
- Snackbar de notificaciones

### Public Page (`/public/:publicId`)
- Sin autenticación
- Renderiza página completa (solo lectura)
- Exportar a Markdown
- Banner "Solo lectura"

---

## 7. Frontend - Componentes

### Sidebar
- **Árbol de páginas**: jerárquico con indentación
- **Favoritos**: sección colapsable con estrellas
- **Teamspaces**: agrupación de páginas por equipo
- **Drag & Drop**: reordenar y cambiar padre (arrastrar página sobre otra)
- **Rename inline**: doble click en título
- **Nueva página**: crea y selecciona la página automáticamente
- **Nuevo equipo**: diálogo para crear teamspace
- **Dark mode toggle**: persiste en localStorage
- **Logout**: limpia localStorage
- **Panel Admin**: visible solo para admin
- **Indicadores**: verified badge, favorite star

### PageEditor
- **Título**: editable con debounce (1s)
- **Icono**: selector de 24 emojis
- **Portada**: 9 gradientes + upload
- **Favorito**: toggle
- **Compartir**: activa/desactiva UUID público
- **Exportar**: Markdown .md
- **Wiki properties**: wiki flag, owner, verificación, teamspace
- **Database properties**: cuando es hija de una DB page
- **Bloques**: lista drag-reorderable via @dnd-kit

### BlockItem (14 tipos de bloque)

| Tipo | Visualización |
|------|--------------|
| text | Div contentEditable |
| heading1 | 32px bold |
| heading2 | 24px bold |
| heading3 | 20px bold |
| bulleted_list | • contenido |
| numbered_list | 1. contenido |
| to_do | Checkbox |
| toggle | Flecha expandible |
| quote | Itálica con borde izquierdo |
| callout | Caja con 💡 |
| divider | Línea horizontal |
| code | Monospace + copy button |
| toc | Placeholder |
| columns | Multi-columna (2 por defecto) |
| database | DatabaseBlock embebido |
| page | Link a otra página |

**Slash command** (`/`): menú flotante con 16 opciones, filtrable por texto.
**Markdown shortcuts**: `# `, `## `, `### `, `- `, `[] `, `` ```
`` **.**
**Context menu**: click en drag handle → convertir tipo, crear página, eliminar.
**Auto-save**: debounced 1.5s.
**Enter**: crea bloque abajo (Shift+Enter en code blocks).
**Backspace en vacío**: elimina el bloque.

### InlineToolbar
Aparece al seleccionar texto. Botones: Bold, Italic, Underline, Strikethrough, Code, Link.

### DatabaseBlock
Tres vistas intercambiables:
- **Table**: tabla con columnas editables
- **Kanban**: agrupado por columna select, tarjetas en columnas horizontales
- **Gallery**: grid de tarjetas con cover

Schema: JSON en block.metadata `{columns: [{name, type, options}]}`.
Column types: text, select, date. Cada row es una child page.

### QuickSearch
- Ctrl+K abre diálogo
- Search: búsqueda local por título (debounced 300ms)
- AI: consulta al backend + Gemini

---

## 8. Funcionalidades Clave

### Anidamiento de páginas (Notion-style)
- Arrastrar página sobre otra en sidebar → PATCH con parent_id → backend crea link block automático en la página padre
- `/page` dentro de un bloque → crea child page + convierte el bloque en link
- El árbol se muestra con indentación y expandible/colapsable

### Block links automáticos
Cuando una página se asigna como hija de otra (vía PATCH), el backend crea un `Block` tipo `"page"` en la página padre con el content apuntando al ID de la hija y metadata con título/icono. Si se desasigna, se elimina el link block.

### Búsqueda y AI
- Búsqueda local por tokens en títulos y contenido de bloques
- Resultados separados: verificados primero
- Integración opcional con Gemini (requiere API key)

### Compartir páginas
- Toggle genera UUID único
- Ruta pública: `/public/{uuid}`
- Sin autenticación requerida
- Solo lectura + export a Markdown

---

## 9. Roles de Usuario

| Rol | Descripción |
|-----|-------------|
| admin | Acceso total. Ve panel de administración. CRUD de usuarios. |
| editor | Crea/edita/elimina páginas, bloques y teamspaces. |
| viewer | Solo lectura. Sin botones de acción, sin contentEditable. |

---

## 10. Usuarios por Defecto

| Email | Contraseña | Rol | Workspace |
|-------|-----------|-----|-----------|
| admin@notion.com | Admin12345 | admin | Admin's Workspace (ID: 1) |
| editor@notion.com | Editor12345 | editor | Editor's Workspace (ID: 2) |

Se crean automáticamente al iniciar el backend si la DB está vacía.

---

## 11. Configuración

### Backend (variables de entorno)
| Variable | Default |
|----------|---------|
| SECRET_KEY | "super-secret-key-change-in-production-12345" |
| DATABASE_URL | "sqlite:///./notion_clone.db" |
| GEMINI_API_KEY | "" |

### Frontend (Vite proxy)
- Puerto: 5173
- Proxy `/api` → `http://127.0.0.1:8002` (strip `/api` prefix)

### CORS
- Orígenes permitidos: `localhost:5173`, `127.0.0.1:5173`

---

## 12. Inicio

```bash
bash startup.sh
```

O manualmente:
```bash
# Backend
cd backend && source venv/bin/activate && uvicorn main:app --host 127.0.0.1 --port 8002

# Frontend
cd frontend && npm run dev -- --port 5173
```

- Backend: http://localhost:8002
- Frontend: http://localhost:5173
- API Docs: http://localhost:8002/docs
