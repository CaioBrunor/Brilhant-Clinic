import { env } from "../../config/env.js";
import { decryptSecret, encryptSecret } from "../../utils/secretBox.js";

const key = Buffer.from(env.ADMIN_TOTP_KEY, "base64url");

// Segredo TOTP em repouso: cifrado com a ADMIN_TOTP_KEY e amarrado ao id da conta (AAD).
export const sealTotpSecret = (staffId, secret) => encryptSecret(secret, key, staffId);
export const openTotpSecret = (staffId, box) => decryptSecret(box, key, staffId);
