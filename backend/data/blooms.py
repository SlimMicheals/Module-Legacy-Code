import datetime

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from data.connection import db_cursor
from data.users import User


@dataclass
class Bloom:
    id: int
    sender: str
    content: str
    sent_timestamp: datetime.datetime
    rebloom_of: Optional[int] = None
    original_sender: Optional[str] = None
    rebloom_count: int = 0


BLOOM_COLUMNS = """
    blooms.id,
    sender.username,
    blooms.content,
    blooms.send_timestamp,
    blooms.rebloom_of,
    original_sender.username,
    (
        SELECT COUNT(*)
        FROM blooms AS reblooms
        WHERE reblooms.rebloom_of = COALESCE(blooms.rebloom_of, blooms.id)
    ) AS rebloom_count
"""

BLOOM_JOINS = """
    INNER JOIN users AS sender ON sender.id = blooms.sender_id
    LEFT JOIN blooms AS original_bloom ON original_bloom.id = blooms.rebloom_of
    LEFT JOIN users AS original_sender ON original_sender.id = original_bloom.sender_id
"""


def bloom_from_row(row) -> Bloom:
    (
        bloom_id,
        sender_username,
        content,
        timestamp,
        rebloom_of,
        original_sender,
        rebloom_count,
    ) = row
    return Bloom(
        id=bloom_id,
        sender=sender_username,
        content=content,
        sent_timestamp=timestamp,
        rebloom_of=rebloom_of,
        original_sender=original_sender,
        rebloom_count=rebloom_count,
    )


def add_bloom(*, sender: User, content: str) -> Bloom:
    now = datetime.datetime.now(tz=datetime.UTC)
    bloom_id = int(now.timestamp() * 1000000)
    with db_cursor() as cur:
        cur.execute(
            "INSERT INTO blooms (id, sender_id, content, send_timestamp) VALUES (%(bloom_id)s, %(sender_id)s, %(content)s, %(timestamp)s)",
            dict(
                bloom_id=bloom_id,
                sender_id=sender.id,
                content=content,
                timestamp=datetime.datetime.now(datetime.UTC),
            ),
        )
        add_hashtags(cur, content, bloom_id)
    return get_bloom(bloom_id)


def add_rebloom(*, sender: User, bloom_id: int) -> Optional[Bloom]:
    original_bloom = get_bloom(bloom_id)
    if original_bloom is None:
        return None
    if original_bloom.rebloom_of is not None:
        raise ValueError("Cannot rebloom a bloom that is already a rebloom")

    now = datetime.datetime.now(tz=datetime.UTC)
    rebloom_id = int(now.timestamp() * 1000000)
    with db_cursor() as cur:
        cur.execute(
            "INSERT INTO blooms (id, sender_id, content, send_timestamp, rebloom_of) VALUES (%(bloom_id)s, %(sender_id)s, %(content)s, %(timestamp)s, %(rebloom_of)s)",
            dict(
                bloom_id=rebloom_id,
                sender_id=sender.id,
                content=original_bloom.content,
                timestamp=now,
                rebloom_of=original_bloom.id,
            ),
        )
        add_hashtags(cur, original_bloom.content, rebloom_id)

    return get_bloom(rebloom_id)


def add_hashtags(cur, content: str, bloom_id: int) -> None:
    hashtags = [word[1:] for word in content.split(" ") if word.startswith("#")]
    for hashtag in hashtags:
        cur.execute(
            "INSERT INTO hashtags (hashtag, bloom_id) VALUES (%(hashtag)s, %(bloom_id)s)",
            dict(hashtag=hashtag, bloom_id=bloom_id),
        )


def get_blooms_for_user(
    username: str, *, before: Optional[int] = None, limit: Optional[int] = None
) -> List[Bloom]:
    with db_cursor() as cur:
        kwargs = {
            "sender_username": username,
        }
        if before is not None:
            before_clause = "AND send_timestamp < %(before_limit)s"
            kwargs["before_limit"] = before
        else:
            before_clause = ""

        limit_clause = make_limit_clause(limit, kwargs)

        cur.execute(
            f"""SELECT
              {BLOOM_COLUMNS}
            FROM
              blooms {BLOOM_JOINS}
            WHERE
              sender.username = %(sender_username)s
              {before_clause}
            ORDER BY send_timestamp DESC
            {limit_clause}
            """,
            kwargs,
        )
        rows = cur.fetchall()
        return [bloom_from_row(row) for row in rows]


def get_bloom(bloom_id: int) -> Optional[Bloom]:
    with db_cursor() as cur:
        cur.execute(
            f"SELECT {BLOOM_COLUMNS} FROM blooms {BLOOM_JOINS} WHERE blooms.id = %s",
            (bloom_id,),
        )
        row = cur.fetchone()
        if row is None:
            return None
        return bloom_from_row(row)


def get_blooms_with_hashtag(
    hashtag_without_leading_hash: str, *, limit: int = None
) -> List[Bloom]:
    kwargs = {
        "hashtag_without_leading_hash": hashtag_without_leading_hash,
    }
    limit_clause = make_limit_clause(limit, kwargs)
    with db_cursor() as cur:
        cur.execute(
            f"""SELECT
              {BLOOM_COLUMNS}
            FROM
              blooms INNER JOIN hashtags ON blooms.id = hashtags.bloom_id {BLOOM_JOINS}
            WHERE
              hashtag = %(hashtag_without_leading_hash)s
            ORDER BY send_timestamp DESC
            {limit_clause}
            """,
            kwargs,
        )
        rows = cur.fetchall()
        return [bloom_from_row(row) for row in rows]


def make_limit_clause(limit: Optional[int], kwargs: Dict[Any, Any]) -> str:
    if limit is not None:
        limit_clause = "LIMIT %(limit)s"
        kwargs["limit"] = limit
    else:
        limit_clause = ""
    return limit_clause
