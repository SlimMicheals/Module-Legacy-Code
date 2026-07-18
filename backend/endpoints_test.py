import unittest
from unittest.mock import patch

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from endpoints import do_unfollow


class TestDoUnfollow(unittest.TestCase):
    def setUp(self):
        self.app = Flask("Dummy")
        self.app.config["JWT_SECRET_KEY"] = "test-secret-at-least-32-bytes-long"
        JWTManager(self.app)
        self.app.add_url_rule(
            "/unfollow/<username>", methods=["POST"], view_func=do_unfollow
        )
        with self.app.app_context():
            access_token = create_access_token(identity="test-user")
        self.headers = {"Authorization": f"Bearer {access_token}"}

    @patch("endpoints.get_current_user")
    @patch("endpoints.get_user")
    @patch("endpoints.unfollow")
    def test_unfollow_user(self, unfollow, get_user, get_current_user):
        current_user = get_current_user.return_value
        unfollow_user = get_user.return_value

        response = self.app.test_client().post(
            "/unfollow/other-user", headers=self.headers
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"success": True})
        get_user.assert_called_once_with("other-user")
        unfollow.assert_called_once_with(current_user, unfollow_user)

    @patch("endpoints.get_user", return_value=None)
    @patch("endpoints.unfollow")
    def test_unfollow_unknown_user_returns_404(self, unfollow, get_user):
        response = self.app.test_client().post(
            "/unfollow/unknown-user", headers=self.headers
        )

        self.assertEqual(response.status_code, 404)
        get_user.assert_called_once_with("unknown-user")
        unfollow.assert_not_called()


if __name__ == "__main__":
    unittest.main()
