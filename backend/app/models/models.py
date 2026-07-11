from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    name = Column(String)
    first_name = Column(String, nullable=True)
    last_name = Column(String, nullable=True)
    sector = Column(String, nullable=True)
    role = Column(String, default="editor")
    created_at = Column(DateTime, default=func.now())
    totp_secret = Column(String, nullable=True)
    totp_enabled = Column(Boolean, default=False)
    avatar_url = Column(String, nullable=True)
    preferences = Column(Text, nullable=True)

    workspaces = relationship("Workspace", back_populates="user", cascade="all, delete-orphan")
    pages_owned = relationship("Page", back_populates="owner", foreign_keys="Page.owner_id")


class Workspace(Base):
    __tablename__ = "workspaces"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    created_at = Column(DateTime, default=func.now())

    user = relationship("User", back_populates="workspaces")
    pages = relationship("Page", back_populates="workspace", cascade="all, delete-orphan")
    teamspaces = relationship("Teamspace", back_populates="workspace", cascade="all, delete-orphan")


class Teamspace(Base):
    __tablename__ = "teamspaces"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    icon = Column(String, default="👥")
    is_private = Column(Boolean, default=False)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"))
    created_at = Column(DateTime, default=func.now())

    workspace = relationship("Workspace", back_populates="teamspaces")
    pages = relationship("Page", back_populates="teamspace")


class Page(Base):
    __tablename__ = "pages"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, default="Sin título")
    icon = Column(String, default="📄")
    cover = Column(String, nullable=True)
    is_favorite = Column(Boolean, default=False)
    is_archived = Column(Boolean, default=False)
    small_text = Column(Boolean, default=False)
    full_width = Column(Boolean, default=False)
    is_wiki = Column(Boolean, default=False)
    verified = Column(Boolean, default=False)
    verified_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    verification_expires_at = Column(DateTime, nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    teamspace_id = Column(Integer, ForeignKey("teamspaces.id"), nullable=True)
    public_id = Column(String, unique=True, nullable=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"))
    parent_id = Column(Integer, ForeignKey("pages.id", ondelete="CASCADE"), nullable=True)
    properties = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace", back_populates="pages")
    parent = relationship("Page", remote_side="Page.id", backref="children")
    owner = relationship("User", back_populates="pages_owned", foreign_keys=[owner_id])
    verified_by = relationship("User", foreign_keys=[verified_by_id])
    teamspace = relationship("Teamspace", back_populates="pages")
    blocks = relationship("Block", back_populates="page", cascade="all, delete-orphan", order_by="Block.order")


class Block(Base):
    __tablename__ = "blocks"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String, nullable=False)
    content = Column(Text, default="")
    checked = Column(Boolean, default=False)
    order = Column(Integer, nullable=False)
    meta = Column(Text, nullable=True)
    page_id = Column(Integer, ForeignKey("pages.id", ondelete="CASCADE"))
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    page = relationship("Page", back_populates="blocks")
    comments = relationship("Comment", back_populates="block", cascade="all, delete-orphan")


class Comment(Base):
    __tablename__ = "comments"
    id = Column(Integer, primary_key=True, index=True)
    block_id = Column(Integer, ForeignKey("blocks.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=func.now())

    block = relationship("Block", back_populates="comments")
    user = relationship("User")


class PageVersion(Base):
    __tablename__ = "page_versions"
    id = Column(Integer, primary_key=True, index=True)
    page_id = Column(Integer, ForeignKey("pages.id", ondelete="CASCADE"), nullable=False)
    title = Column(String, default="Sin título")
    blocks_json = Column(Text, nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=func.now())

    page = relationship("Page")
    created_by = relationship("User")


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    from_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type = Column(String, nullable=False)
    content = Column(Text, default="")
    page_id = Column(Integer, ForeignKey("pages.id", ondelete="CASCADE"), nullable=True)
    block_id = Column(Integer, ForeignKey("blocks.id", ondelete="CASCADE"), nullable=True)
    read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())


class TrustedDevice(Base):
    __tablename__ = "trusted_devices"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=func.now())
