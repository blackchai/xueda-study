import uuid
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth_context import AuthContext, require_auth
from app.database import get_db
from app.http import ApiProblem, success
from app.models import BuddyEntry as Entry, BuddyRelation, Checkin, Notification, Profile, as_utc, utc_now
from app.services.buddy_connections import commit_changes, iso
from app.services.study_calendar import local_date, study_today

router = APIRouter(prefix="/buddies/{relation_id}/space", tags=["buddy space"])


class Action(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    action: Literal["chat", "remind", "share", "meet", "plan", "accept", "reject", "cancel", "toggle"]
    body: str = Field(default="", max_length=1000)
    scheduled: AwareDatetime | None = None
    target: uuid.UUID | None = None
    enabled: bool | None = Field(default=None, strict=True)


async def peer_for(db, rid, me, write=False):
    relation = await db.scalar(select(BuddyRelation).where(
        BuddyRelation.id == rid, BuddyRelation.ended_at.is_(None),
        (BuddyRelation.user_low_id == me) | (BuddyRelation.user_high_id == me)
    ).with_for_update(read=not write))
    if not relation:
        raise ApiProblem(404, "SPACE_CLOSED", "搭子关系已结束或不存在")
    return relation.user_high_id if me == relation.user_low_id else relation.user_low_id


def view(row, me):
    mine = row.author == me
    return dict(id=str(row.id), mine=mine, kind=row.kind, body=row.body, at=iso(row.created_at),
                scheduled=iso(row.scheduled), status=row.status,
                myDone=row.author_done if mine else row.peer_done,
                peerDone=row.peer_done if mine else row.author_done)


@router.get("")
async def room(relation_id: uuid.UUID, request: Request, limit: int = Query(50, ge=1, le=500),
               auth: AuthContext = Depends(require_auth), db: AsyncSession = Depends(get_db)):
    me = auth.user.id
    peer = await peer_for(db, relation_id, me)
    today = study_today()
    base = select(Entry).where(Entry.relation_id == relation_id)
    sharing = set(await db.scalars(select(Entry.author).where(
        Entry.relation_id == relation_id, Entry.kind == "share", Entry.status == "on")))
    minutes = dict((await db.execute(select(Checkin.user_id, func.sum(Checkin.duration_minutes)).where(
        Checkin.user_id.in_([me, peer] if peer in sharing else [me]), Checkin.study_date == today
    ).group_by(Checkin.user_id))).all())
    messages = list(await db.scalars(base.where(Entry.kind.in_(["chat", "remind"]))
                                    .order_by(Entry.created_at.desc(), Entry.id).limit(limit + 1)))
    plans = await db.scalars(base.where(Entry.kind.in_(["plan", "meet"]))
                             .order_by(Entry.created_at.desc()))
    return success(request, dict(peer=await db.scalar(select(Profile.display_name).where(Profile.user_id == peer)),
        today=str(today), sharing=me in sharing, minutes=minutes.get(me, 0),
        peerMinutes=minutes.get(peer, 0) if peer in sharing else None,
        messages=[view(r, me) for r in reversed(messages[:limit])], more=len(messages) > limit,
        plans=[view(r, me) for r in plans]))


@router.post("")
async def act(relation_id: uuid.UUID, payload: Action, request: Request,
              auth: AuthContext = Depends(require_auth), db: AsyncSession = Depends(get_db)):
    me = auth.user.id
    peer = await peer_for(db, relation_id, me, True)
    now, action = utc_now(), payload.action
    base = select(Entry).where(Entry.relation_id == relation_id)
    own = base.where(Entry.author == me)
    if action == "share":
        if payload.enabled is None:
            raise ApiProblem(422, "INVALID_SHARE", "请选择分享状态")
        pref = await db.scalar(own.where(Entry.kind == "share"))
        if not pref:
            pref = Entry(relation_id=relation_id, author=me, kind="share")
            db.add(pref)
        pref.status = "on" if payload.enabled else "off"
        await commit_changes(db)
        return success(request, {})
    recent = await db.scalar(select(func.count()).select_from(Notification).where(
        Notification.actor_id == me, Notification.relation_id == relation_id,
        Notification.created_at >= now - timedelta(minutes=1)))
    if recent >= 30:
        raise ApiProblem(429, "SPACE_LIMIT", "操作频繁，请稍后再试")
    kind = "buddy_schedule"
    if action in {"chat", "remind", "meet", "plan"}:
        body = payload.body
        if action == "remind":
            last = await db.scalar(own.where(Entry.kind == action).order_by(Entry.created_at.desc()).limit(1))
            if last and local_date(last.created_at) == local_date(now):
                raise ApiProblem(429, "REMINDER_SENT", "今天已提醒过这位搭子")
            body, kind = "今天也记得学习打卡呀！", "buddy_remind"
        elif not body:
            raise ApiProblem(422, "EMPTY_BODY", "内容不能为空")
        if action == "chat":
            kind = "buddy_chat"
        scheduled = None
        if action in {"meet", "plan"}:
            scheduled = payload.scheduled
            if not scheduled or scheduled <= now or len(body) > 200:
                raise ApiProblem(422, "INVALID_TIME", "请选择未来时间，主题最多 200 字")
        item = Entry(relation_id=relation_id, author=me, kind=action, body=body, scheduled=scheduled)
        db.add(item)
    else:
        item = await db.scalar(base.where(Entry.id == payload.target, Entry.kind.in_(["meet", "plan"])))
        if not item:
            raise ApiProblem(404, "NO_PLAN", "找不到此安排")
        if action in {"accept", "reject"} and item.status == "pending" and item.author != me:
            if action == "accept" and as_utc(item.scheduled) <= now:
                raise ApiProblem(409, "EXPIRED", "安排已过期，请重新发起")
            item.status = "accepted" if action == "accept" else "rejected"
        elif action == "cancel" and (item.status == "accepted" or (item.status == "pending" and item.author == me)):
            item.status = "cancelled"
        elif action == "toggle" and item.status == "accepted":
            kind = "buddy_progress"
            if item.author == me:
                item.author_done = not item.author_done
            else:
                item.peer_done = not item.peer_done
        else:
            raise ApiProblem(409, "INVALID_ACTION", "当前状态无法操作，请刷新")
    db.add(Notification(user_id=peer, actor_id=me, relation_id=relation_id, kind=kind,
                        event_key=f"{kind}:{uuid.uuid4()}"))
    await commit_changes(db)
    return success(request, view(item, me))
