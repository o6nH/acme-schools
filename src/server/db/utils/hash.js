const crypto = require('crypto');
const {promisify} = require('util');

const scrypt = promisify(crypto.scrypt);

// Cost settings are stored with each hash, so they can be raised later without breaking old hashes.
const COST = {N: 16384, r: 8, p: 5};
const KEY_LENGTH = 32;

// Only used to check passwords saved before salting was added. New hashes do not depend on it.
const legacySecret = process.env.HASH_SECRET || 'aBadCryptoSecret';
const legacyHash = password => crypto.createHmac('sha256', legacySecret)
  .update(password)
  .digest('hex');

const isLegacy = stored => !stored.startsWith('scrypt$');

// Resolves to 'scrypt$N$r$p$salt$key', with a new random salt every time
const hash = async password => {
  const {N, r, p} = COST;
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH, COST);
  return ['scrypt', N, r, p, salt.toString('hex'), key.toString('hex')].join('$');
};

const verify = async (password, stored) => {
  if (isLegacy(stored)) {
    const expected = Buffer.from(stored);
    const actual = Buffer.from(legacyHash(password));
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }
  const [, N, r, p, salt, key] = stored.split('$');
  const expected = Buffer.from(key, 'hex');
  const actual = await scrypt(password, Buffer.from(salt, 'hex'), expected.length, {
    N: Number(N), r: Number(r), p: Number(p)
  });
  return crypto.timingSafeEqual(expected, actual);
};

module.exports = {hash, verify, isLegacy};
