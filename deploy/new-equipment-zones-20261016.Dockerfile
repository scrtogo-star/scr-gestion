FROM scr-app-rollback:new-equipment-zones-20261016
USER root
COPY --chown=node:node public/scr-code/app.js /app/public/scr-code/app.js
COPY --chown=node:node public/scr-code/styles.css /app/public/scr-code/styles.css
COPY --chown=node:node public/scr-code/index.html /app/public/scr-code/index.html
USER node
RUN node --check /app/public/scr-code/app.js
