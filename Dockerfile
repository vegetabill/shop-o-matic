FROM ruby:3.2.5-slim AS rails-build

RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends \
      build-essential \
      libpq-dev \
      git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY api/Gemfile api/Gemfile.lock ./
RUN bundle config set --local deployment true && \
    bundle config set --local without 'development test' && \
    bundle install --jobs 4 --retry 3

COPY api/ ./

RUN bundle exec bootsnap precompile --gemfile app/ lib/

FROM ruby:3.2.5-slim AS runtime

RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends \
      libpq5 \
      curl \
    && rm -rf /var/lib/apt/lists/* && \
    groupadd --gid 1001 app && \
    useradd --uid 1001 --gid app --no-create-home app

WORKDIR /app

# Rails app + gems from the build stage
COPY --from=rails-build /app /app
COPY --from=rails-build /usr/local/bundle /usr/local/bundle

RUN rm -f /app/public/index.html

RUN bundle config set --local deployment true && \
    bundle config set --local without 'development test' && \
    chown -R app:app /app

USER app

# Commit the image was built from; reported by /health and the landing page.
# bin/push-api-image passes it. Declared late so changing it doesn't bust the
# cached layers above.
ARG GIT_COMMIT=unknown
LABEL org.opencontainers.image.revision=$GIT_COMMIT
ENV GIT_COMMIT=$GIT_COMMIT

ENV RAILS_ENV=production \
    RAILS_LOG_TO_STDOUT=true \
    RAILS_SERVE_STATIC_FILES=true \
    PORT=8080

EXPOSE 8080

ENTRYPOINT ["/app/bin/docker-entrypoint"]
CMD ["bundle", "exec", "puma", "-C", "config/puma.rb"]
