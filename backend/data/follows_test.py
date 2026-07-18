import unittest
from unittest.mock import MagicMock, patch

from data.follows import unfollow


class TestUnfollow(unittest.TestCase):
    @patch("data.follows.db_cursor")
    def test_unfollow_deletes_relationship(self, db_cursor):
        cursor = MagicMock()
        db_cursor.return_value.__enter__.return_value = cursor
        follower = MagicMock(id=1)
        followee = MagicMock(id=2)

        unfollow(follower, followee)

        cursor.execute.assert_called_once_with(
            "DELETE FROM follows WHERE follower = %(follower_id)s AND followee = %(followee_id)s",
            {"follower_id": 1, "followee_id": 2},
        )


if __name__ == "__main__":
    unittest.main()
