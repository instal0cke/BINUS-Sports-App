"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode } from "lucide-react";

interface QrCodeViewerProps {
  qrToken: string;
  reservationId: string;
  facilityName?: string;
  bookingDate?: string;
  startTime?: string;
  endTime?: string;
  size?: number;
}

export function QrCodeViewer({
  qrToken,
  reservationId,
  facilityName,
  bookingDate,
  startTime,
  endTime,
  size = 180,
}: QrCodeViewerProps) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrToken, {
      width: size,
      margin: 2,
      color: {
        dark: "#003B73",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch((err) => {
        console.error("QR generation failed:", err);
      });
    return () => {
      active = false;
    };
  }, [qrToken, size]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col items-center text-center">
      {(facilityName || bookingDate) && (
        <div className="mb-3">
          {facilityName && (
            <p className="text-sm font-bold text-[#003B73]">{facilityName}</p>
          )}
          {bookingDate && startTime && endTime && (
            <p className="text-xs text-slate-600 tabular-nums mt-0.5">
              {bookingDate} • {startTime}–{endTime}
            </p>
          )}
        </div>
      )}

      <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-xs">
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt={`QR Code untuk ${reservationId}`}
            width={size}
            height={size}
            className="block rounded"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex items-center justify-center bg-slate-100 rounded text-slate-400"
          >
            <QrCode className="w-10 h-10 animate-pulse" />
          </div>
        )}
      </div>

      <div className="mt-3 w-full space-y-1.5">
        <div className="text-xs text-slate-500">
          Booking ID:{" "}
          <span className="font-mono font-semibold text-slate-800">
            {reservationId}
          </span>
        </div>
        <div className="flex items-center justify-center gap-1.5">
          <code className="text-xs font-mono bg-white px-2.5 py-1 rounded border border-slate-200 text-[#003B73] font-semibold">
            {qrToken}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
            title="Salin QR Token untuk Kiosk"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Disalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
