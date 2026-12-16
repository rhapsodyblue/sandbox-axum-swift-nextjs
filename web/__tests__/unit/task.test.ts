import {
  descriptionOrNull,
  saveTask,
  type Task,
  taskFormValues,
  type TaskResponse,
  validateTaskForm,
} from "@/lib/tasks/task";

const task: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Write specs",
  description: null,
  status: "TODO",
  priority: "MEDIUM",
  dueDate: null,
  createdAt: "2026-12-16T00:00:00.000Z",
  updatedAt: "2026-12-16T00:00:00.000Z",
};

const values = { title: "Write specs", description: "" };

describe("validateTaskForm", () => {
  it("requires a title after trimming", () => {
    expect(validateTaskForm({ title: "  ", description: "" })).toEqual({
      title: "Title is required",
    });
  });

  it("counts characters, not UTF-16 units, like the API", () => {
    expect(
      validateTaskForm({ title: "😀".repeat(200), description: "" }),
    ).toEqual({});
    expect(
      validateTaskForm({ title: "a".repeat(201), description: "" }),
    ).toEqual({ title: "Title must be 200 characters or fewer" });
    expect(
      validateTaskForm({ title: "a", description: "b".repeat(2001) }),
    ).toEqual({ description: "Description must be 2000 characters or fewer" });
  });
});

describe("descriptionOrNull and taskFormValues", () => {
  it("sends a blank description as null and keeps others as typed", () => {
    expect(descriptionOrNull("  \n")).toBeNull();
    expect(descriptionOrNull(" notes ")).toBe(" notes ");
  });

  it("reads the form, dropping an unknown status", () => {
    const form = new FormData();
    form.set("title", "A");
    form.set("status", "ARCHIVED");
    expect(taskFormValues(form)).toEqual({ title: "A", description: "" });
    form.set("status", "DONE");
    expect(taskFormValues(form).status).toBe("DONE");
  });
});

describe("saveTask", () => {
  const answer = (response: TaskResponse) => vi.fn(async () => response);

  it("does not call the API when the values are invalid", async () => {
    const send = answer({ response: { status: 201 } });
    const outcome = await saveTask({ title: "", description: "" }, send);
    expect(outcome).toEqual({
      kind: "failed",
      fieldErrors: { title: "Title is required" },
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("returns the saved task", async () => {
    const outcome = await saveTask(
      values,
      answer({ data: task, response: { status: 201 } }),
    );
    expect(outcome).toEqual({ kind: "saved", task });
  });

  it("puts the API's issues on their fields and the others on the form", async () => {
    const outcome = await saveTask(
      values,
      answer({
        error: {
          error: "Request validation failed",
          issues: [
            { path: "title", message: "Title must be a string" },
            { path: "title", message: "Title is required" },
            {
              path: "status",
              message: "Status must be one of TODO, IN_PROGRESS, DONE",
            },
            { path: "", message: "Expected an object" },
          ],
        },
        response: { status: 400 },
      }),
    );
    expect(outcome).toEqual({
      kind: "failed",
      fieldErrors: {
        title: "Title must be a string",
        status: "Status must be one of TODO, IN_PROGRESS, DONE",
      },
      error: "Expected an object",
    });
  });

  it("reports 401 apart, so the action ends the session", async () => {
    const outcome = await saveTask(
      values,
      answer({
        error: { error: "Invalid or expired access token" },
        response: { status: 401 },
      }),
    );
    expect(outcome).toEqual({ kind: "unauthorized" });
  });

  it.each([
    [404, "Task not found", "Task not found"],
    [
      500,
      "Internal Server Error",
      "The server ran into a problem. Please try again.",
    ],
    [409, undefined, "The server sent an unexpected response."],
  ])("maps HTTP %i to a message", async (status, apiMessage, message) => {
    const outcome = await saveTask(
      values,
      answer({
        error: apiMessage ? { error: apiMessage } : undefined,
        response: { status },
      }),
    );
    expect(outcome).toEqual({
      kind: "failed",
      fieldErrors: {},
      error: message,
    });
  });

  it("reports an unreachable API", async () => {
    const outcome = await saveTask(values, async () => {
      throw new TypeError("fetch failed");
    });
    expect(outcome).toEqual({
      kind: "failed",
      fieldErrors: {},
      error: "Could not reach the server. Check your connection and try again.",
    });
  });
});
