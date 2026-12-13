import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app import main
from app.ollama_agent import from_ollama


class UsageTest(unittest.TestCase):
    def test_token_counts_reach_the_backend_budget(self):
        reply = {"message": {"content": "xong"}, "prompt_eval_count": 120, "eval_count": 30}
        self.assertEqual(from_ollama(reply)["usage"], {"input_tokens": 120, "output_tokens": 30})


class FallbackTest(unittest.TestCase):
    def test_agent_step_falls_back_to_ollama_when_claude_fails(self):
        body = main.AgentStepIn(system="sys", messages=[{"role": "user", "content": "hi"}], tools=[])
        expected = {"content": [{"type": "text", "text": "ok"}], "stop_reason": "end_turn", "usage": {"input_tokens": 5, "output_tokens": 2}}
        env = {"OLLAMA_URL": "", "ANTHROPIC_API_KEY": "sk-test", "OLLAMA_FALLBACK_URL": "http://localhost:11434", "OLLAMA_MODEL": "qwen3:8b"}
        with patch.dict(os.environ, env, clear=False), \
             patch.object(main, "Anthropic", side_effect=RuntimeError("claude down")), \
             patch.object(main.ollama_agent, "step", return_value=expected) as mock_step:
            res = main.agent_step(body)
        self.assertEqual(res, expected)
        mock_step.assert_called_once_with("http://localhost:11434", "qwen3:8b", "sys", body.messages, [])

    def test_agent_step_uses_ollama_directly_when_ollama_url_set(self):
        body = main.AgentStepIn(system="sys", messages=[{"role": "user", "content": "hi"}], tools=[])
        expected = {"content": [{"type": "text", "text": "local"}], "stop_reason": "end_turn", "usage": {"input_tokens": 1, "output_tokens": 1}}
        env = {"OLLAMA_URL": "http://localhost:11434", "OLLAMA_MODEL": "qwen3:8b"}
        with patch.dict(os.environ, env, clear=False), \
             patch.object(main, "Anthropic") as mock_claude, \
             patch.object(main.ollama_agent, "step", return_value=expected) as mock_step:
            res = main.agent_step(body)
        self.assertEqual(res, expected)
        mock_claude.assert_not_called()
        mock_step.assert_called_once()

    def test_classify_intent_uses_ollama_and_falls_back_on_claude_error(self):
        body = main.IntentIn(prompt="Chỉ đọc email sáng nay")
        raw_json = '{"declared_intent": "doc_email", "allowed_effects": ["read"]}'

        with patch.dict(os.environ, {"OLLAMA_URL": "http://localhost:11434", "OLLAMA_MODEL": "qwen3:8b"}, clear=False), \
             patch.object(main.ollama_agent, "classify_intent", return_value=raw_json) as mock_ci:
            res = main.classify_intent(body)
        self.assertEqual(res, {"declaredIntent": "doc_email", "allowedEffects": ["read"]})
        mock_ci.assert_called_once()

        env_fb = {"OLLAMA_URL": "", "ANTHROPIC_API_KEY": "sk-test", "OLLAMA_FALLBACK_URL": "http://localhost:11434", "OLLAMA_MODEL": "qwen3:8b"}
        with patch.dict(os.environ, env_fb, clear=False), \
             patch.object(main, "Anthropic", side_effect=RuntimeError("claude down")), \
             patch.object(main.ollama_agent, "classify_intent", return_value=raw_json) as mock_fb:
            res2 = main.classify_intent(body)
        self.assertEqual(res2, {"declaredIntent": "doc_email", "allowedEffects": ["read"]})
        mock_fb.assert_called_once()

    def test_classify_intent_raises_503_when_no_provider_configured(self):
        body = main.IntentIn(prompt="Đọc email")
        env = {"OLLAMA_URL": "", "ANTHROPIC_API_KEY": "", "OLLAMA_FALLBACK_URL": ""}
        with patch.dict(os.environ, env, clear=False):
            with self.assertRaises(HTTPException) as ctx:
                main.classify_intent(body)
        self.assertEqual(ctx.exception.status_code, 503)

    def test_health_reports_active_llm_and_ner_runtime(self):
        with patch.dict(os.environ, {"OLLAMA_URL": "http://localhost:11434", "OLLAMA_MODEL": "qwen3:8b", "NER_MODEL_DIR": ""}, clear=False):
            h = main.health()
        self.assertEqual(h, {"ok": True, "llm": {"provider": "ollama", "model": "qwen3:8b"}, "ner": {"model": "flowops-vn/seal-pii (GLiNER)"}})

        with patch.dict(os.environ, {"OLLAMA_URL": "", "ANTHROPIC_API_KEY": "sk-test", "OLLAMA_FALLBACK_URL": "http://localhost:11434", "OLLAMA_MODEL": "qwen3:8b"}, clear=False):
            h2 = main.health()
        self.assertEqual(h2["ok"], True)
        self.assertEqual(h2["llm"]["provider"], "anthropic")
        self.assertEqual(h2["llm"]["fallback"], "qwen3:8b")


if __name__ == "__main__":
    unittest.main()
