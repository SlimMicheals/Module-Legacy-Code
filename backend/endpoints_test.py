import unittest
from unittest.mock import patch

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from endpoints import send_bloom


class TestSendBloom(unittest.TestCase):
    def setUp(self):
        self.app = Flask("Dummy")
        self.app.config["JWT_SECRET_KEY"] = "test-secret-at-least-32-bytes-long"
        JWTManager(self.app)
        self.app.add_url_rule("/bloom", methods=["POST"], view_func=send_bloom)
        with self.app.app_context():
            access_token = create_access_token(identity="test-user")
        self.headers = {"Authorization": f"Bearer {access_token}"}

    @patch("endpoints.get_current_user")
    @patch("endpoints.blooms.add_bloom")
    def test_bloom_with_280_characters_is_accepted(
        self, add_bloom, get_current_user
    ):
        user = get_current_user.return_value

        response = self.app.test_client().post(
            "/bloom", json={"content": "a" * 280}, headers=self.headers
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"success": True})
        add_bloom.assert_called_once_with(sender=user, content="a" * 280)

    @patch("endpoints.blooms.add_bloom")
    def test_bloom_with_281_characters_is_rejected(self, add_bloom):
        response = self.app.test_client().post(
            "/bloom", json={"content": "a" * 281}, headers=self.headers
        )

        self.assertEqual(response.status_code, 400)
        add_bloom.assert_not_called()

    def test_rejected_bloom_response_mentions_280_character_limit(self):
        response = self.app.test_client().post(
            "/bloom", json={"content": "a" * 281}, headers=self.headers
        )

        self.assertFalse(response.json["success"])
        self.assertIn("280", response.json["message"])


if __name__ == "__main__":
    unittest.main()
