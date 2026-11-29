import pytest

from app.pipeline.script_detect import detect_language
from app.pipeline.segment import segment_pages, split_sentences


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        (
            "Pay Rs. 500 by 31.03.2026. Bring the form.",
            ["Pay Rs. 500 by 31.03.2026.", "Bring the form."],
        ),
        (
            "Ref. No. 45 applies. Dr. S. K. Rao will verify it.",
            ["Ref. No. 45 applies.", "Dr. S. K. Rao will verify it."],
        ),
        ("G.O. No. 12 is attached.", ["G.O. No. 12 is attached."]),
        ("Submit it today! Why? It is due.", ["Submit it today!", "Why?", "It is due."]),
        ("Fee is 2.5 percent, i.e. Rs.250 only.", ["Fee is 2.5 percent, i.e. Rs.250 only."]),
        ("Bring photos, etc. and sign.", ["Bring photos, etc. and sign."]),
        (
            "Documents required:\n1. Income certificate\n2. Bank passbook\n---",
            ["Documents required:", "1. Income certificate", "2. Bank passbook"],
        ),
        (
            "Applicants must submit the\ncompleted form before the\ndeadline.",
            ["Applicants must submit the completed form before the deadline."],
        ),
        ("आवेदन करें।अंतिम तिथि 31 मार्च है।", ["आवेदन करें।", "अंतिम तिथि 31 मार्च है।"]),
        ("शुल्क रु. 500 है। रसीद रखें।", ["शुल्क रु. 500 है।", "रसीद रखें।"]),
        ("ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಶುಲ್ಕ ರೂ. 500 ಆಗಿದೆ.", ["ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.", "ಶುಲ್ಕ ರೂ. 500 ಆಗಿದೆ."]),
        ('He wrote "Pay now." Then he left.', ['He wrote "Pay now."', "Then he left."]),
        ("   \n\n", []),
    ],
)
def test_sentences(text, expected):
    assert split_sentences(text) == expected


def test_ids_restart_on_each_page():
    segments = segment_pages([(1, "First one. Second one."), (3, "Third one.")])

    assert [(s.id, s.page) for s in segments] == [("p1-s1", 1), ("p1-s2", 1), ("p3-s1", 3)]


@pytest.mark.parametrize(
    ("text", "language"),
    [
        ("Submit the form before 31 March.", "en"),
        ("ಅರ್ಜಿ ಸಲ್ಲಿಸಿ", "kn"),
        ("आवेदन जमा करें", "hi"),
        ("ನಿಮ್ಮ KYC ಅನ್ನು bank branch ನಲ್ಲಿ update ಮಾಡಿ", "kn"),
        ("2026 - 31/03 ₹500", "other"),
        ("விண்ணப்பத்தைச் சமர்ப்பிக்கவும்", "other"),
    ],
)
def test_language_detection(text, language):
    assert detect_language(text) == language
