FROM node:22-alpine
WORKDIR /app
COPY engine.js ./
COPY modules/briefcompiler.js modules/document-intent.cjs modules/dialogue-decisions.cjs modules/contradiction-matcher.cjs modules/qwen-clause-llama-candidate.cjs ./modules/
COPY deploy/inference/gateway.cjs ./deploy/inference/
USER node
CMD ["node","deploy/inference/gateway.cjs"]
