#!/bin/sh
set -eu

# Generates /usr/share/nginx/html/config.js and templates CSP origins in
# /etc/nginx/conf.d/default.conf from public Kubernetes env vars.
# Accepts API_ENDPOINT (from connect-backend-config) or legacy API_BASE_URL.
# Never pass secrets into these variables — they are exposed to browsers.

API_BASE_URL="${API_ENDPOINT:-${API_BASE_URL:-https://api-test.muuga.casa}}"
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

extract_origin() {
  # Strip path/query/fragment from https://host[:port]/...
  printf '%s' "$1" | sed -E 's|^(https://[^/]+).*$|\1|'
}

validate_https_url "$API_BASE_URL" "API_ENDPOINT"
validate_https_url "$ATHENA_ENDPOINT" "ATHENA_ENDPOINT"
validate_https_url "$MAP_STYLE_DARK_URL" "MAP_STYLE_DARK_URL"
validate_https_url "$MAP_STYLE_LIGHT_URL" "MAP_STYLE_LIGHT_URL"

API_BASE_URL="${API_BASE_URL%/}"
ATHENA_ENDPOINT="${ATHENA_ENDPOINT%/}"
API_ORIGIN="$(extract_origin "$API_BASE_URL")"
API_WS_ORIGIN="$(printf '%s' "$API_ORIGIN" | sed 's|^https://|wss://|')"
ATHENA_ORIGIN="$(extract_origin "$ATHENA_ENDPOINT")"
ATHENA_WS_ORIGIN="$(printf '%s' "$ATHENA_ORIGIN" | sed 's|^https://|wss://|')"
MAP_DARK_ORIGIN="$(extract_origin "$MAP_STYLE_DARK_URL")"
MAP_LIGHT_ORIGIN="$(extract_origin "$MAP_STYLE_LIGHT_URL")"

if [ "$MAP_DARK_ORIGIN" = "$MAP_LIGHT_ORIGIN" ]; then
  MAP_ORIGINS="$MAP_DARK_ORIGIN"
else
  MAP_ORIGINS="$MAP_DARK_ORIGIN $MAP_LIGHT_ORIGIN"
fi

if [ "$ATHENA_ORIGIN" = "$API_ORIGIN" ]; then
  CONNECT_API_ORIGINS="$API_ORIGIN $API_WS_ORIGIN"
else
  CONNECT_API_ORIGINS="$API_ORIGIN $API_WS_ORIGIN $ATHENA_ORIGIN $ATHENA_WS_ORIGIN"
fi

# Write runtime config loaded by index.html (<script src="/config.js">)
cat > /usr/share/nginx/html/config.js <<EOF
window.__CONNECT_CONFIG__ = {
  apiBaseUrl: "${API_BASE_URL}",
  athenaEndpoint: "${ATHENA_ENDPOINT}",
  mapStyleDarkUrl: "${MAP_STYLE_DARK_URL}",
  mapStyleLightUrl: "${MAP_STYLE_LIGHT_URL}"
};
EOF

# Substitute CSP origin placeholders in nginx config
NGINX_CONF="/etc/nginx/conf.d/default.conf"
if [ -f "$NGINX_CONF" ]; then
  TMP_CONF="/tmp/nginx-default.conf.$$"
  sed \
    -e "s|__API_ORIGIN__|${API_ORIGIN}|g" \
    -e "s|__CONNECT_API_ORIGINS__|${CONNECT_API_ORIGINS}|g" \
    -e "s|__MAP_ORIGINS__|${MAP_ORIGINS}|g" \
    "$NGINX_CONF" > "$TMP_CONF"
  cat "$TMP_CONF" > "$NGINX_CONF"
  rm -f "$TMP_CONF"
fi
