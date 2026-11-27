# Overlay only the Buzzvil RelayState and OAuth2 security patches on the matching
# upstream release. Keep all other upstream code, dependencies and security fixes.
FROM ghcr.io/goauthentik/server:2026.8.7@sha256:1675a017c46ba7f4f15333aeafeeb64538c581673bcbcd36af872cdf7de4e7f7

ARG SOURCE_REVISION
LABEL org.opencontainers.image.source="https://github.com/Buzzvil/authentik" \
      org.opencontainers.image.version="2026.8.7-cors-relaystate" \
      org.opencontainers.image.revision="${SOURCE_REVISION}"

COPY --chown=authentik:authentik authentik/providers/saml/processors/authn_request_parser.py /authentik/providers/saml/processors/authn_request_parser.py
COPY --chown=authentik:authentik authentik/providers/saml/views/sso.py /authentik/providers/saml/views/sso.py
COPY --chown=authentik:authentik authentik/providers/oauth2/utils.py /authentik/providers/oauth2/utils.py
COPY --chown=authentik:authentik authentik/providers/oauth2/token/device_code.py /authentik/providers/oauth2/token/device_code.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/token.py /authentik/providers/oauth2/views/token.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/device_backchannel.py /authentik/providers/oauth2/views/device_backchannel.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/userinfo.py /authentik/providers/oauth2/views/userinfo.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/provider.py /authentik/providers/oauth2/views/provider.py
