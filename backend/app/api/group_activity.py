"""Group-only conversations, feedback, assignments and study sessions."""
import uuid
from collections import defaultdict
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth_context import AuthContext, require_auth
from app.database import get_db
from app.http import ApiProblem, success
from app.models import (Checkin, GroupCheckinShare, GroupMember, GroupParticipation as Participation,
                        GroupPost as Post, Notification, Profile, as_utc, utc_now)
from app.services.buddy_connections import commit_changes, iso
from app.services.groups import get_group, require_member
from app.services.study_calendar import study_today

router = APIRouter(prefix="/groups/{group_id}/activity", tags=["group activity"])
Kind = Literal["chat", "task", "session", "review"]


class Publish(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    kind: Kind
    body: str = Field(min_length=1, max_length=1000)
    checkinId: uuid.UUID | None = None
    day: date | None = None
    starts: AwareDatetime | None = None
    minutes: int | None = Field(None, ge=5, le=480, strict=True)


def reminder_prefix(group_id):
    return f"group_remind:{group_id}:{study_today()}:"


async def shared_today(db, group_id):
    return set(await db.scalars(select(GroupCheckinShare.user_id).join(
        Checkin, Checkin.id == GroupCheckinShare.checkin_id).where(
        GroupCheckinShare.group_id == group_id, Checkin.study_date == study_today())))


async def check_share(db, group_id, checkin_id):
    if not checkin_id or not await db.get(GroupCheckinShare, (group_id, checkin_id)):
        raise ApiProblem(404, "SHARE_GONE", "该打卡未在本组分享或已撤回")


@router.get("")
async def activity(group_id: uuid.UUID, request: Request, kind: Kind, checkinId: uuid.UUID | None = None,
                   page: int = Query(1, ge=1, le=10000), auth: AuthContext = Depends(require_auth),
                   db: AsyncSession = Depends(get_db)):
    me = auth.user.id
    group = await get_group(db, group_id)
    await require_member(db, group, me)
    if kind == "review":
        await check_share(db, group_id, checkinId)
    query = select(Post, Profile.display_name).join(Profile, Profile.user_id == Post.author).where(
        Post.group_id == group_id, Post.kind == kind)
    if kind == "review":
        query = query.where(Post.checkin_id == checkinId)
    if kind == "task":
        query = query.order_by((Post.day < study_today()).asc(), Post.day.asc())
    if kind == "session":
        query = query.order_by((Post.starts < utc_now() - timedelta(hours=8)).asc(), Post.starts.asc())
    size = 40 if kind == "chat" else 12
    rows = (await db.execute(query.order_by(Post.created_at.desc(), Post.id).offset((page-1)*size).limit(size+1))).all()
    people = defaultdict(list)
    if kind in ("task", "session") and rows:
        results = await db.execute(select(Participation, Profile.display_name).join(
            Profile, Profile.user_id == Participation.user_id).where(
            Participation.group_id == group_id, Participation.post_id.in_([p.id for p, _ in rows[:size]])))
        for state, name in results:
            people[state.post_id].append(dict(name=name, mine=state.user_id == me, status=state.status))
    items = [dict(id=str(p.id), name=name, mine=p.author == me, body=p.body, at=iso(p.created_at),
                  day=p.day, starts=iso(p.starts), minutes=p.minutes, people=people[p.id])
             for p, name in rows[:size]]
    return success(request, dict(items=items, more=len(rows) > size, now=iso(utc_now()), today=study_today()))


@router.post("", status_code=201)
async def publish(group_id: uuid.UUID, request: Request, payload: Publish, auth: AuthContext = Depends(require_auth),
                  db: AsyncSession = Depends(get_db)):
    group = await get_group(db, group_id, write=True)
    me, kind = auth.user.id, payload.kind
    await require_member(db, group, me, owner=kind == "task")
    now = utc_now()
    post = Post(id=uuid.uuid4(), group_id=group_id, author=me, kind=kind, body=payload.body)
    if kind == "review":
        await check_share(db, group_id, payload.checkinId)
        post.checkin_id = payload.checkinId
    if kind == "task":
        if not payload.day or not study_today() <= payload.day <= study_today() + timedelta(days=365):
            raise ApiProblem(422, "INVALID_DAY", "请选择今天起一年内的任务日期")
        post.day = payload.day
    if kind == "session":
        if not payload.minutes or not payload.starts or not now < payload.starts <= now + timedelta(days=365):
            raise ApiProblem(422, "INVALID_SESSION", "请填写未来一年内的开始时间和自习时长")
        post.starts, post.minutes = payload.starts, payload.minutes
    count = await db.scalar(select(func.count()).select_from(Post).where(
        Post.author == me, Post.group_id == group_id, Post.kind == kind, Post.created_at > now - timedelta(minutes=1)))
    if count >= (3 if kind in ("task", "session") else 30):
        raise ApiProblem(429, "POST_LIMIT", "发布过于频繁，请稍后再试")
    db.add(post)
    await db.flush()
    if kind == "session":
        db.add(Participation(group_id=group_id, post_id=post.id, user_id=me, status="joined"))
    if kind in ("task", "session"):
        for recipient in await db.scalars(select(GroupMember.user_id).where(
                GroupMember.group_id == group_id, GroupMember.user_id != me)):
            db.add(Notification(user_id=recipient, actor_id=me, group_id=group_id, kind=f"group_{kind}",
                                event_key=f"group_{kind}:{post.id}:{recipient}"))
    await commit_changes(db)
    return success(request, {"id": str(post.id)})


@router.post("/remind/{user_id}")
async def remind(group_id: uuid.UUID, user_id: uuid.UUID, request: Request, auth: AuthContext = Depends(require_auth),
                 db: AsyncSession = Depends(get_db)):
    group = await get_group(db, group_id, write=True)
    await require_member(db, group, auth.user.id)
    await require_member(db, group, user_id)
    if user_id == auth.user.id or user_id in await shared_today(db, group_id):
        raise ApiProblem(409, "NOT_ELIGIBLE", "只能提醒今天还未在本组分享打卡的其他成员")
    key = reminder_prefix(group_id) + str(user_id)
    if await db.scalar(select(Notification.id).where(Notification.event_key == key)):
        raise ApiProblem(409, "ALREADY_REMINDED", "本组今天已提醒过这位成员")
    db.add(Notification(user_id=user_id, actor_id=auth.user.id, kind="group_remind", group_id=group_id, event_key=key))
    await commit_changes(db)
    return success(request, {"sent": True})


@router.post("/{post_id}/{action}")
async def respond(group_id: uuid.UUID, post_id: uuid.UUID, action: Literal["done", "undo", "join", "withdraw", "arrive", "remove"],
                  request: Request, auth: AuthContext = Depends(require_auth), db: AsyncSession = Depends(get_db)):
    group = await get_group(db, group_id, write=True)
    me = auth.user.id
    await require_member(db, group, me)
    post = await db.scalar(select(Post).where(Post.id == post_id, Post.group_id == group_id))
    if not post:
        raise ApiProblem(404, "POST_GONE", "内容已撤回或不存在")
    if action == "remove":
        if me not in (post.author, group.owner_id):
            raise ApiProblem(403, "NOT_AUTHOR", "只有发布人或组长可以撤回")
        await db.delete(post)
    else:
        state = await db.get(Participation, (group_id, post_id, me))
        if post.kind == "task" and action in ("done", "undo"):
            status = "done" if action == "done" else None
        elif post.kind == "session" and action in ("join", "withdraw", "arrive"):
            start = as_utc(post.starts)
            now = utc_now()
            if now >= start + timedelta(minutes=post.minutes) or (action == "arrive" and now < start):
                raise ApiProblem(409, "SESSION_TIME", "请在自习进行期间签到，结束后不能更改报名")
            if action == "join" and state:
                raise ApiProblem(409, "JOINED", "你已参加本场自习")
            status = {"join": "joined", "withdraw": None, "arrive": "present"}[action]
        else:
            raise ApiProblem(422, "INVALID_ACTION", "此操作不适用于所选内容")
        if status is None:
            if state:
                await db.delete(state)
        elif state:
            state.status = status
        else:
            db.add(Participation(group_id=group_id, post_id=post_id, user_id=me, status=status))
    await commit_changes(db)
    return success(request, {"updated": True})
