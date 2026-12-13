'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(crypto.argon2);
function key(purpose) {
  const k = Buffer.from(process.env.MEMBER_MASTER || '', 'base64');
  if (k.length !== 32) throw new Error('Missing vault configuration');
  return crypto.createHmac('sha256', k).update('mumu/v1/' + purpose).digest();
}
const digest = text => crypto.createHmac('sha256',key('index')).update(text).digest('hex');
async function hash(pin, salt) {
  return derive('argon2id', {message:Buffer.from(pin), nonce:Buffer.from(salt,'base64'),
    memory:19456, passes:2, parallelism:1, tagLength:32, secret:key('pepper')});
}
async function verifier(pin) {
  const salt=crypto.randomBytes(16).toString('base64');
  return {salt,hash:(await hash(pin,salt)).toString('base64')};
}
async function matches(value,pin) {
  const expected=Buffer.from(value?.hash || '', 'base64');
  const actual=await hash(pin,value?.salt || crypto.randomBytes(16).toString('base64'));
  return expected.length===actual.length && crypto.timingSafeEqual(expected,actual);
}
async function protect(phone,pin) {
  const iv=crypto.randomBytes(12);
  const uid=crypto.randomUUID();
  const cipher=crypto.createCipheriv('aes-256-gcm',key('pin'),iv);
  cipher.setAAD(Buffer.from(phone+'|'+uid));
  const bytes=Buffer.concat([iv,cipher.update(pin,'utf8'),cipher.final(),cipher.getAuthTag()]);
  return {...await verifier(pin),box:bytes.toString('base64'),uid,version:1};
}
function reveal(phone,record) {
  const bytes=Buffer.from(record.box,'base64');
  const cipher=crypto.createDecipheriv('aes-256-gcm',key('pin'),bytes.subarray(0,12));
  cipher.setAAD(Buffer.from(phone+'|'+record.uid));
  cipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([cipher.update(bytes.subarray(12,-16)),cipher.final()]).toString('utf8');
}
module.exports={digest,verifier,matches,protect,reveal};
