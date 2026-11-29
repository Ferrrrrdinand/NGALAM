import React, { useState } from 'react';
import { 
  Search, AlertCircle, Users, CheckCircle, CreditCard, ArrowLeft, Tag, 
  ShieldCheck, Printer, Wrench, Banknote, QrCode, Building2, Smartphone 
} from 'lucide-react';
import { formatRp } from '../../utils/api';

const PAYMENT_CATEGORIES = [
  {
    category: 'Metode Pembayaran Resmi Workshop',
    methods: [
      { id: 'Tunai (Cash)', label: 'Tunai / Cash Counter', sublabel: 'Bayar tunai di meja kasir workshop', icon: Banknote, color: 'text-emerald-600', badge: 'Cash' },
      { id: 'Transfer Bank BRI', label: 'Bank Rakyat Indonesia (BRI)', sublabel: 'Rekening Resmi Workshop NGALAM FIX PRO', icon: Building2, color: 'text-blue-700', badge: 'BRI' },
    ]
  }
];

export default function CashierTab({
  bookingSearchInput,
  setBookingSearchInput,
  handleSearchBookingCode,
  bookingSearchError,
  paymentOrder,
  setPaymentOrder,
  paymentForm,
  setPaymentForm,
  handleSettlePayment,
  handlePreviewReceipt,
  setActiveTab,
  recentTransactions = [],
  onReprintReceipt
}: {
  bookingSearchInput: string;
  setBookingSearchInput: (v: string) => void;
  handleSearchBookingCode: (e: any) => void;
  bookingSearchError: string;
  paymentOrder: any;
  setPaymentOrder: (o: any) => void;
  paymentForm: any;
  setPaymentForm: (f: any) => void;
  handleSettlePayment: (e: any, override?: any) => void;
  handlePreviewReceipt: (e: any) => void;
  setActiveTab?: (tab: string) => void;
  recentTransactions?: any[];
  onReprintReceipt?: (tx: any) => void;
}) {
  const updateCosts = (part, service, other) => {
    const subtotal = Math.max(0, part) + Math.max(0, service) + Math.max(0, other);
    let discount = 0;
    if (paymentOrder?.promoCode) {
      const pct = Number(paymentOrder.promoDiscountValue) || 10;
      const minSpend = Number(paymentOrder.promoMinSpend) || 0;
      if (subtotal >= minSpend) {
        discount = Math.round(subtotal * (pct / 100));
        if (paymentOrder.promoMaxDiscount && Number(paymentOrder.promoMaxDiscount) > 0) {
          discount = Math.min(discount, Number(paymentOrder.promoMaxDiscount));
        }
      }
    }
    const finalAmt = Math.max(0, subtotal - discount);
    setPaymentForm({
      ...paymentForm,
      partCost: part,
      serviceCost: service,
      otherCost: other,
      subtotal,
      discountAmount: discount,
      finalAmount: finalAmt
    });
  };
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      
      {/* Header Info */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Kasir &amp; Pelunasan Nota Servis</span>
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Pos Kasir Meja 1
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Tahap Akhir Pelunasan: Cetak struk nota servis kepada pelanggan dan selesaikan pembayaran.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {recentTransactions && recentTransactions.length > 0 && onReprintReceipt && (
              <button
                type="button"
                onClick={() => onReprintReceipt(recentTransactions[0])}
                className="text-[11px] font-bold text-slate-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all"
                title="Buka / Cetak Struk Terakhir yang Telah Diterbitkan"
              >
                <Printer className="w-3.5 h-3.5 text-amber-600" />
                <span>Cetak Nota Terakhir</span>
              </button>
            )}
            <span className="hidden sm:flex text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Garansi Aktif Otomatis</span>
            </span>
          </div>
        </div>

        {/* Banner SOP Singkat Kasir */}
        <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] flex items-center justify-center shrink-0">i</span>
            <span className="text-[11px] font-medium">
              Pastikan pelanggan sudah mendapatkan penjelasan diagnosa unit dan menyetujui total biaya sebelum melakukan penyelesaian transaksi.
            </span>
          </div>
          {setActiveTab && (
            <button
              type="button"
              onClick={() => setActiveTab('walkin')}
              className="text-[11px] font-bold text-amber-800 hover:text-amber-950 underline shrink-0 cursor-pointer"
            >
              &larr; Input / Cek Diagnosa Walk-in
            </button>
          )}
        </div>
      </div>

      {/* Form Pencarian Tiket */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Cari Tiket / Kode Booking</label>
          <p className="text-[11px] text-slate-400">Ketik nomor tiket lengkap (misal: NGF-20261031-4898) atau nomor WhatsApp pelanggan.</p>
        </div>

        <form onSubmit={handleSearchBookingCode} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Contoh: NGF-20261031-4898 atau 08123..."
              value={bookingSearchInput}
              onChange={(e) => setBookingSearchInput(e.target.value)}
              className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent font-mono transition-all placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-slate-900 hover:bg-amber-600 text-white font-medium text-xs rounded-xl shrink-0 transition-all cursor-pointer shadow-xs"
          >
            Cari Tiket
          </button>
        </form>

        {bookingSearchError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{bookingSearchError}</span>
          </div>
        )}
      </div>

      {/* Form Pelunasan / Detail Tiket Terpilih */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">Formulir Pelunasan &amp; Penerbitan Struk</h3>
          {paymentOrder && (
            <button
              onClick={() => setPaymentOrder(null)}
              className="text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
            >
              Reset / Pilih Tiket Lain
            </button>
          )}
        </div>

        {paymentOrder ? (
          <form onSubmit={handleSettlePayment} className="space-y-5">
            
            {/* Target Tiket Info Card */}
            <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Target Tiket Servis</span>
                <span className="text-xs font-mono font-bold bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded text-amber-700">
                  {paymentOrder.id}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900">{paymentOrder.phoneType}</div>
              <div className="text-xs text-slate-600">
                Pelanggan: <strong className="text-slate-800">{paymentOrder.customerName}</strong> ({paymentOrder.whatsapp || '-'})
              </div>
              <div className="text-xs text-slate-500">
                Kerusakan: {paymentOrder.damage || paymentOrder.damageDescription || 'Pemeriksaan umum'}
              </div>
            </div>

            {/* Banner Promo Voucher Servis */}
            {paymentOrder.promoCode && (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-900">
                    <Tag className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wide">
                      Voucher Promo Booking: {paymentOrder.promoCode} ({paymentOrder.promoDiscountValue || 10}% Off)
                    </span>
                  </div>
                  <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                    Dipotong Otomatis By System
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Nama Promo:</span>
                    <strong className="text-slate-900">{paymentOrder.promoName || paymentOrder.promoCode}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Syarat Min. Belanja:</span>
                    <span className="font-semibold text-slate-700">
                      {paymentOrder.promoMinSpend ? formatRp(paymentOrder.promoMinSpend) : 'Rp 100.000'}
                    </span>
                  </div>
                </div>
                <div className="text-[11px] text-amber-800 pt-1 border-t border-amber-200/70 flex items-center justify-between">
                  <span>Status Diskon:</span>
                  <span className={`font-bold ${
                    (Number(paymentForm.subtotal || paymentForm.finalAmount) >= (paymentOrder.promoMinSpend || 0))
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                  }`}>
                    {(Number(paymentForm.subtotal || paymentForm.finalAmount) >= (paymentOrder.promoMinSpend || 0))
                      ? `✅ Memenuhi syarat • Potongan diskon ${paymentOrder.promoDiscountValue || 10}% aktif`
                      : `⚠️ Subtotal belum memenuhi min. belanja (${formatRp(paymentOrder.promoMinSpend || 0)})`}
                  </span>
                </div>
              </div>
            )}

            {/* Banner Mitra Afiliasi */}
            {paymentOrder.affiliateRef ? (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-800">
                  <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wide">
                    Pesanan Referal Mitra Resmi (Komisi 5%)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Mitra Penerima:</span>
                    <strong className="text-slate-900 font-semibold">{paymentOrder.partnerName || paymentOrder.affiliateMitraName || 'Mitra'}</strong>
                    <span className="text-[11px] font-mono text-emerald-700 block">({paymentOrder.affiliateRef})</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Komisi 5% dari Nota:</span>
                    <strong className="text-base text-emerald-700 font-bold">
                      {formatRp(Math.round((Number(paymentForm.finalAmount) || 0) * 0.05))}
                    </strong>
                  </div>
                </div>
                <div className="text-[11px] text-emerald-800 pt-1 border-t border-emerald-200/60 flex items-center justify-between">
                  <span>Status Komisi:</span>
                  <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                    paymentOrder.affiliateCommissionStatus === 'paid' 
                      ? 'bg-emerald-200 text-emerald-900' 
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {paymentOrder.affiliateCommissionStatus === 'paid' ? 'Sudah Dicairkan' : 'Siap Ditambahkan ke Saldo'}
                  </span>
                </div>
              </div>
            ) : null}

            {/* INPUT RINCIAN PEMBIAYAAN (SPAREPART, JASA, LAIN-LAIN) */}
            <div className="space-y-3 p-4 bg-slate-50 border border-slate-200/80 rounded-2xl">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-amber-600" /> Rincian Biaya Servis
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  Rincian tercetak otomatis di struk pembelian
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1. Harga Sparepart */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    1. Harga Sparepart <span className="text-slate-400 font-normal">(Rp)</span>
                  </label>
                  <div className="relative">
                    <span className="text-xs font-bold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">Rp</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      placeholder="0"
                      value={paymentForm.partCost !== undefined ? paymentForm.partCost : ''}
                      onChange={(e) => {
                        const partCost = Math.max(0, Number(e.target.value) || 0);
                        const serviceCost = Number(paymentForm.serviceCost) || 0;
                        const otherCost = Number(paymentForm.otherCost) || 0;
                        updateCosts(partCost, serviceCost, otherCost);
                      }}
                      className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono font-bold text-slate-900"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Biaya suku cadang/part</span>
                </div>

                {/* 2. Harga Jasa */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    2. Harga Jasa <span className="text-rose-500">*</span> <span className="text-slate-400 font-normal">(Rp)</span>
                  </label>
                  <div className="relative">
                    <span className="text-xs font-bold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">Rp</span>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1000"
                      placeholder="100000"
                      value={paymentForm.serviceCost !== undefined ? paymentForm.serviceCost : 100000}
                      onChange={(e) => {
                        const serviceCost = Math.max(0, Number(e.target.value) || 0);
                        const partCost = Number(paymentForm.partCost) || 0;
                        const otherCost = Number(paymentForm.otherCost) || 0;
                        updateCosts(partCost, serviceCost, otherCost);
                      }}
                      className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono font-bold text-slate-900"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Jasa teknisi &amp; lab</span>
                </div>

                {/* 3. Harga Lain-lain (Opsional) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    3. Biaya Lain-lain <span className="text-slate-400 font-normal">(Opsional)</span>
                  </label>
                  <div className="relative">
                    <span className="text-xs font-bold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">Rp</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      placeholder="0"
                      value={paymentForm.otherCost !== undefined ? paymentForm.otherCost : ''}
                      onChange={(e) => {
                        const otherCost = Math.max(0, Number(e.target.value) || 0);
                        const partCost = Number(paymentForm.partCost) || 0;
                        const serviceCost = Number(paymentForm.serviceCost) || 0;
                        updateCosts(partCost, serviceCost, otherCost);
                      }}
                      className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono font-bold text-slate-900"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Tambahan (jika ada)</span>
                </div>
              </div>

              {/* Keterangan Biaya Lain-lain */}
              <div>
                <input
                  type="text"
                  placeholder="Keterangan Biaya Lain-lain (Opsional, cth: Tempered Glass 9D, Lem Seal Waterproof, Baut Khusus)"
                  value={paymentForm.otherCostNotes || ''}
                  onChange={(e) => setPaymentForm({ ...paymentForm, otherCostNotes: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 placeholder:text-slate-400 text-slate-800"
                />
              </div>
            </div>

            {/* Metode Pembayaran Kasir Interaktif & Komprehensif */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                  <span>Pilih Opsi Metode Transaksi Pelunasan:</span>
                </label>
                <span className="text-[10.5px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                  Terpilih: <strong className="text-slate-900">{paymentForm.paymentMethod || 'Tunai (Cash)'}</strong>
                </span>
              </div>

              {/* Grid Pilihan Kartu Metode Transaksi Berdasarkan Kategori */}
              <div className="space-y-3">
                {PAYMENT_CATEGORIES.map((cat, cIdx) => (
                  <div key={cIdx} className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      {cat.category}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {cat.methods.map((m) => {
                        const Icon = m.icon;
                        const isSelected = paymentForm.paymentMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentForm({ ...paymentForm, paymentMethod: m.id })}
                            className={`flex items-start gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/30 shadow-xs'
                                : 'bg-white hover:bg-slate-50/80 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                              isSelected ? 'bg-amber-500 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
                            }`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className={`text-xs font-bold truncate ${
                                  isSelected ? 'text-amber-950 font-black' : 'text-slate-800'
                                }`}>
                                  {m.label}
                                </span>
                                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded shrink-0 ${
                                  isSelected ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {m.badge}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                {m.sublabel}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Cadangan Dropdown Select Native agar fleksibel atau jika kasir ingin memilih cepat */}
              <div className="pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400">Atau pilih dari daftar lengkap:</span>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                    className="flex-1 text-[11px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    {PAYMENT_CATEGORIES.flatMap((c) => c.methods).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.badge})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Rincian Potongan Diskon & Pelunasan Akhir */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider pb-1 border-b border-slate-200">
                Ringkasan Faktur Struk:
              </div>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>• Sparepart:</span>
                <span className="font-mono text-slate-800 font-semibold">{formatRp(Number(paymentForm.partCost) || 0)}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>• Jasa Teknisi:</span>
                <span className="font-mono text-slate-800 font-semibold">{formatRp(Number(paymentForm.serviceCost) || 0)}</span>
              </div>
              {Number(paymentForm.otherCost) > 0 && (
                <div className="flex justify-between items-center text-xs text-slate-600">
                  <span>• Lain-lain {paymentForm.otherCostNotes ? `(${paymentForm.otherCostNotes})` : ''}:</span>
                  <span className="font-mono text-slate-800 font-semibold">{formatRp(Number(paymentForm.otherCost) || 0)}</span>
                </div>
              )}

              <div className="flex justify-between items-center text-xs text-slate-700 pt-1 border-t border-dashed border-slate-200 font-bold">
                <span>Subtotal Pengerjaan:</span>
                <span className="font-mono text-slate-900">
                  {formatRp(Number(paymentForm.subtotal !== undefined ? paymentForm.subtotal : paymentForm.finalAmount) || 0)}
                </span>
              </div>

              {paymentOrder.promoCode && (
                <div className="flex justify-between items-center text-xs text-emerald-700 font-bold py-1 border-t border-dashed border-slate-200">
                  <span className="flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Diskon Promo {paymentOrder.promoCode} ({paymentOrder.promoDiscountValue || 10}%):</span>
                  </span>
                  <span className="font-mono">
                    -{formatRp(Number(paymentForm.discountAmount) || 0)}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
                <span>Total Pelunasan Akhir:</span>
                <span className="font-mono text-base text-amber-700">
                  {formatRp(Number(paymentForm.finalAmount) || 0)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Kasir / Keterangan Tambahan
              </label>
              <input
                type="text"
                placeholder="Misal: Sudah lunas, bonus pasang tempered glass"
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all placeholder:text-slate-400"
              />
            </div>

            {/* Banner Otomatisasi Garansi & Countdown */}
            <div className="p-3.5 bg-emerald-50/90 border border-emerald-300 rounded-xl flex items-start gap-3 text-xs text-emerald-950">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-emerald-900 block">
                  Alur Terbit Struk &amp; Aktivasi Countdown Garansi
                </span>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Anda dapat menekan <strong>Terbitkan &amp; Cetak Struk Dulu</strong> untuk memeriksa/mencetak struk rincian kepada pelanggan. Di dalam struk, terdapat tombol <strong>Klik Lunas</strong> untuk menyelesaikan pembayaran resmi, mencatat komisi mitra, dan mengaktifkan countdown garansi 30 hari.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPaymentOrder(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>

              {/* Tombol Utama: Terbitkan & Cetak Struk Terlebih Dahulu */}
              <button
                type="button"
                onClick={handlePreviewReceipt}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs hover:shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Terbitkan &amp; Cetak Struk Dulu</span>
              </button>

              {/* Tombol Cepat: Langsung Konfirmasi Lunas & Cetak */}
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs hover:shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>
                  {paymentOrder.affiliateRef && paymentOrder.affiliateCommissionStatus !== 'paid'
                    ? 'Langsung Lunas & Komisi 5%'
                    : 'Langsung Konfirmasi Lunas'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="text-center py-12 px-4 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Belum ada tiket servis yang dipilih</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
                Pilih tiket langsung dari antrian servis di tab "Antrian Servis Unit" dengan tombol <strong>Proses</strong> atau masukkan kode tiket pada pencarian di atas.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('orders')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-xl transition-all cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Buka Daftar Antrian Servis</span>
            </button>
          </div>
        )}

        {/* RIWAYAT FAKTUR & NOTA STRUK TERAKHIR UNTUK CETAK CEPAT */}
        {recentTransactions && recentTransactions.length > 0 && onReprintReceipt && (
          <div className="pt-6 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-amber-600" />
                Daftar Struk &amp; Nota Terbit Kasir (Klik untuk Buka/Cetak):
              </span>
              {setActiveTab && (
                <button
                  type="button"
                  onClick={() => setActiveTab('transactions')}
                  className="text-[11px] font-semibold text-amber-700 hover:text-amber-900 underline cursor-pointer"
                >
                  Lihat Seluruh Riwayat Faktur &rarr;
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recentTransactions.slice(0, 4).map((tx, idx) => (
                <div
                  key={tx.id || tx.invoiceNumber || idx}
                  className="p-3 bg-slate-50 hover:bg-amber-50/50 border border-slate-200/80 hover:border-amber-300 rounded-xl transition-all flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[11px] text-amber-700">
                        {tx.invoiceNumber || tx.ticketId || `INV-${idx}`}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                        Lunas
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 truncate mt-0.5">
                      {tx.customerName || 'Pelanggan'} • {tx.phoneType || 'HP'}
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                      Total: {formatRp(tx.totalPaid || tx.amount || 0)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onReprintReceipt(tx)}
                    className="p-2 rounded-lg bg-white hover:bg-amber-500 hover:text-white border border-slate-200 text-slate-700 transition-all cursor-pointer shadow-2xs shrink-0 flex items-center gap-1 text-[11px] font-bold"
                    title="Buka Pratinjau & Cetak Struk Ini"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Struk</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
