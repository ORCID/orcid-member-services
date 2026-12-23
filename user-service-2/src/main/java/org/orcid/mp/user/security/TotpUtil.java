package org.orcid.mp.user.security;

import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.regex.Pattern;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.apache.commons.codec.binary.Base32;

/**
 * Time-based one-time passwords (RFC 6238) as used by authenticator apps:
 * HMAC-SHA1, 30 second time steps and 6 digit codes.
 */
public final class TotpUtil {

    private static final String HMAC_ALGO = "HmacSHA1";

    private static final long TIME_STEP_SECONDS = 30L;

    private static final int CODE_DIGITS = 6;

    private static final int MODULO = 1_000_000;

    // accept codes from one step either side of now to allow for clock skew
    private static final int ALLOWED_DRIFT_STEPS = 1;

    private static final int SECRET_BYTES = 20;

    // the decoder silently skips characters outside the alphabet, so reject them up front
    private static final Pattern BASE32_SECRET = Pattern.compile("[A-Z2-7]+=*");

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private static final Base32 BASE32 = new Base32();

    private TotpUtil() {
    }

    /**
     * Generates a new 160-bit secret, Base32 encoded without padding.
     */
    public static String generateSecret() {
        byte[] bytes = new byte[SECRET_BYTES];
        SECURE_RANDOM.nextBytes(bytes);
        return BASE32.encodeToString(bytes).replace("=", "");
    }

    /**
     * Checks a 6 digit code against the Base32 secret at the current time.
     */
    public static boolean verify(String base32Secret, String code) {
        return verify(base32Secret, code, Instant.now());
    }

    static boolean verify(String base32Secret, String code, Instant time) {
        if (base32Secret == null || base32Secret.isBlank() || code == null || code.length() != CODE_DIGITS) {
            return false;
        }
        long currentStep = time.getEpochSecond() / TIME_STEP_SECONDS;
        byte[] codeBytes = code.getBytes(StandardCharsets.UTF_8);
        try {
            for (long offset = -ALLOWED_DRIFT_STEPS; offset <= ALLOWED_DRIFT_STEPS; offset++) {
                String expected = generateCode(base32Secret, currentStep + offset);
                if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), codeBytes)) {
                    return true;
                }
            }
        } catch (IllegalArgumentException e) {
            return false;
        }
        return false;
    }

    /**
     * Generates the code an authenticator app would show for the secret at the given time.
     */
    public static String generateCode(String base32Secret, Instant time) {
        return generateCode(base32Secret, time.getEpochSecond() / TIME_STEP_SECONDS);
    }

    /**
     * Builds the otpauth:// URI that is encoded in the setup QR code.
     */
    public static String buildOtpAuthUri(String issuer, String accountName, String base32Secret) {
        String encodedIssuer = urlEncode(issuer);
        String encodedAccount = urlEncode(accountName);
        return String.format("otpauth://totp/%s:%s?secret=%s&issuer=%s", encodedIssuer, encodedAccount, base32Secret, encodedIssuer);
    }

    static String generateCode(String base32Secret, long timeStep) {
        String normalizedSecret = base32Secret.toUpperCase(Locale.ROOT);
        if (!BASE32_SECRET.matcher(normalizedSecret).matches()) {
            throw new IllegalArgumentException("Secret is not valid Base32");
        }
        byte[] key = BASE32.decode(normalizedSecret);
        if (key.length == 0) {
            throw new IllegalArgumentException("Secret is not valid Base32");
        }
        byte[] data = ByteBuffer.allocate(Long.BYTES).putLong(timeStep).array();
        try {
            Mac mac = Mac.getInstance(HMAC_ALGO);
            mac.init(new SecretKeySpec(key, HMAC_ALGO));
            byte[] hash = mac.doFinal(data);

            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);

            return String.format(Locale.ROOT, "%0" + CODE_DIGITS + "d", binary % MODULO);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Failed to generate TOTP code", e);
        }
    }

    private static String urlEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
