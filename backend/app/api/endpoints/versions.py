import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import PageVersion, Page, Block, User
from app.schemas.schemas import PageVersionResponse
from app.core.security import get_current_user

router = APIRouter(prefix="/workspaces/{ws_id}/pages/{page_id}/versions", tags=["versions"])


@router.get("", response_model=list[PageVersionResponse])
def list_versions(
    ws_id: int, page_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == ws_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    versions = db.query(PageVersion).filter(
        PageVersion.page_id == page_id
    ).order_by(PageVersion.created_at.desc()).limit(50).all()
    result = []
    for v in versions:
        user = db.query(User).filter(User.id == v.created_by_id).first()
        result.append(PageVersionResponse(
            id=v.id, page_id=v.page_id, title=v.title,
            created_by_name=user.name or user.email if user else "Unknown",
            created_at=v.created_at
        ))
    return result


@router.get("/{version_id}")
def get_version(
    ws_id: int, page_id: int, version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    version = db.query(PageVersion).filter(
        PageVersion.id == version_id, PageVersion.page_id == page_id
    ).first()
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")
    blocks = json.loads(version.blocks_json) if version.blocks_json else []
    return {
        "id": version.id,
        "title": version.title,
        "blocks": blocks,
        "created_at": version.created_at.isoformat() if version.created_at else None
    }


@router.post("/{version_id}/restore")
def restore_version(
    ws_id: int, page_id: int, version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role not in ("admin", "editor"):
        raise HTTPException(status_code=403, detail="Write access required")
    version = db.query(PageVersion).filter(
        PageVersion.id == version_id, PageVersion.page_id == page_id
    ).first()
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")
    page = db.query(Page).filter(Page.id == page_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    page.title = version.title
    blocks = json.loads(version.blocks_json) if version.blocks_json else []
    existing_ids = {b.id for b in db.query(Block).filter(Block.page_id == page_id).all()}
    new_ids = {b.get("id") for b in blocks if b.get("id")}
    to_delete = existing_ids - new_ids
    if to_delete:
        db.query(Block).filter(Block.id.in_(to_delete)).delete(synchronize_session=False)
    for b in blocks:
        existing = db.query(Block).filter(Block.id == b.get("id"), Block.page_id == page_id).first()
        if existing:
            existing.type = b.get("type", "text")
            existing.content = b.get("content", "")
            existing.checked = b.get("checked", False)
            existing.order = b.get("order", 0)
            existing.meta = b.get("meta")
        elif b.get("id"):
            new_block = Block(
                id=b["id"], type=b.get("type", "text"), content=b.get("content", ""),
                checked=b.get("checked", False), order=b.get("order", 0),
                meta=b.get("meta"), page_id=page_id
            )
            db.add(new_block)
    db.commit()
    return {"status": "ok", "message": "Version restored"}
