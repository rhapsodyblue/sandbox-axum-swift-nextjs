/** A field's error under it; the field points at it with `aria-describedby`. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm font-normal text-destructive">
      {message}
    </p>
  );
}

/** The ARIA attributes of a field with an optional error. */
export function invalid(message: string | undefined, errorId: string) {
  return message
    ? { "aria-invalid": true as const, "aria-describedby": errorId }
    : {};
}
