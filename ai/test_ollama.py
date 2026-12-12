import unittest

from app.ollama_agent import from_ollama


class UsageTest(unittest.TestCase):
    def test_token_counts_reach_the_backend_budget(self):
        reply = {"message": {"content": "xong"}, "prompt_eval_count": 120, "eval_count": 30}
        self.assertEqual(from_ollama(reply)["usage"], {"input_tokens": 120, "output_tokens": 30})


if __name__ == "__main__":
    unittest.main()
