# Buzzvil Authentik 2026.8.7

This overlay preserves three Buzzvil customizations on top of upstream `2026.8.7`:

- AWS WorkSpaces IdP-initiated SAML passes the request's `RelayState` through to
  the response. An absent or empty value falls back to the provider default.
- OAuth2 token, userinfo and discovery endpoints honour each redirect URI's
  matching mode when checking the CORS Origin. Regex entries use `re.fullmatch`;
  malformed expressions are skipped. Strict matching and OPTIONS behaviour are
  unchanged. A regex requiring a callback path does not match a bare Origin;
  configure an optional path or a separate allowed origin where necessary.
- WebAuthn validation stage (`AuthenticatorValidateStageWebAuthn`) backports
  upstream [PR #28497](https://github.com/goauthentik/authentik/pull/28497): when
  `navigator.userActivation.isActive` is `false` (such as after an OIDC redirect),
  it renders an explicit **Authenticate** button instead of auto-invoking
  `navigator.credentials.get()` on page load. This avoids browser-extension
  interception races (e.g. 1Password passkeys falling back to a native QR dialog)
  and iOS WebKit stalls.

The production base image is from upstream `version/2026.8.7`, commit
`37f6d5ecba4c29ad63bb60b1f0fe742560dcb050`. The production Dockerfile pins the
official multi-platform image index, rebuilds `/web/dist/` from the matching
`2026.8.7` web source (preserving upstream 2026.8.7 web security fixes) using a
native `node-builder` stage, and replaces eight patched Python files.
The overlay includes the existing SAML and CORS patches and the OAuth2 device
flow hardening from [Buzzvil PR #48](https://github.com/Buzzvil/authentik/pull/48).
The device flow checks confidential client authentication during issuance and
exchange and validates requested scopes against provider configuration.

Official 2026.8.7 fixes include
[GHSA-hp5v-fgcf-jhrh](https://github.com/goauthentik/authentik/security/advisories/GHSA-hp5v-fgcf-jhrh)
and [GHSA-jw8g-8f5p-9pwm](https://github.com/goauthentik/authentik/security/advisories/GHSA-jw8g-8f5p-9pwm).
The overlay retains the upstream forwarding and policy execution code and the
existing eMudhra trust-store checks.

## Build and publish

The `build-patched-ghcr` workflow in `.github/workflows/build-patched-ecr.yaml`
builds both `linux/amd64` and `linux/arm64`. Dispatch it from the intended source
commit's branch with `image_tag=2026.8.7-cors-relaystate`. The OCI revision label
records the source commit. A tag-triggered run also attempts to create a GitHub
Release; dispatch builds only the image.

After validation, copy the complete GHCR index to:

```text
591756927972.dkr.ecr.ap-northeast-1.amazonaws.com/ghcr.io/buzzvil/authentik:2026.8.7-cors-relaystate
```

The `ghcr.io` ECR pull-through cache rule was removed. Use the external-image
mirror workflow or `docker buildx imagetools create` with the source pinned by
digest. Verify the destination index digest and both platform manifest digests.

## Regression tests

Build `.buzzvil/Dockerfile` as `local/authentik:test`, then build
`.buzzvil/Dockerfile.test` as `local/authentik:regression`. The latter
adds test dependencies only; it must not be published as the production image.

Run the regression image on an isolated container network with PostgreSQL 17.11,
passing `AUTHENTIK_POSTGRESQL__HOST`, `AUTHENTIK_POSTGRESQL__NAME`,
`AUTHENTIK_POSTGRESQL__USER`, `AUTHENTIK_POSTGRESQL__PASSWORD` and a synthetic
`AUTHENTIK_SECRET_KEY`. Its default command runs both complete OAuth2 and SAML
provider test directories. Set `PYTEST_ADDOPTS` to
`--junitxml=/tmp/unittest.xml -o cache_dir=/tmp/pytest-cache` for writable reports.

The `2026.8.5 -> 2026.8.7` upstream diff adds no Django migration files.
Database settings, data volumes and credentials are unchanged by this overlay.
Authentication smoke tests and the rollback image digest remain part of the
deployment runbook in `buzz-k8s-resources`.

The image workflow runs `verify-web` (ESLint, Prettier, `tsc`, `lit-analyse`,
and Chromium Vitest browser tests for `AuthenticatorValidateStageWebAuthn`),
verifies the built `/web/dist/` bundle and runtime UID `1000`, checks OS/certifi
trust stores, and runs the complete OAuth2/SAML test directories before its
publishing job. Pushing the `fix/webauthn-user-activation-2026-8-7` branch runs
verification without publishing. PostgreSQL runs on a disposable Docker network
with synthetic credentials and no production database.
