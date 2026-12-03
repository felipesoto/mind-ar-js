# Browsers (chromium, firefox, webkit) + their system dependencies
FROM mcr.microsoft.com/playwright:v1.65.2-noble

WORKDIR /e2e
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY run.mjs serve.mjs ./

# the repository is mounted at /repo (see docker-compose.yml)
ENV REPO_ROOT=/repo
# virtual display, for the browsers that need to run headed (see run.mjs)
ENV XVFB_DISPLAY=:99
CMD ["sh", "-c", "Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp >/dev/null 2>&1 & exec node run.mjs"]
