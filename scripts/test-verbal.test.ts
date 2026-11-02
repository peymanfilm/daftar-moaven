import { describe, expect, test } from "bun:test";
import { useApp, seedAssignments } from "../src/lib/store";
import { verbalStateOf, averageHandlingDaysForVerbal } from "../src/lib/assignment-query";
import { dateToKey, addDaysKey, diffDaysKeys } from "../src/lib/jalali";

function seed() {
  // directly use seedAssignments to avoid store hydration issues
  return seedAssignments();
}

describe("verbal commands + seed roundtrip", () => {
  test("verbalStateOf classifies correctly", () => {
    const list = seed();
    const now = new Date();
    const as17 = list.find((a) => a.id === "as17")!;
    const as18 = list.find((a) => a.id === "as18")!;
    const as19 = list.find((a) => a.id === "as19")!;
    // as19 is archived and not late (deadline in past? actually deadline d(-2) so late? but archived => completed)
    expect(verbalStateOf(as19, now)).toBe("completed");
    // as17 active, deadline future, progress>0 => in_progress
    expect(verbalStateOf(as17, now)).toBe("in_progress");
    // as18 active, deadline future, progress>0 => in_progress
    expect(verbalStateOf(as18, now)).toBe("in_progress");
  });

  test("average handling days computed from issueDateKey to closedDateKey for archived", () => {
    const list = seed();
    const avg = averageHandlingDaysForVerbal(list, new Date());
    expect(avg).not.toBeNull();
    // as19: issueDateKey d(-6), closedDateKey d(-2) => diff 4 days
    // only as19 qualifies (archived with both dates)
    expect(avg).toBe(4);
  });

  test("averageHandlingDaysForVerbal ignores records without issueDateKey or closedDateKey", () => {
    const list = seed();
    // simulate removing the only valid archived verbal's issueDateKey
    const app = useApp.getState();
    app.updateAssignment(list[0].id, {
      verbal: { ...list[0].verbal!, issueDateKey: undefined, issuerLabel: "test" },
    } as any);
    const avg = averageHandlingDaysForVerbal(app.assignments, new Date());
    // no remaining valid records => null
    expect(avg).toBeNull();
  });
});
