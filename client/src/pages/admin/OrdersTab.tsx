import React, { useState } from 'react';
import NLoadingSpinner from '../../components/NLoadingSpinner';
import { 
  Search, FileSpreadsheet, AlertCircle, 
  Clock, CheckCircle2, ChevronRight,
  Filter, Smartphone, Wrench, Stethoscope, XCircle
} from 'lucide-react';
import { formatRp } from '../../utils/api';
import DiagnosisModal from './DiagnosisModal';

export default function OrdersTab({
  searchTerm,
  setSearchTerm,
  handleExportExcel,
  loading,
  filteredOrders,
  warranties = [],
  onSelectOrderForPayment,
  onGoToWarranty,
  onOrderUpdated
}: {
  searchTerm: string;
  setSearchTerm: (s: string) => void;
  handleExportExcel: () => void;
  loading: boolean;
  filteredOrders: any[];
  warranties?: any[];
  onSelectOrderForPayment: (order: any) => void;
  onGoToWarranty?: (id?: string) => void;
  onOrderUpdated?: (order: any) => void;
}) {
  // Mode antrian aktif murni secara default:
  // Menyembunyikan unit yang sudah lunas atau sudah selesai diambil, dan yang batal servis.
  const [statusFilter, setStatusFilter] = useState<'queue' | 'all' | 'in_progress' | 'cancelled' | 'paid'>('queue');
  const [selectedDiagnoseOrder, setSelectedDiagnoseOrder] = useState<any>(null);

  // Helper identifikasi status
  const isCancelled = (o: any) => 
    o.status === 'Batal Servis' || o.serviceDecision === 'cancelled' || (typeof o.statusText === 'string' && o.statusText.toLowerCase().includes('tidak jadi'));

  const isCompletedAndPaid = (o: any) => 
    Boolean(o.paid || o.currentStep === 5 || (typeof o.statusText === 'string' && o.statusText.toLowerCase().includes('lunas')));

  // Antrian Aktif Meja: Belum lunas, belum selesai, dan belum dibatalkan
  const activeQueueOrders = filteredOrders.filter(o => !isCancelled(o) && !isCompletedAndPaid(o));
  const inProgressOrders = filteredOrders.filter(o => !isCancelled(o) && !isCompletedAndPaid(o) && (o.currentStep || 1) >= 2);
  const cancelledOrders = filteredOrders.filter(o => isCancelled(o));
  const paidCompletedOrders = filteredOrders.filter(o => isCompletedAndPaid(o));

  // Filter display
  const displayedOrders = filteredOrders.filter(o => {
    if (statusFilter === 'queue') {
      // HANYA antrian aktif yang belum ditangani/belum lunas/belum batal
      return !isCancelled(o) && !isCompletedAndPaid(o);
    }
    if (statusFilter === 'in_progress') {
      return !isCancelled(o) && !isCompletedAndPaid(o) && (o.currentStep || 1) >= 2;
    }
    if (statusFilter === 'cancelled') {
      return isCancelled(o);
    }
    if (statusFilter === 'paid') {
      return isCompletedAndPaid(o);
    }
    return true; // 'all'
  });

  const getStepBadge = (order: any) => {
    if (isCancelled(order)) {
      return { label: 'Batal Servis', color: 'bg-rose-50 text-rose-700 border-rose-200' };
    }
    const step = order.currentStep || 1;
    switch (step) {
      case 1:
        return { label: 'Step 1: Antrian Intake', color: 'bg-amber-50 text-amber-800 border-amber-300' };
      case 2:
        return { label: 'Step 2: Selesai Diagnosa', color: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 3:
        return { label: 'Step 3: Pengerjaan Lab', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
      case 4:
        return { label: 'Step 4: Quality Check', color: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 5:
        return { label: 'Step 5: Selesai Siap Ambil', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      default:
        return { label: `Step ${step}`, color: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 4 TOP KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-amber-300 shadow-xs hover:border-amber-400 transition-all flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">Antrian Aktif Masuk</span>
            <div className="text-2xl font-black text-slate-900">{activeQueueOrders.length}</div>
            <span className="text-[11px] text-slate-400 font-medium">Menunggu diagnosa &amp; penanganan</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
            <Smartphone className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider block">Sedang Dikerjakan</span>
            <div className="text-2xl font-black text-blue-600">{inProgressOrders.length}</div>
            <span className="text-[11px] text-slate-400 font-medium">Proses teknisi di lab</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
            <Wrench className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-rose-600 uppercase tracking-wider block">Tidak Jadi Servis</span>
            <div className="text-2xl font-black text-rose-600">{cancelledOrders.length}</div>
            <span className="text-[11px] text-slate-400 font-medium">Tersimpan di riwayat</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
            <XCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider block">Selesai / Lunas</span>
            <div className="text-2xl font-black text-emerald-600">{paidCompletedOrders.length}</div>
            <span className="text-[11px] text-slate-400 font-medium">Tuntas di kasir &amp; workshop</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari nomor antrian / tiket (NGF-...), nama pelanggan, atau tipe HP..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all placeholder:text-slate-400"
            />
          </div>

          {/* Export Action */}
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel</span>
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100 text-xs">
          <span className="text-slate-400 flex items-center gap-1 mr-2 text-[11px] font-medium shrink-0">
            <Filter className="w-3.5 h-3.5" /> Tampilkan:
          </span>
          {[
            { id: 'queue', label: `🎯 Antrian Masuk Aktif (${activeQueueOrders.length})` },
            { id: 'in_progress', label: `Proses Lab (${inProgressOrders.length})` },
            { id: 'paid', label: `Selesai & Lunas (${paidCompletedOrders.length})` },
            { id: 'cancelled', label: `Tidak Jadi Servis (${cancelledOrders.length})` },
            { id: 'all', label: `Seluruh Tiket (${filteredOrders.length})` },
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id as any)}
              className={`px-3 py-1.5 rounded-lg font-medium text-xs whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-slate-900 text-white shadow-xs font-bold'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* TABLE CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden transition-all">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-slate-100 font-bold border-b border-slate-700 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-4 px-5">Tiket Servis</th>
                <th className="py-4 px-5">Pelanggan</th>
                <th className="py-4 px-5">Perangkat &amp; Kerusakan</th>
                <th className="py-4 px-5">Progres &amp; Diagnosa</th>
                <th className="py-4 px-5">Estimasi Biaya</th>
                <th className="py-4 px-5 text-center">Status</th>
                <th className="py-4 px-5 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <NLoadingSpinner size="md" text="Memuat data tiket servis..." />
                  </td>
                </tr>
              ) : displayedOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="max-w-xs mx-auto space-y-2">
                      <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-semibold text-slate-700">
                        {statusFilter === 'queue' ? 'Tidak ada unit dalam antrian masuk saat ini' : 'Tidak ada tiket yang cocok'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {statusFilter === 'queue' 
                          ? 'Semua unit telah selesai ditangani, dilunasi kasir, atau dibatalkan.' 
                          : 'Coba ubah kata kunci pencarian atau ganti filter.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                displayedOrders.map((o, rowIdx) => {
                  const stepBadge = getStepBadge(o);
                  const cancelled = isCancelled(o);
                  const completed = isCompletedAndPaid(o);

                  return (
                    <tr key={o.id} className={`transition-colors group hover:bg-amber-50/40 ${rowIdx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}`}>
                      
                      {/* Ticket Number */}
                      <td className="py-3.5 px-5 align-top">
                        <span className="font-mono font-bold text-amber-600 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded text-[11px] inline-block">
                          {o.id}
                        </span>
                        {o.date && (
                          <span className="block text-[10px] text-slate-400 mt-1">{o.date}</span>
                        )}
                        {(() => {
                          const w = warranties?.find(item => item.orderId === o.id || item.ticketId === o.id);
                          if (w) {
                            return (
                              <button
                                type="button"
                                onClick={() => onGoToWarranty && onGoToWarranty(w.ticketId || o.id)}
                                className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded mt-1 transition-colors cursor-pointer text-left"
                                title={`Klik untuk cek garansi ${w.id}`}
                              >
                                🛡️ {w.id} ({w.warrantyDays || 30} Hari)
                              </button>
                            );
                          }
                          if ((Number(o.currentStep || o.step || 1) >= 4 || o.paid) && !cancelled) {
                            return (
                              <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-800 bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 rounded mt-1">
                                🛡️ Garansi Aktif (30 Hari)
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </td>

                      {/* Customer Info */}
                      <td className="py-3.5 px-5 align-top">
                        <span className="text-slate-900 block font-semibold text-xs leading-snug">
                          {o.customerName}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {o.whatsapp || '-'}
                        </span>
                      </td>

                      {/* Phone & Issue */}
                      <td className="py-3.5 px-5 align-top max-w-xs">
                        <span className="font-medium text-slate-900 block">{o.phoneType}</span>
                        <span className="text-[11px] text-slate-600 line-clamp-1 mt-0.5" title={o.damage}>
                          {o.damage || 'Pemeriksaan umum meja 1'}
                        </span>
                        {o.deviceCondition && (
                          <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded px-1.5 py-0.5 block mt-1 line-clamp-1" title={o.deviceCondition}>
                            🔍 {o.deviceCondition}
                          </span>
                        )}
                        {o.promoCode && (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                              🏷️ Promo: {o.promoCode} ({o.promoDiscountValue || 10}% Off)
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Step Badge & Diagnosa Info */}
                      <td className="py-3.5 px-5 align-top">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${stepBadge.color}`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                          {stepBadge.label}
                        </span>
                        {o.statusText && (
                          <span className="block text-[10px] text-slate-400 mt-1 max-w-[170px] leading-tight line-clamp-2">
                            {o.statusText}
                          </span>
                        )}
                      </td>

                      {/* Cost */}
                      <td className="py-3.5 px-5 align-top font-medium text-slate-900">
                        <span className="font-semibold block">{formatRp(o.cost || 0)}</span>
                        {o.subtotal && o.discountAmount > 0 && (
                          <span className="text-[10px] text-emerald-600 font-semibold block">
                            Hemat {formatRp(o.discountAmount)} ({o.promoCode})
                          </span>
                        )}
                        {o.technician && (
                          <span className="text-[10px] text-slate-400 block mt-0.5 truncate max-w-[120px]">
                            Teknisi: {o.technician}
                          </span>
                        )}
                      </td>

                      {/* Paid / Cancelled Status */}
                      <td className="py-3.5 px-5 align-top text-center">
                        {cancelled ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                            Batal Servis
                          </span>
                        ) : (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            completed 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                              : 'bg-amber-50 text-amber-800 border border-amber-300'
                          }`}>
                            {completed ? 'Lunas / Selesai' : 'Dalam Antrian'}
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-5 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Tombol Diagnosa Meja (Muncul untuk memeriksa keluhan dan kondisi fisik) */}
                          {!completed && !cancelled && (
                            <button
                              type="button"
                              onClick={() => setSelectedDiagnoseOrder(o)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-lg text-xs transition-all cursor-pointer shadow-2xs"
                              title="Diagnosa Keluhan & Cek Kondisi HP"
                            >
                              <Stethoscope className="w-3.5 h-3.5 text-amber-600" />
                              <span>Diagnosa</span>
                            </button>
                          )}

                          {/* Tombol Proses Kasir */}
                          {!cancelled && (
                            <button
                              onClick={() => onSelectOrderForPayment(o)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-amber-600 text-white font-medium rounded-lg text-xs transition-all cursor-pointer shadow-xs"
                            >
                              <span>{completed ? 'Faktur' : 'Kasir'}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Diagnosa Meja Kasir */}
      {selectedDiagnoseOrder && (
        <DiagnosisModal
          order={selectedDiagnoseOrder}
          onClose={() => setSelectedDiagnoseOrder(null)}
          onSuccess={(updated) => {
            if (onOrderUpdated) onOrderUpdated(updated);
            setSelectedDiagnoseOrder(null);
          }}
          onProceedToCashier={(updated) => {
            if (onOrderUpdated) onOrderUpdated(updated);
            setSelectedDiagnoseOrder(null);
            onSelectOrderForPayment(updated);
          }}
        />
      )}
    </div>
  );
}
