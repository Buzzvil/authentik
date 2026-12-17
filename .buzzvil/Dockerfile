# syntax=docker/dockerfile:1

# Tag must track the root package.json `packageManager` version. ${BUILDPLATFORM}
# keeps the builder arch aligned on cross-arch builds while producing arch-independent
# frontend bundles for /web/dist/.
FROM --platform=${BUILDPLATFORM} ghcr.io/pnpm/pnpm:11.20.0@sha256:d77573aba1649491010d3d252214be47197c0706417793cf393ac47cc324f315 AS pnpm

FROM --platform=${BUILDPLATFORM} docker.io/library/node:26.13.1-trixie-slim@sha256:e6bedef217677b276c591795e169840edd9096dbf13f29df8ef8d1856b8820bc AS node-builder

ENV GIT_BUILD_HASH=""
ENV NODE_ENV=production

WORKDIR /work

COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN if [ -f /opt/pnpm/dist/pnpm.mjs ]; then \
        printf '%s\n' '#!/bin/sh' 'exec node /opt/pnpm/dist/pnpm.mjs "$@"' > /usr/local/bin/pnpm && \
        chmod +x /usr/local/bin/pnpm; \
    fi
ENV PATH="/usr/local/bin:/opt/pnpm:${PATH}"

RUN --mount=type=bind,target=/work/package.json,src=./package.json \
    --mount=type=bind,target=/work/web/package.json,src=./web/package.json \
    --mount=type=bind,target=/work/web/pnpm-lock.yaml,src=./web/pnpm-lock.yaml \
    --mount=type=bind,target=/work/scripts/node/,src=./scripts/node/ \
    --mount=type=bind,target=/work/packages/logger-js/,src=./packages/logger-js/ \
    node ./scripts/node/lint-runtime.ts ./web

WORKDIR /work/web

COPY ./packages /work/packages
COPY ./web/packages /work/web/packages

RUN --mount=type=bind,target=/work/.npmrc,src=./.npmrc \
    --mount=type=bind,target=/work/web/package.json,src=./web/package.json \
    --mount=type=bind,target=/work/web/pnpm-lock.yaml,src=./web/pnpm-lock.yaml \
    --mount=type=bind,target=/work/web/pnpm-workspace.yaml,src=./web/pnpm-workspace.yaml \
    --mount=type=bind,target=/work/web/packages/sfe/package.json,src=./web/packages/sfe/package.json \
    --mount=type=bind,target=/work/web/scripts,src=./web/scripts \
    --mount=type=cache,id=pnpm-ak,sharing=shared,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

COPY ./package.json /work
COPY ./web /work/web/
COPY ./website /work/website/

RUN pnpm run build && \
    pnpm run build:sfe

# Overlay only the Buzzvil RelayState, OAuth2 security, and WebAuthn user-activation
# patches on the matching upstream release. Keep all other upstream code, dependencies
# and security fixes.
FROM ghcr.io/goauthentik/server:2026.8.7@sha256:1675a017c46ba7f4f15333aeafeeb64538c581673bcbcd36af872cdf7de4e7f7

ARG SOURCE_REVISION
LABEL org.opencontainers.image.source="https://github.com/Buzzvil/authentik" \
      org.opencontainers.image.version="2026.8.7-cors-relaystate" \
      org.opencontainers.image.revision="${SOURCE_REVISION}"

USER root
RUN rm -rf /web/dist
COPY --from=node-builder --chown=authentik:authentik /work/web/dist/ /web/dist/
USER 1000

COPY --chown=authentik:authentik authentik/providers/saml/processors/authn_request_parser.py /authentik/providers/saml/processors/authn_request_parser.py
COPY --chown=authentik:authentik authentik/providers/saml/views/sso.py /authentik/providers/saml/views/sso.py
COPY --chown=authentik:authentik authentik/providers/oauth2/utils.py /authentik/providers/oauth2/utils.py
COPY --chown=authentik:authentik authentik/providers/oauth2/token/device_code.py /authentik/providers/oauth2/token/device_code.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/token.py /authentik/providers/oauth2/views/token.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/device_backchannel.py /authentik/providers/oauth2/views/device_backchannel.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/userinfo.py /authentik/providers/oauth2/views/userinfo.py
COPY --chown=authentik:authentik authentik/providers/oauth2/views/provider.py /authentik/providers/oauth2/views/provider.py
