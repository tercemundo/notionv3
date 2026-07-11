from datetime import datetime, timedelta
import json
import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Block, Page, PageVersion
from app.schemas.schemas import BlockCreate, BlockUpdate, BlockResponse
from app.core.security import get_current_user, require_editor_or_admin
from app.models.models import User


def _snapshot_page(page_id: int, db: Session, current_user: User):
    last = db.query(PageVersion).filter(
        PageVersion.page_id == page_id
    ).order_by(PageVersion.created_at.desc()).first()
    if last and last.created_at and (datetime.utcnow() - last.created_at) < timedelta(minutes=1):
        return
    page = db.query(Page).filter(Page.id == page_id).first()
    if not page:
        return
    blocks = db.query(Block).filter(Block.page_id == page_id).order_by(Block.order).all()
    version = PageVersion(
        page_id=page_id,
        title=page.title or "Sin título",
        blocks_json=json.dumps([{
            "id": b.id, "type": b.type, "content": b.content,
            "checked": b.checked, "order": b.order, "meta": b.meta
        } for b in blocks]),
        created_by_id=current_user.id
    )
    db.add(version)
    total = db.query(PageVersion).filter(PageVersion.page_id == page_id).count()
    if total > 50:
        oldest = db.query(PageVersion).filter(
            PageVersion.page_id == page_id
        ).order_by(PageVersion.created_at.asc()).limit(total - 50).all()
        for o in oldest:
            db.delete(o)

router = APIRouter(prefix="/pages/{page_id}/blocks", tags=["blocks"])


@router.post("", response_model=BlockResponse, status_code=201)
def create_block(page_id: int, block_data: BlockCreate,
                 db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    count = db.query(Block).filter(Block.page_id == page_id).count()
    block = Block(
        type=block_data.type,
        content=block_data.content or "",
        checked=block_data.checked or False,
        order=block_data.order if block_data.order is not None else count,
        meta=block_data.meta,
        page_id=page_id
    )
    db.add(block)
    db.commit()
    db.refresh(block)
    _snapshot_page(page_id, db, current_user)
    return BlockResponse.model_validate(block)


@router.patch("/{block_id}", response_model=BlockResponse)
def update_block(page_id: int, block_id: int, block_data: BlockUpdate,
                 db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    block = db.query(Block).filter(Block.id == block_id, Block.page_id == page_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    update_fields = block_data.model_dump(exclude_unset=True)
    for key, value in update_fields.items():
        setattr(block, key, value)
    db.commit()
    db.refresh(block)
    _snapshot_page(page_id, db, current_user)
    return BlockResponse.model_validate(block)


@router.delete("/{block_id}", status_code=204)
def delete_block(page_id: int, block_id: int,
                 db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    block = db.query(Block).filter(Block.id == block_id, Block.page_id == page_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    db.delete(block)
    db.commit()
    _snapshot_page(page_id, db, current_user)


@router.post("/{block_id}/upload", response_model=BlockResponse)
def upload_block_file(page_id: int, block_id: int,
                      file: UploadFile = File(...),
                      db: Session = Depends(get_db),
                      current_user: User = Depends(require_editor_or_admin)):
    block = db.query(Block).filter(Block.id == block_id, Block.page_id == page_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")

    MAX_SIZE = 20 * 1024 * 1024
    contents = file.file.read()
    if len(contents) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="File too large. Maximum size is 20MB.")

    upload_dir = os.path.join("uploads", "blocks")
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = f"{uuid.uuid4()}_{file.filename.replace(os.sep, '_')}"
    file_path = os.path.join(upload_dir, safe_name)
    with open(file_path, "wb") as f:
        f.write(contents)

    stored_path = f"uploads/blocks/{safe_name}"
    meta = json.dumps({"filename": file.filename, "size": len(contents), "path": stored_path})
    block.content = stored_path
    block.meta = meta
    db.commit()
    db.refresh(block)
    _snapshot_page(page_id, db, current_user)
    return BlockResponse.model_validate(block)


@router.post("/{block_id}/apply-template", status_code=201)
def apply_template(page_id: int, block_id: int,
                   db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    block = db.query(Block).filter(Block.id == block_id, Block.page_id == page_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    if block.type != "template_button":
        raise HTTPException(status_code=400, detail="Block is not a template button")

    try:
        template = json.loads(block.meta or "{}")
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid template data")

    new_page = Page(
        title=template.get("name", "Nueva página") + f" {datetime.utcnow().strftime('%d/%m')}",
        workspace_id=db.query(Page).filter(Page.id == page_id).first().workspace_id,
        parent_id=page_id,
        owner_id=current_user.id
    )
    db.add(new_page)
    db.commit()
    db.refresh(new_page)

    for i, tblock in enumerate(template.get("blocks", [])):
        b = Block(
            type=tblock.get("type", "text"),
            content=tblock.get("content", ""),
            checked=tblock.get("checked", False),
            order=i,
            meta=tblock.get("meta"),
            page_id=new_page.id
        )
        db.add(b)
    db.commit()

    return {"page_id": new_page.id, "title": new_page.title}
