// ---------------- ماموریت ----------------

import { Prisma } from "@prisma/client";
import { dateUTCToKey } from "../date";

export function serializeMission(m: Prisma.MissionGetPayload<{ include: { companions: true; stops: true } }>) {
  return {
    id: m.id,
    title: m.title,
    destination: m.destination,
    startDateKey: dateUTCToKey(m.startDate),
    endDateKey: dateUTCToKey(m.endDate),
    note: m.note,
    closed: m.isClosed,
    companions: m.companions?.map((c) => c.userId),
    stops: (m.stops ?? []).map((st) => ({
      id: st.id,
      kind: st.kind,
      title: st.title,
      location: st.location,
      dateKey: dateUTCToKey(st.date),
      startMin: st.startMin,
      endMin: st.endMin,
      note: st.note,
      sort: st.sort,
      createdAt: st.createdAt.getTime(),
    })),
    contactFrom: m.contactFrom,
    contactTo: m.contactTo,
    createdAt: m.createdAt.getTime(),
  };
}
