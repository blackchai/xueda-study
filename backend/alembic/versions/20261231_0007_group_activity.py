"""Member-only discussions, tasks and study sessions."""
import sqlalchemy as sa
from alembic import op

revision = "20261231_0007"
down_revision = "20261230_0006"


def upgrade():
    op.create_table("group_posts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("group_id", sa.Uuid(), nullable=False),
        sa.Column("author", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(12), nullable=False),
        sa.Column("body", sa.String(1000), nullable=False),
        sa.Column("checkin_id", sa.Uuid()), sa.Column("day", sa.Date()),
        sa.Column("starts", sa.DateTime(timezone=True)), sa.Column("minutes", sa.Integer()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["group_id", "author"], ["group_members.group_id", "group_members.user_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["group_id", "checkin_id"], ["group_checkin_shares.group_id", "group_checkin_shares.checkin_id"], ondelete="CASCADE"),
        sa.UniqueConstraint("group_id", "id", name="uq_group_post_id"))
    op.create_index("ix_group_post_stream", "group_posts", ["group_id", "kind", "created_at"])
    op.create_index("ix_group_post_reviews", "group_posts", ["group_id", "checkin_id"])
    op.create_table("group_participations",
        sa.Column("group_id", sa.Uuid(), primary_key=True),
        sa.Column("post_id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), primary_key=True),
        sa.Column("status", sa.String(12), nullable=False),
        sa.ForeignKeyConstraint(["group_id", "user_id"], ["group_members.group_id", "group_members.user_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["group_id", "post_id"], ["group_posts.group_id", "group_posts.id"], ondelete="CASCADE"))
    with op.batch_alter_table("notifications") as batch:
        batch.drop_constraint("ck_notification_kind", type_="check")
        batch.create_check_constraint("ck_notification_kind", "kind IN ('buddy_request_received','buddy_request_accepted','buddy_request_rejected','buddy_relation_removed','group_join_requested','group_join_approved','group_join_rejected','group_member_removed','buddy_chat','buddy_remind','buddy_schedule','buddy_progress','group_remind','group_task','group_session')")
    if op.get_bind().dialect.name == "postgresql":
        op.execute("""DO $$ BEGIN
          IF EXISTS (SELECT FROM pg_roles WHERE rolname='studymate_app')
             AND has_table_privilege('studymate_app', 'buddy_relations', 'SELECT') THEN
            GRANT SELECT, INSERT, UPDATE, DELETE ON group_posts, group_participations TO studymate_app;
          END IF;
        END $$;""")


def downgrade():
    raise RuntimeError("Preserve group conversations and study history")
