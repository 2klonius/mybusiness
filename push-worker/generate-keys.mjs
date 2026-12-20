import crypto from "node:crypto";

const ecdh = crypto.createECDH("prime256v1");
ecdh.generateKeys();
const pub = ecdh.getPublicKey(null, "uncompressed");
const priv = ecdh.getPrivateKey();
const b64u = (buf) => Buffer.from(buf).toString("base64url");

console.log("VAPID_PUBLIC_KEY=" + b64u(pub));
console.log("VAPID_PRIVATE_KEY=" + b64u(priv));
