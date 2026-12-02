FROM scr-app-rollback:height-training-20261022
USER root
COPY --chown=node:node public/app.js /app/public/app.js
COPY --chown=node:node public/index.html /app/public/index.html
COPY --chown=node:node public/training-height.js public/training-height-data.js public/training-height.css /app/public/
COPY --chown=node:node public/assets/training/hauteur/terminal.webp /app/public/assets/training/hauteur/terminal.webp
USER node
RUN node --check /app/public/app.js && node --check /app/public/training-height.js && node --check /app/public/training-height-data.js
