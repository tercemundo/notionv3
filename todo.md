# Plan: Notion Clone → Feature Parity

> Estado actual: MVP funcional con 14 tipos de bloque, database (table/kanban/gallery), auth, sidebar, drag & drop, AI chat.
> Objetivo: igualar funcionalidad de Notion real.

---

## Fase 1: Editor Core (Prioridad Máxima)

Lo que más se usa día a día. Sin esto, el producto se siente incompleto.

- [ ] **1.1 Comentarios en bloques** — 💬 al lado del drag handle → panel lateral con comentarios. GET/POST/DELETE. MUI Popover/Drawer.
- [ ] **1.2 Menciones @ + Notificaciones** — @ abre autocomplete de usuarios. Campanita con badge. Notificaciones no leídas en header.
- [ ] **1.3 Historial de versiones** — Snapshot automático al guardar página. Panel "Versiones" con lista y botón restaurar. Límite 50 por página.
- [ ] **1.4 Emoji picker completo** — Reemplazar los 24 emojis fijos por popup con búsqueda (emoji-mart o similar).
- [ ] **1.5 Cover images desde Unsplash** — Buscador de imágenes + selector en el editor de portada.
- [ ] **1.6 Tablas inline** — Nuevo tipo de bloque `/table`. Tabla HTML editable con celdas contentEditable.
- [ ] **1.7 Link preview** — Al pegar URL, fetch de og:tags y renderizar preview card.
- [ ] **1.8 Syntax highlighting en code blocks** — Agregar Prism.js o highlight.js al bloque code, con selector de lenguaje.

## Fase 2: Base de Datos (Database)

El feature más potente de Notion. Mejorar el block database.

- [ ] **2.1 Calendar view** — Nueva vista en DatabaseBlock. Usar @mui/x-date-pickers. Eventos por columna date.
- [ ] **2.2 Timeline / Gantt view** — Línea de tiempo horizontal con fechas. Agrupar por columnas date.
- [ ] **2.3 List view** — Vista de lista simple (un item por línea, sin columnas).
- [ ] **2.4 Sort por columna** — Click en header de columna para ordenar ASC/DESC.
- [ ] **2.5 Filtros combinados** — Múltiples filtros AND/OR en database.
- [ ] **2.6 Linked database** — Mostrar misma database en múltiples páginas con diferentes vistas/filtros.
- [ ] **2.7 Template button** — Bloque `/template` que al clickear crea página desde plantilla guardada.
- [ ] **2.8 Column type: formula** — Campo con expresión matemática (eval simple).
- [ ] **2.9 Column type: relation** — Relacionar dos databases diferentes.
- [ ] **2.10 Column type: rollup** — Computar valores de páginas relacionadas.

## Fase 3: UX/UI

Hacer que se sienta como Notion de verdad.

- [ ] **3.1 Full page width toggle** — Botón para alternar entre ancho completo y angosto.
- [ ] **3.2 Tabs** — Múltiples páginas abiertas simultáneamente en tabs.
- [ ] **3.3 Slash command mejorado** — Agregar `/image`, `/video`, `/math`, `/breadcrumb`, `/table-of-contents` (hoy hay placeholders).
- [ ] **3.4 Drag & drop de imágenes** — Arrastrar imagen del FS al editor, subir y mostrar.
- [ ] **3.5 Color de texto y highlight** — Selector de color en InlineToolbar + background color.
- [ ] **3.6 Backlinks** — Sección al final de cada página: "Mencionado en..." con links a páginas que la referencian.
- [ ] **3.7 Full-text search** — Buscar en contenido de bloques (hoy solo títulos).
- [ ] **3.8 Toggle sidebar (minimalist mode)** — Ctrl+\ o botón para ocultar sidebar dinámicamente.
- [ ] **3.9 Pinned pages** — Fijar páginas al tope del sidebar.
- [ ] **3.10 Lock pages** — Bloquear página contra edición accidental.

## Fase 4: Colaboración

Multi-usuario y sharing real.

- [ ] **4.1 Compartir con edición** — Share dialog: toggle "Cualquiera con el link puede editar". PublicPage editable.
- [ ] **4.2 Multi-user real-time** — WebSockets (Socket.IO) para edición simultánea con cursors.
- [ ] **4.3 Permisos por página** — Compartir páginas específicas con usuarios específicos (page-level ACL).
- [ ] **4.4 Activity log** — Feed de cambios: "Juan editó esta página hace 2 min".
- [ ] **4.5 Invitaciones por email** — Invitar usuarios al workspace desde la UI.
- [ ] **4.6 Sidebar multi-user** — Mostrar avatares de quién está editando cada página.

## Fase 5: AI

Potenciar lo que ya hay.

- [ ] **5.1 AI autocomplete** — Ghost text predictivo mientras escribís (Tab para aceptar).
- [ ] **5.2 AI translate** — Botón para traducir bloque/página a otro idioma.
- [ ] **5.3 AI summarize** — Botón "Resumir" en página.
- [ ] **5.4 AI change tone** — Cambiar tono (formal, profesional, casual).
- [ ] **5.5 AI fix spelling** — Corrector ortográfico con IA.
- [ ] **5.6 AI image generation** — `/image` con opción "Generar con AI".

## Fase 6: Columna Vertebral (Infra)

Lo que no se ve pero es crítico.

- [ ] **6.1 Error boundaries** — Wrap de componentes con ErrorBoundary + fallback UI.
- [ ] **6.2 Loading skeletons** — MUI Skeleton en sidebar, editor, admin.
- [ ] **6.3 Exportar a HTML, TXT, JSON** — Expandir el menú Exportar actual (solo Markdown).
- [ ] **6.4 Importar Markdown y JSON** — Upload archivo → crear página.
- [ ] **6.5 Modo presentación** — Pantalla completa con slides basadas en headings.
- [ ] **6.6 Multi-column mejorado** — 2-4 columnas con peso, drag, cada columna con múltiples bloques.
- [ ] **6.7 Mobile responsive** — Adaptar layout a mobile (< 768px).
- [ ] **6.8 Cache de páginas en frontend** — Evitar re-fetch de últimas 10 páginas.

## Fase 7: Producción

Ponerlo en el mundo real.

- [ ] **7.1 Dockerizar backend** — Dockerfile + docker-compose con PostgreSQL.
- [ ] **7.2 Dockerizar frontend** — Dockerfile multi-stage con nginx.
- [ ] **7.3 Migrar SQLite → PostgreSQL** — Cambiar DATABASE_URL.
- [ ] **7.4 Rate limiting** — slowapi en endpoints sensibles.
- [ ] **7.5 HTTPS** — Certbot o reverse proxy (Caddy/nginx).
- [ ] **7.6 Logs estructurados** — JSON logs con request_id.
- [ ] **7.7 Tests backend** — Pytest + httpx async tests.
- [ ] **7.8 Tests frontend** — Vitest + Testing Library.

---

## Roadmap visual

```
Fase 1 (Editor Core)     ████████░░  80% — 1.1 a 1.8
Fase 2 (Database)        ██░░░░░░░░  20% — 2.1 a 2.10
Fase 3 (UX/UI)           ██░░░░░░░░  20% — 3.1 a 3.10
Fase 4 (Colaboración)    █░░░░░░░░░  10% — 4.1 a 4.6
Fase 5 (AI)              █░░░░░░░░░  10% — 5.1 a 5.6
Fase 6 (Infra)           ██░░░░░░░░  20% — 6.1 a 6.8
Fase 7 (Producción)      █░░░░░░░░░  10% — 7.1 a 7.8
```

**Dependencias**: Fase 1 → Fase 6.1-6.2 → Fase 3 → Fase 4 → Fase 2 → Fase 5 → Fase 6.3-6.8 → Fase 7.
