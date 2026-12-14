package org.orcid.mp.user.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.Locale;

import org.apache.commons.codec.binary.Base32;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class TotpUtilTest {

    // RFC 6238 appendix B SHA1 seed "12345678901234567890", Base32 encoded
    private static final String RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    // 16 character secret in the format the previous library generated
    private static final String LEGACY_SECRET = "JBSWY3DPEHPK3PXP";

    private static final Instant TIME = Instant.ofEpochSecond(1111111111L);

    @ParameterizedTest
    @CsvSource({ "59, 287082", "1111111109, 081804", "1111111111, 050471", "1234567890, 005924", "2000000000, 279037",
            "20000000000, 353130" })
    void generateCodeMatchesRfc6238Vectors(long epochSecond, String expectedCode) {
        assertThat(TotpUtil.generateCode(RFC_SECRET, Instant.ofEpochSecond(epochSecond))).isEqualTo(expectedCode);
    }

    @Test
    void generateCodeMatchesPreviousLibraryForLegacySecret() {
        assertThat(TotpUtil.generateCode(LEGACY_SECRET, TIME)).isEqualTo("358462");
        assertThat(TotpUtil.verify(LEGACY_SECRET, "358462", TIME)).isTrue();
    }

    @Test
    void verifyAcceptsCodesWithinOneTimeStep() {
        assertThat(TotpUtil.verify(RFC_SECRET, TotpUtil.generateCode(RFC_SECRET, TIME), TIME)).isTrue();
        assertThat(TotpUtil.verify(RFC_SECRET, TotpUtil.generateCode(RFC_SECRET, TIME.minusSeconds(30)), TIME)).isTrue();
        assertThat(TotpUtil.verify(RFC_SECRET, TotpUtil.generateCode(RFC_SECRET, TIME.plusSeconds(30)), TIME)).isTrue();
    }

    @Test
    void verifyRejectsCodesOutsideTheDriftWindow() {
        assertThat(TotpUtil.verify(RFC_SECRET, TotpUtil.generateCode(RFC_SECRET, TIME.minusSeconds(90)), TIME)).isFalse();
        assertThat(TotpUtil.verify(RFC_SECRET, TotpUtil.generateCode(RFC_SECRET, TIME.plusSeconds(90)), TIME)).isFalse();
    }

    @Test
    void verifyAcceptsLowercaseSecret() {
        String code = TotpUtil.generateCode(RFC_SECRET, TIME);
        assertThat(TotpUtil.verify(RFC_SECRET.toLowerCase(), code, TIME)).isTrue();
    }

    @Test
    void verifyRejectsInvalidInput() {
        String code = TotpUtil.generateCode(RFC_SECRET, TIME);
        assertThat(TotpUtil.verify(null, code, TIME)).isFalse();
        assertThat(TotpUtil.verify(" ", code, TIME)).isFalse();
        assertThat(TotpUtil.verify("1111", code, TIME)).isFalse();
        assertThat(TotpUtil.verify(RFC_SECRET, null, TIME)).isFalse();
        assertThat(TotpUtil.verify(RFC_SECRET, code.substring(1), TIME)).isFalse();
        assertThat(TotpUtil.verify(RFC_SECRET, code + "0", TIME)).isFalse();
        assertThat(TotpUtil.verify(RFC_SECRET, "abcdef", TIME)).isFalse();
    }

    @Test
    void verifyRejectsSecretsThatAreNotStrictBase32() {
        String code = TotpUtil.generateCode(LEGACY_SECRET, TIME);
        assertThat(TotpUtil.verify("JBSWY3DP!EHPK3PXP", code, TIME)).isFalse();
        assertThat(TotpUtil.verify("JBSWY3DP EHPK3PXP", code, TIME)).isFalse();
        assertThat(TotpUtil.verify("JBSWY3DPEHPK3PXP=X", code, TIME)).isFalse();
    }

    @Test
    void paddedAndUnpaddedSecretsGiveTheSameCode() {
        assertThat(TotpUtil.generateCode("MZXW6===", TIME)).isEqualTo(TotpUtil.generateCode("MZXW6", TIME));
    }

    @Test
    void codesDoNotDependOnTheDefaultLocale() {
        String secret = "IIIIIIIIIIIIIIII";
        String expected = TotpUtil.generateCode(secret, TIME);
        Locale original = Locale.getDefault();
        try {
            for (Locale locale : new Locale[] { Locale.forLanguageTag("tr-TR"), Locale.forLanguageTag("ar-EG-u-nu-arab") }) {
                Locale.setDefault(locale);
                assertThat(TotpUtil.generateCode(secret.toLowerCase(Locale.ROOT), TIME)).isEqualTo(expected).matches("[0-9]{6}");
                assertThat(TotpUtil.verify(secret.toLowerCase(Locale.ROOT), expected, TIME)).isTrue();
            }
        } finally {
            Locale.setDefault(original);
        }
    }

    @Test
    void generateSecretReturnsRandom160BitBase32Secret() {
        String secret = TotpUtil.generateSecret();
        assertThat(secret).matches("[A-Z2-7]{32}");
        assertThat(new Base32().decode(secret)).hasSize(20);
        assertThat(TotpUtil.generateSecret()).isNotEqualTo(secret);
        assertThat(TotpUtil.verify(secret, TotpUtil.generateCode(secret, Instant.now()))).isTrue();
    }

    @Test
    void buildOtpAuthUriEncodesIssuerAndAccount() {
        String uri = TotpUtil.buildOtpAuthUri("ORCID Member Portal", "first.last+mp@orcid.org", RFC_SECRET);
        assertThat(uri).isEqualTo("otpauth://totp/ORCID%20Member%20Portal:first.last%2Bmp%40orcid.org?secret=" + RFC_SECRET
                + "&issuer=ORCID%20Member%20Portal");
    }
}
