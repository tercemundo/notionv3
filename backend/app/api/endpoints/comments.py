from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Comment, Block, Page, User, Notification
from app.schemas.schemas import CommentCreate, CommentResponse
from app.core.security import get_current_user, require_editor_or_admin

router = APIRouter(prefix="/blocks/{block_id}/comments", tags=["comments"])


@router.get("", response_model=list[CommentResponse])
def list_comments(block_id: int, db: Session = Depends(get_db),
                   current_user: User = Depends(get_current_user)):
    block = db.query(Block).filter(Block.id == block_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    comments = db.query(Comment).filter(Comment.block_id == block_id).order_by(Comment.created_at).all()
    result = []
    for c in comments:
        user = db.query(User).filter(User.id == c.user_id).first()
        result.append(CommentResponse(
            id=c.id, block_id=c.block_id, user_id=c.user_id,
            user_name=user.name or user.email if user else "Unknown",
            content=c.content, created_at=c.created_at
        ))
    return result


@router.post("", response_model=CommentResponse, status_code=201)
def create_comment(block_id: int, comment_data: CommentCreate,
                   db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    block = db.query(Block).filter(Block.id == block_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    comment = Comment(block_id=block_id, user_id=current_user.id, content=comment_data.content)
    db.add(comment)

    page = db.query(Page).filter(Page.id == block.page_id).first()
    if page and page.owner_id and page.owner_id != current_user.id:
        notif = Notification(
            user_id=page.owner_id,
            from_user_id=current_user.id,
            type="comment",
            content=f"Comentó: {comment_data.content[:80]}",
            page_id=page.id,
            block_id=block_id
        )
        db.add(notif)

    db.commit()
    db.refresh(comment)
    return CommentResponse(
        id=comment.id, block_id=comment.block_id, user_id=comment.user_id,
        user_name=current_user.name or current_user.email,
        content=comment.content, created_at=comment.created_at
    )


@router.delete("/{comment_id}", status_code=204)
def delete_comment(block_id: int, comment_id: int,
                   db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    comment = db.query(Comment).filter(Comment.id == comment_id, Comment.block_id == block_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Cannot delete another user's comment")
    db.delete(comment)
    db.commit()
