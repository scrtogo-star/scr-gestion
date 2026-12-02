FROM scr-app-rollback:badges-20261015
USER root
COPY --chown=node:node server.js /app/server.js
COPY --chown=node:node scripts/generate_personnel_badge_pdf.py /app/scripts/generate_personnel_badge_pdf.py
COPY --chown=node:node public/assets/icons/reports/phone.svg /app/public/assets/icons/reports/phone.svg
USER node
RUN node --check /app/server.js && python3 -c "from reportlab.graphics.svgpath import SvgPath"
