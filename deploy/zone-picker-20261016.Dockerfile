FROM scr-app-rollback:zone-picker-20261016
USER root
COPY --chown=node:node public/app.js /app/public/app.js
COPY --chown=node:node public/styles.css /app/public/styles.css
COPY --chown=node:node public/index.html /app/public/index.html
USER node
RUN node --check /app/public/app.js
