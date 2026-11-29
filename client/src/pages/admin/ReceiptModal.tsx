import React, { useEffect, useState } from 'react';
import { Printer, X, ShieldCheck, CheckCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { formatRp } from '../../utils/api';

interface ReceiptModalProps {
  receiptTx: any;
  setReceiptTx: (tx: any) => void;
  printAreaRef?: any;
  handlePrint: () => void;
  onConfirmSettle?: (tx: any) => void;
}

export default function ReceiptModal({
  receiptTx,
  setReceiptTx,
  printAreaRef,
  onConfirmSettle
}: ReceiptModalProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');

  // Pastikan mengambil kode tiket asli tiket servis (misal: NGF-20261124-2331) atau nomor invoice
  const ticketId = receiptTx 
    ? String(receiptTx.ticketId || receiptTx.orderId || receiptTx.id || receiptTx.invoiceNumber || receiptTx.invoiceNo || 'NGF-SERVIS')
    : '';

  // URL Lacak Online langsung mengisi input & otomatis mencari tiket
  const qrTarget = typeof window !== 'undefined'
    ? `${window.location.origin}/lacak?id=${encodeURIComponent(ticketId)}`
    : `https://ngalamfixpro.com/lacak?id=${encodeURIComponent(ticketId)}`;

  useEffect(() => {
    if (!receiptTx) return;
    let isMounted = true;
    try {
      QRCode.toDataURL(qrTarget, {
        width: 220,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      })
        .then((url) => {
          if (isMounted) setQrCodeUrl(url);
        })
        .catch((err) => console.error('[Struk QR Error]', err));
    } catch (e) {
      console.error('[Struk QR Exception]', e);
    }
    return () => {
      isMounted = false;
    };
  }, [qrTarget, receiptTx]);

  if (!receiptTx) return null;

  const isPaid = receiptTx.isPaid !== false && receiptTx.status !== 'Menunggu Pelunasan (Draft Struk)';

  // Format data with safe fallback null checks
  // Gunakan kode tiket servis HP resmi (contoh: NGF-20261124-2331) sebagai No. Servis
  const noServis = String(
    receiptTx.ticketId || 
    receiptTx.orderId || 
    receiptTx.id || 
    receiptTx.invoiceNumber || 
    receiptTx.invoiceNo || 
    ticketId || 
    'NGF-SERVIS'
  ).toUpperCase();
  const customerName = String(receiptTx.customerName || receiptTx.name || 'PELANGGAN').toUpperCase();
  const phone = String(receiptTx.whatsapp || receiptTx.phone || receiptTx.customerPhone || '08113185858');
  
  // Masking phone number exact to photo: 08***5426552
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const maskedPhone = cleanPhone.length > 8 
    ? `${cleanPhone.slice(0, 2)}***${cleanPhone.slice(-7)}` 
    : (phone.length > 7 ? `${phone.slice(0, 4)}***${phone.slice(-4)}` : phone);

  const device = String(receiptTx.phoneType || receiptTx.device || 'SMARTPHONE').toUpperCase();
  const rawTech = String(receiptTx.technician || receiptTx.cashier || receiptTx.cashierName || 'Admin');
  const technician = rawTech.includes('(') ? rawTech.split('(')[0].trim() : rawTech;
  const rawAuthor = String(receiptTx.noteAuthor || receiptTx.csName || 'ADMIN');
  const noteAuthor = rawAuthor.includes('(') ? rawAuthor.split('(')[0].trim() : rawAuthor;
  
  // Format dates: 22 Nov 2026 [bayu]
  const today = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const dateStr = `${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()} [${technician}]`;
  const printTimestamp = `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1).toString().padStart(2, '0')}/${today.getFullYear()} ${today.getHours().toString().padStart(2, '0')}.${today.getMinutes().toString().padStart(2, '0')} WIB`;

  // Warranty calculation: 1 Minggu [29 Nov 2026]
  const isBattery = /baterai|battery/i.test(String(receiptTx.serviceItem || receiptTx.damage || ''));
  const warrantyDays = isBattery ? 90 : 7;
  const warrantyEndDate = new Date(today.getTime() + warrantyDays * 24 * 60 * 60 * 1000);
  const warrantyStr = `${warrantyDays === 7 ? '1 Minggu' : warrantyDays === 90 ? '3 Bulan' : '1 Bulan'} [${warrantyEndDate.getDate()} ${months[warrantyEndDate.getMonth()]} ${warrantyEndDate.getFullYear().toString().slice(-2)}]`;

  // Pricing
  const totalAmount = Number(receiptTx.totalPaid || receiptTx.amount || receiptTx.cost || 0);
  const downPayment = Number(receiptTx.downPayment || 0);
  const paymentMethod = /bri/i.test(String(receiptTx.paymentMethod || '')) 
    ? 'Transfer Bank BRI' 
    : (receiptTx.paymentMethod ? String(receiptTx.paymentMethod) : 'Tunai');

  // Kerusakan & Tindakan
  const damageDesc = String(receiptTx.damage || receiptTx.serviceItem || 'GANTI LCD OLED').toUpperCase();
  const actionDesc = String(receiptTx.actionTaken || receiptTx.serviceItem || damageDesc).toUpperCase();

  // Dedicated direct printer function for 58mm thermal printers
  const triggerThermalPrint = () => {
    const printArea = document.getElementById('thermalReceipt');
    if (!printArea) {
      window.print();
      return;
    }

    const htmlContent = printArea.innerHTML;
    const printWindow = window.open('', '_blank', 'width=420,height=700');
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Nota Servis - ${noServis}</title>
          <style>
            @page {
              size: 58mm auto;
              margin: 0;
            }
            body {
              font-family: 'Courier New', Courier, monospace;
              font-size: 11.5px;
              line-height: 1.22;
              margin: 0;
              padding: 4px 6px;
              color: #000000;
              max-width: 58mm;
              background: #ffffff;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-family: inherit;
              font-size: inherit;
              line-height: inherit;
            }
            td {
              padding: 0.5px 0;
              vertical-align: top;
            }
            .label-col {
              width: 95px;
              white-space: nowrap;
            }
            .colon-col {
              width: 8px;
              text-align: center;
            }
            .val-col {
              word-break: break-word;
            }
            .text-center {
              text-align: center;
            }
            .uppercase {
              text-transform: uppercase;
            }
            .font-bold {
              font-weight: bold;
            }
            .header-title {
              font-size: 13.5px;
              font-weight: bold;
              letter-spacing: 2px;
            }
            .header-brand {
              font-size: 15px;
              font-weight: 900;
              letter-spacing: 1.5px;
              margin-top: 2px;
            }
            .header-contact {
              font-size: 10px;
              margin-top: 2px;
              letter-spacing: -0.2px;
              white-space: nowrap;
            }
            .qr-wrapper {
              text-align: center;
              margin: 8px 0 3px 0;
            }
            .qr-wrapper img {
              width: 120px;
              height: 120px;
              margin: 0 auto;
              display: block;
            }
            .qr-caption {
              font-size: 9.5px;
              font-family: Arial, Helvetica, sans-serif;
              margin-top: 3px;
            }
            .footer-info {
              font-size: 9px;
              text-align: center;
              margin-top: 4px;
              line-height: 1.25;
            }
          </style>
        </head>
        <body>
          ${htmlContent}
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 350);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <style>{`
        @media print {
          @page {
            size: 58mm auto;
            margin: 0;
          }
          body * {
            visibility: hidden !important;
          }
          #thermalReceipt, #thermalReceipt * {
            visibility: visible !important;
          }
          #thermalReceipt {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 58mm !important;
            max-width: 58mm !important;
            margin: 0 !important;
            padding: 4px 6px !important;
            background: #ffffff !important;
            color: #000000 !important;
            border: none !important;
            box-shadow: none !important;
            font-family: 'Courier New', Courier, monospace !important;
            font-size: 11.5px !important;
            line-height: 1.22 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="bg-slate-900/90 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-700/80 space-y-4 max-h-[94vh] flex flex-col">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-3.5 no-print shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">
                Preview Nota Servis
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                Format Thermal POS 58mm
              </div>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide uppercase ${
              isPaid ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse'
            }`}>
              {isPaid ? 'LUNAS' : 'DRAFT'}
            </span>
          </div>
          <button
            onClick={() => setReceiptTx(null)}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Container with stylized paper preview */}
        <div className="flex-1 overflow-y-auto px-1 py-1 custom-scrollbar">
          {/* THERMAL RECEIPT CONTAINER (PERSIS MENYERUPAI STRUK FISIK NGALAM FIX PRO) */}
          <div 
            id="thermalReceipt" 
            ref={printAreaRef} 
            className="bg-white p-5 rounded-2xl font-mono text-[11px] leading-relaxed text-black shadow-2xl max-w-[340px] mx-auto border border-slate-200"
          >
            {/* HEADER STRUK */}
            <div className="text-center pb-2 border-b border-dashed border-gray-400">
              <div className="font-extrabold text-[13px] tracking-widest uppercase">NOTA SERVIS</div>
              <div className="font-black text-[15px] tracking-wider mt-0.5 text-slate-900">NGALAM FIX PRO</div>
              <div className="text-[10px] text-gray-700 font-medium mt-1">
                Telp. 08113185858 | WA 0811318
              </div>
            </div>

            <div className="my-2"></div>

          {/* TABEL DATA SERVIS MENGGUNAKAN TABLE UNTUK KONSISTENSI DI SEMUA PRINTER THERMAL */}
          <table className="w-full text-[11px] leading-[1.25]">
            <tbody>
              <tr>
                <td className="w-[95px] whitespace-nowrap">No. Servis</td>
                <td className="w-[10px] text-center">:</td>
                <td className="font-medium">{noServis}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Nama</td>
                <td className="text-center">:</td>
                <td className="font-medium uppercase">{customerName}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Telp. WA</td>
                <td className="text-center">:</td>
                <td>{maskedPhone}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Tgl Masuk</td>
                <td className="text-center">:</td>
                <td>{dateStr}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Barang</td>
                <td className="text-center">:</td>
                <td className="font-medium uppercase">{device}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">S/N</td>
                <td className="text-center">:</td>
                <td>{receiptTx.serialNumber || receiptTx.imei || ''}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Kelengkapan</td>
                <td className="text-center">:</td>
                <td className="uppercase">{receiptTx.equipment || 'UNIT'}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Kerusakan</td>
                <td className="text-center">:</td>
                <td className="uppercase">{damageDesc}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Ket.Tindakan</td>
                <td className="text-center">:</td>
                <td className="uppercase">{actionDesc}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Catatan</td>
                <td className="text-center">:</td>
                <td className="uppercase">{noteAuthor}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Biaya Servis</td>
                <td className="text-center">:</td>
                <td className="font-medium">{formatRp(totalAmount)}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Uang Muka</td>
                <td className="text-center">:</td>
                <td>{formatRp(downPayment)}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Status Bayar</td>
                <td className="text-center">:</td>
                <td className="font-bold uppercase">{isPaid ? 'LUNAS' : 'MENUNGGU PEMBAYARAN'}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Cara Bayar</td>
                <td className="text-center">:</td>
                <td>{paymentMethod}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Garansi</td>
                <td className="text-center">:</td>
                <td>{warrantyStr}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Teknisi</td>
                <td className="text-center">:</td>
                <td>{technician}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">QC</td>
                <td className="text-center">:</td>
                <td>..................</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Tgl Ambil</td>
                <td className="text-center">:</td>
                <td>{dateStr}</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Pengambil</td>
                <td className="text-center">:</td>
                <td className="font-medium uppercase">{customerName}</td>
              </tr>
            </tbody>
          </table>

          {/* QR CODE AREA */}
          <div className="text-center pt-2 pb-1">
            {qrCodeUrl ? (
              <img 
                src={qrCodeUrl} 
                alt="QR Code Lacak Servis & Garansi" 
                className="w-28 h-28 mx-auto object-contain block"
              />
            ) : (
              <div className="w-28 h-28 mx-auto border border-black flex items-center justify-center text-[10px]">
                QR CODE
              </div>
            )}
            <div className="text-[9.5px] mt-1 font-sans">
              Scan QR Code ini untuk Cek Online
            </div>
          </div>

          {/* FOOTER STRUK */}
          <div className="text-center text-[9px] text-black space-y-0.5 pt-1">
            <div>Dicetak {technician} [{printTimestamp}]</div>
            <div className="pt-0.5 leading-tight">
              Terima kasih atas kepercayaan Anda telah melakukan servis di<br />
              <strong className="tracking-wide text-[10px]">NGALAM FIX PRO</strong>
            </div>
            <div className="pt-1 text-[7.5px] text-gray-500 font-sans tracking-wider uppercase">
              Powered by Fernova System
            </div>
          </div>
        </div>
      </div>

        {/* Action Buttons Sticky Footer */}
        <div className="space-y-2 pt-2 border-t border-slate-700/80 no-print shrink-0">
          {!isPaid && onConfirmSettle ? (
            <button
              type="button"
              onClick={() => onConfirmSettle(receiptTx)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/30 transition-all"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Konfirmasi Lunas &amp; Cetak Struk</span>
            </button>
          ) : null}

          <div className="flex gap-2">
            <button
              onClick={triggerThermalPrint}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 transition-all"
            >
              <Printer className="w-4 h-4 text-slate-950" />
              <span>Cetak Nota Thermal</span>
            </button>
            <button
              onClick={() => setReceiptTx(null)}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs cursor-pointer border border-slate-700 transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
