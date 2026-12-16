import type { Locale } from "./locale";

/**
 * Japanese for every English text the pages show, keyed by the English text (the development
 * language). Started from sandbox-rails-api-vuejs (`web/src/i18n/messages.ts`, from the kmp web app);
 * the words follow this repository's iOS app (`ios/TaskManager/Resources/Localizable.xcstrings`),
 * which is canonical: keep shared entries in step with it.
 *
 * The keys include the messages the API sends in English (validation issues, "Task not found") and
 * the status labels: the API stays English. When the API adds or changes a message, add or change it
 * here; an unknown message is shown in English.
 *
 * `{name}` marks a value filled in by `t(key, { name })`.
 */
const ja = {
  // Layout
  Tasks: "タスク",
  "Create and manage your tasks.": "タスクを作成・管理できます。",
  "Signed in as {email}": "{email} でログイン中",
  "Signed in as {email} (admin)": "{email} でログイン中（管理者）",
  "Log out": "ログアウト",
  // The theme choice in the sidebar
  Theme: "テーマ",
  System: "システム",
  Light: "ライト",
  Dark: "ダーク",
  // Log in (the iOS app's sign-in screen)
  "Log in": "ログイン",
  "Logging in…": "ログイン中…",
  "Welcome to Task Manager": "Task Manager へようこそ",
  "Sign in to create and manage your tasks.":
    "ログインして、タスクを作成・管理しましょう。",
  "Email address": "メールアドレス",
  Password: "パスワード",
  "Email address is required": "メールアドレスを入力してください",
  "Password is required": "パスワードを入力してください",
  "Try another email address or password.":
    "メールアドレスまたはパスワードが正しくありません。",
  "Your session has expired. Please log in again.":
    "セッションの有効期限が切れました。もう一度ログインしてください。",
  // Errors
  "Could not reach the server. Check your connection and try again.":
    "サーバーに接続できませんでした。通信環境を確認して、もう一度お試しください。",
  "The server ran into a problem. Please try again.":
    "サーバーで問題が発生しました。もう一度お試しください。",
  "The server sent an unexpected response.":
    "サーバーから予期しない応答がありました。",
  "Loading…": "読み込み中…",
} as const satisfies Record<string, string>;

/** An English text the pages show. A text missing from the Japanese table fails the type check. */
export type MessageKey = keyof typeof ja;

const tables: Partial<Record<Locale, Readonly<Record<string, string>>>> = {
  ja,
};

function fill(text: string, values: Readonly<Record<string, string>>): string {
  return text.replace(
    /\{(\w+)\}/g,
    (match, name: string) => values[name] ?? match,
  );
}

export type Translator = {
  locale: Locale;
  /** `key` in the page's language, with each `{name}` replaced by `values[name]`. */
  t(key: MessageKey, values?: Readonly<Record<string, string>>): string;
  /**
   * `key` split around its one `{name}` placeholder, for markup around the value:
   * `const [before, after] = tParts("Signed in as {email}")`. The order follows the language.
   */
  tParts(key: MessageKey): [before: string, after: string];
  /** A message from the API or `lib/` in the page's language; unknown messages stay English. */
  translateMessage(english: string): string;
};

/** The texts of one language. Server Components get it from `getTranslator()`, client components from `useTranslator()`. */
export function translator(locale: Locale): Translator {
  const table = tables[locale];
  const lookup = (key: string) => table?.[key] ?? key;
  return {
    locale,
    t: (key, values = {}) => fill(lookup(key), values),
    tParts: (key) => {
      const [before = "", after = ""] = lookup(key).split(/\{\w+\}/);
      return [before, after];
    },
    translateMessage: lookup,
  };
}
