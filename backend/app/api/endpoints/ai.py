import json
import os
import urllib.request
import urllib.parse
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.db.database import get_db
from app.models.models import User, Page, Block, Workspace
from app.core.security import get_current_user
from app.core.config import GEMINI_API_KEY

router = APIRouter(prefix="/workspaces/{workspace_id}/ai-ask", tags=["ai"])

STOPWORDS = {"el", "la", "los", "las", "que", "de", "del", "para", "con", "por",
             "una", "un", "en", "es", "se", "no", "su", "lo", "como", "más",
             "pero", "sus", "le", "ya", "este", "entre", "porque", "ese", "esta",
             "todo", "esta", "tambien", "era", "muy", "sin", "sobre", "tener",
             "haber", "ser", "estar", "hacer", "al", "ha", "han", "he", "has"}


def search_locally(db, workspace_id, query):
    words = [w.lower().strip() for w in query.split() if w.lower().strip() not in STOPWORDS and len(w.strip()) > 2]
    if not words:
        return {"answer": "Por favor proporciona una consulta más específica.", "sources": []}

    page_conditions = [Page.title.ilike(f"%{w}%") for w in words]
    block_conditions = [Block.content.ilike(f"%{w}%") for w in words]

    matching_pages = db.query(Page).filter(
        Page.workspace_id == workspace_id,
        or_(*page_conditions)
    ).all()

    matching_blocks = db.query(Block).join(Page).filter(
        Page.workspace_id == workspace_id,
        or_(*block_conditions)
    ).all()

    verified_pages = [p for p in matching_pages if p.verified]
    unverified_pages = [p for p in matching_pages if not p.verified]
    verified_blocks = [b for b in matching_blocks if b.page and b.page.verified]
    unverified_blocks = [b for b in matching_blocks if b.page and not b.page.verified]

    context_verified = []
    for p in verified_pages[:5]:
        context_verified.append(f"[VERIFIED] Page: {p.title} (ID: {p.id})")
    for b in verified_blocks[:10]:
        context_verified.append(f"[VERIFIED] Block: {b.content[:200]} (Page ID: {b.page_id})")

    context_unverified = []
    for p in unverified_pages[:5]:
        context_unverified.append(f"Page: {p.title} (ID: {p.id})")
    for b in unverified_blocks[:10]:
        context_unverified.append(f"Block: {b.content[:200]} (Page ID: {b.page_id})")

    answer_parts = []
    if context_verified:
        answer_parts.append("=== CONTENIDO VERIFICADO ===")
        answer_parts.extend(context_verified)
    if context_unverified:
        answer_parts.append("=== CONTENIDO NO VERIFICADO ===")
        answer_parts.extend(context_unverified)

    if not answer_parts:
        return {"answer": "No se encontraron resultados para tu consulta.", "sources": []}

    sources = list(set(
        [p.id for p in verified_pages] + [p.id for p in unverified_pages] +
        [b.page_id for b in verified_blocks if b.page_id] + [b.page_id for b in unverified_blocks if b.page_id]
    ))

    return {
        "answer": "\n".join(answer_parts),
        "sources": sources,
        "hint": "Configura GEMINI_API_KEY para obtener respuestas narrativas con IA."
    }


def ask_gemini(query, context_text):
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent"
    params = urllib.parse.urlencode({"key": GEMINI_API_KEY})
    prompt = f"""Eres un asistente de wiki corporativo. Basado en el siguiente contexto de páginas y bloques, responde la pregunta del usuario de forma clara y estructurada.

Contexto:
{context_text}

Pregunta: {query}

Proporciona una respuesta detallada y al final lista las fuentes (páginas) relevantes."""
    
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}]
    }).encode("utf-8")

    req = urllib.request.Request(f"{url}?{params}", data=payload,
                                 headers={"Content-Type": "application/json"},
                                 method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            candidates = data.get("candidates", [])
            if candidates:
                text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                return text
            return "No se pudo obtener respuesta de Gemini."
    except Exception as e:
        return f"Error al consultar Gemini: {str(e)}"


@router.get("")
def ai_ask(workspace_id: int, q: str = Query(..., description="Consulta"),
           db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ws = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")

    local_result = search_locally(db, workspace_id, q)

    if GEMINI_API_KEY:
        context_parts = []
        for s_id in local_result.get("sources", []):
            page = db.query(Page).filter(Page.id == s_id).first()
            if page:
                context_parts.append(f"Page: {page.title} - Icon: {page.icon}")
                blocks = db.query(Block).filter(Block.page_id == page.id).order_by(Block.order).limit(5).all()
                for b in blocks:
                    context_parts.append(f"  Block [{b.type}]: {b.content[:300]}")
        context_text = "\n".join(context_parts) if context_parts else "No hay contenido disponible."
        answer = ask_gemini(q, context_text)
        return {"answer": answer, "sources": local_result.get("sources", [])}

    return local_result


@router.get("/autocomplete")
def autocomplete(workspace_id: int, text: str = Query(..., min_length=2),
                 db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    last_words = text.split()[-5:]
    suggestions = set()
    for w in last_words:
        if len(w) < 3: continue
        similar = db.query(Block.content).join(Page).filter(
            Page.workspace_id == workspace_id,
            Block.content.ilike(f"%{w}%"),
            Block.type == "text"
        ).limit(10).all()
        for (content,) in similar:
            import re
            cleaned = re.sub(r'<[^>]*>', '', content)[:200]
            if cleaned and cleaned.lower() != text.lower():
                suggestions.add(cleaned)
    return {"suggestions": list(suggestions)[:5]}
