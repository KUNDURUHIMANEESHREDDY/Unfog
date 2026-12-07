FROM node:22-alpine AS build
WORKDIR /app
COPY index.html app.js engine.js ./
COPY modules/briefcompiler.js modules/clienttwin.cjs modules/ambiguitylab.cjs modules/scopedna.cjs modules/scopeguard.cjs modules/dependency-graph.cjs modules/scopedna-view.js modules/scopeguard-view.js ./modules/
COPY verification/mvp/build-static-demo.cjs verification/mvp/build-guided-static.cjs ./verification/mvp/
COPY verification/mvp/vendor/js-sha256-0.11.1.js verification/mvp/vendor/js-sha256-0.11.1-LICENSE.txt ./verification/mvp/vendor/
RUN UNFOG_PUBLIC_GUIDED=1 node verification/mvp/build-static-demo.cjs public-demo
FROM caddy:2-alpine
COPY --from=build /app/public-demo /app/public-demo
COPY Caddyfile /etc/caddy/Caddyfile
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
