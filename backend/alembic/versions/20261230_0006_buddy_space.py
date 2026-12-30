"""Private buddy spaces."""
from alembic import op
import sqlalchemy as sa

revision = "20261230_0006"
down_revision = "20261113_0005"


def upgrade():
    op.create_table("buddy_entries",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("relation_id", sa.Uuid(), sa.ForeignKey("buddy_relations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("author", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("body", sa.String(1000), nullable=False),
        sa.Column("scheduled", sa.DateTime(timezone=True)),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("author_done", sa.Boolean(), nullable=False),
        sa.Column("peer_done", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_buddy_entry_stream", "buddy_entries", ["relation_id", "kind", "created_at"])
    with op.batch_alter_table("notifications") as batch:
        batch.drop_constraint("ck_notification_kind", type_="check")
        batch.create_check_constraint("ck_notification_kind", "kind IN ('buddy_request_received','buddy_request_accepted','buddy_request_rejected','buddy_relation_removed','group_join_requested','group_join_approved','group_join_rejected','group_member_removed','buddy_chat','buddy_remind','buddy_schedule','buddy_progress')")
    if op.get_bind().dialect.name == "postgresql":
        op.execute("""DO $$ BEGIN
          IF EXISTS (SELECT FROM pg_roles WHERE rolname='studymate_app')
             AND has_table_privilege('studymate_app', 'buddy_relations', 'SELECT') THEN
            GRANT SELECT, INSERT, UPDATE, DELETE ON buddy_entries TO studymate_app;
          END IF;
        END $$;""")


def downgrade():
    raise RuntimeError("Preserve private messages and plans until a retention decision is made")
