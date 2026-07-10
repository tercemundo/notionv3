from fastapi import APIRouter
from app.api.endpoints import auth, pages, blocks, teamspaces, ai, admin, public, comments, notifications, versions, linkpreview, twofactor

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(twofactor.router)
api_router.include_router(pages.router)
api_router.include_router(blocks.router)
api_router.include_router(teamspaces.router)
api_router.include_router(ai.router)
api_router.include_router(admin.router)
api_router.include_router(public.router)
api_router.include_router(comments.router)
api_router.include_router(notifications.router)
api_router.include_router(versions.router)
api_router.include_router(linkpreview.router)
