"""Local checks for the TTS sentence chunker. No network calls."""

from sarvam_client import TTS_MAX_CHARS, chunk_text_for_tts


def test_empty_text_returns_no_chunks() -> None:
    assert chunk_text_for_tts("") == []
    assert chunk_text_for_tts("   ") == []


def test_short_text_stays_in_one_chunk() -> None:
    text = "Do not sign the demat consent unless you want a trading account."
    assert chunk_text_for_tts(text) == [text]


def test_chunks_never_exceed_limit() -> None:
    sentence = "This hidden annual maintenance charge renews unless you opt out. "
    text = sentence * 40
    chunks = chunk_text_for_tts(text)
    assert chunks
    assert all(1 <= len(chunk) <= TTS_MAX_CHARS for chunk in chunks)
    assert "".join(chunks).replace(" ", "") == text.replace(" ", "")


def test_long_unbroken_span_is_hard_split() -> None:
    text = "x" * 1200
    chunks = chunk_text_for_tts(text)
    assert all(len(chunk) <= TTS_MAX_CHARS for chunk in chunks)
    assert "".join(chunks) == text


if __name__ == "__main__":
    test_empty_text_returns_no_chunks()
    test_short_text_stays_in_one_chunk()
    test_chunks_never_exceed_limit()
    test_long_unbroken_span_is_hard_split()
    print("tts chunker checks passed")
