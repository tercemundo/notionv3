from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.sql import func
from app.db.database import get_db
from app.models.models import User, TrustedDevice
from app.schemas.schemas import UserCreate, UserResponse, AdminUserResponse, UserUpdate
from app.core.security import hash_password, get_current_user, require_admin

router = APIRouter(prefix="/admin", tags=["admin"])


def validate_password(password: str):
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    letter_count = sum(c.isalpha() for c in password)
    digit_count = sum(c.isdigit() for c in password)
    if letter_count < 1 or digit_count < 2:
        raise HTTPException(status_code=400, detail="Password must contain at least 1 letter and 2 numbers")


@router.get("/users", response_model=list[AdminUserResponse])
def admin_list_users(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    users = db.query(User).all()
    now = datetime.utcnow()
    result = []
    for u in users:
        active = db.query(TrustedDevice).filter(
            TrustedDevice.user_id == u.id,
            TrustedDevice.expires_at > now
        ).first() is not None
        data = AdminUserResponse(
            id=u.id,
            email=u.email,
            name=u.name,
            role=u.role,
            created_at=u.created_at,
            totp_enabled=u.totp_enabled,
            trusted_device_active=active,
        )
        result.append(data)
    return result


@router.post("/users", response_model=UserResponse, status_code=201)
def admin_create_user(user_data: UserCreate, db: Session = Depends(get_db),
                      current_user: User = Depends(require_admin)):
    validate_password(user_data.password)
    existing = db.query(User).filter(User.email == user_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=user_data.email,
        hashed_password=hash_password(user_data.password),
        name=user_data.name or user_data.email.split("@")[0],
        role="editor"
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.patch("/users/{user_id}", response_model=UserResponse)
def admin_update_user(user_id: int, user_data: UserUpdate,
                      db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user_data.name is not None:
        user.name = user_data.name
    if user_data.role is not None:
        user.role = user_data.role
    if user_data.password:
        validate_password(user_data.password)
        user.hashed_password = hash_password(user_data.password)
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.delete("/users/{user_id}", status_code=204)
def admin_delete_user(user_id: int, db: Session = Depends(get_db),
                      current_user: User = Depends(require_admin)):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
