import { negotiateLocale } from "@/lib/i18n/locale";
import { translator } from "@/lib/i18n/messages";

describe("negotiateLocale", () => {
  it.each([
    ["ja,en-US;q=0.9,en;q=0.8", "ja"],
    ["ja-JP", "ja"],
    ["en-US,ja;q=0.9", "en"],
    ["fr-FR,ja;q=0.8,en;q=0.5", "ja"],
    ["en;q=0.5,ja;q=0.9", "ja"],
    ["fr-FR", "en"],
    ["ja;q=0", "en"],
    ["", "en"],
    [null, "en"],
  ])("%s → %s", (header, locale) => {
    expect(negotiateLocale(header)).toBe(locale);
  });
});

describe("translator", () => {
  it("translates into Japanese and fills values", () => {
    const { t } = translator("ja");
    expect(t("Log in")).toBe("ログイン");
    expect(t("Signed in as {email} (admin)", { email: "a@example.com" })).toBe(
      "a@example.com でログイン中（管理者）",
    );
  });

  it("keeps English as is", () => {
    const { t } = translator("en");
    expect(t("Signed in as {email}", { email: "a@example.com" })).toBe(
      "Signed in as a@example.com",
    );
  });

  it("splits around the placeholder in the language's order", () => {
    expect(translator("en").tParts("Signed in as {email}")).toEqual([
      "Signed in as ",
      "",
    ]);
    expect(translator("ja").tParts("Signed in as {email}")).toEqual([
      "",
      " でログイン中",
    ]);
  });

  it("translates API messages and leaves unknown ones in English", () => {
    const { translateMessage } = translator("ja");
    expect(translateMessage("Try another email address or password.")).toBe(
      "メールアドレスまたはパスワードが正しくありません。",
    );
    expect(translateMessage("Something new")).toBe("Something new");
  });
});
