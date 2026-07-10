import io
import base64
import pyotp
import qrcode
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from app.db.database import get_db
from app.models.models import User, TrustedDevice
from app.schemas.schemas import (
    TwoFactorRequired, TwoFactorVerifyRequest,
    TwoFactorSetupResponse, TwoFactorEnableRequest, TwoFactorDisableRequest,
    TokenResponse, UserResponse
)
from app.core.security import (
    create_access_token, create_temp_token, create_trusted_device_token,
    verify_temp_token, verify_password, hash_password,
    get_current_user
)
from app.core.config import SECRET_KEY

router = APIRouter(prefix="/auth/2fa", tags=["2fa"])


@router.get("/setup")
def setup_2fa(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.totp_enabled:
        return TwoFactorSetupResponse(secret=current_user.totp_secret or "", qrcode="", uri="", enabled=True)

    secret = current_user.totp_secret or pyotp.random_base32()

    if not current_user.totp_secret:
        user = db.query(User).filter(User.id == current_user.id).first()
        user.totp_secret = secret
        db.commit()

    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(name=current_user.email, issuer_name="Notion Clone")

    qr = qrcode.QRCode(box_size=4, border=2)
    qr.add_data(uri)
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    qr_b64 = base64.b64encode(buffer.getvalue()).decode()

    return TwoFactorSetupResponse(secret=secret, qrcode=qr_b64, uri=uri, enabled=False)


@router.post("/enable")
def enable_2fa(
    body: TwoFactorEnableRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA already enabled")

    stored_secret = current_user.totp_secret
    if not stored_secret:
        raise HTTPException(status_code=400, detail="No 2FA secret found. Call GET /auth/2fa/setup first")

    totp = pyotp.TOTP(stored_secret)
    if not totp.verify(body.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Invalid code")

    user = db.query(User).filter(User.id == current_user.id).first()
    user.totp_enabled = True
    db.commit()

    return {"detail": "2FA enabled successfully"}


@router.post("/disable")
def disable_2fa(
    body: TwoFactorDisableRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not current_user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA not enabled")

    if not verify_password(body.password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Invalid password")

    user = db.query(User).filter(User.id == current_user.id).first()
    user.totp_secret = None
    user.totp_enabled = False
    db.commit()

    return {"detail": "2FA disabled successfully"}


@router.post("/verify")
def verify_2fa(
    body: TwoFactorVerifyRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    user_id = verify_temp_token(body.temp_token)

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=400, detail="User not found")
    if not user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA not enabled for this user")
    if not user.totp_secret:
        raise HTTPException(status_code=400, detail="2FA not configured")

    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(body.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Invalid 2FA code")

    if body.trust_device:
        device_token = create_trusted_device_token({"user_id": user.id})
        response.set_cookie(
            key="trusted_device",
            value=device_token,
            httponly=True,
            max_age=86400,
            samesite="lax",
            secure=False,
        )
        expires = datetime.utcnow() + timedelta(days=1)
        existing = db.query(TrustedDevice).filter(TrustedDevice.user_id == user.id).first()
        if existing:
            existing.expires_at = expires
        else:
            db.add(TrustedDevice(user_id=user.id, expires_at=expires))
        db.commit()

    workspace = user.workspaces[0] if user.workspaces else None
    workspace_id = workspace.id if workspace else 0
    token = create_access_token({"user_id": user.id, "workspace_id": workspace_id})

    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))
