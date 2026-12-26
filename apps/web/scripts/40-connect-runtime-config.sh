#!/bin/sh
set -eu

# Generates /usr/share/nginx/html/config.js from public Kubernetes env vars.
# Accepts API_ENDPOINT (from connect-backend-config) or legacy API_BASE_URL.
# Never modifies /etc/nginx/conf.d/default.conf so readOnlyRootFilesystem works
# cleanly with only /usr/share/nginx/html mounted writable.
# Never pass secrets into these variables — they are exposed to browsers.

API_BASE_URL="${API_ENDPOINT:-${API_BASE_URL:-https://api.example.com}}"
ATHENA_ENDPOINT="${ATHENA_ENDPOINT:-$API_BASE_URL}"
MAP_STYLE_DARK_URL="${MAP_STYLE_DARK_URL:-https://tiles.openfreemap.org/styles/dark}"
MAP_STYLE_LIGHT_URL="${MAP_STYLE_LIGHT_URL:-https://tiles.openfreemap.org/styles/positron}"

validate_https_url() {
  case "$1" in
    https://*) ;;
    *)
      echo "ERROR: $2 must start with https://" >&2
      exit 1
      ;;
  esac
  NL=$(printf '\n_')
  NL=${NL%_}
  case "$1" in
    *[\"\'\\\;\<\>\`\$\ ]*|*"$NL"*)
      echo "ERROR: $2 contains disallowed characters" >&2
      exit 1
      ;;
  esac
}

validate_https_url "$API_BASE_URL" "API_ENDPOINT"
validate_https_url "$ATHENA_ENDPOINT" "ATHENA_ENDPOINT"
validate_https_url "$MAP_STYLE_DARK_URL" "MAP_STYLE_DARK_URL"
validate_https_url "$MAP_STYLE_LIGHT_URL" "MAP_STYLE_LIGHT_URL"

API_BASE_URL="${API_BASE_URL%/}"
ATHENA_ENDPOINT="${ATHENA_ENDPOINT%/}"

cat > /usr/share/nginx/html/config.js <<EOF
window.__CONNECT_CONFIG__ = {
  apiBaseUrl: "${API_BASE_URL}",
  athenaEndpoint: "${ATHENA_ENDPOINT}",
  mapStyleDarkUrl: "${MAP_STYLE_DARK_URL}",
  mapStyleLightUrl: "${MAP_STYLE_LIGHT_URL}"
};
EOF
