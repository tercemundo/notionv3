# TODO — Próximos Pasos y Mejoras Pendientes

> ⚠️ Se realizó una auditoría de seguridad completa. Ver `doc/security.md` para el detalle de 45 hallazgos (8 críticos, 12 altos, 12 medios, 13 bajos).

## 🐛 Bugs Conocidos

### 1. CORS con imágenes externas en PDF
- **Problema**: `html2pdf.js` usa `html2canvas` que no puede dibujar imágenes cross-origin sin cabeceras CORS.
- **Impacto**: Imágenes de Unsplash y otras URLs externas no aparecen en PDF.
- **Fix propuesto**: Convertir imágenes externas a base64 mediante un proxy backend o precargarlas con `fetch` + `canvas.toDataURL()` antes de pasarlas a html2pdf.
- **Archivos**: `PageEditor.jsx` (función `exportPdf`)

### 2. Share tokens en memoria volátil
- **Problema**: `share_tokens` es un diccionario en memoria en `pages.py`. Se pierde al reiniciar el backend.
- **Impacto**: Los enlaces compartidos dejan de funcionar después de un reinicio.
- **Fix propuesto**: Guardar tokens en la base de datos (nueva tabla `share_tokens`).
- **Archivos**: `backend/app/api/endpoints/pages.py`

### 3. Base64 images muy grandes en DB
- **Problema**: Drag-and-drop de imágenes almacena Data URLs base64 en el campo `content` de los bloques.
- **Impacto**: La base de datos SQLite crece muy rápido. Las páginas con muchas imágenes se vuelven lentas.
- **Fix propuesto**: Subir imágenes al filesystem (como se hace con covers) y guardar solo la URL.

### 4. Sin tests automatizados
- **Problema**: No hay tests unitarios ni de integración.
- **Impacto**: Cada cambio requiere prueba manual.
- **Fix propuesto**: Agregar tests con pytest para backend y Vitest/Testing Library para frontend.

### 5. Sin rate limiting
- **Problema**: Los endpoints de auth y búsqueda no tienen rate limiting.
- **Impacto**: Vulnerable a ataques de fuerza bruta y abuso de API.

### 6. XSS potencial en páginas públicas
- **Problema**: `PublicPage.jsx` renderiza `dangerouslySetInnerHTML` con el contenido de bloques sin sanitizar.
- **Impacto**: Un usuario malicioso podría inyectar scripts en páginas públicas.
- **Fix propuesto**: Usar DOMPurify o similar para sanitizar HTML antes de renderizar.
- **Archivos**: `PublicPage.jsx`, `BlockItem.jsx`

### 7. Sin validación de HTML en contentEditable
- **Problema**: Los usuarios pueden pegar cualquier HTML (incluyendo scripts) en los bloques contentEditable.
- **Impacto**: XSS almacenado entre usuarios del mismo workspace.
- **Fix propuesto**: Sanitizar HTML al guardar (backend) y al renderizar (frontend).

### 8. Cover upload no accesible vía URL pública
- **Problema**: Las covers subidas se guardan en `backend/uploads/` pero no hay un endpoint para servirlas.
- **Impacto**: Las covers subidas no se muestran en el frontend (solo funcionan las de Unsplash/gradientes).
- **Fix propuesto**: Agregar `StaticFiles` en FastAPI para servir `uploads/`.
- **Archivos**: `backend/main.py`

### 9. Sin feedback visual al exportar
- **Problema**: Cuando se exporta a PDF (que tarda varios segundos), no hay indicador de carga.
- **Impacto**: El usuario no sabe si está funcionando. Puede hacer clic múltiples veces.
- **Fix propuesto**: Agregar un CircularProgress o Snackbar durante la exportación.

### 10. Error al hacer clic en "Buscar" del sidebar
- **Problema**: El campo de búsqueda en el sidebar navega a `/search` (ruta inexistente) en vez de abrir el QuickSearch modal.
- **Impacto**: El usuario ve una página vacía.
- **Fix propuesto**: `Sidebar.jsx` línea 289 — cambiar `navigate('/search')` por abrir QuickSearch.
- **Archivos**: `Sidebar.jsx`

### 11. Bloques de texto con HTML img no preservan imágenes en exportTxt
- **Problema**: `exportTxt` usa `stripHtml` que elimina tags `<img>` dentro de bloques `text`.
- **Impacto**: Imágenes embebidas en texto se pierden al exportar a TXT.
- **Fix propuesto**: Usar `preserveImg` o similar, igual que en los otros exports.
- **Archivos**: `PageEditor.jsx`

### 12. PublicPage.jsx también pierde imágenes en export Markdown
- **Problema**: La función `exportMarkdown` en `PublicPage.jsx` usa `stripHtml` y no maneja tags `<img>`.
- **Impacto**: La vista pública exporta MD sin imágenes.
- **Fix propuesto**: Aplicar el mismo fix que en `PageEditor.jsx`.
- **Archivos**: `PublicPage.jsx`

---

## 🚧 Funcionalidades Incompletas

### 13. TOC (Tabla de Contenidos) y Columns
- **Bloque `toc`**: Solo muestra un placeholder. Debería generar una tabla de contenidos basada en los headings de la página.
- **Bloque `columns`**: Solo muestra un placeholder. Debería permitir dividir la página en columnas con bloques dentro.
- **Archivos**: `BlockItem.jsx`

### 14. Modo "Edit" en páginas compartidas por token
- **El backend acepta `level=edit` al generar el token, pero la vista pública no implementa la lógica de edición.
- **Impacto**: Las páginas compartidas son siempre solo lectura.
- **Fix propuesto**: Implementar editor con permisos en la vista pública cuando `level=edit`.

### 15. Búsqueda con Gemini sin API key
- Sin API key, la IA solo devuelve resultados de búsqueda textual sin procesar.
- **Mejora**: Agregar un LLM local (Ollama, LM Studio) como fallback.

### 16. Autocomplete no integrado en el editor
- El endpoint `/autocomplete` existe pero no se usa en el frontend.
- **Archivos**: `BlockItem.jsx` — agregar trigger (ej: Ctrl+Space) y popup de sugerencias.

### 17. Templates no editables desde UI
- Los `template_button` se crean con meta JSON hardcodeado desde la API.
- **Mejora**: Interfaz para crear/editar plantillas visualmente.

### 18. Sin búsqueda global con resultados dedicados
- La ruta `/search` no existe como página. QuickSearch es un modal, no hay página de resultados de búsqueda.
- **Mejora**: Crear una página de búsqueda con resultados paginados y filtros.

### 19. No hay papelera / recycle bin
- Las páginas eliminadas se borran permanentemente (DELETE CASCADE).
- **Mejora**: Implementar soft-delete (marcar `deleted_at` y permitir restaurar por 30 días).
- **Archivos**: `backend/app/models/models.py`, `backend/app/api/endpoints/pages.py`

### 20. No hay atajos de teclado avanzados
- Solo `Ctrl+K` (buscar) y `Ctrl+\` (toggle sidebar). No hay `Ctrl+Z` (undo), `Ctrl+B`/`I`/`U` (formato), `Tab` para indentar listas.
- **Mejora**: Implementar sistema de atajos de teclado globales.

### 21. El bloque page no permite cambiar la subpágina
- Cuando se crea un bloque `page`, queda vinculado a la subpágina creada. No hay edición posterior.
- **Mejora**: Permitir cambiar la subpágina destino desde el menú contextual.

### 22. No se puede reordenar teamspaces
- Los teamspaces aparecen en el orden de creación. No hay drag & drop para reordenarlos.

### 23. No se puede eliminar teamspace desde UI
- El endpoint DELETE existe, pero el frontend no tiene botón para eliminar teamspaces.

---

## ⚡ Mejoras de UX/UI

### 24. Drag de imágenes desde el portapapeles
- Actualmente solo drag-and-drop de archivos. Debería soportar `Ctrl+V` para pegar imágenes desde el portapapeles.

### 25. Colaboración en tiempo real
- No hay WebSockets ni soporte multi-usuario simultáneo.
- **Idea**: Agregar WebSockets (Socket.IO o FastAPI WebSocket) para colaboración en tiempo real.

### 26. Búsqueda global desde sidebar (duplicado del bug #10)
- El campo de búsqueda en la sidebar redirige a `/search` que no existe.
- **Archivos**: `Sidebar.jsx` línea 289-301.

### 27. Optimización de imágenes subidas como cover
- Las imágenes subidas no se redimensionan ni optimizan.
- **Mejora**: Usar Pillow (PIL) en backend para redimensionar y comprimir.

### 28. Inline code block no renderiza correctamente en export
- Los `<code>` tags inline dentro de bloques de texto se pierden en la exportación Markdown.
- **Fix**: Preservar `<code>` y otros tags semánticos en exportaciones.

### 29. Manejo de errores mejorado (toasts)
- Muchos catch blocks solo hacen `console.error`. Agregar notificaciones toast para el usuario.
- **Archivos**: Revisar todos los componentes.

### 30. Estados de carga insuficientes
- Muchas operaciones (guardar bloque, exportar, cargar página) no muestran skeleton/loading.
- **Mejora**: Implementar loading states consistentes en toda la app.

### 31. Sin confirmación al cerrar pestaña con cambios sin guardar
- Si el usuario escribe y cierra la pestaña, los cambios sin persistir (debounce de 1.5s) se pierden.
- **Mejora**: Detectar cambios no guardados y mostrar confirmación `beforeunload`.

### 32. No hay scroll suave al agregar bloque
- Al hacer clic en "Agregar bloque", la página no hace scroll automático al nuevo bloque.
- **Mejora**: `scrollIntoView({ behavior: 'smooth' })` en el nuevo bloque.

### 33. La tabla simple (tipo `table`) no es editable correctamente
- Usa `dangerouslySetInnerHTML` con HTML de tabla estático. No hay forma de agregar/quitar filas/columnas desde UI.
- **Mejora**: Editor de tabla visual.

### 34. No hay breadcrumbs de navegación
- No se muestra la ruta completa (workspace > teamspace > página padre > página actual).
- **Mejora**: Agregar breadcrumbs dinámicos arriba del editor.

### 35. Modo oscuro no persiste animación de transición
- El cambio entre light/dark mode es instantáneo sin transición. Los colores de MUI no se animan.

---

## 🛠️ Deuda Técnica

### 36. Refactorizar export functions
- `PageEditor.jsx` tiene ~995 líneas. Las funciones de exportación y `collectSubpagesRecursive` deberían moverse a `utils/export.js`.

### 37. Refactorizar BlockItem.jsx
- `BlockItem.jsx` tiene ~949 líneas. Cada tipo de bloque podría ser un componente separado (`blocks/TextBlock.jsx`, `blocks/ImageBlock.jsx`, etc.).

### 38. Refactorizar Sidebar.jsx
- `Sidebar.jsx` tiene ~489 líneas con lógica entremezclada (drag, CRUD, UI). Extraer `SortablePageItem` a su propio archivo.

### 39. TypeScript migration
- El proyecto usa JavaScript sin tipos. Migrar a TypeScript mejoraría la mantenibilidad y detección de errores.

### 40. Dockerizar la aplicación
- Crear `Dockerfile` para backend y frontend, y `docker-compose.yml` para desarrollo fácil.

### 41. Variables de entorno
- Mover configuraciones sensibles a `.env` (SECRET_KEY, DATABASE_URL, GEMINI_API_KEY).
- Actualmente están hardcodeadas en `config.py` con defaults inseguros.

### 42. Paginación en búsqueda
- Los endpoints de búsqueda no tienen paginación, limitan a 20 resultados.

### 43. Sin estrategia de logging
- Backend loguea a `backend.log` con nivel INFO. Frontend solo `console.error`.
- **Mejora**: Implementar logging estructurado (Winston/Pino para frontend, logging con rotación para backend).

### 44. Sin CI/CD
- No hay GitHub Actions ni pipeline de integración continua.

### 45. Seed data limitado
- Solo crea 2 usuarios al iniciar. No crea páginas de ejemplo ni bloques demo.
- **Mejora**: Agregar seed con páginas de bienvenida, tutorial, template examples.

### 46. Sin API versioning
- Todas las rutas comienzan sin prefijo de versión (`/api/v1/...`). Dificulta cambios breaking en el futuro.

### 47. Sin documentación de API interactiva completa
- FastAPI genera `/docs` automático, pero los schemas de request/response podrían tener mejores descripciones y ejemplos.

### 48. Manejo inconsistente de errores HTTP
- Algunos endpoints devuelven 404 con `detail`, otros 400, otros 500 sin mensaje claro.
- **Mejora**: Estandarizar respuestas de error con códigos y mensajes consistentes.

### 49. No hay validación de esquema en bloques `meta`
- `meta` es un TEXT sin validar. Cualquier JSON malformado causa errores 500 en tiempo de ejecución.
- **Fix**: Validar JSON al guardar y usar Pydantic models para schemas conocidos.

### 50. No hay migraciones para producción
- Alembic está configurado pero el startup hace `upgrade` automático. En producción debería ser un paso separado.

### 51. Dependencias sin pin de versiones menores
- `requirements.txt` usa `==` para versiones mayores pero no hay lockfile. `package.json` tampoco tiene lockfile en el repo.

---

## 📋 Checklist de Features vs. Estado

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
| Context menu (convert/delete) | ✅ Completo | — |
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
| `new Function()` en fórmulas DB | ❌ | 🔴 Crítica |
| IDOR workspace validation | ❌ | 🔴 Crítica |
| JWT en httpOnly cookies | ❌ | 🔴 Crítica |
| SSRF en link preview | ❌ | 🔴 Crítica |
| Mass assignment page update | ❌ | 🔴 Crítica |
| Magic bytes validation upload | ❌ | 🟠 Alta |
| Rate limiting auth | ❌ | 🟠 Alta |
| Share tokens persistentes | ❌ | 🟠 Alta |
| CSP headers | ❌ | 🟡 Media |
| Refresh tokens + revocación | ❌ | 🟡 Media |

---

## 🎯 Próximas Acciones Recomendadas

### Prioridad ALTA (hacer ya)
1. **Sanitizar HTML** — Agregar DOMPurify en frontend y backend para prevenir XSS
2. **Servir covers subidas** — Agregar `StaticFiles` en FastAPI para `uploads/`
3. **Arreglar CORS de imágenes en PDF** — Usar proxy de imágenes o precarga con canvas
4. **Feedback visual en exportación** — Agregar loading spinner mientras se genera PDF
5. **Arreglar sidebar Search** — Que abra QuickSearch en vez de navegar a `/search`
6. **Preservar imágenes en exportTxt y PublicPage** — Aplicar el mismo fix que en PageEditor
7. **Agregar tests básicos** — pytest para endpoints críticos (auth, pages CRUD)

### Prioridad MEDIA (próximo sprint)
8. **Mover share_tokens a la DB** — Persistencia de enlaces compartidos
9. **Subir imágenes drag-drop al filesystem** — En vez de base64 en DB
10. **Refactorizar PageEditor.jsx y BlockItem.jsx** — Separar en archivos más pequeños
11. **Agregar papelera** — Soft-delete con restauración por 30 días
12. **Implementar undo/redo** — Historial de acciones del editor
13. **Rate limiting** — En endpoints de auth y búsqueda
14. **Estandarizar manejo de errores HTTP** — Mensajes consistentes

### Prioridad BAJA (futuro)
15. **Implementar TOC y Columns blocks**
16. **Dockerización** — Dockerfile + docker-compose
17. **TypeScript migration progresiva**
18. **Atajos de teclado avanzados** (Tab, Ctrl+Z, Ctrl+Shift+V)
19. **Colaboración en tiempo real** — WebSockets
20. **Modo edit en páginas compartidas**
21. **Crear página de búsqueda global** (/search)
22. **Editor visual de plantillas**
23. **CI/CD pipeline** — GitHub Actions
24. **API versioning** — `/api/v1/` prefix
