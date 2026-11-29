# The git commit this server was built from. Docker images get it from the
# GIT_COMMIT build arg (see bin/push-api-image); a local checkout falls back to
# asking git. Shown by /health and the landing page.
APP_VERSION = (
  ENV["GIT_COMMIT"].presence ||
  `git rev-parse --short=10 HEAD 2>/dev/null`.strip.presence ||
  "unknown"
).freeze
