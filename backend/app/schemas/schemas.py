from __future__ import annotations
from pydantic import BaseModel, field_validator
from pydantic import EmailStr
from typing import Optional, List, Any
from datetime import datetime


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: str
    sector: Optional[str] = ""

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres")
        if "." not in v:
            raise ValueError("La contraseña debe contener al menos un punto (.)")
        digit_count = sum(c.isdigit() for c in v)
        if digit_count < 2:
            raise ValueError("La contraseña debe contener al menos 2 números")
        return v

class UserResponse(BaseModel):
    id: int
    email: str
    name: Optional[str] = ""
    first_name: Optional[str] = ""
    last_name: Optional[str] = ""
    sector: Optional[str] = ""
    role: str = "editor"
    created_at: Optional[datetime] = None
    totp_enabled: bool = False
    avatar_url: Optional[str] = None
    preferences: Optional[str] = None

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    name: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    sector: Optional[str] = None
    role: Optional[str] = None
    password: Optional[str] = None

class UserSelfUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    sector: Optional[str] = None
    avatar_url: Optional[str] = None
    preferences: Optional[str] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = None

class UserBriefResponse(BaseModel):
    id: int
    name: Optional[str] = ""
    first_name: Optional[str] = ""
    last_name: Optional[str] = ""
    sector: Optional[str] = ""
    role: str = "editor"

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class AdminUserResponse(UserResponse):
    trusted_device_active: bool = False

class TwoFactorRequired(BaseModel):
    requires_2fa: bool = True
    temp_token: str

class TwoFactorVerifyRequest(BaseModel):
    temp_token: str
    code: str
    trust_device: bool = False

class TwoFactorSetupResponse(BaseModel):
    secret: str
    qrcode: str
    uri: str
    enabled: bool = False

class TwoFactorEnableRequest(BaseModel):
    code: str

class TwoFactorDisableRequest(BaseModel):
    password: str


class TeamspaceCreate(BaseModel):
    name: str
    icon: Optional[str] = "👥"
    is_private: Optional[bool] = False

class TeamspaceResponse(BaseModel):
    id: int
    name: str
    icon: Optional[str] = "👥"
    is_private: bool = False
    workspace_id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PageCreate(BaseModel):
    title: Optional[str] = "Sin título"
    icon: Optional[str] = "📄"
    parent_id: Optional[int] = None
    properties: Optional[Any] = None

class PageUpdate(BaseModel):
    title: Optional[str] = None
    icon: Optional[str] = None
    cover: Optional[str] = None
    is_favorite: Optional[bool] = None
    is_archived: Optional[bool] = None
    small_text: Optional[bool] = None
    full_width: Optional[bool] = None
    is_wiki: Optional[bool] = None
    owner_id: Optional[int] = None
    verified: Optional[bool] = None
    verified_by_id: Optional[int] = None
    verification_expires_at: Optional[datetime] = None
    teamspace_id: Optional[int] = None
    parent_id: Optional[int] = None
    properties: Optional[Any] = None
    public_id: Optional[str] = None

class PageResponse(BaseModel):
    id: int
    title: Optional[str] = "Sin título"
    icon: Optional[str] = "📄"
    cover: Optional[str] = None
    is_favorite: bool = False
    is_archived: bool = False
    small_text: bool = False
    full_width: bool = False
    is_wiki: bool = False
    verified: bool = False
    verified_by_id: Optional[int] = None
    verification_expires_at: Optional[datetime] = None
    owner_id: Optional[int] = None
    teamspace_id: Optional[int] = None
    public_id: Optional[str] = None
    workspace_id: int
    parent_id: Optional[int] = None
    properties: Optional[Any] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

    @field_validator("is_favorite", "is_wiki", "verified", "is_archived", mode="before")
    @classmethod
    def coerce_bool(cls, v):
        return bool(v) if v is not None else False

class PageTreeResponse(BaseModel):
    id: int
    title: Optional[str] = "Sin título"
    icon: Optional[str] = "📄"
    is_favorite: bool = False
    is_archived: bool = False
    is_wiki: bool = False
    verified: bool = False
    owner_id: Optional[int] = None
    teamspace_id: Optional[int] = None
    parent_id: Optional[int] = None
    children: List[PageTreeResponse] = []

    class Config:
        from_attributes = True

    @field_validator("is_favorite", "is_wiki", "verified", "is_archived", mode="before")
    @classmethod
    def coerce_bool(cls, v):
        return bool(v) if v is not None else False

class BlockCreate(BaseModel):
    type: str = "text"
    content: Optional[str] = ""
    checked: Optional[bool] = False
    order: Optional[int] = 0
    meta: Optional[str] = None

class BlockUpdate(BaseModel):
    type: Optional[str] = None
    content: Optional[str] = None
    checked: Optional[bool] = None
    order: Optional[int] = None
    meta: Optional[str] = None

class BlockResponse(BaseModel):
    id: int
    type: str
    content: Optional[str] = ""
    checked: bool = False
    order: int
    meta: Optional[str] = None
    page_id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PageDetailResponse(PageResponse):
    blocks: List[BlockResponse] = []

    class Config:
        from_attributes = True

    @field_validator("is_favorite", "is_wiki", "verified", "is_archived", "small_text", "full_width", mode="before")
    @classmethod
    def coerce_bool(cls, v):
        return bool(v) if v is not None else False


class PageVersionResponse(BaseModel):
    id: int
    page_id: int
    title: str = "Sin título"
    created_by_name: Optional[str] = ""
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CommentCreate(BaseModel):
    content: str

class CommentResponse(BaseModel):
    id: int
    block_id: int
    user_id: int
    user_name: Optional[str] = ""
    content: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    from_user_id: int
    from_user_name: Optional[str] = ""
    type: str
    content: str = ""
    page_id: Optional[int] = None
    block_id: Optional[int] = None
    read: bool = False
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class AiAskRequest(BaseModel):
    q: str
