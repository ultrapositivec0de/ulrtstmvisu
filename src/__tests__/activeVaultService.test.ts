// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as dsteem from '@blazeapps/dsteem';
import {
  ACTIVE_VAULT_KDF_ITERATIONS,
  ActiveVaultService,
} from '../services/security/activeVaultService';

const makeTestWif = (seed: string): string =>
  dsteem.PrivateKey.fromSeed(seed).toString();

describe('ActiveVaultService', () => {
  const createdUsers: string[] = [];

  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    ActiveVaultService.lockSystemGate(true);
  });

  afterEach(async () => {
    while (createdUsers.length > 0) {
      const user = createdUsers.pop()!;
      await ActiveVaultService.removeActiveAccount(user);
    }
    ActiveVaultService.lockSystemGate(true);
  });

  it('encrypts and decrypts an account key with the right PIN and rejects wrong PIN', async () => {
    const user = 'vault_test_alice';
    createdUsers.push(user);
    const wif = makeTestWif('vault-unit-test-alice');
    const pin = '482917';

    await ActiveVaultService.addActiveAccount(user, wif, pin, {
      skipChainVerification: true,
      timeoutMs: 60_000,
    });

    expect(await ActiveVaultService.hasAccount(user)).toBe(true);
    expect(ActiveVaultService.isAccountUnlocked(user)).toBe(true);
    expect(ActiveVaultService.getUnlockedPrivateKey(user).toString()).toBe(wif);

    ActiveVaultService.lockActiveAccount(user);
    expect(ActiveVaultService.isAccountUnlocked(user)).toBe(false);
    expect(() => ActiveVaultService.getUnlockedPrivateKey(user)).toThrow(
      'ACTIVE_ACCOUNT_LOCKED',
    );

    await expect(
      ActiveVaultService.unlockActiveAccount(user, '000000'),
    ).rejects.toThrow('INCORRECT_ACCOUNT_PIN');
    expect(ActiveVaultService.isAccountUnlocked(user)).toBe(false);

    await ActiveVaultService.unlockActiveAccount(user, pin, 60_000);
    expect(ActiveVaultService.isAccountUnlocked(user)).toBe(true);
    expect(ActiveVaultService.getUnlockedPrivateKey(user).toString()).toBe(wif);
  });

  it('uses unique salt, IV, and ciphertext for two accounts with the same WIF and PIN', async () => {
    const userA = 'vault_test_unique_a';
    const userB = 'vault_test_unique_b';
    createdUsers.push(userA, userB);
    const wif = makeTestWif('vault-unit-test-shared-wif');
    const pin = 'same-pin-123';

    const capturedSalts: string[] = [];
    const capturedIvs: string[] = [];
    const capturedCiphertexts: string[] = [];

    const origDeriveKey = globalThis.crypto.subtle.deriveKey.bind(
      globalThis.crypto.subtle,
    );
    const deriveSpy = vi
      .spyOn(globalThis.crypto.subtle, 'deriveKey')
      .mockImplementation(async (algorithm, baseKey, derivedKeyType, extractable, keyUsages) => {
        const params = algorithm as Pbkdf2Params;
        const saltBytes = new Uint8Array(params.salt as ArrayBuffer);
        capturedSalts.push(Array.from(saltBytes).join(','));
        return origDeriveKey(algorithm, baseKey, derivedKeyType, extractable, keyUsages);
      });

    const origEncrypt = globalThis.crypto.subtle.encrypt.bind(
      globalThis.crypto.subtle,
    );
    const encryptSpy = vi
      .spyOn(globalThis.crypto.subtle, 'encrypt')
      .mockImplementation(async (algorithm, key, data) => {
        const params = algorithm as AesGcmParams;
        const ivBytes = new Uint8Array(params.iv as ArrayBuffer);
        capturedIvs.push(Array.from(ivBytes).join(','));
        const res = await origEncrypt(algorithm, key, data);
        capturedCiphertexts.push(Array.from(new Uint8Array(res)).join(','));
        return res;
      });

    await ActiveVaultService.addActiveAccount(userA, wif, pin, {
      skipChainVerification: true,
      timeoutMs: 60_000,
    });
    await ActiveVaultService.addActiveAccount(userB, wif, pin, {
      skipChainVerification: true,
      timeoutMs: 60_000,
    });

    deriveSpy.mockRestore();
    encryptSpy.mockRestore();

    expect(capturedSalts).toHaveLength(2);
    expect(capturedIvs).toHaveLength(2);
    expect(capturedCiphertexts).toHaveLength(2);

    expect(capturedSalts[0]).not.toBe(capturedSalts[1]);
    expect(capturedIvs[0]).not.toBe(capturedIvs[1]);
    expect(capturedCiphertexts[0]).not.toBe(capturedCiphertexts[1]);
  });

  it('validates KDF parameters and rejects weak or malformed system gate verifiers', async () => {
    expect(ACTIVE_VAULT_KDF_ITERATIONS).toBeGreaterThanOrEqual(600_000);

    await expect(
      ActiveVaultService.createSystemGateVerifier('12345'),
    ).rejects.toThrow('SYSTEM_PASSCODE_TOO_SHORT');

    const verifier = await ActiveVaultService.createSystemGateVerifier('strong-pass-1');
    const parts = verifier.split('$');
    expect(parts[0]).toBe('pbkdf2');
    expect(Number(parts[1])).toBe(ACTIVE_VAULT_KDF_ITERATIONS);

    expect(
      await ActiveVaultService.verifySystemGateVerifier('strong-pass-1', verifier),
    ).toBe(true);
    expect(
      await ActiveVaultService.verifySystemGateVerifier('wrong-pass-9', verifier),
    ).toBe(false);

    // Reject weak iteration counts (< 10_000) and invalid formats
    const weakVerifier = `pbkdf2$9999$${parts[2]}$${parts[3]}`;
    expect(
      await ActiveVaultService.verifySystemGateVerifier('strong-pass-1', weakVerifier),
    ).toBe(false);
    expect(
      await ActiveVaultService.verifySystemGateVerifier('strong-pass-1', 'sha256$100000$aa$bb'),
    ).toBe(false);
    expect(
      await ActiveVaultService.verifySystemGateVerifier('strong-pass-1', 'pbkdf2$100000$zz$bb'),
    ).toBe(false);
  });
});
