FROM node:22-alpine AS build
WORKDIR /app
COPY index.html app.js engine.js ./
COPY modules/briefcompiler.js modules/clienttwin.cjs modules/ambiguitylab.cjs modules/scopedna.cjs modules/scopeguard.cjs modules/dependency-graph.cjs modules/scopedna-view.js modules/scopeguard-view.js ./modules/
COPY verification/mvp/build-guided-static.cjs ./verification/mvp/
COPY verification/mvp/vendor/js-sha256-0.11.1.js verification/mvp/vendor/js-sha256-0.11.1-LICENSE.txt ./verification/mvp/vendor/
COPY deploy/web-ai/build.cjs deploy/web-ai/studio.css deploy/web-ai/client-retry.cjs ./deploy/web-ai/
RUN node deploy/web-ai/build.cjs public-ai
FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/public-ai ./public-ai
COPY deploy/web-ai/server.cjs ./deploy/web-ai/
USER node
CMD ["node","deploy/web-ai/server.cjs"]
