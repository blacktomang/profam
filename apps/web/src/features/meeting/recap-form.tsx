import { useEffect, useRef, useState, type FormEvent } from "react";
import type { loadMeeting } from "./meeting-functions";
import type { MeetingChange } from "./meeting-input";

type MeetingData = Awaited<ReturnType<typeof loadMeeting>>;
type RecapInput = Extract<MeetingChange, { operation: "recap" }>;

export function RecapForm({
  householdId,
  meeting,
  pending,
  onSave,
}: {
  householdId: string;
  meeting: MeetingData;
  pending: boolean;
  onSave: (input: RecapInput) => Promise<void>;
}) {
  const nextSlot = useRef(0);
  const [slots, setSlots] = useState<{ id: number; adult: string }[]>([]);

  useEffect(() => {
    const active = new Set(meeting.adults.map((adult) => adult.id));
    setSlots((current) =>
      current.some((slot) => slot.adult && !active.has(slot.adult))
        ? current.map((slot) =>
            active.has(slot.adult) ? slot : { ...slot, adult: "" },
          )
        : current,
    );
  }, [meeting.adults]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onSave({
      operation: "recap",
      householdId,
      week: meeting.week.monday,
      summary: String(form.get("summary") ?? ""),
      income: meeting.totals.income,
      expenses: meeting.totals.expenses,
      actions: slots.map((slot) => ({
        description: String(form.get(`description-${slot.id}`) ?? ""),
        adult: slot.adult,
      })),
    });
  }

  return (
    <form onSubmit={submit}>
      <label>
        What did the family agree on?
        <textarea
          name="summary"
          placeholder="For example, we’ll check the pantry before shopping."
          required
          maxLength={800}
          rows={4}
        />
      </label>
      {slots.map((slot, index) => (
        <fieldset key={slot.id} className="action-fields">
          <legend>Follow-up {index + 1}</legend>
          <label>
            Action description
            <input name={`description-${slot.id}`} required maxLength={180} />
          </label>
          <label>
            Assigned adult
            <select
              value={
                meeting.adults.some((adult) => adult.id === slot.adult)
                  ? slot.adult
                  : ""
              }
              onChange={(event) => {
                const adult = event.target.value;
                setSlots((current) =>
                  current.map((item) =>
                    item.id === slot.id ? { ...item, adult } : item,
                  ),
                );
              }}
              required
            >
              <option value="" disabled>
                Choose an active adult
              </option>
              {meeting.adults.map((adult) => (
                <option key={adult.id} value={adult.id}>
                  {adult.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="secondary"
            disabled={pending}
            onClick={() =>
              setSlots((current) =>
                current.filter((item) => item.id !== slot.id),
              )
            }
          >
            Remove follow-up
          </button>
        </fieldset>
      ))}
      {slots.length < 3 && (
        <button
          type="button"
          className="secondary"
          disabled={pending}
          onClick={() => {
            const slot = nextSlot.current++;
            setSlots((current) => [...current, { id: slot, adult: "" }]);
          }}
        >
          Add a follow-up action
        </button>
      )}
      <button disabled={pending}>{pending ? "Saving…" : "Save recap"}</button>
    </form>
  );
}
