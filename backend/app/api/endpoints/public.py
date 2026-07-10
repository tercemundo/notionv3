from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Page, Block
from app.schemas.schemas import PageDetailResponse, BlockResponse

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/share/{token}")
def get_shared_page(token: str, db: Session = Depends(get_db)):
    from app.api.endpoints.pages import share_tokens
    info = share_tokens.get(token)
    if not info:
        raise HTTPException(status_code=404, detail="Share link not found")
    page = db.query(Page).filter(Page.id == info["page_id"]).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    blocks = db.query(Block).filter(Block.page_id == page.id).order_by(Block.order).all()
    result = PageDetailResponse.model_validate(page)
    result.blocks = [BlockResponse.model_validate(b) for b in blocks]
    return {"page": result, "level": info["level"]}


@router.get("/{public_id}", response_model=PageDetailResponse)
def get_public_page(public_id: str, db: Session = Depends(get_db)):
    page = db.query(Page).filter(Page.public_id == public_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    blocks = db.query(Block).filter(Block.page_id == page.id).order_by(Block.order).all()
    result = PageDetailResponse.model_validate(page)
    result.blocks = [BlockResponse.model_validate(b) for b in blocks]
    return result
