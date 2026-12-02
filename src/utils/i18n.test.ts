import test from "node:test";
import assert from "node:assert/strict";
import { TRANSLATIONS, t, numberToWordsBDT, getInitials } from "./i18n";

test("numberToWordsBDT converts Bangladesh BDT amounts using Lakh/Crore units", () => {
  assert.equal(numberToWordsBDT(0), "Zero Taka Only");
  assert.equal(numberToWordsBDT(45500), "Forty Five Thousand Five Hundred Taka Only");
  assert.equal(numberToWordsBDT(125000), "One Lakh Twenty Five Thousand Taka Only");
  assert.equal(numberToWordsBDT(10000000), "One Crore Taka Only");
  assert.equal(numberToWordsBDT(850), "Eight Hundred Fifty Taka Only");
});

test("bilingual translation lookup resolves EN and BN with safe fallback", () => {
  assert.equal(t("en", "brandTitle"), "Bangladesh Academic ERP");
  assert.equal(t("bn", "brandTitle"), "বাংলাদেশ একাডেমিক ইআরপি");
  assert.equal(t("bn", "navLabels.admit"), "পরীক্ষার প্রবেশপত্র");
  assert.equal(t("bn", "nonexistent.key", "Fallback"), "Fallback");
  assert.deepEqual(
    Object.keys(TRANSLATIONS.en.navLabels).sort(),
    Object.keys(TRANSLATIONS.bn.navLabels).sort()
  );
});

test("getInitials strips honorific titles, punctuation, and parenthetical tags cleanly", () => {
  assert.equal(getInitials("Dr. Farhana Rahman"), "FR");
  assert.equal(getInitials("Md. Tanvir Ahmed"), "TA");
  assert.equal(getInitials("Nusrat Jahan"), "NJ");
  assert.equal(getInitials("Principal / Admin (RIS)"), "PA");
  assert.equal(getInitials("Accounts & Finance (DMU)"), "AF");
  assert.equal(getInitials("(RIS)"), "RI");
  assert.equal(getInitials("/"), "U");
  assert.equal(getInitials(""), "U");
});
