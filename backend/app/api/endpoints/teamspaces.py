from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Teamspace, Workspace, User
from app.schemas.schemas import TeamspaceCreate, TeamspaceResponse
from app.core.security import get_current_user, require_editor_or_admin

router = APIRouter(prefix="/workspaces/{workspace_id}/teamspaces", tags=["teamspaces"])


@router.get("", response_model=list[TeamspaceResponse])
def list_teamspaces(workspace_id: int, db: Session = Depends(get_db),
                    current_user: User = Depends(get_current_user)):
    teamspaces = db.query(Teamspace).filter(Teamspace.workspace_id == workspace_id).all()
    return [TeamspaceResponse.model_validate(ts) for ts in teamspaces]


@router.post("", response_model=TeamspaceResponse, status_code=201)
def create_teamspace(workspace_id: int, ts_data: TeamspaceCreate,
                     db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    ws = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    ts = Teamspace(
        name=ts_data.name,
        icon=ts_data.icon or "👥",
        is_private=ts_data.is_private or False,
        workspace_id=workspace_id
    )
    db.add(ts)
    db.commit()
    db.refresh(ts)
    return TeamspaceResponse.model_validate(ts)


@router.patch("/{teamspace_id}", response_model=TeamspaceResponse)
def update_teamspace(workspace_id: int, teamspace_id: int, ts_data: TeamspaceCreate,
                     db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    ts = db.query(Teamspace).filter(Teamspace.id == teamspace_id, Teamspace.workspace_id == workspace_id).first()
    if not ts:
        raise HTTPException(status_code=404, detail="Teamspace not found")
    ts.name = ts_data.name
    ts.icon = ts_data.icon or ts.icon
    ts.is_private = ts_data.is_private if ts_data.is_private is not None else ts.is_private
    db.commit()
    db.refresh(ts)
    return TeamspaceResponse.model_validate(ts)


@router.delete("/{teamspace_id}", status_code=204)
def delete_teamspace(workspace_id: int, teamspace_id: int,
                     db: Session = Depends(get_db), current_user: User = Depends(require_editor_or_admin)):
    ts = db.query(Teamspace).filter(Teamspace.id == teamspace_id, Teamspace.workspace_id == workspace_id).first()
    if not ts:
        raise HTTPException(status_code=404, detail="Teamspace not found")
    db.delete(ts)
    db.commit()
