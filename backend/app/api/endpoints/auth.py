import os
import uuid
import json
from fastapi import APIRouter, Depends, HTTPException, status, Form, Query, Request, UploadFile, File
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import User, Workspace
from app.schemas.schemas import UserCreate, UserResponse, UserSelfUpdate, UserBriefResponse, TokenResponse, TwoFactorRequired
from app.core.security import hash_password, verify_password, create_access_token, create_temp_token, get_current_user, require_admin
from app.core.config import SECRET_KEY, ALGORITHM

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register")
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == user_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_count = db.query(User).count()
    role = "admin" if user_count == 0 else "editor"
    full_name = f"{user_data.first_name} {user_data.last_name}".strip()
    
    user = User(
        email=user_data.email,
        hashed_password=hash_password(user_data.password),
        first_name=user_data.first_name,
        last_name=user_data.last_name,
        sector=user_data.sector or "",
        name=full_name,
        role=role
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    ws = Workspace(name=f"{user.name}'s Workspace", user_id=user.id)
    db.add(ws)
    db.commit()
    db.refresh(ws)

    token = create_access_token({"user_id": user.id, "workspace_id": ws.id})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login")
def login(email: str = Form(...), password: str = Form(...), request: Request = None, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    ws = db.query(Workspace).filter(Workspace.user_id == user.id).first()
    if not ws:
        ws = Workspace(name=f"{user.name}'s Workspace", user_id=user.id)
        db.add(ws)
        db.commit()
        db.refresh(ws)

    if user.totp_enabled:
        trusted_device_token = request.cookies.get("trusted_device") if request else None
        if trusted_device_token:
            try:
                payload = jwt.decode(trusted_device_token, SECRET_KEY, algorithms=[ALGORITHM])
                if payload.get("purpose") == "trusted_device" and payload.get("user_id") == user.id:
                    token = create_access_token({"user_id": user.id, "workspace_id": ws.id})
                    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))
            except JWTError:
                pass

        temp_token = create_temp_token({"user_id": user.id})
        return TwoFactorRequired(requires_2fa=True, temp_token=temp_token)

    token = create_access_token({"user_id": user.id, "workspace_id": ws.id})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.patch("/me", response_model=UserResponse)
def update_me(body: UserSelfUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    user = db.query(User).filter(User.id == current_user.id).first()
    changed = False
    if body.first_name is not None:
        user.first_name = body.first_name
        changed = True
    if body.last_name is not None:
        user.last_name = body.last_name
        changed = True
    if body.first_name is not None or body.last_name is not None:
        fn = body.first_name if body.first_name is not None else user.first_name
        ln = body.last_name if body.last_name is not None else user.last_name
        user.name = f"{fn} {ln}".strip()
    if body.sector is not None:
        user.sector = body.sector
        changed = True
    if body.avatar_url is not None:
        user.avatar_url = body.avatar_url
        changed = True
    if body.preferences is not None:
        user.preferences = body.preferences
        changed = True
    if body.new_password:
        if not body.current_password:
            raise HTTPException(status_code=400, detail="Debes ingresar tu contraseña actual")
        if not verify_password(body.current_password, user.hashed_password):
            raise HTTPException(status_code=400, detail="Contraseña actual incorrecta")
        if len(body.new_password) < 8:
            raise HTTPException(status_code=400, detail="La contraseña debe tener al menos 8 caracteres")
        if "." not in body.new_password:
            raise HTTPException(status_code=400, detail="La contraseña debe contener al menos un punto (.)")
        digit_count = sum(c.isdigit() for c in body.new_password)
        if digit_count < 2:
            raise HTTPException(status_code=400, detail="La contraseña debe contener al menos 2 números")
        user.hashed_password = hash_password(body.new_password)
        changed = True
    if not changed:
        raise HTTPException(status_code=400, detail="No hay campos para actualizar")
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.post("/avatar", response_model=UserResponse)
def upload_avatar(file: UploadFile = File(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ext = os.path.splitext(file.filename or ".png")[1].lower()
    if ext not in (".png", ".jpg", ".jpeg", ".gif", ".webp"):
        raise HTTPException(status_code=400, detail="Formato no soportado. Usa PNG, JPG, GIF o WebP")
    content = file.file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="La imagen no puede superar los 5MB")
    os.makedirs("uploads", exist_ok=True)
    filename = f"avatar_{current_user.id}_{uuid.uuid4().hex}{ext}"
    path = os.path.join("uploads", filename)
    with open(path, "wb") as f:
        f.write(content)
    user = db.query(User).filter(User.id == current_user.id).first()
    user.avatar_url = f"/uploads/{filename}"
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.get("/users", response_model=list[UserBriefResponse])
def list_users(q: str = Query("", description="Search by name or email"),
               db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(User)
    if q:
        query = query.filter(
            User.name.ilike(f"%{q}%") | User.email.ilike(f"%{q}%")
        )
    users = query.all()
    return [UserBriefResponse.model_validate(u) for u in users]
