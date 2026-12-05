# Deployment

- Public URL: https://unfog-briefready.onrender.com
- Render static site; deployed commit e44d9ba6d1c4f03ecf96631c60362acc36e94fcb, 5 December 2026.
- Build command: node verification/mvp/build-static-demo.cjs public-demo
- Publish directory: public-demo
- Automatic deployment: off.
- Public edition: rule-based only. Local Qwen inference is not publicly hosted.

[Public verification](public-verification.json) records nine successful checks in a fresh Edge context, four matching assets after newline normalization, five internal paths returning 404, no page errors and a successful CSP blocking probe. This is not a comprehensive security audit or a second-machine test. [Screenshot](public-demo-screenshot.png) captures the synthetic example.

Use the [MVP instructions](../../verification/mvp/README.md). Publish only the four-file build, never the repository root, local server or private research material. Keep the known-good release until a new candidate is verified.
