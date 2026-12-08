FROM python:3.14-slim

WORKDIR /app

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev

COPY AoM/ ./AoM/
COPY config/ ./config/
COPY tools/ ./tools/

CMD ["uv", "run", "python", "AoM/main.py"]
