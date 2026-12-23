"""
AI WITH SANKET — Episode 2: Evaluation of AI (3D Cartoon Style, ~1:30)
Uses permanent locked voice profile: assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json
"""

VIDEO_META = {
    "title": "Evaluation of AI",
    "output_filename": "AI_With_Sanket_Evaluation_Of_AI.mp4",
    "width": 1080,
    "height": 1920,
    "fps": 30,
    "target_duration_s": 90.0,
    "channel": "AI WITH SANKET",
    "tagline": "LEARN SMARTER. BUILD BETTER. THINK AI.",
    "cta": "FOLLOW FOR MORE AI & TECH.",
}

SCENES = [
    {
        "id": "s1_hook",
        "act": "HOOK",
        "pause_after_s": 0.35,
        "tts_text": "Arjun tested his AI bot on three easy questions. It looked like a genius... until a real user asked a tricky question and it totally broke!",
        "display_chunks": [
            "Arjun tested his *AI Bot* on 3 easy demos.",
            "It looked like a *GENIUS*...",
            "until a *tricky real user* broke it!",
        ],
    },
    {
        "id": "s2_vibe_fail",
        "act": "VIBE CHECKS LIE",
        "pause_after_s": 0.35,
        "tts_text": "Why? Because vibe checks lie! Demo answers hide hallucinations, made-up facts, and sneaky edge cases. Confidence does not mean accuracy!",
        "display_chunks": [
            "Why? Because *Vibe Checks* lie!",
            "Demos hide *hallucinations* & edge cases.",
            "*Confidence ≠ Accuracy!*",
        ],
    },
    {
        "id": "s3_enter_eval",
        "act": "ENTER AI EVALS",
        "pause_after_s": 0.32,
        "tts_text": "Enter AI Evaluation — Bolt's final exam! A systematic, repeatable report card that proves whether your AI is truly ready for real users.",
        "display_chunks": [
            "Enter *AI Evaluation* — Bolt's *Final Exam!*",
            "A repeatable *report card* proving",
            "your AI is *ready for real users!*",
        ],
    },
    {
        "id": "s4_golden_set",
        "act": "STEP 1: GOLDEN DATASET",
        "pause_after_s": 0.32,
        "tts_text": "Step one: build a Golden Dataset. Forget three random prompts — collect real inputs, tricky edge cases, and verified expected answers!",
        "display_chunks": [
            "Step 1: Build a *Golden Dataset!*",
            "Collect *real inputs* & *tricky edge cases*",
            "plus verified *expected answers!*",
        ],
    },
    {
        "id": "s5_fast_checks",
        "act": "STEP 2: CODE CHECKS",
        "pause_after_s": 0.32,
        "tts_text": "Step two: fast automated checks! Verify valid JSON, response speed, token cost, and exact rules — instant pass or fail!",
        "display_chunks": [
            "Step 2: *Automated Code Checks!*",
            "Valid *JSON*, *Speed*, & *Token Cost*",
            "instant *PASS* or *FAIL!*",
        ],
    },
    {
        "id": "s6_core_metrics",
        "act": "STEP 3: QUALITY METRICS",
        "pause_after_s": 0.38,
        "tts_text": "Step three: quality metrics! Correctness checks the facts. Faithfulness checks if it stayed grounded with zero hallucinations. Relevance checks if it answered the question asked!",
        "display_chunks": [
            "Step 3: *3 Core Quality Metrics!*",
            "*Correctness* — right facts?",
            "*Faithfulness* — grounded, zero fake info?",
            "*Relevance* — answered the prompt?",
        ],
    },
    {
        "id": "s7_judge",
        "act": "STEP 4: LLM-AS-A-JUDGE",
        "pause_after_s": 0.35,
        "tts_text": "Step four: LLM-as-a-Judge! For open-ended answers, a Judge AI grades Bolt on a clear rubric — calibrated carefully with real human reviewers!",
        "display_chunks": [
            "Step 4: *LLM-as-a-Judge!*",
            "Judge AI grades on a clear *Rubric (1–5)*",
            "calibrated by *Human Reviewers!*",
        ],
    },
    {
        "id": "s8_regression",
        "act": "STEP 5: REGRESSION",
        "pause_after_s": 0.32,
        "tts_text": "Step five: Regression Testing! Change a prompt or swap a model? Re-run the full exam automatically, and only deploy when the score passes!",
        "display_chunks": [
            "Step 5: *Regression Testing!*",
            "New prompt or model swap?",
            "*Re-run the full exam* — deploy on *PASS!*",
        ],
    },
    {
        "id": "s9_outro",
        "act": "OUTRO & CTA",
        "pause_after_s": 1.85,
        "tts_text": "Don't ship on vibes — ship on evals! Build smart, test harder, and follow AI WITH SANKET for more AI and tech!",
        "display_chunks": [
            "Don't ship on *Vibes* — ship on *Evals!*",
            "Build smart. *Test harder!*",
            "Follow *AI WITH SANKET!*",
        ],
    },
]
