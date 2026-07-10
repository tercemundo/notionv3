import requests
from bs4 import BeautifulSoup
from fastapi import APIRouter, HTTPException, Query
from app.core.security import get_current_user
from fastapi import Depends
from app.models.models import User

router = APIRouter(prefix="/link-preview", tags=["link-preview"])


@router.get("")
def link_preview(url: str = Query(...), current_user: User = Depends(get_current_user)):
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (compatible; NotionClone/1.0)"
        }
        resp = requests.get(url, headers=headers, timeout=10)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")

        og_title = ""
        og_desc = ""
        og_image = ""
        og_url = url

        for meta in soup.find_all("meta"):
            prop = meta.get("property", "")
            name = meta.get("name", "")
            content = meta.get("content", "")
            if prop == "og:title" or name == "twitter:title":
                og_title = content or og_title
            elif prop == "og:description" or name == "description" or name == "twitter:description":
                og_desc = content or og_desc
            elif prop == "og:image" or name == "twitter:image":
                og_image = content or og_image
            elif prop == "og:url":
                og_url = content or og_url

        if not og_title:
            title_tag = soup.find("title")
            if title_tag:
                og_title = title_tag.string or ""

        return {
            "url": og_url,
            "title": og_title or url,
            "description": og_desc or "",
            "image": og_image or ""
        }
    except requests.RequestException as e:
        raise HTTPException(status_code=400, detail=f"Could not fetch URL: {str(e)}")
