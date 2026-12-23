"""
AI WITH SANKET — Natural Indian English Story Script & Scene Timeline
Topic: What is LangGraph? (Character Animation Story, Exact ~1:30 Target)
Characters: Arjun (Developer), Bolt (Floating AI Agent)
"""

VIDEO_META = {
    "title": "What is LangGraph?",
    "output_filename": "AI_With_Sanket_What_Is_LangGraph.mp4",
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
        "tts_text": "Arjun built an AI agent to book his Goa trip. His budget was ten thousand rupees... and the agent blew forty-five thousand!",
        "display_chunks": [
            "Arjun built an *AI Agent*",
            "to book his *Goa trip!*",
            "Budget: *₹10,000*... spent *₹45,000!*",
        ],
    },
    {
        "id": "s2_problem",
        "act": "THE PROBLEM",
        "pause_after_s": 0.35,
        "tts_text": "It wasn't the AI's fault — it was the Linear Chain! A normal chain only goes straight: Prompt, LLM, Action. No U-turn, no memory, no double-check!",
        "display_chunks": [
            "Not the AI's fault — *Linear Chain!*",
            "One-way: *Prompt → LLM → Action*.",
            "*No U-turn*, *no memory*, *no check!*",
        ],
    },
    {
        "id": "s3_langgraph_intro",
        "act": "ENTER LANGGRAPH",
        "pause_after_s": 0.35,
        "tts_text": "That's where LangGraph comes in! An open-source framework by LangChain that runs AI agents like a smart, connected graph.",
        "display_chunks": [
            "That's where *LangGraph* comes in!",
            "*Open-source* framework by *LangChain*",
            "running agents as a smart *Graph!*",
        ],
    },
    {
        "id": "s4_state",
        "act": "CONCEPT 1: STATE",
        "pause_after_s": 0.32,
        "tts_text": "First superpower: State! Think of a shared whiteboard storing budget, plan, and errors. Every step reads and updates it. Zero amnesia!",
        "display_chunks": [
            "First superpower: *State!*",
            "Shared whiteboard for budget & plan.",
            "Every step updates it. *Zero amnesia!*",
        ],
    },
    {
        "id": "s5_nodes",
        "act": "CONCEPT 2: NODES",
        "pause_after_s": 0.32,
        "tts_text": "Second superpower: Nodes! Each node is a specialist worker — Research, Budget Check, and Booking. One clear job, one clean function!",
        "display_chunks": [
            "Second superpower: *Nodes!*",
            "*Research*, *Budget Check*, & *Booking*.",
            "One clear job, one clean *function!*",
        ],
    },
    {
        "id": "s6_loops",
        "act": "CONDITIONAL EDGES & LOOPS",
        "pause_after_s": 0.40,
        "tts_text": "Now the real magic: Conditional Edges and Loops! First, Bolt found an eighteen-thousand-rupee hotel. Budget Check said: too expensive! Instead of crashing, the graph looped back... and found a nine-thousand-four-hundred deal!",
        "display_chunks": [
            "The magic: *Conditional Edges* & *Loops!*",
            "First hotel: *₹18,000* — *too pricey!*",
            "Instead of crashing, it *LOOPED BACK!*",
            "Found a *₹9,400* deal instead!",
        ],
    },
    {
        "id": "s7_human_loop",
        "act": "HUMAN-IN-THE-LOOP",
        "pause_after_s": 0.35,
        "tts_text": "Third superpower: Checkpointing and Human-in-the-Loop! Before any payment, the graph pauses safely... and books only after Arjun taps Approve!",
        "display_chunks": [
            "Third power: *Checkpointing!*",
            "Graph *PAUSES* before payment —",
            "books only when Arjun taps *APPROVE!*",
        ],
    },
    {
        "id": "s8_recap",
        "act": "KEY TAKEAWAY",
        "pause_after_s": 0.32,
        "tts_text": "Remember this: LangChain gives you models and tools. LangGraph gives you the brain — state, loops, branching, and human control!",
        "display_chunks": [
            "*LangChain* = Models & Tools.",
            "*LangGraph* = The Brain!",
            "*State*, *Loops* & *Human Control!*",
        ],
    },
    {
        "id": "s9_outro",
        "act": "OUTRO & CTA",
        "pause_after_s": 1.35,
        "tts_text": "Use a chain for simple chatbots, and LangGraph for smart AI agents! Follow AI WITH SANKET for more AI and tech!",
        "display_chunks": [
            "Chatbot → *Chain*. Agent → *LangGraph!*",
            "Follow *AI WITH SANKET*",
            "for more *AI & Tech!*",
        ],
    },
]
