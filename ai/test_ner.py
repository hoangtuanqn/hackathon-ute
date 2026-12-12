"""Run from the repo root: node scripts/py.mjs -m unittest discover -s ai"""

import unittest

from app import ner


class FakeModel:
    """Finds every "Lan" and reports it as a person, plus an amount that must be dropped."""

    def predict_entities(self, text, labels, threshold):
        at = [i for i in range(len(text)) if text.startswith("Lan", i)]
        return [{"start": i, "end": i + 3, "label": "person"} for i in at] + [{"start": 0, "end": 1, "label": "money amount"}]


class WindowsTest(unittest.TestCase):
    def test_long_text_is_covered_to_the_end(self):
        text = " ".join(f"w{i}" for i in range(500))
        parts = list(ner.windows(text))
        self.assertGreater(len(parts), 1)
        self.assertTrue(all(len(part.split()) <= ner.WINDOW for _, part in parts))
        self.assertTrue(all(text[at : at + len(part)] == part for at, part in parts))
        self.assertEqual(set(text.split()), {word for _, part in parts for word in part.split()})


class SealTagTest(unittest.TestCase):
    def test_offsets_point_into_the_whole_text_and_other_labels_are_dropped(self):
        text = "chữ " * 300 + "gửi Lan"
        self.assertEqual(ner.tag_seal(text, FakeModel()), [(len(text) - 3, len(text), "NAME")])


    def test_a_tax_code_from_the_model_is_kept(self):
        class Model:
            def predict_entities(self, text, labels, threshold):
                return [{"start": 4, "end": 14, "label": "tax code"}]

        self.assertEqual(ner.tag_seal("số: 0109876543", Model()), [(4, 14, "TAX_CODE")])


    def test_only_medical_organizations_are_kept(self):
        text = "khám ở Bệnh viện Chợ Rẫy, làm ở Công ty ABC"

        class Model:
            def predict_entities(self, part, labels, threshold):
                return [{"start": part.index(name), "end": part.index(name) + len(name), "label": "organization"} for name in ("Bệnh viện Chợ Rẫy", "Công ty ABC")]

        self.assertEqual([(text[s:e], k) for s, e, k in ner.tag_seal(text, Model())], [("Bệnh viện Chợ Rẫy", "MEDICAL_FACILITY")])


class RulesTest(unittest.TestCase):
    def test_order_codes_are_found_and_medical_or_product_terms_are_not(self):
        text = "đơn SPX0493827161, DH-99812, #240118XYZ; HbA1c LDL-C iPhone15 500mg 2.700.000"
        self.assertEqual([text[s:e] for s, e, _ in ner.order_codes(text)], ["SPX0493827161", "DH-99812", "#240118XYZ"])

    def test_address_pieces_separated_by_commas_become_one(self):
        text = "ở ấp 3, xã Phước Kiển và Quận 5"
        span = lambda part: (text.index(part), text.index(part) + len(part), "ADDRESS")
        found = [span("ấp 3"), span("xã Phước Kiển"), span("Quận 5")]
        self.assertEqual(ner.join_addresses(text, found), [span("ấp 3, xã Phước Kiển"), span("Quận 5")])


if __name__ == "__main__":
    unittest.main()
