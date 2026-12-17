import "#flow/stages/authenticator_validate/AuthenticatorValidateStageWebAuthn";

import { StageHost } from "#flow/types";

import {
    AuthenticatorValidationChallenge,
    DeviceChallenge,
    DeviceClassesEnum,
} from "@goauthentik/api";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const deviceChallenge: DeviceChallenge = {
    deviceClass: DeviceClassesEnum.Webauthn,
    deviceUid: "1",
    challenge: { challenge: "AA==" },
    lastUsed: new Date(),
};

function challengeOf(
    overrides: Partial<AuthenticatorValidationChallenge> = {},
): AuthenticatorValidationChallenge {
    return {
        component: "ak-stage-authenticator-validate",
        pendingUser: "akadmin",
        pendingUserAvatar: "",
        deviceChallenges: [deviceChallenge],
        configurationStages: [],
        ...overrides,
    };
}

function assertionOf(): PublicKeyCredential {
    const bytes = () => Uint8Array.from([1, 2, 3]).buffer;

    return Object.setPrototypeOf(
        {
            id: "credential-id",
            type: "public-key",
            rawId: bytes(),
            response: {
                clientDataJSON: bytes(),
                authenticatorData: bytes(),
                signature: bytes(),
                userHandle: null,
            },
            getClientExtensionResults: () => ({}),
        },
        PublicKeyCredential.prototype,
    ) as PublicKeyCredential;
}

const mounted: HTMLElement[] = [];

let submit: ReturnType<typeof vi.fn>;
let credentialsGet: ReturnType<typeof vi.fn>;

beforeEach(() => {
    submit = vi.fn().mockResolvedValue(true);
    credentialsGet = vi.fn().mockResolvedValue(assertionOf());

    vi.stubGlobal("navigator", {
        ...navigator,
        credentials: { get: credentialsGet },
    });
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();

    for (const element of mounted.splice(0)) {
        element.remove();
    }
});

function createStage() {
    const stage = document.createElement("ak-stage-authenticator-validate-webauthn");

    stage.host = { submit } as unknown as StageHost;
    stage.deviceChallenge = deviceChallenge;

    document.body.append(stage);
    mounted.push(stage);

    return stage;
}

const retryButton = (stage: HTMLElement) =>
    Array.from(stage.shadowRoot?.querySelectorAll("button") ?? []).find((button) =>
        button.textContent?.includes("Retry authentication"),
    );

const authenticateButton = (stage: HTMLElement) =>
    Array.from(stage.shadowRoot?.querySelectorAll("button") ?? []).find(
        (button) => button.textContent?.trim() === "Authenticate",
    );

const spinning = (stage: HTMLElement) =>
    stage.shadowRoot?.querySelector("ak-empty-state")?.hasAttribute("loading") ?? false;

describe("AuthenticatorValidateStageWebAuthn", () => {
    it("waits for a user click when userActivation is inactive", async () => {
        vi.stubGlobal("navigator", {
            ...navigator,
            credentials: { get: credentialsGet },
            userActivation: { isActive: false, hasBeenActive: false },
        });

        const stage = createStage();

        stage.challenge = challengeOf();
        await stage.updateComplete;

        expect(credentialsGet).not.toHaveBeenCalled();
        expect(spinning(stage)).toBe(false);
        expect(retryButton(stage)).toBeUndefined();
        expect(stage.shadowRoot?.textContent).toContain(
            "Use your passkey or security key to authenticate.",
        );

        const button = authenticateButton(stage);
        expect(button).toBeDefined();

        button!.click();

        await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
        expect(credentialsGet).toHaveBeenCalledOnce();
    });

    it("auto-starts when userActivation is active", async () => {
        vi.stubGlobal("navigator", {
            ...navigator,
            credentials: { get: credentialsGet },
            userActivation: { isActive: true, hasBeenActive: true },
        });

        const stage = createStage();

        stage.challenge = challengeOf();

        await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
        expect(credentialsGet).toHaveBeenCalledOnce();
        expect(authenticateButton(stage)).toBeUndefined();
    });

    it("shows retry after NotAllowedError and succeeds on retry click", async () => {
        credentialsGet
            .mockRejectedValueOnce(new DOMException("Cancelled", "NotAllowedError"))
            .mockResolvedValueOnce(assertionOf());

        vi.stubGlobal("navigator", {
            ...navigator,
            credentials: { get: credentialsGet },
            userActivation: { isActive: true, hasBeenActive: true },
        });

        const stage = createStage();

        stage.challenge = challengeOf();

        await vi.waitFor(() => expect(retryButton(stage)).toBeDefined());
        expect(stage.shadowRoot?.textContent).toContain(
            "Authentication was cancelled or timed out",
        );
        expect(submit).not.toHaveBeenCalled();

        retryButton(stage)!.click();

        await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
        expect(credentialsGet).toHaveBeenCalledTimes(2);
    });
});
