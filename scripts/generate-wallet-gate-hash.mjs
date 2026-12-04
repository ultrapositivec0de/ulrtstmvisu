#!/usr/bin/env node
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const ITERATIONS = 600_000;

async function main() {
  let passcode = process.argv[2] || '';
  if (!passcode) {
    const rl = readline.createInterface({ input, output });
    passcode = await rl.question('Enter developer system passcode (min 6 chars): ');
    rl.close();
  }

  const trimmed = passcode.trim();
  if (trimmed.length < 6) {
    console.error('Error: Passcode must be at least 6 characters long.');
    process.exit(1);
  }

  const salt = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(trimmed, salt, ITERATIONS, 32, 'sha256');
  const verifier = `pbkdf2$${ITERATIONS}$${salt.toString('hex')}$${derived.toString('hex')}`;
  console.log(`\nVITE_WALLET_SYSTEM_GATE_HASH="${verifier}"\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
