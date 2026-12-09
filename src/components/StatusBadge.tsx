"use client";

import React from "react";

const RESERVATION_STATUS_MAP: Record<
  string,
  { label: string; className: string }
> = {
  CONFIRMED: {
    label: "Confirmed",
    className: "bg-sky-50 text-sky-800 border-sky-200",
  },
  CHECKED_IN: {
    label: "Checked In",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
  AUTO_CANCELLED: {
    label: "Auto-Cancelled",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

const FACILITY_STATUS_MAP: Record<
  string,
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  MAINTENANCE: {
    label: "Maintenance",
    className: "bg-slate-100 text-slate-700 border-slate-300",
  },
};

const ROLE_MAP: Record<string, { label: string; className: string }> = {
  STUDENT: {
    label: "Mahasiswa",
    className: "bg-blue-50 text-[#003B73] border-blue-200",
  },
  LECTURER: {
    label: "Dosen",
    className: "bg-amber-50 text-amber-900 border-amber-200",
  },
  STAFF: {
    label: "Staf",
    className: "bg-teal-50 text-teal-800 border-teal-200",
  },
  ADMIN: {
    label: "Administrator",
    className: "bg-[#003B73] text-white border-[#003B73]",
  },
};

export function ReservationStatusBadge({ status }: { status: string }) {
  const cfg = RESERVATION_STATUS_MAP[status] ?? {
    label: status,
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function FacilityStatusBadge({ status }: { status: string }) {
  const cfg = FACILITY_STATUS_MAP[status] ?? {
    label: status,
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.className}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === "ACTIVE" ? "bg-emerald-600" : "bg-slate-500"
        }`}
      />
      {cfg.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const cfg = ROLE_MAP[role] ?? {
    label: role,
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
