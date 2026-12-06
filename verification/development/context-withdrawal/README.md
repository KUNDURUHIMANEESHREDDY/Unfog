# Context and withdrawal development challenges

These AI-authored synthetic fixtures and browser runners reproduce the bounded development checks. They are not independent acceptance data.

In a disposable checkout, from the repository root, copy the four fixture/runner files from this directory into the checkout root. With Node, Python Playwright, installed Microsoft Edge and the local Ollama Qwen 3.5 0.8B model available, run:

    node --test tests/*.test.js
    python -u complex-browser-proof.py
    python -u new-context-proof.py

The runners start their own loopback server, use isolated browser contexts and write local screenshots and JSON reports into the checkout root. Do not commit those generated artifacts. Each test asserts actual model response, required and forbidden phrases, exact source evidence, and Markdown export equality. See docs/validation/context-withdrawal-integration.json for aggregate results and limitations.
