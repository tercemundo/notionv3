# Documento Funcional — Notion Clone

## 1. Resumen del Proyecto

Aplicación web similar a Notion (notion.so) que permite crear, editar y organizar páginas con un editor de bloques estilo rich-text. Incluye base de datos integrada, historial de versiones, comentarios, notificaciones, exportación multi-formato, IA para búsquedas, y compartición pública/privada de páginas.

---

## 2. Stack Tecnológico

```mermaid
graph LR
    A[Frontend React 18 + Vite] -->|/api proxy| B[Backend FastAPI]
    B --> C[SQLite via SQLAlchemy]
    B --> D[Alembic Migrations]
    B --> E[Google Gemini API]
    A --> F[MUI 5 + emotion]
    A --> G[html2pdf.js]
    A --> H[react-router-dom v6]
    A --> I[@dnd-kit]
    A --> J[emoji-mart + highlight.js]
    B --> K[PyJWT + bcrypt]
    B --> L[BeautifulSoup + requests]
```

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

```mermaid
erDiagram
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

    USERS {
        int id PK
        string email UK
        string hashed_password
        string name
        string role "admin|editor|viewer"
        datetime created_at
    }

    WORKSPACES {
        int id PK
        string name
        int user_id FK
        datetime created_at
    }

    TEAMSPACES {
        int id PK
        string name
        string icon
        bool is_private
        int workspace_id FK
        datetime created_at
    }

    PAGES {
        int id PK
        string title
        string icon
        string cover
        bool is_favorite
        bool is_wiki
        bool verified
        int verified_by_id FK
        datetime verification_expires_at
        int owner_id FK
        int teamspace_id FK
        string public_id UK
        int workspace_id FK
        int parent_id FK "self-ref"
        json properties
        datetime created_at
        datetime updated_at
    }

    BLOCKS {
        int id PK
        string type "text|heading1|heading2|heading3|bulleted_list|numbered_list|to_do|toggle|quote|callout|divider|code|image|video|file|audio|math|breadcrumb|toc|columns|table|template_button|database|page"
        text content
        bool checked
        int order
        text meta "JSON string"
        int page_id FK
        datetime created_at
        datetime updated_at
    }

    COMMENTS {
        int id PK
        int block_id FK
        int user_id FK
        text content
        datetime created_at
    }

    PAGE_VERSIONS {
        int id PK
        int page_id FK
        string title
        text blocks_json "JSON array of blocks"
        int created_by_id FK
        datetime created_at
    }

    NOTIFICATIONS {
        int id PK
        int user_id FK
        int from_user_id FK
        string type "comment|mention"
        text content
        int page_id FK
        int block_id FK
        bool read
        datetime created_at
    }
```

### Columnas especiales

| Tabla | Columna | Detalle |
|-------|---------|---------|
| `blocks` | `meta` | TEXT. Almacena JSON string con datos adicionales. Para el bloque `database` guarda el schema (columnas, vista). Para `template_button` guarda name + blocks[]. Para `page` guarda `{"title": "...", "icon": "..."}` |
| `blocks` | `content` | TEXT. Para blocks tipo `text`/`heading*`/etc., contiene HTML inline (tags `<b>`, `<i>`, `<u>`, `<code>`, `<a>`, `<span>`). Para blocks tipo `image`/`video`/`file`/`audio`, contiene la URL (o base64 Data URL). |
| `pages` | `properties` | JSON. Datos dinámicos usados por el Database Block como columnas personalizadas. |
| `pages` | `public_id` | UUID único. Cuando no es null, la página es accesible públicamente vía `/public/{public_id}`. |
| `page_versions` | `blocks_json` | TEXT. Snapshot completo de los bloques en JSON para restauración. |

---

## 4. API REST — Endpoints

### 4.1 Autenticación (`/auth`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| POST | `/auth/register` | Registrar usuario (crea workspace automático) | público |
| POST | `/auth/login` | Login vía form-urlencoded (email + password) | público |
| GET | `/auth/me` | Obtener usuario actual | auth |
| GET | `/auth/users?q=` | Buscar usuarios por nombre/email | auth |

**Reglas de password:** mínimo 8 caracteres, al menos 1 letra y 2 números.
**Reglas de rol:** el primer usuario registrado siempre es `admin`; los siguientes son `editor`.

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

**Manejo de parent_id al hacer PATCH:**
- Si se asigna un `parent_id` que antes era otro/diferente, el backend crea automáticamente un bloque tipo `page` en la página padre con el enlace correspondiente.
- Si se remueve el parent_id, se elimina ese bloque de enlace de la página anterior.

**Snapshots de versiones:**
Cada vez que se actualiza el título o los bloques, se crea un `PageVersion` snapshot automático, con un intervalo mínimo de 1 minuto entre snapshots consecutivos. Máximo 50 versiones por página.

### 4.4 Bloques (`/pages/{pageId}/blocks`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| POST | `` | Crear bloque | editor, admin |
| PATCH | `/{blockId}` | Actualizar campos del bloque | editor, admin |
| DELETE | `/{blockId}` | Eliminar bloque | editor, admin |
| POST | `/{blockId}/apply-template` | Aplicar plantilla (crea página hija con los bloques del template) | editor, admin |

Todos los endpoints de blocks crean un snapshot de versión automático.

### 4.5 Teamspaces (`/workspaces/{wsId}/teamspaces`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Listar teamspaces del workspace | auth |
| POST | `` | Crear teamspace | editor, admin |
| PATCH | `/{tsId}` | Actualizar teamspace | editor, admin |
| DELETE | `/{tsId}` | Eliminar teamspace | editor, admin |

### 4.6 Comentarios (`/blocks/{blockId}/comments`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Listar comentarios del bloque | auth |
| POST | `` | Crear comentario (notifica al owner de la página) | editor, admin |
| DELETE | `/{commentId}` | Eliminar (solo propio o admin) | editor, admin |

### 4.7 Versiones (`/workspaces/{wsId}/pages/{pageId}/versions`)

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `` | Listar versiones (hasta 50) | auth |
| GET | `/{versionId}` | Obtener versión específica con bloques | auth |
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

El sistema primero busca localmente en páginas y bloques usando LIKE. Si existe `GEMINI_API_KEY`, envía el contexto a Gemini para obtener respuestas narrativas. Distingue entre contenido `verified` y `unverified`.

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

```mermaid
graph TD
    A[App.jsx] --> B{/login}
    A --> C{/register}
    A --> D{/public/:publicId}
    A --> E{/}
    A --> F{/page/:pageId}
    A --> G{/admin}
    E --> H[Dashboard]
    F --> H
    H --> I[Sidebar]
    H --> J[PageEditor]
    H --> K[QuickSearch]
    J --> L[BlockItem]
    L --> M[InlineToolbar]
    L --> N[DatabaseBlock]
    L --> O[CommentPanel]
    L --> P[LinkPreview]
    J --> Q[VersionHistoryPanel]
    I --> R[NotificationBell]
```

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/login` | Login.jsx | Formulario de inicio de sesión |
| `/register` | Register.jsx | Formulario de registro con validación de password |
| `/public/:publicId` | PublicPage.jsx | Vista pública de solo lectura con export MD |
| `/` | Dashboard.jsx | Página principal con sidebar + editor |
| `/page/:pageId` | Dashboard.jsx | Misma vista pero con una página específica abierta |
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

Escribiendo al inicio del bloque:
- `# ` → heading1
- `## ` → heading2
- `### ` → heading3
- `- ` → bulleted_list
- `[] ` → to_do
- ` ``` ` → code
- `>` → quote
- `---` → divider
- `/` → abre el menú de slash commands

### 6.3 Menú Contextual (clic derecho)

Cada bloque puede convertirse a cualquier otro tipo mediante clic derecho. Incluye opción "Eliminar bloque".

### 6.4 Inline Toolbar

Al seleccionar texto aparece una barra flotante con opciones:
- **Negrita** (Ctrl+B)
- **Cursiva** (Ctrl+I)
- **Subrayado** (Ctrl+U)
- **Tachado** (Ctrl+Shift+S)
- **Código** inline
- **Enlace** (crea `<a>`)
- **Color de texto** (10 colores)
- **Resaltado** (10 colores de highlight)

### 6.5 Menciones

Escribiendo `@` seguido de nombre/usuario abre un panel de búsqueda. Al seleccionar un usuario:
1. Inserta un `<span>` con el nombre
2. Crea una notificación de tipo `mention` para ese usuario

---

## 7. Database Block (Base de Datos Integrada)

### 7.1 Vistas disponibles (6 vistas)

```mermaid
graph LR
    DB[Database Block] --> T[Tabla]
    DB --> K[Kanban]
    DB --> G[Galería]
    DB --> C[Calendario]
    DB --> TL[Línea de Tiempo]
    DB --> L[Lista]
```

### 7.2 Tipos de columna (10 tipos)

| Tipo | Descripción |
|------|-------------|
| `text` | Texto libre |
| `number` | Número |
| `select` | Selector con opciones predefinidas |
| `date` | Selector de fecha (DatePicker) |
| `email` | Email (link mailto:) |
| `phone` | Teléfono (link tel:) |
| `url` | URL (link externo) |
| `formula` | Fórmula calculada (new Function()) |
| `relation` | Relación a otra página en la DB |
| `rollup` | Acumulación de propiedad relacionada (count/sum/average/min/max) |

### 7.3 Funcionalidades

- **Ordenamiento**: click en header de columna (asc/desc)
- **Filtros**: por columna (eq, neq, contains, empty, notempty)
- **Vinculación**: conectar a DB existente de otra página
- **Filas**: las filas son páginas hijas (`parent_id` = pageId de la DB)

---

## 8. Sistema de Exportación

### Formatos disponibles

| Formato | Método | Características |
|---------|--------|----------------|
| **PDF** | `html2pdf.js` | Con subpáginas. Renderiza HTML en iframe off-screen, luego html2canvas + jsPDF. Incluye imágenes (CORS limitado) |
| **HTML** | string manual | Documento HTML completo con estilos inline. Incluye imágenes, videos, audio |
| **Markdown** | string manual | `.md` con sintaxis Markdown estándar. Incluye imágenes base64 como `![imagen](data:...)` |
| **Texto Plano** | string manual | `.txt` con texto sin formato |
| **JSON** | `collectSubpagesRecursive` | `.json` con estructura de páginas + bloques serializada |

### Proceso de exportación PDF

1. `collectSubpagesRecursive(pageId)` obtiene el árbol de páginas
2. Convierte cada bloque a HTML mediante `blocksToHtml()`
3. Ensambla HTML completo con estilos CSS
4. Carga en un iframe off-screen (`srcdoc`)
5. `html2pdf()` captura el iframe y genera el PDF

### Manejo de imágenes embebidas

Las imágenes pueden estar:
- Como bloque `image` con URL en `content`
- Como `<img>` tag HTML inline dentro de bloques `text`
- Como Data URLs base64 almacenadas en el contenido HTML

Las funciones de exportación preservan `<img>`, `<iframe>`, `<audio>`, `<video>` tags mientras limpian otros tags de formato.

---

## 9. Sidebar

```mermaid
graph TD
    S[Sidebar] --> W[Workspace Header]
    S --> SR[Search Bar]
    S --> QL[Quick Links: Inicio, Buscar]
    S --> FAV[Favoritos]
    S --> PIN[Fijados]
    S --> PAGES[Páginas por Teamspace]
    S --> BA[Bottom Actions]
    BA --> NP[Nueva página]
    BA --> NT[Nuevo equipo]
    BA --> PA[Panel Admin]
    BA --> LO[Logout]
    PAGES --> TS1[Teamspace 1]
    PAGES --> TS2[Teamspace 2]
    PAGES --> GEN[Privado / General]
    TS1 --> P1[Página]
    TS1 --> P2[Página]
```

### Características

- **Drag & Drop**: reordenar páginas cambiando `parent_id` (usando @dnd-kit)
- **Doble click**: renombrar página inline
- **Favoritos**: estrella, se muestra en sección superior
- **Fijados**: pin, persistido en localStorage, sección separada
- **Colapsable**: secciones contraíbles por teamspace
- **Menú contextual (clic derecho)**: opción "Eliminar página"
- **Menú hover (⋯)**: eliminar página
- **Confirmation dialog**: antes de eliminar
- **Dark/Light mode toggle**: en el header
- **Notification Bell**: polling cada 30s
- **Teamspaces**: agrupa páginas por equipo

---

## 10. Flujo de Eliminación de Páginas

```mermaid
sequenceDiagram
    participant U as Usuario
    participant S as Sidebar
    participant API as Backend API
    participant DB as Database
    U->>S: Clic en ⋯ o clic derecho
    S->>U: Menú "Eliminar"
    U->>S: Confirmar en diálogo
    S->>API: DELETE /workspaces/{id}/pages/{id}
    API->>DB: DELETE blocks WHERE page_id = X
    API->>DB: DELETE pages WHERE id = X (CASCADE a hijos)
    DB-->>API: success
    API-->>S: 204 No Content
    S-->>U: Sidebar refrescado
```

---

## 11. Historial de Versiones

- Se crea un snapshot automático cuando se modifica título o bloques
- Intervalo mínimo entre snapshots: **1 minuto**
- Máximo: **50 versiones** por página (las más antiguas se descartan)
- Cada snapshot guarda: título + JSON completo de bloques
- Restauración: reemplaza título y hace diff de bloques (delete los que no están, update/add los que sí)
- Acceso: panel lateral derecho (Drawer)

---

## 12. Notificaciones

| Tipo | Disparador | Destino |
|------|-----------|---------|
| `comment` | Alguien comenta en bloque de página que te pertenece | Owner de la página |
| `mention` | Alguien usa @mencion en un bloque | Usuario mencionado |

- Polling automático cada **30 segundos**
- Badge con contador de no leídas
- Marcar individual o todas como leídas
- Al hacer clic navega a la página correspondiente

---

## 13. IA / Búsqueda Inteligente

### Búsqueda local
1. Divide la consulta en palabras (filtra stopwords en español)
2. Busca en `pages.title` y `blocks.content` con `ILIKE`
3. Separa resultados verified / unverified
4. Retorna contexto estructurado

### Gemini AI (si está configurado)
1. Obtiene contexto de las páginas fuente
2. Envía prompt a `gemini-pro` con el contexto
3. Retorna respuesta narrativa con fuentes

### Autocompletado
- Toma las últimas 5 palabras escritas
- Busca bloques de tipo `text` con contenido similar
- Retorna hasta 5 sugerencias

---

## 14. Compartición

### Páginas Públicas
- Toggle activa/desactiva `public_id` (UUID)
- URL: `/public/{publicId}`
- Solo lectura + botón de exportar Markdown
- Sin necesidad de autenticación

### Compartición por Token
- Genera token aleatorio (`secrets.token_urlsafe(16)`)
- Almacenado en memoria (diccionario `share_tokens`)
- Niveles: `view` (solo lectura), `edit` (puede editar)
- URL: `/public/share/{token}`
- Se puede revocar

---

## 15. Presentación

Modo presentación que muestra un bloque por vez en pantalla completa negra:
- Navegación con flechas izquierda/derecha
- Contador: slide actual / total
- Renderiza el HTML del bloque con estilos para pantalla grande

---

## 16. Importación

- **Markdown (.md)**: parsea líneas con `# `, `## `, `### `, `- `, `> `, `---`, ` ``` `, texto plano → crea bloques
- **JSON (.json)**: espera estructura con `title`, `icon`, `cover`, `blocks[]` → crea página y bloques

---

## 17. Portadas

### Gradientes (8 opciones)
```css
linear-gradient(135deg, #667eea 0%, #764ba2 100%)
linear-gradient(135deg, #f093fb 0%, #f5576c 100%)
linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)
linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)
linear-gradient(135deg, #fa709a 0%, #fee140 100%)
linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)
linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)
linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)
```

### Unsplash (10 fotos precargadas)
```javascript
const UNSPLASH_PHOTOS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&h=400&fit=crop',
  // ... 9 más
]
```

### Upload personal
- POST `/workspaces/{wsId}/pages/{pageId}/cover` (multipart)
- Tipos permitidos: image/jpeg, image/png, image/gif, image/webp, image/svg+xml
- Máximo 5MB

---

## 18. Drag & Drop de Imágenes

El editor permite arrastrar imágenes del sistema de archivos directamente:
1. `onDragOver` + `onDrop` events en el contenedor de bloques
2. Lee el archivo como Data URL (`FileReader.readAsDataURL`)
3. Crea un bloque `image` con `POST /pages/{id}/blocks`
4. La imagen queda almacenada como base64 en la base de datos

---

## 19. Roles y Permisos

| Rol | CRUD Páginas | CRUD Bloques | CRUD Usuarios | Admin |
|-----|-------------|-------------|---------------|-------|
| `admin` | ✅ | ✅ | ✅ | Panel completo |
| `editor` | ✅ | ✅ | ❌ | ❌ |
| `viewer` | Solo lectura | Solo lectura | ❌ | ❌ |

Además, las páginas pueden **bloquearse individualmente** (toggle lock en localStorage). Una página bloqueada fuerza el rol efectivo a `viewer` para todos excepto el propio usuario.

---

## 20. Verificación de Contenido (Wiki)

- Una página puede marcarse como `verified`
- Al verificar se registra `verified_by_id` (quién verificó)
- Puede tener expiración (30 días)
- Las páginas verificadas pueden marcarse como `is_wiki`
- En la búsqueda IA, el contenido verificado tiene prioridad y se muestra bajo "CONTENIDO VERIFICADO"

---

## 21. Plantillas (Template Button)

El bloque `template_button` almacena en su campo `meta` un JSON con:
```json
{
  "name": "Meeting Notes",
  "blocks": [
    {"type": "heading1", "content": "Meeting Notes"},
    {"type": "text", "content": "Date: "},
    {"type": "bulleted_list", "content": "Action items"}
  ]
}
```

Al hacer clic en el botón:
1. Crea una nueva página hija
2. Copia todos los bloques de la plantilla
3. Navega a la nueva página

---

## 22. Diagrama de Flujo: Ciclo de Vida de un Bloque

```mermaid
stateDiagram-v2
    [*] --> Created: POST /pages/{id}/blocks
    Created --> Edited: PATCH /blocks/{id}
    Edited --> Edited: Convert type (context menu)
    Edited --> Deleted: DELETE /blocks/{id}
    Edited --> Snapshot: Auto cada 1min
    Snapshot --> Edited
    Deleted --> [*]
    Created --> Snapshot: Auto al crear
    
    state Snapshot {
        [*] --> SaveVersion
        SaveVersion --> CheckLimit
        CheckLimit --> [*]
    }
```

---

## 23. Diagrama de Cómo Llegamos Hasta Aquí

```mermaid
gitGraph
    commit id: "init: FastAPI + React scaffold"
    branch features
    commit id: "auth: JWT + bcrypt + seed users"
    commit id: "pages CRUD + sidebar tree"
    commit id: "blocks CRUD + contentEditable"
    commit id: "slash commands + markdown shortcuts"
    commit id: "inline toolbar (bold, italic, etc.)"
    commit id: "drag & drop blocks + sortable"
    commit id: "teamspaces + admin panel"
    commit id: "database block (table view)"
    commit id: "kanban, gallery, calendar views"
    commit id: "timeline + list views"
    commit id: "version history + restore"
    commit id: "comments system"
    commit id: "notifications + mentions"
    commit id: "AI search + Gemini integration"
    commit id: "public pages + share tokens"
    commit id: "link preview (OpenGraph)"
    commit id: "export PDF/MD/HTML/TXT/JSON"
    commit id: "cover images + emoji picker"
    commit id: "presentation mode"
    commit id: "import MD/JSON"
    commit id: "page locking + pinning"
    commit id: "sidebar redesign (Notion-like)"
    commit id: "delete page flow + context menus"
    commit id: "wiki verification system"
    commit id: "templates (template_button)"
    commit id: "image embed fix (base64 in text blocks)"
```

---

## 24. Prompt Paso a Paso para Junior (One-Shot)

```markdown
# One-Shot: Replicar Notion Clone

## Requisitos
- Python 3.10+, Node.js 18+, npm

## Paso 1: Crear estructura del proyecto

mkdir notion-clone && cd notion-clone
mkdir backend frontend

## Paso 2: Backend

### 2.1 Setup
cd backend
python3 -m venv venv
source venv/bin/activate
pip install fastapi==0.104.1 uvicorn[standard]==0.24.0 sqlalchemy==2.0.23 alembic==1.13.0 python-jose[cryptography]==3.3.0 passlib[bcrypt]==1.7.4 python-multipart==0.0.6 pydantic[email]==2.5.2 pydantic-settings==2.1.0 requests==2.34.2 beautifulsoup4==4.15.0

### 2.2 Archivos del backend

Crear:
- backend/main.py (FastAPI app con CORS, startup: create_all + alembic upgrade + seed)
- backend/app/__init__.py
- backend/app/core/__init__.py
- backend/app/core/config.py (SECRET_KEY, ALGORITHM, DATABASE_URL, GEMINI_API_KEY)
- backend/app/core/security.py (hash_password, verify_password, create_access_token, get_current_user, require_admin, require_editor_or_admin)
- backend/app/db/__init__.py
- backend/app/db/database.py (engine, SessionLocal, Base, get_db)
- backend/app/db/seed.py (seed_users: admin@notion.com/Admin12345, editor@notion.com/Editor12345)
- backend/app/models/__init__.py
- backend/app/models/models.py (User, Workspace, Teamspace, Page, Block, Comment, PageVersion, Notification)
- backend/app/schemas/__init__.py
- backend/app/schemas/schemas.py (todos los Pydantic models)
- backend/app/api/__init__.py
- backend/app/api/api.py (APIRouter with all sub-routers)
- backend/app/api/endpoints/__init__.py  
- backend/app/api/endpoints/auth.py (register, login, get_me, list_users)
- backend/app/api/endpoints/pages.py (CRUD + tree + search + backlinks + reorder + cover upload + toggle public + share/revoke)
- backend/app/api/endpoints/blocks.py (CRUD + apply-template + auto-snapshot)
- backend/app/api/endpoints/teamspaces.py (CRUD)
- backend/app/api/endpoints/versions.py (list, get, restore)
- backend/app/api/endpoints/comments.py (CRUD + notification on comment)
- backend/app/api/endpoints/notifications.py (list, mark read, mark all read, mention)
- backend/app/api/endpoints/ai.py (search locally, ask gemini, autocomplete)
- backend/app/api/endpoints/admin.py (CRUD users)
- backend/app/api/endpoints/public.py (get shared page by token, get public page by uuid)
- backend/app/api/endpoints/linkpreview.py (fetch OpenGraph data)
- backend/alembic.ini
- backend/alembic/env.py
- backend/alembic/versions/initial_schema.py
- backend/run.sh (source venv && PYTHONPATH=. uvicorn main:app --host 0.0.0.0 --port 8002 --reload)

### 2.3 Modelos clave

User: id, email, hashed_password, name, role, created_at
Workspace: id, name, user_id, created_at
Teamspace: id, name, icon, is_private, workspace_id, created_at
Page: id, title, icon, cover, is_favorite, is_wiki, verified, verified_by_id, verification_expires_at, owner_id, teamspace_id, public_id, workspace_id, parent_id, properties, created_at, updated_at
Block: id, type, content, checked, order, meta, page_id, created_at, updated_at
Comment: id, block_id, user_id, content, created_at
PageVersion: id, page_id, title, blocks_json, created_by_id, created_at
Notification: id, user_id, from_user_id, type, content, page_id, block_id, read, created_at

### 2.4 Endpoints clave

# Auth
POST /auth/register - Crea usuario + workspace, retorna JWT
POST /auth/login - Form-urlencoded email+password, retorna JWT
GET /auth/me - Usuario actual
GET /auth/users?q= - Buscar usuarios

# Pages
GET /workspaces/{wsId}/pages - Árbol jerárquico
POST /workspaces/{wsId}/pages - Crear página
GET /workspaces/{wsId}/pages/{pageId} - Página + bloques
PATCH /workspaces/{wsId}/pages/{pageId} - Actualizar (con auto-snapshot + parent_id handling)
DELETE /workspaces/{wsId}/pages/{pageId} - Eliminar (CASCADE)
GET /workspaces/{wsId}/pages/search?q= - Buscar páginas y bloques
GET /workspaces/{wsId}/pages/{pageId}/backlinks - Páginas que referencian a esta
PUT /workspaces/{wsId}/pages/{pageId}/blocks/reorder - Reordenar bloques
POST /workspaces/{wsId}/pages/{pageId}/cover - Subir imagen portada
POST /workspaces/{wsId}/pages/{pageId}/public - Toggle public_id
POST /workspaces/{wsId}/pages/{pageId}/share?level= - Generar token
DELETE /workspaces/{wsId}/pages/{pageId}/share - Revocar token

# Blocks
POST /pages/{pageId}/blocks - Crear bloque
PATCH /pages/{pageId}/blocks/{blockId} - Actualizar bloque
DELETE /pages/{pageId}/blocks/{blockId} - Eliminar bloque
POST /pages/{pageId}/blocks/{blockId}/apply-template - Aplicar plantilla

# Comments, Versions, Notifications, AI, Admin, Public, LinkPreview
(idem sección 4 del funcional)

## Paso 3: Frontend

### 3.1 Setup
cd frontend
npm create vite@latest . -- --template react
npm install @mui/material @mui/icons-material @emotion/react @emotion/styled @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities axios react-router-dom emoji-mart @emoji-mart/data @emoji-mart/react highlight.js html2pdf.js dayjs @mui/x-date-pickers

### 3.2 Vite Config (vite.config.js)
- proxy /api -> http://127.0.0.1:8002
- port 5173

### 3.3 Componentes

src/
├── App.jsx          (Routing: /login, /register, /public/:id, /, /page/:id, /admin)
├── main.jsx         (BrowserRouter wrapper)
├── services/
│   └── api.js       (axios instance + interceptors)
├── theme/
│   ├── theme.js     (MUI theme: light/dark)
│   └── ColorModeContext.js
├── pages/
│   ├── Login.jsx
│   ├── Register.jsx
│   ├── Dashboard.jsx (Sidebar + PageEditor + tabs + QuickSearch)
│   ├── AdminPanel.jsx (CRUD users table)
│   └── PublicPage.jsx (read-only view + export MD)
└── components/
    ├── Sidebar.jsx          (Notion-like: search, favorites, pinned, tree, drag-drop, delete)
    ├── PageEditor.jsx       (cover, emoji, title, blocks, export, import, share, presentation, versions)
    ├── BlockItem.jsx        (24 block types, context menu, slash commands, mentions, inline toolbar)
    ├── InlineToolbar.jsx    (floating toolbar: bold, italic, underline, strike, code, link, colors)
    ├── DatabaseBlock.jsx    (6 views, 10 column types, filters, sort, link DB)
    ├── QuickSearch.jsx      (search pages+blocks, AI ask tab)
    ├── CommentPanel.jsx     (popup comments per block)
    ├── VersionHistoryPanel.jsx (Drawer with restore)
    ├── NotificationBell.jsx (bell icon with badge, popup list)
    ├── LinkPreview.jsx      (OpenGraph card for URLs)
    ├── LoadingSkeleton.jsx  (PageSkeleton, SidebarSkeleton)
    └── ErrorBoundary.jsx    (React error boundary)

### 3.4 Funcionalidades del Editor (PageEditor.jsx)

- Cargar página: GET /workspaces/{wsId}/pages/{pageId} + backlinks
- Guardar título con debounce de 1s
- Selector de emoji (emoji-mart)
- Selector de portada: gradientes (8) / Unsplash (10) / upload
- Bloque añadir: botón "Agregar bloque" al final
- Drag & drop bloques (arrayMove + PUT reorder)
- Drag & drop imágenes: onDrop en el editor, lee FileReader, POST block tipo image
- Lock: localStorage + rol viewer forzado
- Pin: localStorage, se muestra en sidebar
- Favorite: PATCH is_favorite
- Wiki/verified: PATCH is_wiki/verified/verified_by_id/verification_expires_at
- Owner/Teamspace: selects
- Public toggle: POST /public
- Share: POST /share + DELETE /share
- Version History: GET versions + POST restore (Drawer)
- Presentation: full-screen black, navigate blocks
- Import: file input .md/.json → parsea → POST blocks
- Export: PDF (html2pdf + iframe + collectSubpagesRecursive), MD, HTML, TXT, JSON
- Database properties: cuando la página es hija de una DB, muestra las columnas como inputs

### 3.5 Sistema de Bloques (BlockItem.jsx)

- 24 tipos: text, heading1-3, bulleted_list, numbered_list, to_do, toggle, quote, callout, divider, code, image, video, file, audio, math, breadcrumb, toc, columns, table, template_button, database, page
- Slash commands: '/' abre menú flotante con filtro
- Markdown shortcuts: # ## ### - [] ``` > ---
- Context menu: clic derecho → convertir tipo o eliminar
- Mentions: @username → search → insert span + POST /notifications/mention
- InlineToolbar: bold, italic, underline, strikeThrough, code, link, foreColor, hiliteColor
- Sortable: @dnd-kit sortable con drag handle
- Comments: 💬 icon → CommentPanel popup
- LinkPreview: cuando el contenido es solo una URL, muestra card con OpenGraph data

### 3.6 Database Block (DatabaseBlock.jsx)

- Schema en block.meta: { columns: [{name, type, options}], view: 'table'|'kanban'|'gallery'|'calendar'|'timeline'|'list', source_page_id }
- Rows = páginas hijas (parent_id = pageId)
- Column types: text, number, select, date, email, phone, url, formula, relation, rollup
- Filter: col + op (eq/neq/contains/empty/notempty) + val
- Sort: click header (asc/desc)
- Link DB: seleccionar otra página con DB para mostrar sus datos

### 3.7 Sidebar (Sidebar.jsx)

- Workspace header with user name
- Dark/light mode toggle
- NotificationBell (polling 30s)
- Search bar (⌘K shortcut)
- Quick Links: Inicio, Buscar
- Favorites section (star icon)
- Pinned section (pin icon, localStorage)
- Pages tree by teamspace (collapsible sections)
- Drag & drop reorder (cambia parent_id via PATCH)
- Inline rename (double click)
- Context menu (right click) + hover menu (⋯) → Delete with confirmation dialog
- Bottom actions: Nueva página, Nuevo equipo, Panel Admin (admin only), Cerrar sesión

## Paso 4: Ejecutar

# Terminal 1: Backend
cd backend
source venv/bin/activate
PYTHONPATH=. uvicorn main:app --host 0.0.0.0 --port 8002 --reload

# Terminal 2: Frontend
cd frontend
npm run dev

# Abrir http://localhost:5173
# Login: admin@notion.com / Admin12345

## Paso 5: Verificar funcionalidades

1. Login/Register con validación de password
2. Crear página desde sidebar
3. Editar título, cambiar emoji
4. Agregar bloques vía slash (/)
5. Convertir bloques vía clic derecho
6. Arrastrar bloques para reordenar
7. Marcar favoritos, fijar páginas
8. Crear teamspace, mover páginas
9. Usar database block (crear columnas, filas, cambiar vistas)
10. Exportar PDF/MD/HTML/TXT/JSON
11. Importar MD/JSON
12. Ver historial de versiones y restaurar
13. Comentar en bloques
14. @mencionar usuarios
15. Compartir página (pública y por token)
16. Abrir en modo presentación
17. Probar dark mode
18. Buscar con Ctrl+K y preguntar a IA
19. Panel admin (CRUD usuarios)
```

---

## 25. Prompt para Junior (Versión Corta, Paso a Paso)

1. Clonar el repo y leer `doc/funcional.md` completo
2. Configurar backend: `cd backend && source venv/bin/activate && pip install -r requirements.txt && PYTHONPATH=. uvicorn main:app --host 0.0.0.0 --port 8002 --reload`
3. Configurar frontend: `cd frontend && npm install && npm run dev`
4. Ver en http://localhost:5173, loguear con admin@notion.com / Admin12345
5. Identificar endpoints en `backend/app/api/endpoints/` y modelos en `models.py`
6. Identificar componentes en `frontend/src/components/`
7. Para cada bug: leer el error, buscar en el código relevante, corregir, testear
8. Para nuevas features: seguir el patrón de componentes existentes, respetar el esquema de la DB y las convenciones de naming
```
