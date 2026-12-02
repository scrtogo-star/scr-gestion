FROM scr-app-rollback:active-client-sites-20261022
USER root
COPY --chown=node:node public/app.js /app/public/app.js
COPY --chown=node:node public/index.html /app/public/index.html
USER node
RUN node --check /app/public/app.js
