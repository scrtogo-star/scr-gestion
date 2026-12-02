FROM scr-app-rollback:qr-labels-20261021
USER root
COPY --chown=node:node server.js /app/server.js
COPY --chown=node:node scripts/generate_qr_labels_ol125.py /app/scripts/generate_qr_labels_ol125.py
COPY --chown=node:node public/scr-code/app.js /app/public/scr-code/app.js
COPY --chown=node:node public/scr-code/styles.css /app/public/scr-code/styles.css
COPY --chown=node:node public/scr-code/index.html /app/public/scr-code/index.html
USER node
RUN node --check /app/server.js && node --check /app/public/scr-code/app.js
