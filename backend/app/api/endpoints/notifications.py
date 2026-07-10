from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Notification, User, Page
from app.schemas.schemas import NotificationResponse
from app.core.security import get_current_user, require_editor_or_admin


class MentionRequest(BaseModel):
    mentioned_user_id: int
    page_id: int
    block_id: int = None

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
def list_notifications(
    unread_only: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    q = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        q = q.filter(Notification.read == False)
    notifications = q.order_by(Notification.created_at.desc()).limit(50).all()
    result = []
    for n in notifications:
        from_user = db.query(User).filter(User.id == n.from_user_id).first()
        result.append(NotificationResponse(
            id=n.id, user_id=n.user_id, from_user_id=n.from_user_id,
            from_user_name=from_user.name or from_user.email if from_user else "Unknown",
            type=n.type, content=n.content or "",
            page_id=n.page_id, block_id=n.block_id,
            read=n.read, created_at=n.created_at
        ))
    return result


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    n = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id
    ).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.read = True
    db.commit()
    db.refresh(n)
    from_user = db.query(User).filter(User.id == n.from_user_id).first()
    return NotificationResponse(
        id=n.id, user_id=n.user_id, from_user_id=n.from_user_id,
        from_user_name=from_user.name or from_user.email if from_user else "Unknown",
        type=n.type, content=n.content or "",
        page_id=n.page_id, block_id=n.block_id,
        read=n.read, created_at=n.created_at
    )


@router.post("/mention", status_code=201)
def create_mention_notification(
    data: MentionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor_or_admin)
):
    page = db.query(Page).filter(Page.id == data.page_id).first()
    notif = Notification(
        user_id=data.mentioned_user_id,
        from_user_id=current_user.id,
        type="mention",
        content=f"Te mencionó en '{page.title if page else 'una página'}'"[:80],
        page_id=data.page_id,
        block_id=data.block_id
    )
    db.add(notif)
    db.commit()
    return {"status": "ok"}


@router.patch("/read-all", status_code=204)
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.read == False
    ).update({"read": True})
    db.commit()
