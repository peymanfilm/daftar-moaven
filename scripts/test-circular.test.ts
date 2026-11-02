import { useApp } from "../src/lib/store";
import { circularStatusOf, circularProgressFromRecipients, circularAckCounts, isCircularAcknowledged } from "../src/lib/assignment-query";
import { addDaysKey, dateToKey } from "../src/lib/jalali";

function getApp() {
  return useApp.getState();
}

function reseed() {
  useApp.setState({ assignments: [] });
  getApp().seed();
}

describe("circular helpers + seed roundtrip", () => {
  beforeEach(() => reseed());

  it("uses shared store seed with circular docType entries", () => {
    const app = getApp();
    const circs = app.assignments.filter((a) => a.docType === "circular");
    expect(circs.length).toBeGreaterThanOrEqual(4);
    expect(circs.map((a) => a.id)).toContain("as13");
    expect(circs.map((a) => a.id)).toContain("as14");
    expect(circs.map((a) => a.id)).toContain("as15");
    expect(circs.map((a) => a.id)).toContain("as16");
  });

  it("circularProgressFromRecipients matches acknowledged/declined ratio", () => {
    const app = getApp();
    const as13 = app.assignments.find((a) => a.id === "as13")!;
    const as14 = app.assignments.find((a) => a.id === "as14")!;
    const as15 = app.assignments.find((a) => a.id === "as15")!;
    const as16 = app.assignments.find((a) => a.id === "as16")!;

    expect(circularProgressFromRecipients(as13.circular)).toBe(100);
    expect(circularProgressFromRecipients(as14.circular)).toBe(0);
    expect(circularProgressFromRecipients(as15.circular)).toBe(67);
    expect(circularProgressFromRecipients(as16.circular)).toBe(0);
  });

  it("circularAckCounts returns acknowledged/declined/total", () => {
    const app = getApp();
    const as13 = app.assignments.find((a) => a.id === "as13")!;
    const as14 = app.assignments.find((a) => a.id === "as14")!;
    const as15 = app.assignments.find((a) => a.id === "as15")!;

    expect(circularAckCounts(as13)).toEqual({ acknowledged: 2, declined: 0, total: 2 });
    expect(circularAckCounts(as14)).toEqual({ acknowledged: 0, declined: 0, total: 6 });
    expect(circularAckCounts(as15)).toEqual({ acknowledged: 1, declined: 1, total: 3 });
  });

  it("circularStatusOf distinguishes pending/in_progress/completed", () => {
    const now = new Date();
    const app = getApp();
    const as13 = app.assignments.find((a) => a.id === "as13")!;
    const as14 = app.assignments.find((a) => a.id === "as14")!;
    const as15 = app.assignments.find((a) => a.id === "as15")!;

    expect(circularStatusOf(as13, now)).toBe("completed");
    expect(circularStatusOf(as15, now)).toBe("in_progress");
    expect(circularStatusOf(as14, now)).toBe("pending");
  });

  it("acknowledgeCircular moves one recipient to acknowledged and updates progress", () => {
    reseed();
    const app = getApp();
    const as14 = app.assignments.find((a) => a.id === "as14")!;
    const before = circularProgressFromRecipients(as14.circular);
    getApp().acknowledgeCircular("as14", "ali", "دریابة");
    const updated = getApp().assignments.find((a) => a.id === "as14")!;
    const after = circularProgressFromRecipients(updated.circular);
    expect(after).toBe(17);
    expect(updated.circular?.recipients.find((r) => r.personId === "ali")?.ackStatus).toBe("acknowledged");
  });

  it("declineCircular moves one recipient to declined", () => {
    reseed();
    getApp().declineCircular("as14", "reza", "رد شد");
    const updated = getApp().assignments.find((a) => a.id === "as14")!;
    const r = updated.circular?.recipients.find((x) => x.personId === "reza");
    expect(r?.ackStatus).toBe("declined");
  });

  it("isCircularAcknowledged returns true when any recipient acknowledged", () => {
    reseed();
    const app = getApp();
    const as14 = app.assignments.find((a) => a.id === "as14")!;
    expect(isCircularAcknowledged(as14)).toBe(false);
    getApp().acknowledgeCircular("as14", "narges");
    const updated = getApp().assignments.find((a) => a.id === "as14")!;
    expect(isCircularAcknowledged(updated)).toBe(true);
  });

  it("single ack in multi-recipient does not mean all acknowledged", () => {
    reseed();
    getApp().acknowledgeCircular("as14", "sara");
    const updated = getApp().assignments.find((a) => a.id === "as14")!;
    const counts = circularAckCounts(updated);
    expect(counts.acknowledged).toBeLessThan(counts.total);
  });
});
