FROM scr-app-rollback:crm-20261015
USER root
COPY --chown=node:node server.js /app/server.js
COPY --chown=node:node public/ /app/public/
COPY --chown=node:node scripts/ /app/scripts/
USER node
RUN node --check /app/server.js && node --check /app/public/app.js && node --check /app/public/crm.js && node --check /app/public/portail-client/app.js
