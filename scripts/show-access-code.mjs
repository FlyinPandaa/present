import { createHmac } from "node:crypto";

const secret = process.env.PRESENT_ACCESS_CODE_SECRET;
if (!secret) {
  console.error("PRESENT_ACCESS_CODE_SECRET is required.");
  process.exit(1);
}

const windowMs = 6 * 60 * 60 * 1_000;
const window = Math.floor(Date.now() / windowMs);
const digest = createHmac("sha256", secret)
  .update(`present-access-code:v1:${window}`)
  .digest();
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
let value = 0;
let bits = 0;
let code = "";
for (const byte of digest) {
  value = (value << 8) | byte;
  bits += 8;
  while (bits >= 5) {
    code += alphabet[(value >>> (bits - 5)) & 31];
    bits -= 5;
  }
}
if (bits > 0) code += alphabet[(value << (5 - bits)) & 31];
console.log(code.slice(0, 12));
