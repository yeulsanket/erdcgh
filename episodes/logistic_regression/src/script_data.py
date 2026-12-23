"""
AI WITH SANKET — Episode 6: Logistic Regression Explained Visually (~1:25)
Strictly reuses locked voice profile: assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json
"""

VIDEO_META = {
    "title": "Logistic Regression Explained",
    "output_filename": "AI_With_Sanket_Logistic_Regression.mp4",
    "width": 1080,
    "height": 1920,
    "fps": 30,
    "target_duration_s": 88.0,
    "channel": "AI WITH SANKET",
    "tagline": "LEARN SMARTER. BUILD BETTER. THINK AI.",
    "cta": "FOLLOW FOR MORE AI & TECH.",
}

SCENES = [
    {
        "id": "s0_hook",
        "act": "HOOK",
        "pause_after_s": 0.35,
        "tts_text": "Why is Logistic Regression actually used for classification — not regression? Let's animate the math!",
        "display_chunks": [
            "Why does *Logistic Regression* do *Classification?*",
            "Let's animate the *math!*",
        ],
    },
    {
        "id": "s1_why_fail",
        "act": "01 • WHY LINEAR FAILS",
        "pause_after_s": 0.35,
        "tts_text": "Suppose we classify emails: zero is safe, one is spam. A straight line shoots past one and below zero — invalid probabilities!",
        "display_chunks": [
            "0 = *Safe* • 1 = *Spam*",
            "Straight line breaks *0–1 probability!*",
        ],
    },
    {
        "id": "s2_sigmoid",
        "act": "02 • SIGMOID CURVE",
        "pause_after_s": 0.38,
        "tts_text": "Enter the Sigmoid function! It bends that straight line into a smooth S-curve, squashing any number strictly between zero and one.",
        "display_chunks": [
            "Enter the *Sigmoid* S-curve!",
            "Squashes any number into *0 → 1!*",
        ],
    },
    {
        "id": "s3_threshold",
        "act": "03 • THRESHOLD 0.5",
        "pause_after_s": 0.38,
        "tts_text": "Now pick a threshold — usually zero point five. Above fifty percent? Spam! Below fifty percent? Safe email!",
        "display_chunks": [
            "Threshold = *0.5 (50%)*",
            "Above → *SPAM* • Below → *SAFE!*",
        ],
    },
    {
        "id": "s4_tuning",
        "act": "04 • TUNING THRESHOLD",
        "pause_after_s": 0.35,
        "tts_text": "Smart tip: you can tune it! Raise the bar to zero point eight for fewer false alarms — lower it to catch more fraud.",
        "display_chunks": [
            "Tune the bar! *0.8* = fewer false alarms.",
            "*0.3* = catches *more fraud!*",
        ],
    },
    {
        "id": "s5_logloss",
        "act": "05 • LOG-LOSS",
        "pause_after_s": 0.38,
        "tts_text": "Instead of M-S-E, we train with Log-Loss. If the model is ninety-nine percent confident and wrong, the penalty explodes!",
        "display_chunks": [
            "Trained with *Log-Loss* (Cross-Entropy)",
            "Confident & wrong → *HUGE penalty!*",
        ],
    },
    {
        "id": "s6_odds",
        "act": "06 • WHY REGRESSION?",
        "pause_after_s": 0.35,
        "tts_text": "Why the name regression? Because inside the sigmoid sits a linear equation — predicting log-odds as a straight line!",
        "display_chunks": [
            "Inside Sigmoid sits *z = wx + b*",
            "It fits a line to *log-odds!*",
        ],
    },
    {
        "id": "s7_uses",
        "act": "07 • REAL WORLD",
        "pause_after_s": 0.35,
        "tts_text": "It powers spam filters, fraud alerts, loan approvals, and churn checks — just remember, it only draws linear boundaries!",
        "display_chunks": [
            "*Spam*, *Fraud*, *Loans* & *Churn*!",
            "Limit: draws *linear boundaries* only.",
        ],
    },
    {
        "id": "s8_recap",
        "act": "QUICK RECAP",
        "pause_after_s": 0.35,
        "tts_text": "Recap: compute z equals w-x plus b, squash with Sigmoid, minimize Log-Loss, and pick the threshold that fits your problem!",
        "display_chunks": [
            "*z = wx + b* → *Sigmoid* → *Log-Loss*",
            "Pick the *threshold* for your goal!",
        ],
    },
    {
        "id": "s9_outro",
        "act": "OUTRO & CTA",
        "pause_after_s": 1.65,
        "tts_text": "Master ML visually! Follow AI WITH SANKET for more AI and tech!",
        "display_chunks": [
            "Master ML *visually!*",
            "Follow *AI WITH SANKET!*",
        ],
    },
]
