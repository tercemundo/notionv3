# Auditoría de Seguridad — Notion Clone

## Resumen Ejecutivo

| Severidad | Cantidad |
|-----------|----------|
| 🔴 CRÍTICO | 8 |
| 🟠 ALTO | 12 |
| 🟡 MEDIO | 12 |
| 🟢 BAJO | 13 |
| **Total** | **45** |

---

## 🔴 CRÍTICO

### C1. Clave JWT hardcodeada (fallback predecible)
- **Archivo:** `backend/app/core/config.py:3`
- **Problema:** `SECRET_KEY` tiene fallback `"super-secret-key-change-in-production-12345"`. Si no se setea `SECRET_KEY` en entorno, cualquiera puede forjar JWTs.
- **Impacto:** Suplantación total de cualquier usuario (incluyendo admin).
- **Fix:** Exigir `SECRET_KEY` vía variable de entorno, sin default.

### C2. Mass Assignment — Editors pueden auto-verificar páginas
- **Archivo:** `backend/app/api/endpoints/pages.py:86`, `backend/app/schemas/schemas.py:65-78`
- **Problema:** `PageUpdate` expone `verified`, `verified_by_id`, `public_id`, `owner_id`. Cualquier editor puede marcarse contenido como verificado, hacer páginas públicas, transferir propiedad.
- **Impacto:** Bypass total del sistema de verificación de contenido.
- **Fix:** Separar schemas: `PageUpdateEditor` (solo título/icono/cover) y `PageUpdateAdmin` (con campos sensibles).

### C3. Sin validación de pertenencia a workspace (IDOR)
- **Archivos:** Todos los endpoints que aceptan `workspace_id`
- **Problema:** El JWT contiene `workspace_id` pero nunca se compara contra el parámetro de URL. Usuario A (ws=1) puede acceder a ws=2.
- **Impacto:** Cualquier usuario autenticado puede leer/modificar páginas, bloques, comments de cualquier workspace.
- **Fix:** Agregar función `verify_workspace_access()` que valide `Workspace.user_id == current_user.id` en cada endpoint.

### C4. Passwords hardcodeados en seed data
- **Archivo:** `backend/app/db/seed.py:11-21`
- **Problema:** Usuarios por defecto `admin@notion.com` / `Admin12345` existen en cada deploy fresh.
- **Impacto:** Cualquiera que conozca el código puede loguearse como admin.
- **Fix:** Eliminar seed users; implementar flujo de registro del primer admin.

### C5. SSRF via Link Preview
- **Archivo:** `backend/app/api/endpoints/linkpreview.py:12-17`
- **Problema:** URL del usuario se pasa directo a `requests.get(url)`. Sin validación de scheme, host, ni redirects.
- **Impacto:** Escaneo de red interna, acceso a metadata cloud (`169.254.169.254`), SSRF.
- **Fix:** Bloquear hosts internos, limitar schemes a http/https, no seguir redirects.

### C6. Stored XSS via `dangerouslySetInnerHTML`
- **Archivos:** `frontend/src/components/BlockItem.jsx:504,586,607`, `PageEditor.jsx:902`
- **Problema:** El contenido HTML de bloques (almacenado desde contentEditable) se renderiza sin sanitizar vía `dangerouslySetInnerHTML`.
- **Impacto:** `<img src=x onerror=alert(document.cookie)>` insertado por un editor se ejecuta en el navegador de todos los que vean la página.
- **Fix:** Usar DOMPurify.sanitize() antes de renderizar cualquier contenido HTML.

### C7. Ejecución de código arbitrario via `new Function()` en fórmulas de DB
- **Archivo:** `frontend/src/components/DatabaseBlock.jsx:183`
- **Problema:** Las fórmulas de columnas tipo `formula` se ejecutan con `new Function(...keys, 'return (' + formula + ')')`. El string `formula` viene del block.meta controlable por cualquier editor.
- **Impacto:** Ejecución de JavaScript arbitrario en el contexto de la aplicación (XSS, robo de tokens).
- **Fix:** NO usar `new Function()` con input de usuario. Usar evaluador sandboxeado (mathjs, expr-eval).

### C8. Falta de sanitización de HTML en bloque `table`
- **Archivo:** `frontend/src/components/BlockItem.jsx:607`
- **Problema:** La tabla editable usa `dangerouslySetInnerHTML` con contenido HTML crudo que el usuario puede editar.
- **Impacto:** Stored XSS directo.

---

## 🟠 ALTO

### H1. Sin rate limiting en login/registro
- **Archivo:** `backend/app/api/endpoints/auth.py:11,46`
- **Problema:** Sin límite de intentos en `/auth/login` ni `/auth/register`. Sin bloqueo de cuentas.
- **Impacto:** Ataques de fuerza bruta, credential stuffing, spam de registros.
- **Fix:** Implementar `slowapi` o similar.

### H2. File upload: validación de tipo por Content-Type (sin magic bytes)
- **Archivo:** `backend/app/api/endpoints/pages.py:176-178`
- **Problema:** Solo se verifica `file.content_type` (header HTTP controlable por el atacante). No se verifican magic bytes.
- **Impacto:** Subir un HTML/JS como si fuera imagen → XSS almacenado al servirse desde el mismo origen.
- **Fix:** Verificar magic bytes con `python-magic`.

### H3. File upload lee todo el archivo a memoria antes de validar tamaño
- **Archivo:** `backend/app/api/endpoints/pages.py:180-182`
- **Problema:** `file.file.read()` lee todo el contenido a memoria, luego chequea tamaño.
- **Impacto:** DoS por archivos multi-GB que agotan la memoria.
- **Fix:** Leer en chunks y abortar si excede el límite.

### H4. JWT y user data en localStorage (expuesto a XSS)
- **Archivos:** Múltiples — `api.js:11`, `App.jsx:15`, `Login.jsx:24-25`, `Register.jsx:30-31`
- **Problema:** Tokens JWT y objetos de usuario completos almacenados en `localStorage`. Cualquier XSS los roba instantáneamente.
- **Impacto:** Un solo XSS permite suplantación permanente.
- **Fix:** Usar httpOnly cookies para el JWT. Mantener solo datos no sensibles en memoria React.

### H5. Validación de roles del lado del cliente (bypasseable)
- **Archivos:** `App.jsx:20-23`, `BlockItem.jsx:61`, `PageEditor.jsx:50-51`
- **Problema:** `AdminRoute` y `userRole` se basan en `JSON.parse(localStorage.getItem('user') || '{}').role` — mutable en DevTools.
- **Impacto:** Cualquier usuario puede editar localStorage para ver el panel admin y potencialmente acceder a endpoints admin.
- **Fix:** Derivar rol del JWT decodificado, no del localStorage. Validación siempre en servidor.

### H6. Sin protección CSRF
- **Archivo:** `frontend/src/services/api.js:5-7`
- **Problema:** axios no envía token CSRF ni cabecera `X-Requested-With`.
- **Fix:** Configurar `xsrfCookieName`/`xsrfHeaderName` en axios y validar en backend.

### H7. Tabnapping / Open Redirect en enlaces sin `rel="noopener"`
- **Archivos:** `DatabaseBlock.jsx:271,277,282`, `BlockItem.jsx:724`, `PageEditor.jsx:321,403,709`
- **Problema:** URLs de usuario renderizadas como `<a href={value} target="_blank">` sin `rel="noopener noreferrer"`.
- **Impacto:** La página destino puede redirigir la página origen (tabnapping).
- **Fix:** Agregar `rel="noopener noreferrer"` a todos los `target="_blank"`.

### H8. SVG upload permite XSS en portadas
- **Archivo:** `frontend/src/components/PageEditor.jsx:762`
- **Problema:** Se acepta `image/svg+xml` en upload de portada. Los SVGs pueden contener scripts.
- **Impacto:** Subir SVG malicioso → se ejecuta en el contexto de la app cuando alguien ve la página.
- **Fix:** Remover SVG de los tipos aceptados.

### H9. Sin validación de tamaño en drag-and-drop de imágenes
- **Archivo:** `frontend/src/components/PageEditor.jsx:822-831`
- **Problema:** Las imágenes arrastradas se convierten a Data URL base64 sin límite de tamaño.
- **Impacto:** DoS al backend enviando Data URLs de 50MB+.
- **Fix:** Validar `file.size` antes de procesar.

### H10. Share tokens sin expiración y perdidos al reiniciar
- **Archivo:** `backend/app/api/endpoints/pages.py:6,217`
- **Problema:** `share_tokens` es un dict en memoria. Sin expiración. Se pierde al reiniciar.
- **Impacto:** Tokens duran para siempre o se pierden todos al reiniciar sin aviso.
- **Fix:** Guardar en DB con fecha de expiración.

### H11. Static files en mismo origen sin restricciones
- **Archivo:** `backend/main.py:23`
- **Problema:** `StaticFiles` sirve uploads desde el mismo origen. Sin `X-Content-Type-Options: nosniff`.
- **Impacto:** Archivos subidos como imagen pero con contenido HTML se ejecutan como scripts en el origen de la app.
- **Fix:** Agregar headers de seguridad (nosniff, CSP).

### H12. `document.execCommand('insertHTML')` permite inyección HTML
- **Archivo:** `frontend/src/components/InlineToolbar.jsx:76`
- **Problema:** El botón de código inline usa `insertHTML` que puede inyectar HTML arbitrario.
- **Impacto:** XSS directo a través del toolbar de edición.
- **Fix:** Sanitizar con DOMPurify antes de insertHTML o migrar a librería de edición moderna.

---

## 🟡 MEDIO

### M1. Enumeración de emails via registro
- **Archivo:** `backend/app/api/endpoints/auth.py:22`
- **Problema:** Retorna `"Email already registered"` — permite saber qué emails están registrados.
- **Fix:** Respuesta genérica ("Registration failed").

### M2. Token expiration muy larga (24h)
- **Archivo:** `backend/app/core/config.py:5`
- **Problema:** Tokens JWT duran 24h sin refresh mechanism.
- **Fix:** Reducir a 15-30 min + refresh tokens.

### M3. Sin revocación de tokens
- **Archivo:** `backend/app/core/security.py:20-24`
- **Problema:** JWT no tiene `jti` ni blacklist. Cambiar password no invalida tokens anteriores.
- **Fix:** Agregar `token_version` al User model e incluir en JWT.

### M4. Sin límites de longitud en campos de texto
- **Archivo:** `backend/app/schemas/schemas.py:129,181`
- **Problema:** Block content, comments, titles sin max length.
- **Impacto:** Abuso de almacenamiento, DoS.
- **Fix:** Agregar validadores con `@field_validator`.

### M5. Enumeración por timing en login
- **Archivo:** `backend/app/api/endpoints/auth.py:49-50`
- **Problema:** Timing attack posible para detectar usuarios existentes vs no existentes.
- **Fix:** Siempre hashear dummy password si usuario no existe.

### M6. Política de passwords débil
- **Archivo:** `backend/app/api/endpoints/auth.py:13-18`
- **Problema:** Solo requiere 8 chars, 1 letra, 2 números. Sin mayúscula/minúscula/caracter especial.
- **Fix:** Reforzar política.

### M7. Race condition en share_tokens dict
- **Archivo:** `backend/app/api/endpoints/pages.py:217,225`
- **Problema:** Diccionario global no thread-safe.
- **Fix:** Usar DB o estructura thread-safe.

### M8. IDOR via workspaceId mutable en localStorage
- **Archivos:** Múltiples frontend
- **Problema:** `workspaceId` se deriva de localStorage mutable.
- **Impacto:** Usuario puede cambiar workspaceId y acceder a otros workspaces (si backend no valida).
- **Fix:** Validar siempre en backend. Derivar workspaceId del JWT en frontend.

### M9. URL de video embebido sin validación (iframe injection)
- **Archivo:** `frontend/src/components/BlockItem.jsx:687`
- **Problema:** URLs de video que no matchean YouTube/Vimeo se usan raw como iframe src.
- **Impacto:** Clickjacking, phishing.
- **Fix:** Validar contra allowlist de dominios.

### M10. User search expone todos los usuarios
- **Archivos:** `BlockItem.jsx:153`, `PageEditor.jsx:158-159`
- **Problema:** `/auth/users` permite a cualquier autenticado enumerar todos los usuarios.
- **Fix:** Restringir a miembros del workspace.

### M11. Error boundary muestra mensajes de error internos
- **Archivo:** `frontend/src/components/ErrorBoundary.jsx:27`
- **Problema:** Renderiza `error.message` que puede contener stack traces o SQL queries.
- **Fix:** Mostrar mensaje genérico en producción.

### M12. Prototype pollution via unsafe JSON.parse de localStorage
- **Archivos:** Múltiples frontend
- **Problema:** `JSON.parse` de datos controlables por el usuario (tras XSS) puede polucionar Object.prototype.
- **Fix:** Validar estructura del parsed object.

---

## 🟢 BAJO

### L1. Weak admin password validation
- **Archivo:** `backend/app/api/endpoints/admin.py:11-17`

### L2. Error leakage en AI endpoint
- **Archivo:** `backend/app/api/endpoints/ai.py:108`

### L3. Error leakage en Link Preview
- **Archivo:** `backend/app/api/endpoints/linkpreview.py:51`

### L4. Server bindea a 0.0.0.0
- **Archivo:** `backend/run.sh:4`

### L5. Sin HTTPS
- **Archivo:** `backend/run.sh:4`

### L6. JWT sin claim `aud`
- **Archivo:** `backend/app/core/security.py:20-24`

### L7. Sin Content Security Policy (CSP)
- **Archivo:** `frontend/index.html`

### L8. `document.execCommand` deprecado
- **Archivo:** `frontend/src/components/InlineToolbar.jsx:28`

### L9. Console.log de errores expone datos sensibles
- **Archivos:** Múltiples

### L10. html2pdf.js en package.json (dependencia potencialmente vulnerable)
- **Archivo:** `frontend/package.json:26`

### L11. Sin `X-Content-Type-Options` en static files
- **Archivo:** `backend/main.py`

### L12. CORS demasiado permisivo (`allow_methods=["*"]`)
- **Archivo:** `backend/main.py:18-19`

### L13. Sin hashed_password exclusion explícita en UserResponse
- **Archivo:** `backend/app/schemas/schemas.py:13`

---

## 📊 Prioridades de Fix

### 🔴 HACER YA (CRÍTICO)
| # | Acción | Esfuerzo |
|---|--------|----------|
| 1 | Agregar DOMPurify en todos los `dangerouslySetInnerHTML` | 1h |
| 2 | Reemplazar `new Function()` en DatabaseBlock por evaluador sandboxeado | 2h |
| 3 | Agregar `verify_workspace_access()` a todos los endpoints del backend | 3h |
| 4 | Mover JWT a httpOnly cookies (o al menos cambiar a sessionStorage) | 4h |
| 5 | Eliminar fallback de SECRET_KEY, exigir variable de entorno | 30min |
| 6 | Separar schemas de PageUpdate para evitar mass assignment | 1h |
| 7 | Validar magic bytes en file upload, remover SVG | 1h |
| 8 | Sanitizar HTML al guardar bloques (backend) con bleach | 2h |

### 🟠 PRÓXIMO SPRINT (ALTO)
| # | Acción | Esfuerzo |
|---|--------|----------|
| 9 | Agregar rate limiting en auth endpoints | 2h |
| 10 | Agregar `rel="noopener noreferrer"` a todos los target=_blank | 1h |
| 11 | Validar tamaño de archivos antes de procesar drag-drop imágenes | 30min |
| 12 | Implementar share tokens en DB con expiración | 3h |
| 13 | Agregar CSP header | 1h |
| 14 | Validar URLs de video embed contra allowlist | 1h |
| 15 | Agregar `X-Content-Type-Options: nosniff` en static files | 30min |

### 🟡 FUTURO (MEDIO)
| # | Acción | Esfuerzo |
|---|--------|----------|
| 16 | Implementar refresh tokens + token_version para revocación | 4h |
| 17 | Agregar validación de longitud en campos de texto (backend) | 1h |
| 18 | Mejorar política de passwords | 30min |
| 19 | Restringir user search a workspace members | 1h |
| 20 | Mensajes de error genéricos en producción | 1h |
| 21 | Migrar de `document.execCommand` a API moderna | 8h |
| 22 | Endpoint de login con timing constante | 1h |
| 23 | Restringir CORS a métodos/cabeceras específicas | 30min |

### 🟢 CUANDO SE PUEDA (BAJO)
| # | Acción | Esfuerzo |
|---|--------|----------|
| 24 | HTTPS vía reverse proxy (nginx) | 2h |
| 25 | Auditoría de dependencias con `npm audit` + `safety` | 1h |
| 26 | Error logging centralizado (no console.error) | 2h |
| 27 | Migrar a TypeScript (mitiga prototype pollution y typo errors) | 40h |
| 28 | Agregar `aud` claim en JWT | 30min |
