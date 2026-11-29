import React, { useState, useRef, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  Smartphone, Battery, Zap, Gem, Camera, PowerOff, 
  Check, CheckCircle2, User, Phone, MapPin, Mail, 
  Tag, Wrench, ShieldCheck, Printer, Share2, 
  RotateCcw, Search, ChevronDown, Plus, X, 
  FileText, Sparkles, Clock, AlertCircle, Eye, Droplet, Volume2, Cpu, Wrench as ToolIcon
} from 'lucide-react';
import { fetchApi, formatRp } from '../../utils/api';
import { LCD_MODELS_BY_BRAND, getLcdEstimate } from '../../data/lcdPrices';
import { getBatteryEstimate } from '../../data/batteryPrices';
import { getFlexibleEstimate } from '../../data/flexiblePrices';

export default function WalkinTab({
  walkin,
  setWalkin,
  walkinSuccess,
  handleWalkinSubmit,
  loadData,
  currentUser,
  onGoToCashier
}: any) {
  // Brand list dengan logo resmi
  const brandsList = [
    {
      id: 'apple',
      name: 'Apple iPhone',
      icon: <img src="/images/brands/apple.svg" alt="Apple" className="w-3.5 h-3.5 object-contain inline-block" />
    },
    {
      id: 'samsung',
      name: 'Samsung',
      icon: <img src="/images/brands/samsung.svg" alt="Samsung" className="h-3 object-contain inline-block" />
    },
    {
      id: 'xiaomi',
      name: 'Xiaomi / Redmi',
      icon: <img src="/images/brands/xiaomi.svg" alt="Xiaomi" className="w-3.5 h-3.5 object-contain inline-block" />
    },
    {
      id: 'poco',
      name: 'POCO',
      icon: <img src="/images/brands/poco.svg" alt="POCO" className="h-3 object-contain inline-block" />
    },
    {
      id: 'oppo',
      name: 'OPPO',
      icon: <img src="/images/brands/oppo.svg" alt="OPPO" className="h-3 object-contain inline-block" />
    },
    {
      id: 'vivo',
      name: 'Vivo',
      icon: <img src="/images/brands/vivo.svg" alt="Vivo" className="h-3 object-contain inline-block" />
    },
    {
      id: 'realme',
      name: 'Realme',
      icon: <img src="/images/brands/realme.svg" alt="Realme" className="w-3.5 h-3.5 object-contain inline-block" />
    },
    {
      id: 'infinix',
      name: 'Infinix',
      icon: <img src="/images/brands/infinix.svg" alt="Infinix" className="h-3 object-contain inline-block" />
    },
    {
      id: 'iqoo',
      name: 'iQOO',
      icon: <img src="/images/brands/iqoo.svg" alt="iQOO" className="h-3 object-contain inline-block" />
    },
    {
      id: 'tecno_itel',
      name: 'Tecno & itel',
      icon: <img src="/images/brands/tecno_itel.svg" alt="Tecno itel" className="h-3 object-contain inline-block" />
    },
    {
      id: 'asus',
      name: 'ASUS ROG',
      icon: <img src="/images/brands/asus.svg" alt="ASUS" className="w-3.5 h-3.5 object-contain inline-block" />
    },
    {
      id: 'others',
      name: 'Lainnya / Pixel',
      icon: <img src="/images/brands/google.svg" alt="Pixel / Lainnya" className="w-3.5 h-3.5 object-contain inline-block" />
    }
  ];

  // Database model smartphone lengkap dari katalog LCD OG Super & Flagship
  const modelsByBrand: Record<string, string[]> = LCD_MODELS_BY_BRAND;

  // Daftar kerusakan & layanan komponen lengkap
  // Seluruh jasa ganti LCD: Flat Rp 100.000. Jasa lainnya: start from Rp 100.000 hingga Rp 1.000.000
  const problemOptions = [
    { 
      id: 'lcd', 
      label: 'Ganti Layar / LCD', 
      desc: 'Jasa pasang flat Rp 100.000 seluruh tipe HP (+ part sesuai model)',
      defaultCost: 100000, 
      warrantyDays: 30,
      icon: <Smartphone className="w-4 h-4 text-sky-500" />
    },
    { 
      id: 'baterai', 
      label: 'Ganti Baterai Original', 
      desc: 'Baterai drop, kembung, boros (Jasa pasang start from Rp 150.000 seluruh tipe HP)',
      defaultCost: 150000, 
      warrantyDays: 90,
      icon: <Battery className="w-4 h-4 text-emerald-500" />
    },
    { 
      id: 'flex_fold', 
      label: 'Fleksibel Z Flip / Fold', 
      desc: 'Fleksibel engsel Samsung Z Flip / Z Fold (Mulai Rp 100.000 / Sesuai List CSV)',
      defaultCost: 150000, 
      warrantyDays: 30,
      icon: <RotateCcw className="w-4 h-4 text-sky-500" />
    },
    { 
      id: 'kaca', 
      label: 'Kaca Retak OCA (Glass)', 
      desc: 'Ganti kaca luar saja, LCD normal (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 30,
      icon: <Gem className="w-4 h-4 text-purple-500" />
    },
    { 
      id: 'charging', 
      label: 'Konektor / Port Cas', 
      desc: 'Tidak bisa cas, longgar (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 14,
      icon: <Zap className="w-4 h-4 text-amber-500" />
    },
    { 
      id: 'kamera', 
      label: 'Kamera & Kaca Lensa', 
      desc: 'Kamera buram, OIS, lensa retak (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 30,
      icon: <Camera className="w-4 h-4 text-rose-500" />
    },
    { 
      id: 'matot', 
      label: 'Mati Total / IC Power', 
      desc: 'Mati total, short sirkuit lab (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 30,
      icon: <PowerOff className="w-4 h-4 text-red-500" />
    },
    { 
      id: 'air', 
      label: 'Pembersihan Kena Air', 
      desc: 'Chemical cleaning sirkuit lab (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 14,
      icon: <Droplet className="w-4 h-4 text-cyan-500" />
    },
    { 
      id: 'speaker', 
      label: 'Speaker & Mic Suara', 
      desc: 'Speaker kresek, suara mati (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 14,
      icon: <Volume2 className="w-4 h-4 text-indigo-500" />
    },
    { 
      id: 'software', 
      label: 'Software & Flash', 
      desc: 'Bootloop, recovery, pola/sandi (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 7,
      icon: <Cpu className="w-4 h-4 text-blue-500" />
    },
    { 
      id: 'casing', 
      label: 'Backdoor / Housing', 
      desc: 'Backdoor pecah, housing bengkok (Start from Rp 100.000 - Rp 1.000.000)',
      defaultCost: 100000, 
      warrantyDays: 30,
      icon: <ToolIcon className="w-4 h-4 text-slate-500" />
    }
  ];

  // Quick physical condition tags for counter offline
  const conditionTags = [
    'Layar Pecah / Retak',
    'Backdoor Retak',
    'Bezel Lecet Pemakaian',
    'Tanpa Kartu SIM',
    'Tanpa Softcase',
    'Unit Masih Bisa Hidup',
    'Mati Total dari Pelanggan',
    'Kamera Depan Masih Normal',
    'Baut Bawah Masih Utuh'
  ];

  // Form State
  const [selectedBrand, setSelectedBrand] = useState('apple');
  const [selectedModel, setSelectedModel] = useState('iPhone 11');
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [customModelInput, setCustomModelInput] = useState('');
  
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [modelSearchQuery, setModelSearchQuery] = useState('');
  const modelDropdownRef = useRef<HTMLDivElement>(null);

  const [selectedProblems, setSelectedProblems] = useState<Set<string>>(new Set(['baterai']));
  const [damageNotes, setDamageNotes] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [district, setDistrict] = useState('Klojen');
  const [email, setEmail] = useState('');
  const [technician, setTechnician] = useState('Teknisi Meja 1 (Lab Layar & Hardware)');
  const [referralCode, setReferralCode] = useState('');
  const [mitraInfo, setMitraInfo] = useState<any>(null);
  const [mitraCheckStatus, setMitraCheckStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [estimatedCost, setEstimatedCost] = useState<number>(250000);
  
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target as Node)) {
        setModelDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const calcEstimatedCost = (problems: Set<string>, brand: string, model: string) => {
    let total = 0;
    problems.forEach((pId) => {
      if (pId === 'lcd') {
        const lcdEst = getLcdEstimate(brand, model);
        if (lcdEst.found) {
          total += lcdEst.totalPrice;
          return;
        }
      }
      if (pId === 'baterai') {
        const battEst = getBatteryEstimate(brand, model);
        if (battEst.found) {
          total += battEst.totalPrice;
          return;
        }
      }
      const match = problemOptions.find(p => p.id === pId);
      if (match) total += match.defaultCost;
    });
    return total > 0 ? total : 100000;
  };

  // Update default model when brand changes
  const handleSelectBrand = (brandId: string) => {
    setSelectedBrand(brandId);
    setIsCustomModel(false);
    const list = modelsByBrand[brandId] || modelsByBrand.apple || [];
    const defaultM = list[0] || 'Smartphone';
    setSelectedModel(defaultM);
    setEstimatedCost(calcEstimatedCost(selectedProblems, brandId, defaultM));
  };

  // Recalculate estimated cost when problem checkboxes change
  const handleToggleProblem = (id: string) => {
    const next = new Set(selectedProblems);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedProblems(next);
    const currentM = isCustomModel ? customModelInput : selectedModel;
    setEstimatedCost(calcEstimatedCost(next, selectedBrand, currentM));
  };

  // Quick append condition tag to physical notes
  const handleAddConditionTag = (tag: string) => {
    if (!damageNotes) {
      setDamageNotes(tag);
    } else if (!damageNotes.includes(tag)) {
      setDamageNotes(prev => `${prev}, ${tag}`);
    }
  };

  // Auto lookup customer if phone number entered
  const handlePhoneBlur = async () => {
    const raw = whatsapp.trim();
    if (!raw || customerName) return;
    try {
      const res = await fetchApi(`/api/customer/lookup?identifier=${encodeURIComponent(raw)}`);
      if (res.ok && res.data && res.data.success && res.data.customer) {
        const c = res.data.customer;
        setCustomerName(c.name || customerName);
        if (c.district) setDistrict(c.district);
        if (c.email) setEmail(c.email);
      }
    } catch (_) {}
  };

  // Live check referral code mitra
  const handleCheckReferral = async () => {
    const code = referralCode.trim().toUpperCase();
    if (!code) {
      setMitraInfo(null);
      setMitraCheckStatus('idle');
      return;
    }
    setMitraCheckStatus('checking');
    try {
      const res = await fetchApi(`/api/mitra/ref/${encodeURIComponent(code)}`);
      if (res.ok && res.data && res.data.success && res.data.mitra) {
        setMitraInfo(res.data.mitra);
        setMitraCheckStatus('valid');
      } else {
        setMitraInfo(null);
        setMitraCheckStatus('invalid');
      }
    } catch {
      setMitraCheckStatus('invalid');
    }
  };

  // Submit Handler: Register walk-in unit directly
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const finalPhoneType = isCustomModel ? (customModelInput.trim() || 'Smartphone') : selectedModel;
    if (!customerName.trim() || !whatsapp.trim() || !finalPhoneType) {
      setErrorMsg('Nama pelanggan, nomor WhatsApp, dan tipe smartphone wajib diisi.');
      return;
    }

    // Prepare problem labels
    const selectedProblemLabels: string[] = [];
    selectedProblems.forEach(pId => {
      const match = problemOptions.find(p => p.id === pId);
      if (match) selectedProblemLabels.push(match.label);
    });

    const fullDamageDescription = [
      selectedProblemLabels.length > 0 ? selectedProblemLabels.join(', ') : 'Servis Komponen Meja 1',
      damageNotes.trim() ? `Catatan: ${damageNotes.trim()}` : ''
    ].filter(Boolean).join(' • ');

    setSubmitting(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        district: district,
        brand: selectedBrand,
        phoneType: finalPhoneType,
        damage: fullDamageDescription,
        problemTags: Array.from(selectedProblems),
        cost: Number(estimatedCost) || 0,
        estimatedCost: Number(estimatedCost) || 0,
        technician: technician || currentUser?.name || 'Teknisi Meja 1',
        referralCode: referralCode.trim().toUpperCase() || '',
        affiliateRef: referralCode.trim().toUpperCase() || '',
        serviceMethod: 'walk_in_meja1',
        currentStep: 1,
        step: 1,
        status: 'Registrasi & Masuk',
        statusText: 'Unit diterima di counter Front Desk Meja 1'
      };

      const res = await fetchApi('/api/orders', {
        method: 'POST',
        body: payload
      });

      if (res.ok && res.data && res.data.success) {
        const orderCreated = res.data.data;
        setCreatedOrder(orderCreated);
        if (loadData) loadData();
      } else {
        setErrorMsg(res.data?.message || 'Gagal menerbitkan tiket walk-in. Silakan coba kembali.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan server saat mendaftarkan unit walk-in.');
    } finally {
      setSubmitting(false);
    }
  };

  // Reset form for next walk-in customer
  const handleResetForm = () => {
    setCreatedOrder(null);
    setCustomerName('');
    setWhatsapp('');
    setEmail('');
    setDamageNotes('');
    setReferralCode('');
    setMitraInfo(null);
    setMitraCheckStatus('idle');
    setIsCustomModel(false);
    setCustomModelInput('');
    setSelectedProblems(new Set(['baterai']));
    setEstimatedCost(250000);
  };

  // Print Slip Tanda Terima Fisik (Thermal Printer Nota Servis)
  const handlePrintSlip = async (order: any) => {
    const printWindow = window.open('', '_blank', 'width=450,height=650');
    if (!printWindow) {
      window.print();
      return;
    }

    const today = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const technician = order.technician || 'bayu';
    const dateStr = `${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()} [${technician}]`;
    const printTimestamp = `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1).toString().padStart(2, '0')}/${today.getFullYear()} ${today.getHours().toString().padStart(2, '0')}.${today.getMinutes().toString().padStart(2, '0')} WIB`;

    const noServis = (order.id || '').replace(/[^0-9]/g, '') || String(Date.now()).slice(-10);
    const phone = order.whatsapp || order.phone || '';
    const maskedPhone = phone.length > 7 ? `${phone.slice(0, 4)}***${phone.slice(-4)}` : phone;

    const isBattery = /baterai|battery/i.test(order.damage || order.damageDescription || '');
    const warrantyDays = isBattery ? 90 : 7;
    const warrantyEndDate = new Date(today.getTime() + warrantyDays * 24 * 60 * 60 * 1000);
    const warrantyStr = `${warrantyDays === 7 ? '1 Minggu' : '3 Bulan'} [${warrantyEndDate.getDate()} ${months[warrantyEndDate.getMonth()]} ${warrantyEndDate.getFullYear().toString().slice(-2)}]`;

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ngalamfixpro.com';
    const qrUrl = `${origin}/lacak?id=${encodeURIComponent(order.id || '')}`;
    
    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(qrUrl, {
        width: 180,
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' }
      });
    } catch (e) {
      console.error(e);
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Nota Servis - ${order.id}</title>
          <style>
            @page { size: 80mm auto; margin: 0; }
            body { 
              font-family: 'Courier New', Courier, monospace; 
              font-size: 11px; 
              line-height: 1.25; 
              margin: 0; 
              padding: 8px 10px; 
              color: #000000; 
              max-width: 78mm; 
            }
            .center { text-align: center; }
            .border-b { border-bottom: 1px dashed #444; padding-bottom: 4px; margin-bottom: 4px; }
            .row { display: grid; grid-template-columns: 85px 10px 1fr; margin: 2px 0; }
            .bold { font-weight: bold; }
            .uppercase { text-transform: uppercase; }
            .title { font-size: 13px; font-weight: bold; letter-spacing: 2px; }
            .brand { font-size: 15px; font-weight: 900; letter-spacing: 1px; }
            .subtitle { font-size: 9.5px; }
            .footer { font-size: 9px; text-align: center; margin-top: 6px; }
            .qr-box { text-align: center; margin: 6px 0; }
            .qr-box img { width: 110px; height: 110px; margin: 0 auto; display: block; }
          </style>
        </head>
        <body>
          <div class="center border-b">
            <div class="title">NOTA SERVIS</div>
            <div class="brand">NGALAM FIX PRO</div>
            <div class="subtitle">Telp. 08113185858 | WA 08113185858</div>
          </div>

          <div class="border-b">
            <div class="row"><span>No. Servis</span><span>:</span><span class="bold">${noServis}</span></div>
            <div class="row"><span>Nama</span><span>:</span><span class="bold uppercase">${order.customerName || 'PELANGGAN'}</span></div>
            <div class="row"><span>Telp. WA</span><span>:</span><span>${maskedPhone}</span></div>
            <div class="row"><span>Tgl Masuk</span><span>:</span><span>${dateStr}</span></div>
            <div class="row"><span>Barang</span><span>:</span><span class="bold uppercase">${order.phoneType || '-'}</span></div>
            <div class="row"><span>S/N</span><span>:</span><span>-</span></div>
            <div class="row"><span>Kelengkapan</span><span>:</span><span>UNIT</span></div>
            <div class="row"><span>Kerusakan</span><span>:</span><span class="uppercase">${order.damage || order.damageDescription || 'PEMERIKSAAN MEJA 1'}</span></div>
            <div class="row"><span>Ket.Tindakan</span><span>:</span><span class="uppercase">${order.damage || 'SERVIS SPESIALIS'}</span></div>
            <div class="row"><span>Catatan</span><span>:</span><span>ANGGA</span></div>
            <div class="row"><span>Biaya Servis</span><span>:</span><span class="bold">Rp ${(Number(order.cost || order.estimatedCost || 0)).toLocaleString('id-ID')}</span></div>
            <div class="row"><span>Uang Muka</span><span>:</span><span>Rp 0</span></div>
            <div class="row"><span>Status Bayar</span><span>:</span><span class="bold">MENUNGGU PEMBAYARAN</span></div>
            <div class="row"><span>Cara Bayar</span><span>:</span><span>Tunai</span></div>
            <div class="row"><span>Garansi</span><span>:</span><span class="bold">${warrantyStr}</span></div>
            <div class="row"><span>Teknisi</span><span>:</span><span>${technician}</span></div>
            <div class="row"><span>QC</span><span>:</span><span>..................</span></div>
            <div class="row"><span>Tgl Ambil</span><span>:</span><span>${dateStr}</span></div>
            <div class="row"><span>Pengambil</span><span>:</span><span class="bold uppercase">${order.customerName || 'PELANGGAN'}</span></div>
          </div>

          <div class="qr-box">
            ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR Code" />` : ''}
            <div style="font-size: 9.5px; font-family: sans-serif; margin-top: 3px;">Scan QR Code ini untuk Cek Online</div>
          </div>

          <div class="footer">
            <div>Dicetak ${technician} [${printTimestamp}]</div>
            <div style="margin-top: 3px;">
              Terima kasih atas kepercayaan Anda telah melakukan servis di<br />
              <strong>NGALAM FIX PRO</strong>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 400);
  };

  // WhatsApp Notification Link Generator
  const generateWhatsAppLink = (order: any) => {
    const rawPhone = String(order.whatsapp || '').replace(/\D/g, '');
    const cleanPhone = rawPhone.startsWith('62') ? rawPhone : rawPhone.startsWith('0') ? '62' + rawPhone.slice(1) : '62' + rawPhone;
    const msg = encodeURIComponent(
      `Halo Kak *${order.customerName || 'Pelanggan'}*,\n\n` +
      `Terima kasih telah mempercayakan perbaikan smartphone Anda di workshop kami *Ngalam Fix Pro*!\n\n` +
      `📋 *TANDA TERIMA PENDAFTARAN UNIT WALK-IN*\n` +
      `• No. Tiket: *${order.id}*\n` +
      `• Perangkat: *${order.phoneType}*\n` +
      `• Kerusakan / Layanan: ${order.damage || order.damageDescription || '-'}\n` +
      `• Estimasi Biaya: Rp ${Number(order.cost || order.estimatedCost || 0).toLocaleString('id-ID')}\n` +
      `• Garansi Resmi: ${/baterai/i.test(order.damage || '') ? '90 Hari Penuh' : '30 Hari Hardware'}\n\n` +
      `🔍 *Pantau Progres Pengerjaan Meja Lab Live:*\n` +
      `https://ngalamfixpro.com/lacak?id=${order.id}\n\n` +
      `Unit Anda sedang masuk antrean meja lab teknisi kami. Tim kami akan segera mengabari saat unit siap diambil di workshop.\n\n` +
      `Workshop Ngalam Fix Pro • Jl. Candi Mendut No.12, Malang`
    );
    return `https://wa.me/${cleanPhone}?text=${msg}`;
  };

  const currentBrandModels = modelsByBrand[selectedBrand] || modelsByBrand.apple;
  const filteredModels = currentBrandModels.filter(m => 
    m.toLowerCase().includes(modelSearchQuery.toLowerCase())
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* 1. Header Banner Kasir Offline & Alur Penerimaan */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/90 shadow-xl relative overflow-hidden space-y-4">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-300"></div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-amber-600" />
                <span>Pendaftaran Unit Masuk Walk-in (Front Desk Offline)</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
                Meja 1 Kasir Counter
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Alur SOP Resmi: Terima unit HP &rarr; Cek &amp; Diagnosa Meja Lab &rarr; Jelaskan opsi &amp; estimasi biaya ke Pelanggan &rarr; Jika Cocok/Setuju, baru lanjut ke Kasir &amp; Pembayaran.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-slate-600 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200 flex items-center gap-1.5 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Standar Diagnosa: 10 - 15 Menit</span>
            </span>
          </div>
        </div>

        {/* ALUR SOP TAHAPAN KASIR & PENERIMAAN UNIT */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-amber-400 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
            <div>
              <span className="font-bold text-slate-900 block text-[11px]">Terima HP Pelanggan</span>
              <p className="text-[10px] text-slate-500 mt-0.5">Admin counter menerima unit di meja intake.</p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-amber-600 text-white font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
            <div>
              <span className="font-bold text-amber-950 block text-[11px]">Diagnosa Awal Meja</span>
              <p className="text-[10px] text-amber-800/80 mt-0.5">Cek fisik, layar, baterai, dan komponen lab.</p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-200 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
            <div>
              <span className="font-bold text-blue-950 block text-[11px]">Jelaskan ke Pelanggan</span>
              <p className="text-[10px] text-blue-800/80 mt-0.5">Terangkan opsi part, estimasi harga &amp; garansi.</p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">4</span>
            <div>
              <span className="font-bold text-emerald-950 block text-[11px]">Cocok &rarr; Kasir / Nota</span>
              <p className="text-[10px] text-emerald-800/80 mt-0.5">Jika cocok, lanjut pembayaran &amp; cetak nota.</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SUCCESS CARD (Saat Tiket Walk-in Berhasil Dibuat) */}
      {createdOrder ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-emerald-400 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 border-2 border-emerald-300 flex items-center justify-center mx-auto shadow-inner">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>
            <span className="text-[11px] font-black text-emerald-700 uppercase tracking-widest block">
              Pendaftaran Unit Offline Berhasil!
            </span>
            <h3 className="text-2xl sm:text-3xl font-black font-mono text-slate-900 tracking-wider">
              {createdOrder.id}
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Unit smartphone <b>{createdOrder.phoneType}</b> milik <b>{createdOrder.customerName}</b> telah resmi terdaftar di sistem antrean Meja Lab Teknisi.
            </p>
          </div>

          {/* Rincian Slip Ringkas */}
          <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200 text-xs space-y-2 text-slate-800 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">Nomor WhatsApp:</span>
              <strong className="text-slate-900">{createdOrder.whatsapp}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tipe Smartphone:</span>
              <strong className="text-slate-900">{createdOrder.phoneType}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Kerusakan / Layanan:</span>
              <span className="font-semibold text-right max-w-xs">{createdOrder.damage || createdOrder.damageDescription}</span>
            </div>
            <div className="flex justify-between border-t border-amber-200/80 pt-2 text-sm font-sans font-bold">
              <span>Estimasi Biaya Awal:</span>
              <span className="text-amber-800">{formatRp(createdOrder.cost || createdOrder.estimatedCost || 0)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-emerald-700 font-sans font-bold">
              <span>Garansi Resmi:</span>
              <span>{/baterai/i.test(createdOrder.damage || '') ? '🛡️ Garansi Baterai 90 Hari' : '🛡️ Garansi Hardware 30 Hari'}</span>
            </div>
          </div>

          {/* Action Buttons: Cetak Slip & Kirim WA & Lanjut Kasir */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
            {onGoToCashier && (
              <button
                type="button"
                onClick={() => onGoToCashier(createdOrder)}
                className="py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 cursor-pointer transition-all"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                <span>Pelanggan Cocok &rarr; Bayar di Kasir</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handlePrintSlip(createdOrder)}
              className="py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>Cetak Tanda Terima</span>
            </button>

            <a
              href={generateWhatsAppLink(createdOrder)}
              target="_blank"
              rel="noreferrer"
              className="py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
            >
              <Share2 className="w-4 h-4 text-white" />
              <span>Kirim Tiket ke WA</span>
            </a>

            <button
              type="button"
              onClick={handleResetForm}
              className="py-3 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4 text-slate-600" />
              <span>+ Input Pendaftaran Baru</span>
            </button>
          </div>
        </div>
      ) : (
        /* 3. MAIN FORM PENDAFTARAN WALK-IN BIASA */
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl p-6 sm:p-8 space-y-8">
          
          {errorMsg && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">

            {/* LANGKAH 1: PILIH MEREK & TIPE SMARTPHONE */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-white text-[11px] font-black flex items-center justify-center">1</span>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                    Pilih Merek &amp; Model Smartphone Pelanggan <span className="text-rose-500">*</span>
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Pilih logo merek untuk menampilkan seri HP</span>
              </div>

              {/* Grid Chips Logo Merek */}
              <div className="flex flex-wrap gap-2">
                {brandsList.map((b) => {
                  const isSelected = selectedBrand === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleSelectBrand(b.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-amber-500 border-amber-600 text-white shadow-md shadow-amber-500/25 scale-102'
                          : 'bg-slate-50 hover:bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                      }`}
                    >
                      {b.icon}
                      <span>{b.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tipe / Seri Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Tipe / Seri Smartphone</span>
                  <button
                    type="button"
                    onClick={() => setIsCustomModel(!isCustomModel)}
                    className="text-[11px] text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {isCustomModel ? '← Pilih dari Daftar Populer' : '✏️ Tipe Tidak Ada? Ketik Manual'}
                  </button>
                </div>

                {isCustomModel ? (
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="Contoh: iPhone 13 Pro Max 256GB Sierra Blue, Samsung Galaxy A73 5G..."
                      value={customModelInput}
                      onChange={(e) => setCustomModelInput(e.target.value)}
                      className="w-full text-xs font-semibold px-4 py-3 rounded-xl border border-amber-300 bg-amber-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-900 placeholder:text-slate-400"
                      autoFocus
                    />
                  </div>
                ) : (
                  <div className="relative w-full" ref={modelDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 transition-all cursor-pointer text-left bg-white ${
                        modelDropdownOpen 
                          ? 'border-amber-500 ring-2 ring-amber-400/20' 
                          : 'border-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Smartphone className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {selectedModel || 'Pilih Tipe Smartphone...'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full hidden sm:inline">
                          {currentBrandModels.length} Tipe Tersedia
                        </span>
                        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${modelDropdownOpen ? 'rotate-180' : ''}`} />
                      </div>
                    </button>

                    {modelDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl bg-white border border-amber-300 shadow-2xl overflow-hidden">
                        <div className="p-2 bg-slate-50 border-b border-slate-200">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              placeholder="Cari tipe model..."
                              value={modelSearchQuery}
                              onChange={(e) => setModelSearchQuery(e.target.value)}
                              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white rounded-lg border border-slate-200 focus:border-amber-500 outline-none text-slate-800"
                              autoFocus
                            />
                          </div>
                        </div>

                        <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                          {filteredModels.map((m) => {
                            const isCurrent = selectedModel === m;
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => {
                                  setSelectedModel(m);
                                  setModelDropdownOpen(false);
                                  setModelSearchQuery('');
                                  setEstimatedCost(calcEstimatedCost(selectedProblems, selectedBrand, m));
                                }}
                                className={`w-full flex items-center justify-between px-4 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                                  isCurrent ? 'bg-amber-50 text-amber-900 font-bold border-l-4 border-amber-500' : 'text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span>{m}</span>
                                {isCurrent && <Check className="w-3.5 h-3.5 text-amber-600" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* LANGKAH 2: PILIH KERUSAKAN & LAYANAN KOMPONEN */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-white text-[11px] font-black flex items-center justify-center">2</span>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                    Gejala Kerusakan &amp; Layanan Komponen <span className="text-rose-500">*</span>
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Bisa pilih lebih dari satu kendala</span>
              </div>

              {/* Grid Opsi Kerusakan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {problemOptions.map((item) => {
                  const isChecked = selectedProblems.has(item.id);
                  const isLcd = item.id === 'lcd';
                  const isBattery = item.id === 'baterai';
                  const currentPhone = isCustomModel ? customModelInput : selectedModel;
                  const lcdEst = isLcd ? getLcdEstimate(selectedBrand, currentPhone) : null;
                  const battEst = isBattery ? getBatteryEstimate(selectedBrand, currentPhone) : null;
                  const displayCost = (isLcd && lcdEst && lcdEst.found) 
                    ? lcdEst.totalPrice 
                    : (isBattery && battEst && battEst.found)
                    ? battEst.totalPrice
                    : item.defaultCost;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleProblem(item.id)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        isChecked 
                          ? 'bg-amber-50/70 border-amber-400 shadow-xs' 
                          : 'bg-slate-50/50 hover:bg-white border-slate-200'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-lg flex items-center justify-center mt-0.5 shrink-0 ${
                        isChecked ? 'bg-amber-500 text-white' : 'border border-slate-300 bg-white'
                      }`}>
                        {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            {item.icon}
                            <span>{item.label}</span>
                          </span>
                          <span className="text-[11px] font-mono font-bold text-amber-800">
                            {formatRp(displayCost)}
                          </span>
                        </div>
                        {isLcd && lcdEst && lcdEst.found ? (
                          <p className="text-[10px] text-amber-700 font-semibold mt-0.5 truncate">
                            Part: {lcdEst.formattedPartPrice} + Jasa Flat 100k (OG Super)
                          </p>
                        ) : isBattery && battEst && battEst.found ? (
                          <p className="text-[10px] text-emerald-700 font-semibold mt-0.5 truncate">
                            Part: {battEst.formattedPartPrice} + Jasa Start from 150k (Original)
                          </p>
                        ) : (
                          <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                            {item.desc}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Physical Condition Tags */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-bold text-slate-500 block">
                  Tag Cepat Kondisi Fisik Unit Saat Diterima (Klik untuk menambahkan):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {conditionTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleAddConditionTag(tag)}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 border border-slate-200 transition-colors cursor-pointer"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Catatan Fisik / Keluhan Tambahan */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Kondisi Fisik &amp; Kronologi Kerusakan
                </label>
                <textarea
                  rows={2}
                  placeholder="Contoh: Layar retak sudut kanan bawah, bezel lecet pemakaian, tanpa kartu SIM, kondisi awal masih bisa dicas..."
                  value={damageNotes}
                  onChange={(e) => setDamageNotes(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-800 placeholder:text-slate-400"
                />
              </div>

              {/* Estimasi Biaya Reparasi Awal (Editable) */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 block">
                    Estimasi Biaya Awal Disepakati Pelanggan (Rp)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Otomatis terakumulasi dari checklist komponen, dapat disesuaikan manual oleh kasir.
                  </span>
                </div>

                <div className="relative w-full sm:w-48">
                  <span className="text-xs font-bold text-amber-900 absolute left-3 top-1/2 -translate-y-1/2">Rp</span>
                  <input
                    type="number"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(Number(e.target.value) || 0)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-amber-300 bg-white font-mono text-sm font-black text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>

            {/* LANGKAH 3: DATA PELANGGAN OFFLINE */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-white text-[11px] font-black flex items-center justify-center">3</span>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                    Data Kontak Pelanggan Walk-in <span className="text-rose-500">*</span>
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Notifikasi nomor tiket dikirim ke WhatsApp ini</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nomor WhatsApp Aktif <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      placeholder="08123456789 (Ketik lalu klik luar untuk cek pelanggan lama)"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      onBlur={handlePhoneBlur}
                      className="w-full text-xs font-mono font-bold pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Lengkap Pelanggan <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Bpk. Ferdinand / Ibu Dewi"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full text-xs font-bold pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Wilayah / Kecamatan Malang
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-800"
                  >
                    <option value="Klojen">Klojen (Pusat Kota)</option>
                    <option value="Lowokwaru">Lowokwaru (Area Kampus UB/UM/Polinema)</option>
                    <option value="Blimbing">Blimbing / Araya</option>
                    <option value="Sukun">Sukun / Gadang</option>
                    <option value="Kedungkandang">Kedungkandang / Sawojajar</option>
                    <option value="Kota Batu">Kota Wisata Batu</option>
                    <option value="Kabupaten Malang">Kabupaten Malang (Singosari, Lawang, Kepanjen)</option>
                    <option value="Luar Kota">Tamu / Luar Kota Malang</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email Pelanggan (Opsional)
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      placeholder="email@pelanggan.com (Opsional)"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-800 placeholder:text-slate-400"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* LANGKAH 4: MEJA LAB & REKOMENDASI MITRA */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-white text-[11px] font-black flex items-center justify-center">4</span>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                    Penugasan Meja Lab &amp; Referral Driver
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Teknisi / Meja Lab Penanggungjawab
                  </label>
                  <select
                    value={technician}
                    onChange={(e) => setTechnician(e.target.value)}
                    className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-slate-800"
                  >
                    <option value="Teknisi Meja 1 (Lab Layar & Hardware)">Teknisi Meja 1 (Lab Layar &amp; Hardware)</option>
                    <option value="Teknisi Meja 2 (Lab Baterai & Charging)">Teknisi Meja 2 (Lab Baterai &amp; Charging)</option>
                    <option value="Teknisi Meja 3 (Lab Mesin, IC & Soldering)">Teknisi Meja 3 (Lab Mesin, IC &amp; Soldering)</option>
                    <option value="Front Desk Meja 1">Front Desk / Meja 1 Intake</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                    <span>Kode Referral Mitra / Driver</span>
                    <span className="text-[10px] text-amber-700 font-bold">Bagi Hasil Otomatis</span>
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-amber-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="MTR-ROHMAN-5678 (Kosongkan jika mandiri)"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        onBlur={handleCheckReferral}
                        className="w-full text-xs font-mono font-bold pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase text-amber-700"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCheckReferral}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 font-bold text-xs cursor-pointer transition-colors"
                    >
                      Cek
                    </button>
                  </div>
                  {mitraCheckStatus === 'valid' && mitraInfo && (
                    <span className="text-[11px] font-bold text-emerald-700 mt-1 block">
                      ✨ Rekomendasi Mitra: {mitraInfo.name} ({mitraInfo.code || mitraInfo.referralCode})
                    </span>
                  )}
                  {mitraCheckStatus === 'invalid' && (
                    <span className="text-[11px] text-rose-600 mt-1 block font-semibold">
                      ⚠️ Kode mitra tidak terdaftar di sistem.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-4 border-t border-slate-100">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 text-white font-black text-sm shadow-xl shadow-amber-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <RotateCcw className="w-4 h-4 animate-spin" />
                    <span>Menerbitkan Tiket Antrian Masuk Meja 1...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 stroke-[3]" />
                    <span>Daftarkan Unit Walk-in &amp; Terbitkan Tiket Resmi Meja 1</span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-slate-400 text-center mt-2.5 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Unit otomatis masuk ke antrean Step 1 Meja Lab Teknisi dan siap dicetak tanda terima fisiknya.</span>
              </p>
            </div>

          </form>
        </div>
      )}

    </div>
  );
}
