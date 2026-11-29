import React, { useState, useEffect } from 'react';
import { 
  X, Stethoscope, Smartphone, AlertTriangle, CheckCircle, 
  XCircle, FileText, Wrench, ArrowRight, ShieldAlert, Sparkles
} from 'lucide-react';
import { fetchApi, formatRp } from '../../utils/api';

interface DiagnosisModalProps {
  order: any;
  onClose: () => void;
  onSuccess: (updatedOrder: any) => void;
  onProceedToCashier?: (order: any) => void;
}

export default function DiagnosisModal({
  order,
  onClose,
  onSuccess,
  onProceedToCashier
}: DiagnosisModalProps) {
  if (!order) return null;

  const [deviceCondition, setDeviceCondition] = useState(order.deviceCondition || '');
  const [diagnosedIssue, setDiagnosedIssue] = useState(order.damage || '');
  const [technicianNotes, setTechnicianNotes] = useState(order.technicianNotes || '');
  const [estimatedCost, setEstimatedCost] = useState<number | string>(order.cost || order.estimatedCost || 250000);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Physical checklist
  const [checks, setChecks] = useState({
    screenDisplay: true,
    touchscreen: true,
    chargingPort: true,
    batteryHealth: true,
    camera: true,
    speakerMic: true,
    bodyScratches: false
  });

  const handleToggleCheck = (key: keyof typeof checks) => {
    setChecks(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDecision = async (decision: 'proceed' | 'cancel') => {
    setSaving(true);
    setErrorMsg('');

    try {
      const conditionSummary = [
        deviceCondition ? `Kondisi Fisik: ${deviceCondition}` : '',
        `Pengecekan: Layar=${checks.screenDisplay ? 'OK' : 'Bermasalah'}, Sentuh=${checks.touchscreen ? 'OK' : 'Bermasalah'}, Cas=${checks.chargingPort ? 'OK' : 'Bermasalah'}, Baterai=${checks.batteryHealth ? 'OK' : 'Drop'}, Kamera=${checks.camera ? 'OK' : 'Bermasalah'}, Suara/Mic=${checks.speakerMic ? 'OK' : 'Bermasalah'}, Lecet Body=${checks.bodyScratches ? 'Ada' : 'Mulus'}`
      ].filter(Boolean).join(' | ');

      const numericCost = Number(estimatedCost) || 0;

      let payload: any = {
        damage: diagnosedIssue || order.damage,
        deviceCondition: conditionSummary,
        technicianNotes,
        cost: numericCost,
        diagnosedAt: new Date().toISOString()
      };

      if (decision === 'proceed') {
        // Lanjut Servis -> Masuk antrian Kasir / Menunggu Pembayaran & Pengerjaan
        payload = {
          ...payload,
          status: 'Menunggu Pembayaran',
          serviceDecision: 'proceed',
          currentStep: 2, // Diagnosa selesai, siap proses lab & kasir
          statusText: 'Diagnosa Selesai - Disetujui Pelanggan (Menunggu Pembayaran/Kasir)'
        };
      } else {
        // Tidak Jadi Servis -> Dibatalkan, tetap tersimpan di database
        payload = {
          ...payload,
          status: 'Batal Servis',
          serviceDecision: 'cancelled',
          cancelledAt: new Date().toISOString(),
          statusText: 'Tidak Jadi Servis (Dibatalkan setelah Diagnosa Meja Kasir)'
        };
      }

      const res = await fetchApi(`/api/orders/${order.id}`, {
        method: 'PUT',
        body: payload
      });

      if (res.ok && res.data.success) {
        const updated = res.data.data || { ...order, ...payload };
        onSuccess(updated);

        if (decision === 'proceed' && onProceedToCashier) {
          onProceedToCashier(updated);
        } else {
          onClose();
        }
      } else {
        setErrorMsg(res.data?.message || 'Gagal menyimpan hasil diagnosa.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Koneksi ke server bermasalah.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 text-white flex items-center justify-between border-b border-amber-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base text-white">Diagnosa Meja Kasir &amp; Fisik Unit</h3>
                <span className="font-mono text-xs font-bold text-amber-300 bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 rounded">
                  {order.id}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Cek keluhan, kondisi fisik smartphone, dan tentukan apakah servis dilanjutkan atau dibatalkan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Ringkasan Data Tiket */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Nama Pelanggan:</span>
              <strong className="text-slate-900 text-sm">{order.customerName}</strong>
              <span className="text-[11px] text-slate-500 font-mono block mt-0.5">{order.whatsapp || '-'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Tipe / Model HP:</span>
              <strong className="text-amber-700 text-sm flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                {order.phoneType}
              </strong>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Metode: {order.serviceMethod || 'Walk-in Workshop'}
              </span>
            </div>
          </div>

          {/* Form Pengecekan Checklist Fisik */}
          <div className="space-y-2">
            <label className="font-bold text-slate-900 block text-xs">
              Pengecekan Komponen &amp; Fisik Awal (Inspeksi Meja):
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: 'screenDisplay', label: 'Tampilan Layar LCD/OLED' },
                { key: 'touchscreen', label: 'Respon Sentuh (Touch)' },
                { key: 'chargingPort', label: 'Konektor Cas (Port)' },
                { key: 'batteryHealth', label: 'Status Daya Baterai' },
                { key: 'camera', label: 'Kamera Depan/Belakang' },
                { key: 'speakerMic', label: 'Speaker & Mikrofon' },
                { key: 'bodyScratches', label: 'Lecet / Dent Casing Body' },
              ].map(item => {
                const isChecked = checks[item.key as keyof typeof checks];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleToggleCheck(item.key as keyof typeof checks)}
                    className={`p-2.5 rounded-xl border text-left font-medium transition-all flex items-center justify-between cursor-pointer ${
                      isChecked 
                        ? 'bg-amber-50/70 border-amber-300 text-amber-950 font-bold' 
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-[11px]">{item.label}</span>
                    <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black ${
                      isChecked ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}>
                      {isChecked ? '✓' : '×'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail Kerusakan & Kondisi HP */}
          <div className="space-y-3">
            <div>
              <label className="font-bold text-slate-900 block mb-1">
                Keluhan / Kerusakan yang Ditemukan (Hasil Diagnosa):
              </label>
              <textarea
                rows={2}
                value={diagnosedIssue}
                onChange={(e) => setDiagnosedIssue(e.target.value)}
                placeholder="Contoh: LCD bergaris ungu, baterai kembung, IC power panas..."
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="font-bold text-slate-900 block mb-1">
                Catatan Fisik HP Tambahan (Kondisi Unit Masuk):
              </label>
              <input
                type="text"
                value={deviceCondition}
                onChange={(e) => setDeviceCondition(e.target.value)}
                placeholder="Contoh: Kaca retak pojok kanan atas, tombol volume agak keras, unit tanpa backdoor..."
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="font-bold text-slate-900 block mb-1">
                Estimasi Biaya Reparasi / Penggantian Sparepart (Rp):
              </label>
              <input
                type="number"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                placeholder="250000"
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs font-mono font-bold text-slate-900"
              />
            </div>
          </div>

          {/* Konsekuensi Pilihan Info Box */}
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-slate-700 space-y-1">
            <span className="font-bold text-amber-900 flex items-center gap-1.5 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Alur Keputusan Servis:
            </span>
            <p className="text-[11px] leading-relaxed text-slate-600">
              • <strong>Lanjut Servis</strong>: Tiket langsung dimajukan ke antrian <em>Menunggu Pembayaran (Kasir)</em> untuk penerbitan nota/pembayaran dan lanjut ke lab.<br />
              • <strong>Tidak Jadi Servis</strong>: Tiket ditandai <em>Batal Servis</em>. Unit dikeluarkan dari antrian aktif namun riwayat inspeksi tetap tersimpan permanen di database.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-200 font-semibold transition-all cursor-pointer text-xs"
          >
            Tutup Modal
          </button>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            {/* Tombol Tidak Jadi Servis */}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('cancel')}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold transition-all text-xs cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-4 h-4 text-rose-600" />
              <span>Tidak Jadi Servis</span>
            </button>

            {/* Tombol Lanjut Servis */}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('proceed')}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black rounded-xl shadow-md shadow-amber-500/20 transition-all text-xs cursor-pointer disabled:opacity-50"
            >
              <CheckCircle className="w-4 h-4 text-slate-950" />
              <span>{saving ? 'Menyimpan...' : 'Lanjut Servis (Ke Kasir)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
