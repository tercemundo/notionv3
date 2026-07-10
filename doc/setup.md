# Setup y Guía de Replicación

> Documento para que un programador junior pueda replicar el proyecto completo desde cero en un solo intento.

---

## 1. Requisitos del Sistema

- **Python** 3.10+
- **Node.js** 18+ y npm
- **Git** (opcional pero recomendado)

---

## 2. Clonar e Instalar Backend

```bash
# 1. Ir al directorio del backend
cd backend

# 2. Crear y activar entorno virtual
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate   # Windows

# 3. Instalar dependencias
pip install -r requirements.txt

# 4. Aplicar migraciones (crea la DB + seed data)
PYTHONPATH=. python -c "
from main import startup
import asyncio
asyncio.run(startup())
"

# 5. Iniciar servidor
PYTHONPATH=. python -m uvicorn main:app --host 0.0.0.0 --port 8002
```

El backend queda en `http://localhost:8002` y la DB en `backend/notion_clone.db`.

---

## 3. Instalar Frontend

```bash
# 1. Ir al directorio del frontend
cd frontend

# 2. Instalar dependencias
npm install

# 3. Iniciar en modo desarrollo
npm run dev
```

El frontend queda en `http://localhost:5173`. Tiene un proxy configurado (`vite.config.js`) que envía `/api/*` → `http://localhost:8002` y `/uploads/*` → `http://localhost:8002`.

---

## 4. Seed por Defecto

Al ejecutar `startup()`, se crea automáticamente:

| Email | Contraseña | Rol |
|---|---|---|
| `admin@notion.com` | `Admin12345` | admin |
| `editor@notion.com` | `Editor12345` | editor |

Tienen workspaces propios y páginas de ejemplo.

---

## 5. Registro de Usuarios

### 5.1 Formulario de registro (`/register`)

Campos obligatorios:
- **Nombre** (texto)
- **Apellido** (texto)
- **Sector** (texto libre: IT, RH, Ventas, etc.)
- **Email** (formato email)
- **Contraseña** (dos veces para confirmar)

### 5.2 Reglas de contraseña

- Mínimo **8 caracteres**
- Debe contener al menos **un punto (`.`)**
- Debe contener al menos **2 números**

Válida: `Segura.99` — Inválida: `abc12345` (sin punto), `segura.punto` (sin 2 números), `Ab.1` (muy corta).

### 5.3 Endpoint backend

```
POST /auth/register
Content-Type: application/json

{
  "email": "user@empresa.com",
  "password": "MiPass.99",
  "first_name": "Juan",
  "last_name": "Pérez",
  "sector": "IT"
}
```

Respuesta exitosa (201):
```json
{
  "access_token": "eyJ...",
  "token_type": "bearer",
  "user": {
    "id": 3,
    "email": "user@empresa.com",
    "name": "Juan Pérez",
    "first_name": "Juan",
    "last_name": "Pérez",
    "sector": "IT",
    "role": "editor",
    ...
  }
}
```

El primer usuario registrado obtiene `role=admin`; todos los siguientes `role=editor`.

---

## 6. Editar Perfil desde el Menú Superior

### 6.1 Acceso

En el Dashboard, esquina superior derecha → avatar con iniciales o foto → clic → menú desplegable:

- **Preferencias** → abre el diálogo de edición
- **Panel de administración** (solo admin)
- **Cerrar sesión**

### 6.2 Diálogo de Preferencias

Campos editables:
- **Avatar** (subir foto / eliminarla)
- **Nombre** + **Apellido**
- **Sector**
- **Contraseña** (requiere contraseña actual + nueva + confirmación, mismas reglas que registro)

### 6.3 Endpoint backend

```
PATCH /auth/me
Authorization: Bearer <token>
Content-Type: application/json

{
  "first_name": "NuevoNombre",
  "last_name": "NuevoApellido",
  "sector": "Ventas"
}
```

Para cambiar contraseña:
```json
{
  "current_password": "MiPass.99",
  "new_password": "Nueva.123"
}
```

### 6.4 Subir avatar

```
POST /auth/avatar
Authorization: Bearer <token>
Content-Type: multipart/form-data

file: <imagen PNG/JPG/GIF/WebP, max 5MB>
```

El archivo se guarda en `backend/uploads/avatar_{user_id}_{uuid}.{ext}` y el campo `avatar_url` del usuario se actualiza automáticamente.

---

## 7. Autenticación 2FA

### 7.1 Activar 2FA

Desde el Sidebar → botón "2FA" → escanear código QR con Google Authenticator / Authy → ingresar código de 6 dígitos.

### 7.2 Flujo de login con 2FA

1. Ingresar email + contraseña
2. Si el usuario tiene 2FA activado, la API responde con `requires_2fa: true` + `temp_token`
3. El frontend muestra un campo para el código 2FA de 6 dígitos + checkbox "Confiar en este dispositivo por 1 día"
4. Al verificar, recibe el `access_token` final

### 7.3 Endpoints 2FA

```
GET    /auth/2fa/setup           → { secret, qrcode, enabled }
POST   /auth/2fa/enable          → { code: "123456" }
POST   /auth/2fa/disable         → { password: "..." }
POST   /auth/2fa/verify          → { temp_token, code, trust_device }
```

### 7.4 Trusted Device

- Cookie httpOnly `trusted_device` (JWT con expiración de 1 día)
- Si la cookie es válida, el login salta el paso 2FA
- Se almacena en tabla `trusted_devices` (backed por DB)

---

## 8. Panel de Administración

Ruta: `/admin` (solo usuarios con `role=admin`).

Muestra tabla de usuarios con columnas:
- ID, Email, Nombre, Rol
- **2FA** (sí/no)
- **Dispositivo confiable** (activo/inactivo)

---

## 9. Modelo de Datos — User

```python
User:
  id                  Integer (PK)
  email               String (unique, indexed)
  hashed_password     String
  name                String  (auto = first_name + last_name)
  first_name          String (nullable)
  last_name           String (nullable)
  sector              String (nullable)
  role                String (default: "editor")
  created_at          DateTime
  totp_secret         String (nullable)    # Para 2FA
  totp_enabled        Boolean (default: False)
  avatar_url          String (nullable)
  preferences         Text (nullable)      # JSON string para guardar preferencias extra
```

---

## 10. Variables de Entorno (Backend)

| Variable | Obligatorio | Default | Descripción |
|---|---|---|---|
| `SECRET_KEY` | No | `"super-secret-key-change-in-production"` | Clave para firmar JWT |
| `DATABASE_URL` | No | `sqlite:///./notion_clone.db` | URL de conexión |
| `GEMINI_API_KEY` | No | `""` | API key de Google Gemini (funcionalidad AI opcional) |

---

## 11. Comandos Útiles

### Backend

```bash
# Iniciar servidor con recarga automática
PYTHONPATH=. python -m uvicorn main:app --host 0.0.0.0 --port 8002 --reload

# Iniciar en tmux (no se detiene al cerrar terminal)
tmux new-session -d -s backend 'cd /ruta/backend && source venv/bin/activate && PYTHONPATH=. python -m uvicorn main:app --host 0.0.0.0 --port 8002'

# Matar sesión tmux
tmux kill-session -t backend

# Generar migración automática
PYTHONPATH=. alembic revision --autogenerate -m "descripcion"

# Aplicar migraciones
PYTHONPATH=. alembic upgrade head

# Rehacer DB desde cero (borra datos)
rm notion_clone.db && PYTHONPATH=. alembic upgrade head
```

### Frontend

```bash
npm run dev      # Desarrollo (hot reload)
npx vite build   # Build producción
```

---

## 12. Arquitectura de Archivos Relevante

```
notion3/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── endpoints/
│   │   │       ├── auth.py          # Login, register, update profile, 2FA
│   │   │       ├── admin.py         # Admin CRUD de usuarios
│   │   │       ├── twofactor.py     # 2FA endpoints
│   │   │       ├── pages.py         # CRUD de páginas
│   │   │       ├── blocks.py        # CRUD de bloques
│   │   │       └── ...
│   │   ├── core/
│   │   │   ├── security.py          # JWT, hashing, tokens
│   │   │   ├── config.py            # Settings
│   │   │   └── database.py          # DB session
│   │   ├── models/
│   │   │   └── models.py            # SQLAlchemy models
│   │   └── schemas/
│   │       └── schemas.py           # Pydantic schemas
│   ├── alembic/                     # Migrations
│   ├── alembic.ini
│   ├── main.py                      # FastAPI app + startup
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── UserMenu.jsx         # Avatar + dropdown superior
│   │   │   ├── UserPreferencesDialog.jsx  # Edición de perfil
│   │   │   ├── TwoFactorSetup.jsx   # Diálogo 2FA
│   │   │   ├── Sidebar.jsx          # Sidebar navegación
│   │   │   └── ...
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx        # Layout principal
│   │   │   ├── Login.jsx            # Login con 2FA
│   │   │   ├── Register.jsx         # Registro con nombre/apellido/sector
│   │   │   └── AdminPanel.jsx       # Panel admin
│   │   ├── services/
│   │   │   └── api.js               # Axios instance
│   │   └── App.jsx                  # Router
│   ├── package.json
│   └── vite.config.js
├── doc/
│   ├── setup.md                     # Este archivo
│   ├── funcional.md                 # Documentación funcional detallada
│   ├── security.md                  # Auditoría de seguridad
│   └── todo.md                      # Bugs y mejoras pendientes
└── README.md
```

---

## 13. Flujo Completo: Registro → Login → Editar Perfil

```
1. Usuario entra a /register
2. Completa: Nombre, Apellido, Sector, Email, Contraseña (x2)
3. Frontend valida: passwords coinciden, 8+ chars, un punto, 2+ números
4. POST /auth/register → backend crea User + Workspace → devuelve token + user
5. Redirige a Dashboard (/) con sesión iniciada
6. En el Dashboard, esquina superior derecha → avatar → Preferencias
7. Diálogo: puede cambiar nombre, apellido, sector, subir/eliminar foto, cambiar contraseña
8. PATCH /auth/me → actualiza en DB → refresca localStorage
```

---

## 14. Notas para el Programador

- **Si el backend no responde**: revisar que `uvicorn` esté corriendo en puerto 8002 y que el venv esté activado.
- **Error `Email already registered`**: el email es único en la tabla `users`.
- **Error de migración**: `alembic upgrade head` debe ejecutarse con `PYTHONPATH=.` desde `backend/`.
- **Frontend en blanco**: revisar que `npm run dev` esté corriendo en puerto 5173.
- **Proxy no funciona**: `vite.config.js` debe tener `server.proxy` apuntando a `http://localhost:8002`.
- **Las sesiones tmux**: el backend se inicia con tmux para que sobreviva al cierre de terminal. Si se reinicia el servidor, matar la sesión con `tmux kill-session -t backend` y volver a crear.
