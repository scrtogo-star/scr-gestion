FROM scr-app-rollback:stock-description-20261016
USER root
COPY --chown=node:node server.js /app/server.js
COPY --chown=node:node public/app.js /app/public/app.js
COPY --chown=node:node public/index.html /app/public/index.html
USER node
RUN node --check /app/server.js && node --check /app/public/app.js
