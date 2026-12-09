"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, Save, Wrench } from "lucide-react";
import { useNotifications } from "@/components/NotificationProvider";
import { FacilityStatusBadge } from "@/components/StatusBadge";
import { parseJsonSafe } from "@/lib/http";
import type { OperatingScheduleDTO } from "@/types/booking";

interface AdminFacilityRow {
  id: string;
  name: string;
  sportType: string;
  locationArea: string;
  status: string;
  upcomingActiveCount: number;
  schedule: OperatingScheduleDTO | null;
}

interface FacilityDraft {
  status: string;
  openTime: string;
  closeTime: string;
  slotDurationMin: number;
  maxAdvanceDays: number;
  noShowToleranceMin: number;
}

export function FacilitiesTab() {
  const { notify } = useNotifications();
  const [facilities, setFacilities] = useState<AdminFacilityRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, FacilityDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/facilities", { cache: "no-store" });
      const { data } = await parseJsonSafe<{ facilities?: AdminFacilityRow[] }>(
        res
      );
      if (!res.ok || !data) return;
      const rows: AdminFacilityRow[] = Array.isArray(data.facilities)
        ? data.facilities
        : [];
      setFacilities(rows);
      const nextDrafts: Record<string, FacilityDraft> = {};
      for (const f of rows) {
        nextDrafts[f.id] = {
          status: f.status,
          openTime: f.schedule?.openTime ?? "06:00",
          closeTime: f.schedule?.closeTime ?? "19:00",
          slotDurationMin: f.schedule?.slotDurationMin ?? 60,
          maxAdvanceDays: f.schedule?.maxAdvanceDays ?? 3,
          noShowToleranceMin: f.schedule?.noShowToleranceMin ?? 15,
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadFacilities();
    });
    return () => {
      active = false;
    };
  }, [loadFacilities]);

  const updateDraft = (id: string, patch: Partial<FacilityDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const saveFacility = async (
    id: string,
    overrideStatus?: string,
    applyScheduleToAll = false
  ) => {
    const draft = drafts[id];
    if (!draft) return;
    setSavingId(id);
    try {
      const res = await fetch(`/api/admin/facilities/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          status: overrideStatus ?? draft.status,
          applyScheduleToAll,
        }),
      });
      const { data, errorText } = await parseJsonSafe<{ message?: string }>(res);
      if (!res.ok || !data) {
        notify({
          title: "Gagal Menyimpan Fasilitas",
          message:
            data?.message || errorText || "Periksa kembali nilai jadwal.",
          type: "error",
          category: "Admin (BR #8)",
        });
        return;
      }

      notify({
        title: "Kebijakan Fasilitas Diperbarui",
        message: data.message || "Kebijakan fasilitas berhasil disimpan.",
        type: "success",
        category: "Admin (BR #8)",
      });
      await loadFacilities();
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        Memuat konfigurasi fasilitas dan jadwal...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
        <div>
          <h2 className="text-base font-bold text-[#003B73]">
            Manajemen Fasilitas & Kebijakan Jadwal (BR #8)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur status ACTIVE / MAINTENANCE, jam operasional, batas hari
            pemesanan (default H-3), dan toleransi no-show (default 15 menit).
          </p>
        </div>
        <button
          type="button"
          onClick={loadFacilities}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {facilities.map((facility) => {
          const draft = drafts[facility.id];
          if (!draft) return null;
          const isBusy = savingId === facility.id;
          const isMaintenance = facility.status === "MAINTENANCE";

          return (
            <section
              key={facility.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-[#003B73]">
                    {facility.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {facility.locationArea} • {facility.upcomingActiveCount}{" "}
                    booking aktif mendatang
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <FacilityStatusBadge status={facility.status} />
                  <button
                    type="button"
                    id={`toggle-status-${facility.id}`}
                    disabled={isBusy}
                    onClick={() =>
                      saveFacility(
                        facility.id,
                        isMaintenance ? "ACTIVE" : "MAINTENANCE"
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-60 ${
                      isMaintenance
                        ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                        : "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200"
                    }`}
                  >
                    {isMaintenance ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Set ACTIVE</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Set MAINTENANCE</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Jam Buka
                  </label>
                  <input
                    type="text"
                    value={draft.openTime}
                    onChange={(e) =>
                      updateDraft(facility.id, { openTime: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Jam Tutup
                  </label>
                  <input
                    type="text"
                    value={draft.closeTime}
                    onChange={(e) =>
                      updateDraft(facility.id, { closeTime: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Durasi Slot (mnt)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={180}
                    step={30}
                    value={draft.slotDurationMin}
                    onChange={(e) =>
                      updateDraft(facility.id, {
                        slotDurationMin: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Max Advance (H-N)
                  </label>
                  <input
                    type="number"
                    id={`advance-days-${facility.id}`}
                    min={0}
                    max={30}
                    value={draft.maxAdvanceDays}
                    onChange={(e) =>
                      updateDraft(facility.id, {
                        maxAdvanceDays: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Toleransi No-Show (mnt)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={draft.noShowToleranceMin}
                    onChange={(e) =>
                      updateDraft(facility.id, {
                        noShowToleranceMin: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => saveFacility(facility.id, undefined, false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isBusy ? "Menyimpan..." : "Simpan Jadwal Court"}</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => saveFacility(facility.id, undefined, true)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Terapkan Kebijakan ke Semua Lapangan
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
