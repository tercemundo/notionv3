import json
import uuid
import secrets
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query

share_tokens = {}  # token -> {"page_id": int, "workspace_id": int, "level": "view" | "edit"}
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta
from app.db.database import get_db
from app.models.models import Page, Block, User, Workspace, PageVersion
from app.schemas.schemas import (
    PageCreate, PageUpdate, PageResponse, PageTreeResponse, PageDetailResponse, BlockResponse
)
from app.core.security import get_current_user, require_editor_or_admin

router = APIRouter(prefix="/workspaces/{workspace_id}/pages", tags=["pages"])


def build_page_tree(pages: List[Page], parent_id=None):
    tree = []
    for p in pages:
        if p.parent_id == parent_id:
            children = build_page_tree(pages, p.id)
            tree.append(PageTreeResponse(
                id=p.id, title=p.title, icon=p.icon,
                is_favorite=bool(p.is_favorite) if p.is_favorite is not None else False,
                is_archived=bool(p.is_archived) if p.is_archived is not None else False,
                is_wiki=bool(p.is_wiki) if p.is_wiki is not None else False,
                verified=bool(p.verified) if p.verified is not None else False,
                owner_id=p.owner_id, teamspace_id=p.teamspace_id,
                parent_id=p.parent_id, children=children
            ))
    return tree


@router.get("", response_model=list[PageTreeResponse])
def list_pages(workspace_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ws = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    pages = db.query(Page).filter(Page.workspace_id == workspace_id, Page.is_archived == False).all()
    return build_page_tree(pages)


@router.post("", response_model=PageResponse, status_code=201)
def create_page(workspace_id: int, page_data: PageCreate,
                db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    ws = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    page = Page(
        title=page_data.title or "Sin título",
        icon=page_data.icon or "📄",
        workspace_id=workspace_id,
        parent_id=page_data.parent_id,
        properties=page_data.properties,
        owner_id=current_user.id
    )
    db.add(page)
    db.commit()
    db.refresh(page)
    return PageResponse.model_validate(page)


@router.get("/{page_id}", response_model=PageDetailResponse)
def get_page(workspace_id: int, page_id: int,
             db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    blocks = db.query(Block).filter(Block.page_id == page_id).order_by(Block.order).all()
    result = PageDetailResponse.model_validate(page)
    result.blocks = [BlockResponse.model_validate(b) for b in blocks]
    return result


@router.patch("/{page_id}", response_model=PageResponse)
def update_page(workspace_id: int, page_id: int, page_data: PageUpdate,
                db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")

    old_parent_id = page.parent_id
    old_title = page.title
    update_fields = page_data.model_dump(exclude_unset=True)

    title_changed = "title" in update_fields
    blocks_changed = "blocks" in update_fields
    if title_changed or blocks_changed:
        last_version = db.query(PageVersion).filter(
            PageVersion.page_id == page_id
        ).order_by(PageVersion.created_at.desc()).first()
        should_snapshot = True
        if last_version and last_version.created_at:
            should_snapshot = (datetime.utcnow() - last_version.created_at) > timedelta(minutes=1)
        if should_snapshot:
            blocks = db.query(Block).filter(Block.page_id == page_id).order_by(Block.order).all()
            version = PageVersion(
                page_id=page_id,
                title=old_title or "Sin título",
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

    for key, value in update_fields.items():
        setattr(page, key, value)

    db.commit()
    db.refresh(page)

    if "parent_id" in update_fields:
        new_parent_id = update_fields["parent_id"]
        page_obj = page

        if new_parent_id and old_parent_id != new_parent_id:
            old_order = db.query(Block).filter(
                Block.page_id == new_parent_id,
                Block.type == "page",
                Block.content == str(page_obj.id)
            ).first()
            if not old_order:
                max_order = db.query(Block).filter(Block.page_id == new_parent_id).count()
                link_block = Block(
                    type="page",
                    content=str(page_obj.id),
                    order=max_order,
                    meta=json.dumps({"title": page_obj.title, "icon": page_obj.icon}),
                    page_id=new_parent_id
                )
                db.add(link_block)
                db.commit()

        if old_parent_id and old_parent_id != new_parent_id:
            db.query(Block).filter(
                Block.page_id == old_parent_id,
                Block.type == "page",
                Block.content == str(page_obj.id)
            ).delete()
            db.commit()

        db.refresh(page)

    return PageResponse.model_validate(page)


@router.get("/trash/list", response_model=list[PageResponse])
def list_trash(workspace_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    pages = db.query(Page).filter(
        Page.workspace_id == workspace_id, Page.is_archived == True
    ).order_by(Page.updated_at.desc()).all()
    return [PageResponse.model_validate(p) for p in pages]


@router.delete("/trash/all", status_code=204)
def empty_trash(workspace_id: int,
                db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    pages = db.query(Page).filter(
        Page.workspace_id == workspace_id, Page.is_archived == True
    ).all()
    for page in pages:
        db.query(Block).filter(Block.page_id == page.id).delete()
        db.delete(page)
    db.commit()


@router.post("/trash/{page_id}/restore", response_model=PageResponse)
def restore_page(workspace_id: int, page_id: int,
                 db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    if not page.is_archived:
        raise HTTPException(status_code=400, detail="Page is not archived")
    page.is_archived = False
    db.commit()
    db.refresh(page)
    return PageResponse.model_validate(page)


@router.delete("/trash/{page_id}", status_code=204)
def permanent_delete_page(workspace_id: int, page_id: int,
                          db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    if not page.is_archived:
        raise HTTPException(status_code=400, detail="Page must be archived first")
    db.query(Block).filter(Block.page_id == page_id).delete()
    db.delete(page)
    db.commit()


@router.delete("/{page_id}", status_code=204)
def delete_page(workspace_id: int, page_id: int,
                db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    page.is_archived = True
    db.commit()


@router.post("/{page_id}/cover")
def upload_cover(workspace_id: int, page_id: int, file: UploadFile = File(...),
                 db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    import os
    ALLOWED_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"}
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Invalid file type. Only images are allowed.")
    MAX_SIZE = 5 * 1024 * 1024
    contents = file.file.read()
    if len(contents) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="File too large. Maximum size is 5MB.")
    upload_dir = "uploads"
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = f"{uuid.uuid4()}_{file.filename.replace(os.sep, '_')}"
    file_path = f"{upload_dir}/{safe_name}"
    with open(file_path, "wb") as f:
        f.write(contents)
    page.cover = file_path
    db.commit()
    db.refresh(page)
    return {"cover": page.cover}


@router.delete("/{page_id}/cover", status_code=204)
def remove_cover(workspace_id: int, page_id: int,
                 db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    import os
    if page.cover and page.cover.startswith("uploads/"):
        try:
            os.remove(page.cover)
        except OSError:
            pass
    page.cover = None
    db.commit()


@router.get("/search")
def search_pages_and_blocks(workspace_id: int, q: str = Query(..., min_length=1),
                            db: Session = Depends(get_db),
                            current_user: User = Depends(get_current_user)):
    matching_pages = db.query(Page).filter(
        Page.workspace_id == workspace_id,
        Page.title.ilike(f"%{q}%"),
        Page.is_archived == False
    ).limit(20).all()

    matching_blocks = db.query(Block, Page.title.label("page_title")).join(Page).filter(
        Page.workspace_id == workspace_id,
        Block.content.ilike(f"%{q}%"),
        Page.is_archived == False
    ).limit(20).all()

    return {
        "pages": [{"id": p.id, "title": p.title, "icon": p.icon or "📄",
                    "verified": p.verified, "is_wiki": p.is_wiki} for p in matching_pages],
        "blocks": [{"id": b.Block.id, "page_id": b.Block.page_id, "page_title": b.page_title,
                     "content": b.Block.content[:150]} for b in matching_blocks],
    }


@router.post("/{page_id}/public")
def toggle_public(workspace_id: int, page_id: int,
                  db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    if page.public_id:
        page.public_id = None
    else:
        page.public_id = str(uuid.uuid4())
    db.commit()
    db.refresh(page)
    return {"public_id": page.public_id}


@router.post("/{page_id}/share")
def share_page(workspace_id: int, page_id: int, level: str = "view",
               db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    token = secrets.token_urlsafe(16)
    share_tokens[token] = {"page_id": page_id, "workspace_id": workspace_id, "level": level}
    return {"token": token, "level": level}


@router.delete("/{page_id}/share")
def revoke_share(workspace_id: int, page_id: int,
                 db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    global share_tokens
    share_tokens = {k: v for k, v in share_tokens.items() if v["page_id"] != page_id}
    return {"ok": True}


@router.get("/{page_id}/blocks/reorder", response_model=list[BlockResponse])
def get_blocks_ordered(workspace_id: int, page_id: int,
                       db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    blocks = db.query(Block).filter(Block.page_id == page_id).order_by(Block.order).all()
    return [BlockResponse.model_validate(b) for b in blocks]


@router.get("/{page_id}/backlinks")
def get_backlinks(workspace_id: int, page_id: int,
                  db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    page_str = str(page_id)
    linking_blocks = db.query(Block).filter(
        Block.type == "page", Block.content == page_str
    ).all()
    result = []
    for b in linking_blocks:
        parent = db.query(Page).filter(Page.id == b.page_id).first()
        if parent:
            result.append({
                "page_id": parent.id,
                "title": parent.title,
                "icon": parent.icon or "📄",
                "block_id": b.id
            })
    return result


@router.put("/{page_id}/blocks/reorder")
def reorder_blocks(workspace_id: int, page_id: int, block_ids: list[int],
                   db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    page = db.query(Page).filter(Page.id == page_id, Page.workspace_id == workspace_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    for idx, bid in enumerate(block_ids):
        block = db.query(Block).filter(Block.id == bid, Block.page_id == page_id).first()
        if block:
            block.order = idx
    db.commit()
    return {"status": "ok"}
