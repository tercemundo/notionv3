# Documento Unificado — Notion Clone

> Consolidación de toda la documentación del proyecto: funcional, setup, seguridad y TODO.
> Generado a partir de los archivos en `doc/`.

---

# Parte 1: Documento Funcional

## 1. Resumen del Proyecto

Aplicación web similar a Notion (notion.so) que permite crear, editar y organizar páginas con un editor de bloques estilo rich-text. Incluye base de datos integrada, historial de versiones, comentarios, notificaciones, exportación multi-formato, IA para búsquedas, y compartición pública/privada de páginas.

---

## 2. Stack Tecnológico

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Frontend | React 18 + Vite 5 | ^18.2.0 / ^5.0.4 |
| UI | MUI 5 (Material-UI) | ^5.14.18 |
| Drag & Drop | @dnd-kit | ^6.1.0 |
| Editor | contentEditable nativo + InlineToolbar | — |
| PDF Export | html2pdf.js | ^0.14.0 |
| Markdown Import | parseo manual (sin librería) | — |
| Backend | FastAPI | 0.104.1 |
| ORM | SQLAlchemy 2.0 | 2.0.23 |
| DB | SQLite (archivo `notion_clone.db`) | — |
| Migraciones | Alembic | 1.13.0 |
| Auth | PyJWT + passlib[bcrypt] | 3.3.0 / 1.7.4 |
| AI | Gemini API (opcional) | — |
| Link Preview | requests + BeautifulSoup | 2.34.2 / 4.15.0 |

---

## 3. Modelo de Datos (Entidad-Relación)

```
USERS ||--o{ WORKSPACES : "owner"
USERS ||--o{ PAGES : "owner"
USERS ||--o{ COMMENTS : author
USERS ||--o{ NOTIFICATIONS : recipient
USERS ||--o{ NOTIFICATIONS : sender
WORKSPACES ||--o{ PAGES : contains
WORKSPACES ||--o{ TEAMSPACES : contains
TEAMSPACES ||--o{ PAGES : groups
PAGES ||--o{ PAGES : "parent-child (self-ref)"
PAGES ||--o{ BLOCKS : contains
PAGES ||--o{ PAGE_VERSIONS : versions
BLOCKS ||--o{ COMMENTS : has
BLOCKS ||--o{ NOTIFICATIONS : references
```

### Tablas y columnas

**USERS**: id (PK), email (UK), hashed_password, name, role (admin|editor|viewer), created_at

**WORKSPACES**: id (PK), name, user_id (FK), created_at

**TEAMSPACES**: id (PK), name, icon, is_private, workspace_id (FK), created_at

**PAGES**: id (PK), title, icon, cover, is_favorite, is_wiki, verified, verified_by_id (FK), verification_expires_at, owner_id (FK), teamspace_id (FK), public_id (UK), workspace_id (FK), parent_id (FK self-ref), properties (JSON), created_at, updated_at

**BLOCKS**: id (PK), type (text|heading1|heading2|heading3|bulleted_list|numbered_list|to_do|toggle|quote|callout|divider|code|image|video|file|audio|math|breadcrumb|toc|columns|table|template_button|database|page), content (TEXT), checked (bool), order (int), meta (JSON string), page_id (FK), created_at, updated_at

**COMMENTS**: id (PK), block_id (FK), user_id (FK), content (TEXT), created_at

**PAGE_VERSIONS**: id (PK), page_id (FK), title, blocks_json (JSON), created_by_id (FK), created_at

**NOTIFICATIONS**: id (PK), user_id (FK), from_user_id (FK), type (comment|mention), content, page_id (FK), block_id (FK), read (bool), created_at

### Columnas especiales

| Tabla | Columna | Detalle |
|-------|---------|---------|
| `blocks` | `meta` | TEXT con JSON: para `database` guarda schema; para `template_button` guarda name + blocks[]; para `page` guarda {"title":"...","icon":"..."} |
| `blocks` | `content` | TEXT. Para bloques de texto: HTML inline. Para image/video/file/audio: URL o base64 Data URL |
| `pages` | `properties` | JSON con datos dinámicos para Database Block |
| `pages` | `public_id` | UUID. Si no es null, la página es pública vía `/public/{public_id}` |
| `page_versions` | `blocks_json` | Snapshot completo de bloques en JSON |

---

## 4. API REST — Endpoints

### 4.1 Autenticación (`/auth`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| POST | `/auth/register` | Registrar usuario (crea workspace automático) | público |
| POST | `/auth/login` | Login vía form-urlencoded (email + password) | público |
| GET | `/auth/me` | Obtener usuario actual | auth |
| GET | `/auth/users?q=` | Buscar usuarios por nombre/email | auth |

Reglas de password: mínimo 8 caracteres, al menos 1 letra y 2 números.
Reglas de rol: el primer usuario registrado siempre es `admin`; los siguientes son `editor`.

### 4.2 Administración (`/admin`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `/admin/users` | Listar todos los usuarios | admin |
| POST | `/admin/users` | Crear usuario (editor) | admin |
| PATCH | `/admin/users/{id}` | Actualizar nombre, rol, password | admin |
| DELETE | `/admin/users/{id}` | Eliminar usuario (no a sí mismo) | admin |

### 4.3 Páginas (`/workspaces/{wsId}/pages`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Árbol jerárquico de páginas | auth |
| POST | `` | Crear página (con parent_id opcional) | editor, admin |
| GET | `/{pageId}` | Página con todos sus bloques | auth |
| PATCH | `/{pageId}` | Actualizar campos + manejo de parent_id | editor, admin |
| DELETE | `/{pageId}` | Eliminar página y sus bloques (CASCADE) | editor, admin |
| POST | `/{pageId}/cover` | Subir imagen de portada (5MB, jpg/png/gif/webp/svg) | editor, admin |
| POST | `/{pageId}/public` | Toggle public_id (UUID público) | editor, admin |
| POST | `/{pageId}/share?level=view\|edit` | Generar token de compartición | auth |
| DELETE | `/{pageId}/share` | Revocar token de compartición | auth |
| GET | `/{pageId}/blocks/reorder` | Bloques ordenados | auth |
| PUT | `/{pageId}/blocks/reorder` | Reordenar bloques (envía array de IDs) | editor, admin |
| GET | `/search?q=` | Buscar páginas y bloques por texto | auth |
| GET | `/{pageId}/backlinks` | Páginas que referencian a esta | auth |

**Manejo de parent_id al hacer PATCH:** Si se asigna un `parent_id` diferente, el backend crea automáticamente un bloque tipo `page` en la página padre. Si se remueve el parent_id, se elimina ese bloque.

**Snapshots de versiones:** Cada actualización de título o bloques crea un `PageVersion` snapshot, con intervalo mínimo de 1 minuto. Máximo 50 versiones por página.

### 4.4 Bloques (`/pages/{pageId}/blocks`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| POST | `` | Crear bloque | editor, admin |
| PATCH | `/{blockId}` | Actualizar campos del bloque | editor, admin |
| DELETE | `/{blockId}` | Eliminar bloque | editor, admin |
| POST | `/{blockId}/apply-template` | Aplicar plantilla | editor, admin |

Todos crean un snapshot de versión automático.

### 4.5 Teamspaces (`/workspaces/{wsId}/teamspaces`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Listar teamspaces | auth |
| POST | `` | Crear teamspace | editor, admin |
| PATCH | `/{tsId}` | Actualizar | editor, admin |
| DELETE | `/{tsId}` | Eliminar | editor, admin |

### 4.6 Comentarios (`/blocks/{blockId}/comments`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Listar comentarios | auth |
| POST | `` | Crear comentario (notifica al owner) | editor, admin |
| DELETE | `/{commentId}` | Eliminar (solo propio o admin) | editor, admin |

### 4.7 Versiones (`/workspaces/{wsId}/pages/{pageId}/versions`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Listar versiones (hasta 50) | auth |
| GET | `/{versionId}` | Obtener versión específica | auth |
| POST | `/{versionId}/restore` | Restaurar versión | editor, admin |

### 4.8 Notificaciones (`/notifications`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `?unread_only=true` | Listar notificaciones | auth |
| PATCH | `/{notifId}/read` | Marcar como leída | auth |
| PATCH | `/read-all` | Marcar todas como leídas | auth |
| POST | `/mention` | Crear notificación de mención | editor, admin |

### 4.9 IA (`/workspaces/{wsId}/ai-ask`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `?q=consulta` | Buscar localmente + Gemini (si hay API key) | auth |
| GET | `/autocomplete?text=` | Sugerencias de autocompletado | auth |

### 4.10 Público (`/public`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `/share/{token}` | Acceder a página compartida por token | público |
| GET | `/{publicId}` | Acceder a página pública por UUID | público |

### 4.11 Link Preview (`/link-preview`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `?url=` | Obtener OpenGraph title/description/image | auth |

---

## 5. Frontend — Rutas y Componentes

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/login` | Login.jsx | Formulario de inicio de sesión |
| `/register` | Register.jsx | Formulario de registro con validación de password |
| `/public/:publicId` | PublicPage.jsx | Vista pública de solo lectura con export MD |
| `/` | Dashboard.jsx | Página principal con sidebar + editor |
| `/page/:pageId` | Dashboard.jsx | Misma vista con página específica abierta |
| `/admin` | AdminPanel.jsx | CRUD de usuarios (solo admin) |

---

## 6. Sistema de Bloques

### 6.1 Tipos de bloque (24 tipos)

| Tipo | Visualización | Slash Command |
|------|--------------|---------------|
| `text` | contentEditable con HTML inline | `/text` |
| `heading1` | Título grande (32px) | `# ` + espacio |
| `heading2` | Título medio (24px) | `## ` + espacio |
| `heading3` | Título chico (20px) | `### ` + espacio |
| `bulleted_list` | Lista con viñeta `•` | `- ` + espacio |
| `numbered_list` | Lista numerada `1.` | `1. ` + espacio |
| `to_do` | Checkbox + texto | `[] ` + espacio |
| `toggle` | Acordeón colapsable | `/toggle` |
| `quote` | Cita con borde izquierdo | `> ` + espacio |
| `callout` | Caja destacada con ícono 💡 | `/callout` |
| `divider` | Línea horizontal `<hr>` | `---` |
| `code` | Bloque de código con highlight.js | `` ``` `` |
| `image` | Imagen (URL o drag-and-drop) | `/image` |
| `video` | iframe (YouTube/Vimeo) | `/video` |
| `file` | Enlace a archivo | `/file` |
| `audio` | Reproductor de audio | `/audio` |
| `math` | Fórmula matemática (estilo serif) | `/math` |
| `breadcrumb` | Indicador de página actual | `/breadcrumb` |
| `toc` | Tabla de contenidos (placeholder) | `/toc` |
| `columns` | Columnas (placeholder) | `/columns` |
| `table` | Tabla HTML editable | `/table` |
| `template_button` | Botón que aplica plantilla predefinida | `/template_button` |
| `database` | Base de datos con vistas | `/database` |
| `page` | Enlace a subpágina con título e ícono | `/page` |

### 6.2 Atajos de Markdown

- `# ` → heading1
- `## ` → heading2
- `### ` → heading3
- `- ` → bulleted_list
- `[] ` → to_do
- `` ``` `` → code
- `>` → quote
- `---` → divider
- `/` → abre el menú de slash commands

### 6.3 Menú Contextual (clic derecho)

Cada bloque puede convertirse a cualquier otro tipo. Incluye opción "Eliminar bloque".

### 6.4 Inline Toolbar

Al seleccionar texto aparece barra flotante con: Negrita (Ctrl+B), Cursiva (Ctrl+I), Subrayado (Ctrl+U), Tachado (Ctrl+Shift+S), Código inline, Enlace, Color de texto (10 colores), Resaltado (10 colores).

### 6.5 Menciones

`@` + nombre/usuario → panel de búsqueda. Al seleccionar: inserta `<span>` + crea notificación `mention`.

---

## 7. Database Block

### 7.1 Vistas disponibles (6 vistas)

Tabla, Kanban, Galería, Calendario, Línea de Tiempo, Lista.

### 7.2 Tipos de columna (10 tipos)

text, number, select, date, email, phone, url, formula, relation, rollup.

### 7.3 Funcionalidades

- Ordenamiento: click en header (asc/desc)
- Filtros: por columna (eq, neq, contains, empty, notempty)
- Vinculación: conectar a DB existente de otra página
- Filas: páginas hijas (parent_id = pageId de la DB)

---

## 8. Sistema de Exportación

| Formato | Método |
|---------|--------|
| **PDF** | html2pdf.js (html2canvas + jsPDF). Con subpáginas. |
| **HTML** | String manual con estilos inline |
| **Markdown** | String manual. Imágenes base64 como `![imagen](data:...)` |
| **Texto Plano** | String manual sin formato |
| **JSON** | collectSubpagesRecursive → estructura páginas + bloques |

---

## 9. Sidebar

- Workspace header
- Search bar (⌘K)
- Quick Links: Inicio, Buscar
- Favoritos (estrella)
- Fijados (pin, localStorage)
- Páginas por Teamspace (secciones colapsables)
- Drag & Drop: reordenar páginas (cambia parent_id)
- Doble click: renombrar inline
- Menú contextual (clic derecho): Eliminar página
- Menú hover (⋯): eliminar
- Confirmation dialog antes de eliminar
- Dark/Light mode toggle
- Notification Bell (polling 30s)
- Bottom actions: Nueva página, Nuevo equipo, Panel Admin (admin), Logout

---

## 10. Flujo de Eliminación de Páginas

Usuario → clic en ⋯ o clic derecho → menú "Eliminar" → confirmar → DELETE /workspaces/{id}/pages/{id} → backend elimina bloques + páginas hijas (CASCADE) → 204 → sidebar refrescado.

---

## 11. Historial de Versiones

- Snapshot automático al modificar título o bloques
- Intervalo mínimo: 1 minuto
- Máximo: 50 versiones por página
- Guarda: título + JSON completo de bloques
- Restauración: reemplaza título y hace diff de bloques
- Acceso: panel lateral derecho (Drawer)

---

## 12. Notificaciones

| Tipo | Disparador | Destino |
|------|-----------|---------|
| `comment` | Alguien comenta en bloque de tu página | Owner de la página |
| `mention` | Alguien usa @mención | Usuario mencionado |

Polling cada 30s. Badge con contador. Marcar individual/todas como leídas.

---

## 13. IA / Búsqueda Inteligente

- Búsqueda local: divide consulta en palabras, busca en pages.title y blocks.content con ILIKE, separa verified/unverified
- Gemini AI: obtiene contexto, envía a gemini-pro, retorna respuesta narrativa con fuentes
- Autocompletado: últimas 5 palabras, busca bloques text similares, hasta 5 sugerencias

---

## 14. Compartición

- **Páginas Públicas**: toggle public_id (UUID), URL /public/{publicId}, solo lectura + export MD
- **Compartición por Token**: token aleatorio, niveles view/edit, almacenado en memoria (dict), revocable

---

## 15. Presentación

Pantalla completa negra, un bloque por vez, navegación con flechas, contador slide actual/total.

---

## 16. Importación

- **Markdown (.md)**: parsea `# `, `## `, `### `, `- `, `> `, `---`, `` ``` `` → crea bloques
- **JSON (.json)**: espera `{title, icon, cover, blocks[]}` → crea página y bloques

---

## 17. Portadas

- 8 gradientes CSS predefinidos
- 10 fotos Unsplash precargadas
- Upload personal: POST /workspaces/{wsId}/pages/{pageId}/cover (multipart, max 5MB, jpg/png/gif/webp/svg)

---

## 18. Drag & Drop de Imágenes

onDragOver + onDrop → FileReader.readAsDataURL → POST block tipo image → almacenado como base64 en DB.

---

## 19. Roles y Permisos

| Rol | CRUD Páginas | CRUD Bloques | CRUD Usuarios | Admin |
|-----|-------------|-------------|---------------|-------|
| `admin` | ✅ | ✅ | ✅ | Panel completo |
| `editor` | ✅ | ✅ | ❌ | ❌ |
| `viewer` | Solo lectura | Solo lectura | ❌ | ❌ |

Páginas pueden bloquearse individualmente (localStorage). Bloqueada fuerza rol efectivo a viewer.

---

## 20. Verificación de Contenido (Wiki)

Página marcada como verified con verified_by_id, expiración (30 días). Páginas verificadas pueden marcarse como is_wiki. En búsqueda IA, el contenido verificado tiene prioridad.

---

## 21. Plantillas (Template Button)

Bloque `template_button` con meta JSON: `{name, blocks[]}`. Al hacer clic: crea página hija, copia bloques, navega.

---

## 22. Ciclo de Vida de un Bloque

Created → Edited → (convert type) → (auto snapshot cada 1min) → Deleted. Snapshots: SaveVersion → CheckLimit (máx 50).

---

# Parte 2: Setup y Guía de Replicación

## 1. Requisitos del Sistema

- Python 3.10+
- Node.js 18+ y npm
- Git (opcional)

## 2. Clonar e Instalar Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
PYTHONPATH=. python -c "from main import startup; import asyncio; asyncio.run(startup())"
PYTHONPATH=. python -m uvicorn main:app --host 0.0.0.0 --port 8002
```

Backend en `http://localhost:8002`, DB en `backend/notion_clone.db`.

## 3. Instalar Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend en `http://localhost:5173`. Proxy `/api/*` → `http://localhost:8002`, `/uploads/*` → `http://localhost:8002`.

## 4. Seed por Defecto

| Email | Contraseña | Rol |
|-------|-----------|------|
| admin@notion.com | Admin12345 | admin |
| editor@notion.com | Editor12345 | editor |

## 5. Registro de Usuarios

Campos: Nombre, Apellido, Sector, Email, Contraseña (x2).

Reglas de contraseña: mínimo 8 caracteres, al menos un punto (`.`), al menos 2 números.

Endpoint:
```
POST /auth/register
Content-Type: application/json
{ "email": "user@empresa.com", "password": "MiPass.99", "first_name": "Juan", "last_name": "Pérez", "sector": "IT" }
```

Primer usuario registrado obtiene `role=admin`; siguientes `role=editor`.

## 6. Editar Perfil

Dashboard → avatar → Preferencias. Campos: avatar (upload/eliminar), nombre, apellido, sector, contraseña.

```
PATCH /auth/me
Authorization: Bearer <token>
{ "first_name": "...", "last_name": "...", "sector": "..." }
```

Cambio de contraseña: `{ "current_password": "...", "new_password": "..." }`.

Subir avatar: `POST /auth/avatar` (multipart, max 5MB). Guarda en `backend/uploads/avatar_{user_id}_{uuid}.{ext}`.

## 7. Autenticación 2FA

Sidebar → botón "2FA" → escanear QR → ingresar código de 6 dígitos.

Flujo login con 2FA:
1. Email + password → API responde `requires_2fa: true` + `temp_token`
2. Frontend muestra campo código 2FA + "Confiar en este dispositivo por 1 día"
3. Al verificar, recibe `access_token`

Endpoints:
```
GET  /auth/2fa/setup           → { secret, qrcode, enabled }
POST /auth/2fa/enable          → { code: "123456" }
POST /auth/2fa/disable         → { password: "..." }
POST /auth/2fa/verify          → { temp_token, code, trust_device }
```

Trusted device: cookie httpOnly `trusted_device` (JWT 1 día). Almacenado en tabla `trusted_devices`.

## 8. Panel de Administración

Ruta `/admin` (solo admin). Tabla de usuarios: ID, Email, Nombre, Rol, 2FA, Dispositivo confiable.

## 9. Modelo de Datos — User

```
User:
  id                  Integer (PK)
  email               String (unique, indexed)
  hashed_password     String
  name                String (auto = first_name + last_name)
  first_name          String (nullable)
  last_name           String (nullable)
  sector              String (nullable)
  role                String (default: "editor")
  created_at          DateTime
  totp_secret         String (nullable)
  totp_enabled        Boolean (default: False)
  avatar_url          String (nullable)
  preferences         Text (nullable, JSON)
```

## 10. Variables de Entorno (Backend)

| Variable | Obligatorio | Default | Descripción |
|----------|------------|---------|-------------|
| SECRET_KEY | No | "super-secret-key-change-in-production" | Clave JWT |
| DATABASE_URL | No | sqlite:///./notion_clone.db | Conexión DB |
| GEMINI_API_KEY | No | "" | API key Gemini |

## 11. Comandos Útiles

```bash
# Backend
PYTHONPATH=. python -m uvicorn main:app --host 0.0.0.0 --port 8002 --reload
PYTHONPATH=. alembic revision --autogenerate -m "descripcion"
PYTHONPATH=. alembic upgrade head
rm notion_clone.db && PYTHONPATH=. alembic upgrade head

# Frontend
npm run dev
npx vite build
```

## 12. Arquitectura de Archivos

```
notion3/
├── backend/
│   ├── app/
│   │   ├── api/endpoints/
│   │   │   ├── auth.py, admin.py, twofactor.py, pages.py, blocks.py, ...
│   │   ├── core/
│   │   │   ├── security.py, config.py, database.py
│   │   ├── models/models.py
│   │   └── schemas/schemas.py
│   ├── alembic/
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/ (UserMenu, UserPreferencesDialog, TwoFactorSetup, Sidebar, ...)
│   │   ├── pages/ (Dashboard, Login, Register, AdminPanel)
│   │   ├── services/api.js
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
├── doc/
│   ├── setup.md, funcional.md, security.md, todo.md
└── README.md
```

---

# Parte 3: Auditoría de Seguridad

## Resumen

| Severidad | Cantidad |
|-----------|----------|
| 🔴 CRÍTICO | 8 |
| 🟠 ALTO | 12 |
| 🟡 MEDIO | 12 |
| 🟢 BAJO | 13 |
| **Total** | **45** |

## 🔴 CRÍTICO

### C1. Clave JWT hardcodeada (fallback predecible)
- **Archivo:** `backend/app/core/config.py:3`
- **Fix:** Exigir SECRET_KEY vía variable de entorno, sin default.

### C2. Mass Assignment — Editors pueden auto-verificar páginas
- **Archivos:** `backend/app/api/endpoints/pages.py:86`, `backend/app/schemas/schemas.py:65-78`
- **Fix:** Separar schemas: PageUpdateEditor y PageUpdateAdmin.

### C3. Sin validación de pertenencia a workspace (IDOR)
- **Archivos:** Todos los endpoints que aceptan workspace_id
- **Fix:** Agregar `verify_workspace_access()` que valide `Workspace.user_id == current_user.id`.

### C4. Passwords hardcodeados en seed data
- **Archivo:** `backend/app/db/seed.py:11-21`
- **Fix:** Eliminar seed users; implementar flujo de registro del primer admin.

### C5. SSRF via Link Preview
- **Archivo:** `backend/app/api/endpoints/linkpreview.py:12-17`
- **Fix:** Bloquear hosts internos, limitar schemes a http/https, no seguir redirects.

### C6. Stored XSS via dangerouslySetInnerHTML
- **Archivos:** `BlockItem.jsx:504,586,607`, `PageEditor.jsx:902`
- **Fix:** Usar DOMPurify.sanitize() antes de renderizar HTML.

### C7. Ejecución de código arbitrario via new Function() en fórmulas de DB
- **Archivo:** `DatabaseBlock.jsx:183`
- **Fix:** NO usar `new Function()`. Usar evaluador sandboxeado (mathjs, expr-eval).

### C8. Falta de sanitización de HTML en bloque table
- **Archivo:** `BlockItem.jsx:607`

## 🟠 ALTO

| # | Problema | Fix |
|---|----------|-----|
| H1 | Sin rate limiting en login/registro | Implementar slowapi |
| H2 | File upload: validación por Content-Type sin magic bytes | Verificar magic bytes con python-magic |
| H3 | File upload lee todo a memoria antes de validar tamaño | Leer en chunks, abortar si excede |
| H4 | JWT y user data en localStorage (expuesto a XSS) | Usar httpOnly cookies |
| H5 | Validación de roles del lado del cliente (bypasseable) | Derivar rol del JWT, no de localStorage |
| H6 | Sin protección CSRF | Configurar xsrfCookieName/xsrfHeaderName |
| H7 | Tabnapping / Open Redirect sin rel="noopener" | Agregar rel="noopener noreferrer" |
| H8 | SVG upload permite XSS en portadas | Remover SVG de tipos aceptados |
| H9 | Sin validación de tamaño en drag-and-drop de imágenes | Validar file.size antes de procesar |
| H10 | Share tokens sin expiración y perdidos al reiniciar | Guardar en DB con expiración |
| H11 | Static files en mismo origen sin restricciones | Agregar headers de seguridad |
| H12 | document.execCommand('insertHTML') permite inyección HTML | Sanitizar con DOMPurify |

## 🟡 MEDIO

| # | Problema | Fix |
|---|----------|-----|
| M1 | Enumeración de emails via registro | Respuesta genérica |
| M2 | Token expiration muy larga (24h) | Reducir a 15-30 min + refresh tokens |
| M3 | Sin revocación de tokens | Agregar token_version al User model |
| M4 | Sin límites de longitud en campos | Agregar @field_validator |
| M5 | Enumeración por timing en login | Hashear dummy password si no existe |
| M6 | Política de passwords débil | Reforzar política |
| M7 | Race condition en share_tokens dict | Usar DB o estructura thread-safe |
| M8 | IDOR via workspaceId mutable en localStorage | Validar siempre en backend |
| M9 | URL de video embebido sin validación | Validar contra allowlist de dominios |
| M10 | User search expone todos los usuarios | Restringir a miembros del workspace |
| M11 | Error boundary muestra mensajes internos | Mostrar mensaje genérico en producción |
| M12 | Prototype pollution via JSON.parse de localStorage | Validar estructura del parsed object |

## 🟢 BAJO

- L1: Weak admin password validation
- L2: Error leakage en AI endpoint
- L3: Error leakage en Link Preview
- L4: Server bindea a 0.0.0.0
- L5: Sin HTTPS
- L6: JWT sin claim aud
- L7: Sin Content Security Policy (CSP)
- L8: document.execCommand deprecado
- L9: console.log de errores expone datos sensibles
- L10: html2pdf.js dependencia potencialmente vulnerable
- L11: Sin X-Content-Type-Options en static files
- L12: CORS demasiado permisivo
- L13: Sin hashed_password exclusion explícita en UserResponse

## Prioridades de Fix

### 🔴 HACER YA (CRÍTICO)
1. DOMPurify en todos los dangerouslySetInnerHTML (1h)
2. Reemplazar new Function() por evaluador sandboxeado (2h)
3. verify_workspace_access() en todos los endpoints (3h)
4. Mover JWT a httpOnly cookies (4h)
5. Eliminar fallback de SECRET_KEY (30min)
6. Separar schemas PageUpdate (1h)
7. Validar magic bytes + remover SVG (1h)
8. Sanitizar HTML al guardar bloques con bleach (2h)

### 🟠 PRÓXIMO SPRINT (ALTO)
9. Rate limiting en auth (2h)
10. rel="noopener noreferrer" en target=_blank (1h)
11. Validar tamaño drag-drop imágenes (30min)
12. Share tokens en DB con expiración (3h)
13. CSP header (1h)
14. Validar URLs de video (1h)
15. X-Content-Type-Options en static files (30min)

### 🟡 FUTURO (MEDIO)
16. Refresh tokens + token_version (4h)
17. Validación de longitud en campos (1h)
18. Mejorar política de passwords (30min)
19. Restringir user search (1h)
20. Mensajes de error genéricos (1h)
21. Migrar de document.execCommand (8h)
22. Login con timing constante (1h)
23. Restringir CORS (30min)

### 🟢 CUANDO SE PUEDA (BAJO)
24. HTTPS vía nginx (2h)
25. Auditoría de dependencias (1h)
26. Error logging centralizado (2h)
27. Migrar a TypeScript (40h)
28. Agregar aud claim en JWT (30min)

---

# Parte 4: TODO — Próximos Pasos y Mejoras Pendientes

> ⚠️ Se realizó una auditoría de seguridad completa (45 hallazgos). Ver Parte 3.

## 🐛 Bugs Conocidos

### 1. CORS con imágenes externas en PDF
- html2pdf.js/html2canvas no puede dibujar imágenes cross-origin.
- Fix: Convertir imágenes externas a base64 via proxy backend o precarga fetch + canvas.toDataURL().
- Archivos: `PageEditor.jsx` (función exportPdf)

### 2. Share tokens en memoria volátil
- Fix: Guardar tokens en la base de datos (nueva tabla share_tokens).
- Archivos: `backend/app/api/endpoints/pages.py`

### 3. Base64 images muy grandes en DB
- Impacto: SQLite crece rápido, páginas lentas.
- Fix: Subir imágenes al filesystem (como covers) y guardar solo URL.

### 4. Sin tests automatizados
- Fix: pytest para backend, Vitest/Testing Library para frontend.

### 5. Sin rate limiting
- Vulnerable a fuerza bruta y abuso de API.

### 6. XSS potencial en páginas públicas
- `PublicPage.jsx` renderiza dangerouslySetInnerHTML sin sanitizar.
- Fix: DOMPurify.
- Archivos: `PublicPage.jsx`, `BlockItem.jsx`

### 7. Sin validación de HTML en contentEditable
- Fix: Sanitizar al guardar (backend) y al renderizar (frontend).

### 8. Cover upload no accesible vía URL pública
- Covers subidas no se sirven. Fix: StaticFiles en FastAPI para uploads/.
- Archivos: `backend/main.py`

### 9. Sin feedback visual al exportar
- Fix: CircularProgress o Snackbar durante exportación.

### 10. Error al hacer clic en "Buscar" del sidebar
- Navega a `/search` (ruta inexistente) en vez de abrir QuickSearch.
- Fix: Sidebar.jsx línea 289 — cambiar navigate('/search') por abrir QuickSearch.

### 11. Bloques de texto con HTML img no preservan imágenes en exportTxt
- Fix: Usar preserveImg como en otros exports.
- Archivos: `PageEditor.jsx`

### 12. PublicPage.jsx también pierde imágenes en export Markdown
- Fix: Aplicar mismo fix que en PageEditor.jsx.

## 🚧 Funcionalidades Incompletas

### 13. TOC (Tabla de Contenidos) y Columns — solo placeholders
### 14. Modo "Edit" en páginas compartidas por token — no implementado
### 15. Búsqueda con Gemini sin API key — sin fallback local
### 16. Autocomplete no integrado en el editor (endpoint existe)
### 17. Templates no editables desde UI
### 18. Sin búsqueda global con página de resultados dedicada
### 19. No hay papelera / recycle bin (soft-delete)
### 20. No hay atajos de teclado avanzados (Ctrl+Z, Tab, etc.)
### 21. El bloque page no permite cambiar la subpágina
### 22. No se puede reordenar teamspaces
### 23. No se puede eliminar teamspace desde UI

## ⚡ Mejoras de UX/UI

### 24. Drag de imágenes desde el portapapeles (Ctrl+V)
### 25. Colaboración en tiempo real (WebSockets)
### 26. Búsqueda global desde sidebar (duplicado bug #10)
### 27. Optimización de imágenes subidas como cover (Pillow)
### 28. Inline code block no renderiza correctamente en export
### 29. Manejo de errores mejorado (toasts)
### 30. Estados de carga insuficientes (skeleton/loading)
### 31. Confirmación al cerrar pestaña con cambios sin guardar (beforeunload)
### 32. Scroll suave al agregar bloque (scrollIntoView)
### 33. La tabla simple no es editable correctamente
### 34. No hay breadcrumbs de navegación
### 35. Modo oscuro no persiste animación de transición

## 🛠️ Deuda Técnica

### 36. Refactorizar export functions de PageEditor.jsx (~995 líneas) a utils/export.js
### 37. Refactorizar BlockItem.jsx (~949 líneas) — cada bloque como componente separado
### 38. Refactorizar Sidebar.jsx (~489 líneas) — extraer SortablePageItem
### 39. TypeScript migration
### 40. Dockerizar (Dockerfile + docker-compose)
### 41. Variables de entorno a .env
### 42. Paginación en búsqueda
### 43. Sin estrategia de logging estructurado
### 44. Sin CI/CD (GitHub Actions)
### 45. Seed data limitado
### 46. Sin API versioning
### 47. Sin documentación de API interactiva completa
### 48. Manejo inconsistente de errores HTTP
### 49. Sin validación de esquema en bloques meta
### 50. Migraciones para producción (paso separado)
### 51. Dependencias sin lockfile

## Checklist de Features vs. Estado

| Feature | Estado | Prioridad |
|---------|--------|-----------|
| Auth (JWT + bcrypt) | ✅ Completo | — |
| CRUD Páginas | ✅ Completo | — |
| CRUD Bloques (24 tipos) | ✅ Completo | — |
| Sidebar (árbol, drag, favoritos, pinned) | ✅ Completo | — |
| Editor contentEditable | ✅ Completo | — |
| Inline formatting | ✅ Completo | — |
| Slash commands | ✅ Completo | — |
| Markdown shortcuts | ✅ Completo | — |
| Context menu | ✅ Completo | — |
| Database Block (6 vistas, 10 col types) | ✅ Completo | — |
| Version History | ✅ Completo | — |
| Comments | ✅ Completo | — |
| Notifications + Mentions | ✅ Completo | — |
| AI Ask (local + Gemini) | ✅ Completo | — |
| Export PDF/MD/HTML/TXT/JSON | ✅ Completo | — |
| Import MD/JSON | ✅ Completo | — |
| Teamspaces | ✅ Completo | — |
| Admin Panel | ✅ Completo | — |
| Public pages + Share tokens | ✅ Completo | — |
| Link Preview | ✅ Completo | — |
| Cover (gradients + Unsplash + upload) | ✅ Completo | — |
| Emoji picker | ✅ Completo | — |
| Presentation mode | ✅ Completo | — |
| Dark/Light mode | ✅ Completo | — |
| Page locking | ✅ Completo | — |
| Templates (template_button) | ✅ Completo | — |
| Verification/Wiki system | ✅ Completo | — |
| Imágenes en export | 🟡 Parcial | Alta |
| TOC block | ❌ Placeholder | Baja |
| Columns block | ❌ Placeholder | Baja |
| Token sharing en DB | ❌ En memoria | Media |
| Rate limiting | ❌ | Media |
| Tests | ❌ | Alta |
| Colaboración real-time | ❌ | Baja |
| Docker | ❌ | Media |
| Papelera / Recycle Bin | ❌ | Media |
| Undo/Redo (Ctrl+Z) | ❌ | Media |
| Búsqueda global (/search) | ❌ | Baja |
| Editor de plantillas visual | ❌ | Baja |
| CI/CD | ❌ | Media |
| TypeScript | ❌ | Baja |
| XSS sanitization | ❌ | Alta |
| Cover upload serving | ❌ | Alta |
| Feedback visual exportación | ❌ | Media |
| Breadcrumbs de navegación | ❌ | Baja |
| Atajos de teclado avanzados | ❌ | Media |
| Reordenar teamspaces | ❌ | Baja |
| Eliminar teamspaces desde UI | ❌ | Baja |
| XSS sanitization (DOMPurify) | ❌ | 🔴 Crítica |
| new Function() en fórmulas DB | ❌ | 🔴 Crítica |
| IDOR workspace validation | ❌ | 🔴 Crítica |
| JWT en httpOnly cookies | ❌ | 🔴 Crítica |
| SSRF en link preview | ❌ | 🔴 Crítica |
| Mass assignment page update | ❌ | 🔴 Crítica |
| Magic bytes validation upload | ❌ | 🟠 Alta |
| Rate limiting auth | ❌ | 🟠 Alta |
| Share tokens persistentes | ❌ | 🟠 Alta |
| CSP headers | ❌ | 🟡 Media |
| Refresh tokens + revocación | ❌ | 🟡 Media |

## 🎯 Próximas Acciones Recomendadas

### Prioridad ALTA (hacer ya)
1. **Sanitizar HTML** — DOMPurify en frontend y backend
2. **Servir covers subidas** — StaticFiles en FastAPI para uploads/
3. **Arreglar CORS de imágenes en PDF** — Proxy de imágenes o precarga con canvas
4. **Feedback visual en exportación** — Loading spinner
5. **Arreglar sidebar Search** — Que abra QuickSearch
6. **Preservar imágenes en exportTxt y PublicPage**
7. **Agregar tests básicos** — pytest para endpoints críticos

### Prioridad MEDIA (próximo sprint)
8. Mover share_tokens a la DB
9. Subir imágenes drag-drop al filesystem
10. Refactorizar PageEditor.jsx y BlockItem.jsx
11. Agregar papelera (soft-delete)
12. Implementar undo/redo
13. Rate limiting
14. Estandarizar manejo de errores HTTP

### Prioridad BAJA (futuro)
15. Implementar TOC y Columns blocks
16. Dockerización
17. TypeScript migration progresiva
18. Atajos de teclado avanzados
19. Colaboración en tiempo real
20. Modo edit en páginas compartidas
21. Página de búsqueda global (/search)
22. Editor visual de plantillas
23. CI/CD pipeline
24. API versioning
