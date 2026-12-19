from django.test import SimpleTestCase, override_settings


class AppRedirectTests(SimpleTestCase):
    @override_settings(
        PLAY_STORE_URL='https://play.google.com/store/apps/details?id=com.newsmartagent.assunnah_27'
    )
    def test_get_app_redirects_to_configured_play_store_url(self):
        response = self.client.get('/get-app/')

        self.assertEqual(response.status_code, 302)
        self.assertEqual(
            response['Location'],
            'https://play.google.com/store/apps/details?id=com.newsmartagent.assunnah_27',
        )
