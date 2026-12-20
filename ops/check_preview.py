"""Run python3 ops/check_preview.py from the website root. No network or account access."""
import json
from pathlib import Path
import re
import unittest

FILES = ("index.html", "splash/index.html", "splash/community-preview.html",
         "splash/faq.html", "splash/preregister.html", "splash/features.html")


def content(path):
    text = Path(path).read_text()
    if path.endswith("index.html"):
        return json.loads(re.search(r'<script type="__bundler/template">(.*?)</script>', text, re.S)[1])
    return text


def constant(name):
    return json.JSONDecoder().raw_decode(content(FILES[-1]).split("const " + name + "=", 1)[1])[0]


class Preview(unittest.TestCase):
    def test_previews(self):
        for path in FILES:
            with self.subTest(path=path):
                source = content(path)
                invalid = re.findall(r"\$50\b|\$200\b|freeMonths|advertisingMonths|advertisingBudget|closing soon|"
                                     r"\b(?:December 16|November 13)\b|data-preview-countdown|countdown\.js|"
                                     r"(?<![-\w])(?:24|48)[ -]hours?\b|day \d+\b|"
                                     r"\b(?:three|four|[34])[- ](?:free )?months?\b|extra month|"
                                     r"everything is on except|not open yet|\bdidit\b", source, re.I)
                self.assertEqual(invalid[:6], [])
                self.assertIn("free during the community preview", source.lower())
                if path != FILES[-1]:
                    self.assertEqual(source.count('/support-chat/widget.mjs'), 1)

    def test_preview_claims(self):
        for path in FILES[:-1]:
            with self.subTest(path=path):
                text = content(path)
                invalid = re.findall(r"unverified encounter|Every V\.A\.I\. on VAIRIFY carries|"
                                     r"These percentages apply|pay again|Binding agreement recorded|zero personal information|anonymity guarantee|"
                                     r"every declaration and agreement is signed|VAIRIFY will pay|"
                                     r"ChainPass V\.A\.I\. free|coupon|off for life|Target: 2028|"
                                     r"\d+% (?:of the enrollment|of revenue|pool from)", text, re.I)
                self.assertEqual(invalid[:6], [])

    def test_mirrored_home(self):
        self.assertEqual(content(FILES[0]), content(FILES[1]))

    def test_reservation(self):
        source = content(FILES[4])
        for required in ("mode==='community_preview'", "id=\"entry\" hidden", "https://app.vairify.io/get-vai",
                         "referralCode:", "method:'POST'", "email:", "s.deliveryState", "s.reserved"):
            self.assertIn(required, source, msg=required)

    def test_showcase(self):
        features = constant("items")
        tracks = constant("narrationTracks")
        self.assertEqual([item['id'] for item in features], list(range(45)))
        self.assertEqual([item['id'] for item in features if not item["screens"]], [0, 1, 3, 39])
        self.assertEqual([item['id'] for item in features if item.get("documentUrl")], [1, 3])
        self.assertEqual([item["id"] for item in features if not item.get("sallyVideo")], [39])
        self.assertNotIn("39", tracks)
        self.assertIn("National", features[31]["screenCaptions"][0])
        self.assertIn("top 10", features[15]["body"])
        self.assertIn("email", features[35]["body"])
        for index in (29, 32, 39):
            self.assertIn("closed", features[index]["body"].lower())
        for index in (30, 31, 37, 38):
            self.assertIn("newest first", features[index]["body"].lower())
        for feature in features:
            with self.subTest(id=feature["id"]):
                if feature.get("screenType") == "app-gallery":
                    self.assertTrue(feature["screens"])
                    self.assertEqual(len(feature["screens"]), len(feature["screenCaptions"]))
                    self.assertLess(feature["previewIndex"], len(feature["screens"]))
                self.assertNotRegex(str(feature.get("screenCaptions")), r'operator overlays|live-deployment|paragraph12|Local test')


if __name__ == "__main__":
    unittest.main()
