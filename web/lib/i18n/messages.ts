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
  // The account menu (the design system's wording: "Logged in as", user's decision 2026-12-16)
  "Logged in as {email}": "{email} でログイン中",
  "Logged in as {email} (admin)": "{email} でログイン中（管理者）",
  "Account menu": "アカウントメニュー",
  "Log out": "ログアウト",
  // The sidebar's toggle and edge
  "Close sidebar": "サイドバーを閉じる",
  "Open sidebar": "サイドバーを開く",
  "Sidebar width": "サイドバーの幅",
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
  "An unexpected error occurred. Please try again.":
    "予期しないエラーが発生しました。もう一度お試しください。",
  Error: "エラー",
  Retry: "再試行",
  "Page not found": "ページが見つかりません",
  "We couldn’t find the page you were looking for.":
    "お探しのページは見つかりませんでした。",
  "Return to tasks": "タスク一覧へ",
  // The task list
  "New task": "新規タスク",
  // The buttons that open the create form (the list's header and its empty state): 新規作成 (the design
  // system's wording rule), so they differ from the form's own 作成. English in `english` below.
  "New task (button)": "新規作成",
  "Create task (empty state)": "新規作成",
  "No tasks yet": "タスクはまだありません",
  "Create a task to get started.": "タスクを作成して始めましょう。",
  Task: "タスク",
  Status: "ステータス",
  Actions: "操作",
  "Status: {status}": "ステータス：{status}",
  "To do": "未着手",
  "In progress": "進行中",
  Done: "完了",
  // Deleting
  Delete: "削除",
  "Delete {title}": "{title}を削除",
  "Delete task?": "タスクを削除しますか？",
  "Delete “{title}”? This action cannot be undone.":
    "「{title}」を削除しますか？この操作は取り消せません。",
  "Delete task": "削除",
  Cancel: "キャンセル",
  "The task could not be deleted. Please try again.":
    "タスクを削除できませんでした。もう一度お試しください。",
  // Details and the form
  "Back to tasks": "タスク一覧に戻る",
  "Back to task": "タスクに戻る",
  "No description has been added.": "説明はまだありません。",
  // The detail page's button: the verb alone, as the page shows the task (the heading stays タスクを編集).
  "Edit task (button)": "編集",
  "Create a task": "タスクを作成",
  "Write it down, then make it happen.": "書き出して、実行に移しましょう。",
  "Create task": "作成",
  "Edit task": "タスクを編集",
  "Make changes to keep things up to date.":
    "内容を更新して、最新の状態に保ちましょう。",
  "Save changes": "保存",
  "Saving…": "保存中…",
  "Task name": "タスク名",
  "e.g. Prepare project proposal": "例：企画書を準備する",
  Description: "説明",
  Optional: "任意",
  "Add a few details to help you get started...":
    "取りかかりやすいように、詳細を書き添えましょう...",
  "Required field": "必須項目",
  "Task not found": "タスクが見つかりません",
  // The API's messages (validation issues and errors)
  "Task not found.": "タスクが見つかりません。",
  "Title is required": "タイトルを入力してください",
  "Title must be 200 characters or fewer":
    "タイトルは200文字以内で入力してください",
  "Description must be 2000 characters or fewer":
    "説明は2000文字以内で入力してください",
  "Title must be a string": "タイトルは文字列で入力してください",
  "Description must be a string": "説明は文字列で入力してください",
  "Status must be one of TODO, IN_PROGRESS, DONE":
    "ステータスは「未着手」「進行中」「完了」のいずれかを選んでください",
  "Expected an object": "リクエストの形式が正しくありません",
  "Malformed JSON in request body": "リクエストの JSON が正しくありません",
} as const satisfies Record<string, string>;

/** An English text the pages show. A text missing from the Japanese table fails the type check. */
export type MessageKey = keyof typeof ja;

/** The English text of keys that carry a note, like "(button)": the same English, different Japanese. */
const english: Partial<Record<MessageKey, string>> = {
  "New task (button)": "New task",
  "Create task (empty state)": "Create task",
  "Edit task (button)": "Edit task",
};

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
   * `const [before, after] = tParts("Logged in as {email}")`. The order follows the language.
   */
  tParts(key: MessageKey): [before: string, after: string];
  /** A message from the API or `lib/` in the page's language; unknown messages stay English. */
  translateMessage(english: string): string;
};

/** The texts of one language. Server Components get it from `getTranslator()`, client components from `useTranslator()`. */
export function translator(locale: Locale): Translator {
  const table = tables[locale];
  const lookup = (key: string) =>
    table?.[key] ?? english[key as MessageKey] ?? key;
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
