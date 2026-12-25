"""Loads backend/.env (Twilio and Anthropic keys). Import this before reading os.environ.

Values already set in the environment win over .env, so the tests can blank out real keys.
"""
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")
