from django.test import TestCase
from rest_framework.test import APIClient

from .models import AppVersionConfig


class AppVersionViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        AppVersionConfig.objects.update_or_create(
            platform='android',
            defaults={
                'latest_version': '1.2.0',
                'latest_version_code': 12,
                'minimum_supported_version_code': 10,
                'store_url': 'https://play.google.com/store/apps/details?id=com.newsmartagent.assunnah_27',
            },
        )

    def test_old_client_gets_optional_update(self):
        response = self.client.get('/api/app-version/?version_code=10')

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['update_available'])
        self.assertFalse(response.data['update_required'])

    def test_below_minimum_gets_required_update(self):
        response = self.client.get('/api/app-version/?version_code=9')

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['update_available'])
        self.assertTrue(response.data['update_required'])

    def test_current_client_is_up_to_date(self):
        response = self.client.get('/api/app-version/?version_code=12')

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['update_available'])
        self.assertFalse(response.data['update_required'])
