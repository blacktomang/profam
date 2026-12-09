export function FormFeedback({
  message,
  success,
}: {
  message: string;
  success?: boolean;
}) {
  return (
    <p
      className={success ? "success" : "error"}
      role={success ? "status" : "alert"}
    >
      {message}
    </p>
  );
}

export function FieldError({ id, errors }: { id: string; errors?: string[] }) {
  return errors?.length ? (
    <span id={id} className="error">
      {errors[0]}
    </span>
  ) : null;
}
