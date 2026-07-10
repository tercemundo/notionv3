import logging
from sqlalchemy.orm import Session
from app.db.database import SessionLocal
from app.models.models import User, Workspace
from app.core.security import hash_password

logger = logging.getLogger(__name__)

DEFAULT_USERS = [
    {
        "email": "admin@notion.com",
        "password": "Admin12345",
        "name": "Admin",
        "role": "admin",
    },
    {
        "email": "editor@notion.com",
        "password": "Editor12345",
        "name": "Editor",
        "role": "editor",
    },
]


def seed_users():
    db: Session = SessionLocal()
    try:
        existing_count = db.query(User).count()
        if existing_count > 0:
            logger.info(f"Database already has {existing_count} users, skipping seed")
            return

        for user_data in DEFAULT_USERS:
            user = User(
                email=user_data["email"],
                hashed_password=hash_password(user_data["password"]),
                name=user_data["name"],
                role=user_data["role"],
            )
            db.add(user)
            db.commit()
            db.refresh(user)

            ws = Workspace(name=f"{user.name}'s Workspace", user_id=user.id)
            db.add(ws)
            db.commit()
            db.refresh(ws)

            logger.info(f"Created seed user: {user.email} (role={user.role})")

        logger.info("Seed complete: admin@notion.com (admin), editor@notion.com (editor)")
    except Exception as e:
        logger.error(f"Error seeding users: {e}")
    finally:
        db.close()
