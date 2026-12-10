import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { FieldError, FormFeedback } from "../../components/form-feedback";
import type { LedgerFeedback, LedgerField } from "./ledger-input";
import { saveLedger } from "./ledger-functions";

type Fields = Record<LedgerField, string>;
const draftData = z.object({
  id: z.uuid(),
  values: z.object({
    amount: z.string(),
    label: z.string(),
    category: z.string(),
    date: z.string(),
    kind: z.enum(["income", "expense"]),
  }),
});

export function TransactionForm({
  householdId,
  initial,
  storageKey,
  entryId,
}: {
  householdId: string;
  initial: Fields;
  storageKey?: string;
  entryId?: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [feedback, setFeedback] = useState<LedgerFeedback>();
  const [pending, setPending] = useState(false);
  const requestId = useRef("");
  const blocked = feedback?.clearDraft && !feedback.success;

  useEffect(() => {
    if (!storageKey) return;
    try {
      const draft = draftData.safeParse(
        JSON.parse(sessionStorage.getItem(storageKey) ?? "null"),
      );
      if (draft.success) {
        requestId.current = draft.data.id;
        setValues(draft.data.values);
      }
    } catch {
      // The in-memory form can still retry when browser storage is unavailable.
    }
  }, [storageKey]);

  function change(field: LedgerField, value: string) {
    setValues((prior) => ({ ...prior, [field]: value }));
  }

  function clearDraft() {
    requestId.current = "";
    try {
      if (storageKey) sessionStorage.removeItem(storageKey);
    } catch {
      // The submitted transaction remains recorded.
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      if (!entryId) {
        requestId.current ||= crypto.randomUUID();
        try {
          if (storageKey)
            sessionStorage.setItem(
              storageKey,
              JSON.stringify({ id: requestId.current, values }),
            );
        } catch {
          // The request identifier is retained in memory for this page.
        }
      }
      const result = await saveLedger({
        data: {
          ...values,
          householdId,
          ...(entryId
            ? { operation: "correct", id: entryId }
            : { operation: "add", requestId: requestId.current }),
        },
      });
      setFeedback(result);
      if (result.clearDraft) clearDraft();
      if (!entryId && result.success) setValues(initial);
      if (result.success || result.clearDraft) void router.invalidate();
    } catch {
      setFeedback({
        message:
          "Couldn't confirm the save. Your entries are available to retry.",
      });
    } finally {
      setPending(false);
    }
  }

  const fieldProps = (field: LedgerField) => ({
    id: `${entryId ?? "new"}-${field}-input`,
    name: field,
    value: values[field],
    "aria-invalid": Boolean(feedback?.fields?.[field]),
    "aria-describedby": feedback?.fields?.[field]
      ? `${entryId ?? "new"}-${field}`
      : undefined,
  });

  return (
    <form onSubmit={submit}>
      <div className="form-pair">
        <div>
          <label htmlFor={fieldProps("kind").id}>Type</label>
          <select
            {...fieldProps("kind")}
            onChange={(event) => change("kind", event.target.value)}
          >
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <FieldError
            id={`${entryId ?? "new"}-kind`}
            errors={feedback?.fields?.kind}
          />
        </div>
        <div>
          <label htmlFor={fieldProps("amount").id}>Rupiah amount</label>
          <input
            {...fieldProps("amount")}
            required
            inputMode="numeric"
            onChange={(event) => change("amount", event.target.value)}
          />
          <FieldError
            id={`${entryId ?? "new"}-amount`}
            errors={feedback?.fields?.amount}
          />
        </div>
      </div>
      <div>
        <label htmlFor={fieldProps("label").id}>Label</label>
        <input
          {...fieldProps("label")}
          required
          maxLength={100}
          onChange={(event) => change("label", event.target.value)}
        />
        <FieldError
          id={`${entryId ?? "new"}-label`}
          errors={feedback?.fields?.label}
        />
      </div>
      <div>
        <label htmlFor={fieldProps("category").id}>Category (optional)</label>
        <input
          {...fieldProps("category")}
          maxLength={60}
          onChange={(event) => change("category", event.target.value)}
        />
        <FieldError
          id={`${entryId ?? "new"}-category`}
          errors={feedback?.fields?.category}
        />
      </div>
      <div>
        <label htmlFor={fieldProps("date").id}>Date</label>
        <input
          {...fieldProps("date")}
          type="date"
          required
          onChange={(event) => change("date", event.target.value)}
        />
        <FieldError
          id={`${entryId ?? "new"}-date`}
          errors={feedback?.fields?.date}
        />
      </div>
      {feedback && <FormFeedback {...feedback} />}
      {blocked ? (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setValues(initial);
            setFeedback(undefined);
          }}
        >
          Start a new transaction
        </button>
      ) : (
        <button disabled={pending}>
          {pending
            ? "Saving…"
            : entryId
              ? "Save correction"
              : "Add transaction"}
        </button>
      )}
    </form>
  );
}
