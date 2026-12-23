"""
AI WITH SANKET — Episode 5: Linear Regression Visually (~1:30)
Strictly reuses locked voice profile: assets/voice_profile/AI_WITH_SANKET_MASTER_VOICE.json
"""

VIDEO_META = {
    "title": "Linear Regression Explained",
    "output_filename": "AI_With_Sanket_Linear_Regression.mp4",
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
        "id": "s0_hook",
        "act": "HOOK",
        "pause_after_s": 0.35,
        "tts_text": "Can one single straight line predict house prices? That's Linear Regression — the foundation of Machine Learning!",
        "display_chunks": [
            "Can one *straight line* predict house prices?",
            "That's *Linear Regression!*",
        ],
    },
    {
        "id": "s1_data",
        "act": "01 • THE DATA",
        "pause_after_s": 0.35,
        "tts_text": "Start with real data: each dot is a house, plotting size in square feet against its selling price.",
        "display_chunks": [
            "Each dot = *one real house!*",
            "Size *(sq ft)* vs Price *(₹ Lakhs)*",
        ],
    },
    {
        "id": "s2_equation",
        "act": "02 • y = mx + b",
        "pause_after_s": 0.38,
        "tts_text": "Our model is just y equals m-x plus b. Slope m tilts the line — intercept b shifts it up or down!",
        "display_chunks": [
            "Equation: *y = mx + b*",
            "*m* tilts the line • *b* shifts it!",
        ],
    },
    {
        "id": "s3_residuals",
        "act": "03 • RESIDUALS",
        "pause_after_s": 0.35,
        "tts_text": "A bad line misses the dots. The vertical gap between actual and predicted price is called a residual error.",
        "display_chunks": [
            "Bad line = big *prediction gaps!*",
            "*Residual* = Actual − Predicted",
        ],
    },
    {
        "id": "s4_mse",
        "act": "04 • MSE LOSS",
        "pause_after_s": 0.38,
        "tts_text": "Square every error into a box and average them — that's Mean Squared Error! So negatives never cancel and big misses hurt more.",
        "display_chunks": [
            "Square every error → *MSE Loss!*",
            "Big misses get *penalized harder!*",
        ],
    },
    {
        "id": "s5_gd",
        "act": "05 • GRADIENT DESCENT",
        "pause_after_s": 0.40,
        "tts_text": "Now watch Gradient Descent! It rolls down the loss bowl, tweaking m and b step by step until MSE hits rock bottom!",
        "display_chunks": [
            "Watch *Gradient Descent* roll downhill!",
            "Tweaks *m & b* → *lowest MSE!*",
        ],
    },
    {
        "id": "s6_predict",
        "act": "06 • PREDICTION",
        "pause_after_s": 0.35,
        "tts_text": "Line locked! Drop in an eighteen-hundred square foot house, trace up to the line, and boom — predicted price: seventy-four lakhs!",
        "display_chunks": [
            "New house: *1,800 sq ft* → trace up!",
            "Predicted price: *₹74.4 Lakhs!*",
        ],
    },
    {
        "id": "s7_caveats",
        "act": "07 • WATCH OUT",
        "pause_after_s": 0.35,
        "tts_text": "Two classic traps! Curved data breaks a straight line — and just one extreme outlier can pull the whole line off track!",
        "display_chunks": [
            "Trap 1: *Curved data* underfits!",
            "Trap 2: *Outliers* pull the line!",
        ],
    },
    {
        "id": "s8_recap",
        "act": "QUICK RECAP",
        "pause_after_s": 0.35,
        "tts_text": "Remember: fit y equals m-x plus b, shrink Mean Squared Error with Gradient Descent, and check outliers before trusting predictions!",
        "display_chunks": [
            "Fit *y = mx + b* • Shrink *MSE*",
            "via *Gradient Descent* • Check *outliers!*",
        ],
    },
    {
        "id": "s9_outro",
        "act": "OUTRO & CTA",
        "pause_after_s": 1.65,
        "tts_text": "Master the math visually! Follow AI WITH SANKET for more AI and tech!",
        "display_chunks": [
            "Master ML *visually!*",
            "Follow *AI WITH SANKET!*",
        ],
    },
]
