import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { 
  ShieldCheck, ShieldAlert, Wrench, RefreshCw, 
  LogOut, Plus, 
  Database, Users, Banknote, Menu,
  ClipboardList, History, Gift, UserCheck, UserPlus
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logoImg from "../assets/images/logo-ngalam-fix-pro.jpg";
import fernovaLogo from "../assets/images/fernova-logo.png";
import { fetchApi, formatRp } from "../utils/api";
import "./AdminDashboard.css";

// Subcomponents for tab separation
import OrdersTab from "./admin/OrdersTab";
import TechnicianTab from "./admin/TechnicianTab";
import WalkinTab from "./admin/WalkinTab";
import CashierTab from "./admin/CashierTab";
import TransactionsTab from "./admin/TransactionsTab";
import MitraTab from "./admin/MitraTab";
import CustomersTab from "./admin/CustomersTab";
import PromosTab from "./admin/PromosTab";
import LogsTab from "./admin/LogsTab";
import ServerMonitorTab from "./admin/ServerMonitorTab";
import ReceiptModal from "./admin/ReceiptModal";
import ProspectsTab from "./admin/ProspectsTab";
import WarrantyTab from "./admin/WarrantyTab";
import NLoadingSpinner from "../components/NLoadingSpinner";
export default function AdminDashboard() {
  const { user, loading: authLoading, logoutStaff } = useAuth();
  const navigate = useNavigate();

  const [searchParams, setSearchParams] = useSearchParams();

  // Tab persistence: URL query param (?tab=...) -> localStorage -> default 'orders'
  const initialTab = () => {
    const fromUrl = searchParams.get('tab');
    if (fromUrl) return fromUrl;
    try {
      const fromStorage = localStorage.getItem('ngalam_admin_active_tab');
      if (fromStorage) return fromStorage;
    } catch (_) {}
    return 'orders';
  };

  const [activeTab, setActiveTabState] = useState(initialTab);

  const setActiveTab = (tabId: string) => {
    setActiveTabState(tabId);
    try {
      localStorage.setItem('ngalam_admin_active_tab', tabId);
    } catch (_) {}
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tabId);
      return next;
    }, { replace: true });
  };

  // Sync tab if user navigates back/forward or URL changes
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTabState(tabFromUrl);
      try {
        localStorage.setItem('ngalam_admin_active_tab', tabFromUrl);
      } catch (_) {}
    }
  }, [searchParams]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [promos, setPromos] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [mitras, setMitras] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [prospects, setProspects] = useState<any[]>([]);
  const [warranties, setWarranties] = useState<any[]>([]);
  const [warrantyStats, setWarrantyStats] = useState<any>({});
  const [dbStatus, setDbStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [techFilter, setTechFilter] = useState('all');
  const [techSuccess, setTechSuccess] = useState('');

  // Cashier booking search
  const [bookingSearchInput, setBookingSearchInput] = useState('');
  const [bookingSearchError, setBookingSearchError] = useState('');

  // Payout Modal
  const [payoutModalMitra, setPayoutModalMitra] = useState<any>(null);
  const [payoutAmount, setPayoutAmount] = useState('');

  const handleMitraUpdated = (updated: any) => {
    setMitras((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
  };

  const handleCustomerUpdated = (updated: any) => {
    setCustomers((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
  };

  const handleConvertToWalkin = (prospect: { name: string; phone: string; referralCode?: string }) => {
    setWalkin((prev) => ({
      ...prev,
      customerName: prospect.name || '',
      whatsapp: prospect.phone || '',
      referralCode: prospect.referralCode || ''
    }));
    setActiveTab('walkin');
  };

  // Walk-in form state
  const [walkin, setWalkin] = useState({
    customerName: '',
    whatsapp: '',
    phoneType: 'iPhone 11',
    damage: '',
    estimatedCost: 200000,
    technician: 'Admin Workshop',
    referralCode: ''
  });
  const [walkinSuccess, setWalkinSuccess] = useState('');

  // Cashier payment modal/state
  const [paymentOrder, setPaymentOrder] = useState<any>(null);
  const [paymentForm, setPaymentForm] = useState({
    partCost: 150000,
    serviceCost: 100000,
    otherCost: 0,
    otherCostNotes: '',
    subtotal: 250000,
    discountAmount: 0,
    finalAmount: 250000,
    paymentMethod: 'Tunai (Cash)',
    notes: ''
  });

  // Struk Modal state
  const [receiptTx, setReceiptTx] = useState<any>(null);
  const printAreaRef = useRef<any>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const dashRes = await fetchApi('/api/admin/dashboard');
      if (dashRes.ok && dashRes.data.success) {
        setOrders(dashRes.data.orders || []);
        setTransactions(dashRes.data.transactions || []);
        setPromos(dashRes.data.promos || []);
        setActivityLogs(dashRes.data.activityLogs || []);
        setMitras(dashRes.data.mitras || []);
        setCustomers(dashRes.data.customers || []);
        setProspects(dashRes.data.prospects || []);
        setWarranties(dashRes.data.warranties || []);
        setWarrantyStats(dashRes.data.warrantyStats || {});
        setDbStatus(dashRes.data.dbStatus || null);
        return;
      }

      // Fallback ke endpoint individual bila agregat tidak tersedia
      const [ordRes, dbRes, promoRes, logRes, txRes, mitraRes, custRes, prospectRes, warrRes] = await Promise.all([
        fetchApi('/api/orders'),
        fetchApi('/api/database/status'),
        fetchApi('/api/promos?all=true'),
        fetchApi('/api/activity-logs'),
        fetchApi('/api/finance/transactions'),
        fetchApi('/api/mitra/list'),
        fetchApi('/api/customer/list'),
        fetchApi('/api/admin/prospects'),
        fetchApi('/api/warranties')
      ]);

      if (ordRes.ok && ordRes.data.success) setOrders(ordRes.data.data || []);
      if (dbRes.ok) setDbStatus(dbRes.data);
      if (promoRes.ok && promoRes.data.success) setPromos(promoRes.data.data || []);
      if (logRes.ok && logRes.data.success) setActivityLogs(logRes.data.logs || []);
      if (txRes.ok && txRes.data.success) setTransactions(txRes.data.data || []);
      if (mitraRes.ok && mitraRes.data.success) setMitras(mitraRes.data.data || []);
      if (custRes.ok && custRes.data.success) setCustomers(custRes.data.data || []);
      if (prospectRes.ok && prospectRes.data.success) setProspects(prospectRes.data.data || []);
      if (warrRes.ok && warrRes.data.success) {
        setWarranties(warrRes.data.data || []);
        setWarrantyStats(warrRes.data.stats || {});
      }
    } catch (err) {
      console.error('Error loading dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/admin/login');
      return;
    }
    loadData();
  }, [user, authLoading]);

  // Walk-in submit
  const handleWalkinSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetchApi('/api/orders', {
        method: 'POST',
        body: {
          customerName: walkin.customerName,
          whatsapp: walkin.whatsapp,
          phoneType: walkin.phoneType,
          damage: walkin.damage || 'Pemeriksaan Meja 1',
          cost: Number(walkin.estimatedCost) || 0,
          technician: walkin.technician,
          referralCode: walkin.referralCode || '',
          serviceMethod: 'walk_in_meja1',
          currentStep: 1,
          statusText: 'Unit diterima di counter Meja 1'
        }
      });

      if (res.ok && res.data.success) {
        setWalkinSuccess(`Tiket Walk-in Berhasil Dibuat: ${res.data.data.id}`);
        setWalkin({
          customerName: '',
          whatsapp: '',
          phoneType: 'iPhone 11',
          damage: '',
          estimatedCost: 200000,
          technician: 'Admin Workshop',
          referralCode: ''
        });
        loadData();
        setTimeout(() => setWalkinSuccess(''), 5000);
      }
    } catch {
      alert('Gagal mendaftarkan unit walk-in.');
    }
  };

  const handleUpdateStep = async (orderId, newStep, statusText) => {
    try {
      const stepNames = {
        1: 'Registrasi & Masuk',
        2: 'Diagnosa Meja Lab',
        3: 'Pengerjaan & Sparepart',
        4: 'Siap Diambil di Workshop',
        5: 'Selesai & Sudah Diambil'
      };
      const finalStatus = statusText || stepNames[newStep] || `Step ${newStep}`;
      const res = await fetchApi(`/api/orders/${orderId}`, {
        method: 'PUT',
        body: {
          currentStep: newStep,
          step: newStep,
          status: finalStatus,
          statusText: finalStatus,
          technician: user?.name || user?.username || 'Admin Workshop'
        }
      });
      if (res.ok && res.data.success) {
        setTechSuccess(`Tiket ${orderId} diupdate ke Step ${newStep} (${finalStatus})!`);
        setTimeout(() => setTechSuccess(''), 3000);
        loadData();
      }
    } catch {
      alert('Gagal memperbarui status pengerjaan tiket.');
    }
  };

  // Manual confirmation lookup by Booking Code / Ticket ID / Phone
  const handleSearchBookingCode = (e) => {
    e?.preventDefault();
    setBookingSearchError('');
    const query = bookingSearchInput.trim().toUpperCase();
    if (!query) return;

    const cleanDigits = bookingSearchInput.replace(/\D/g, '');
    const found = orders.find(o => 
      (o.id && o.id.toUpperCase() === query) ||
      (o.whatsapp && o.whatsapp.includes(query)) ||
      (cleanDigits && cleanDigits.length >= 6 && String(o.whatsapp || '').replace(/\D/g, '').includes(cleanDigits))
    );

    if (found) {
      setPaymentOrder(found);
      const rawCost = Number(String(found.cost || found.estimatedCost || '0').replace(/\D/g, '')) || 0;
      const defaultTotal = rawCost > 0 ? rawCost : 250000;
      const defaultService = 100000;
      const defaultPart = Math.max(0, defaultTotal - defaultService);
      const defaultOther = 0;
      const defaultSubtotal = defaultPart + defaultService + defaultOther;

      let discountAmt = 0;
      if (found.promoCode) {
        const discountPct = Number(found.promoDiscountValue) || 10;
        const minSpend = Number(found.promoMinSpend) || 0;
        if (defaultSubtotal >= minSpend) {
          discountAmt = Math.round(defaultSubtotal * (discountPct / 100));
          if (found.promoMaxDiscount && Number(found.promoMaxDiscount) > 0) {
            discountAmt = Math.min(discountAmt, Number(found.promoMaxDiscount));
          }
        }
      }
      const finalAmt = Math.max(0, defaultSubtotal - discountAmt);

      setPaymentForm({
        partCost: defaultPart,
        serviceCost: defaultService,
        otherCost: defaultOther,
        otherCostNotes: '',
        subtotal: defaultSubtotal,
        discountAmount: discountAmt,
        finalAmount: finalAmt,
        paymentMethod: 'Tunai (Cash)',
        notes: found.affiliateRef ? `Komisi Mitra 5%: ${found.partnerName || found.affiliateMitraName || found.affiliateRef}` : ''
      });
      setBookingSearchInput('');
    } else {
      setBookingSearchError(`Nomor tiket / kode booking "${bookingSearchInput}" tidak ditemukan dalam antrian.`);
    }
  };

  // Payout / Tarik Saldo Komisi Mitra
  const handlePayoutSubmit = async (e) => {
    e.preventDefault();
    if (!payoutModalMitra) return;
    try {
      const amt = Number(payoutAmount) || payoutModalMitra.balance;
      const res = await fetchApi('/api/mitra/payout', {
        method: 'POST',
        body: {
          referralCode: payoutModalMitra.referralCode,
          amount: amt,
          note: `Pencairan tunai oleh kasir ${user?.name || user?.username || 'Admin Workshop'}`
        }
      });
      if (res.ok && res.data.success) {
        alert(res.data.message || 'Pencairan saldo komisi mitra berhasil dicatat!');
        setPayoutModalMitra(null);
        setPayoutAmount('');
        loadData();
      } else {
        alert(res.data.message || 'Gagal mencairkan saldo mitra.');
      }
    } catch {
      alert('Koneksi server bermasalah.');
    }
  };

  // 1. Terbitkan & Cetak Struk Terlebih Dahulu (Preview/Draft Struk Kasir)
  const handlePreviewReceipt = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!paymentOrder) return;

    const partCost = Number(paymentForm.partCost) || 0;
    const serviceCost = Number(paymentForm.serviceCost) || 0;
    const otherCost = Number(paymentForm.otherCost) || 0;
    const otherCostNotes = paymentForm.otherCostNotes || '';
    const subtotalCost = (partCost + serviceCost + otherCost) > 0 
      ? (partCost + serviceCost + otherCost) 
      : (Number(paymentForm.subtotal || paymentForm.finalAmount) || 0);
    const discountAmt = Number(paymentForm.discountAmount) || 0;
    const finalCost = Math.max(0, subtotalCost - discountAmt);

    const draftReceipt = {
      invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
      ticketId: paymentOrder.id,
      customerName: paymentOrder.customerName,
      customerPhone: paymentOrder.whatsapp,
      phoneType: paymentOrder.phoneType,
      serviceItem: paymentOrder.damage || paymentOrder.damageDescription || 'Servis Komponen & Hardware',
      partCost,
      serviceCost,
      otherCost,
      otherCostNotes,
      subtotal: subtotalCost,
      baseCost: subtotalCost,
      discountAmount: discountAmt,
      discount: discountAmt,
      promoCode: paymentOrder.promoCode || '-',
      discountPercent: paymentOrder.promoDiscountValue || null,
      totalPaid: finalCost,
      paymentMethod: paymentForm.paymentMethod,
      cashier: user?.name || user?.username || 'Admin Kasir',
      cashierName: user?.name || user?.username || 'Admin Kasir',
      status: 'Menunggu Pelunasan (Draft Struk)',
      isPaid: false,
      createdAt: new Date().toISOString()
    };

    setReceiptTx(draftReceipt);
  };

  // 2. Selesaikan Pembayaran (LUNAS) -> baik dari formulir maupun tombol "Klik Lunas" di struk
  const handleSettlePayment = async (e, overrideData) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetOrder = paymentOrder || (overrideData?.ticketId ? orders.find(o => o.id === overrideData.ticketId) : null);
    if (!targetOrder && !overrideData) return;

    try {
      const partCost = Number(overrideData?.partCost !== undefined ? overrideData.partCost : paymentForm.partCost) || 0;
      const serviceCost = Number(overrideData?.serviceCost !== undefined ? overrideData.serviceCost : paymentForm.serviceCost) || 0;
      const otherCost = Number(overrideData?.otherCost !== undefined ? overrideData.otherCost : paymentForm.otherCost) || 0;
      const otherCostNotes = overrideData?.otherCostNotes || paymentForm.otherCostNotes || '';
      const subtotalCost = (partCost + serviceCost + otherCost) > 0 
        ? (partCost + serviceCost + otherCost)
        : (Number(overrideData?.subtotal || paymentForm.subtotal || paymentForm.finalAmount) || 0);
      const discountAmt = Number(overrideData?.discountAmount !== undefined ? overrideData.discountAmount : paymentForm.discountAmount) || 0;
      const finalCost = Math.max(0, subtotalCost - discountAmt);
      const settlementTimestamp = new Date().toISOString();

      const orderId = targetOrder ? targetOrder.id : overrideData.ticketId;

      // 1. Update Order Status - Garansi aktif dan countdown dimulai dari timestamp pelunasan kasir ini
      const resOrder = await fetchApi(`/api/orders/${orderId}`, {
        method: 'PUT',
        body: {
          paid: true,
          paidAt: settlementTimestamp,
          partCost,
          serviceCost,
          otherCost,
          otherCostNotes,
          subtotal: subtotalCost,
          discountAmount: discountAmt,
          promoCode: targetOrder?.promoCode || overrideData?.promoCode,
          promoDiscountValue: targetOrder?.promoDiscountValue || overrideData?.discountPercent,
          cost: finalCost,
          paymentMethod: overrideData?.paymentMethod || paymentForm.paymentMethod,
          paymentNotes: overrideData?.notes || paymentForm.notes,
          currentStep: 5,
          statusText: 'Pembayaran Lunas di Admin Workshop'
        }
      });

      // 2. Insert into Transactions Ledger
      const resTx = await fetchApi('/api/finance/transactions', {
        method: 'POST',
        body: {
          ticketId: orderId,
          paidAt: settlementTimestamp,
          customerName: targetOrder?.customerName || overrideData?.customerName,
          customerPhone: targetOrder?.whatsapp || overrideData?.customerPhone || '',
          customerEmail: targetOrder?.email || overrideData?.customerEmail || '',
          phoneType: targetOrder?.phoneType || overrideData?.phoneType,
          damage: targetOrder?.damage || overrideData?.serviceItem,
          serviceItem: targetOrder?.damage || overrideData?.serviceItem,
          partCost,
          serviceCost,
          otherCost,
          otherCostNotes,
          baseCost: subtotalCost,
          subtotal: subtotalCost,
          discount: discountAmt,
          discountAmount: discountAmt,
          promoCode: targetOrder?.promoCode || overrideData?.promoCode,
          discountPercent: targetOrder?.promoDiscountValue || overrideData?.discountPercent,
          totalPaid: finalCost,
          paymentMethod: overrideData?.paymentMethod || paymentForm.paymentMethod,
          notes: overrideData?.notes || paymentForm.notes,
          cashier: user?.name || user?.username || 'Admin Kasir',
          isPaid: true,
          status: 'Lunas'
        }
      });

      if (resOrder.ok && resOrder.data.success) {
        const txData = resTx.ok && resTx.data.data ? {
          ...resTx.data.data,
          partCost,
          serviceCost,
          otherCost,
          otherCostNotes,
          subtotal: subtotalCost,
          discountAmount: discountAmt,
          promoCode: targetOrder?.promoCode || overrideData?.promoCode,
          discountPercent: targetOrder?.promoDiscountValue || overrideData?.discountPercent,
          totalPaid: finalCost,
          isPaid: true,
          status: 'Lunas',
          paidAt: settlementTimestamp
        } : {
          invoiceNumber: overrideData?.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
          ticketId: orderId,
          customerName: targetOrder?.customerName || overrideData?.customerName,
          customerPhone: targetOrder?.whatsapp || overrideData?.customerPhone,
          phoneType: targetOrder?.phoneType || overrideData?.phoneType,
          serviceItem: targetOrder?.damage || overrideData?.serviceItem || 'Servis Komponen & Hardware',
          partCost,
          serviceCost,
          otherCost,
          otherCostNotes,
          subtotal: subtotalCost,
          discountAmount: discountAmt,
          promoCode: targetOrder?.promoCode || overrideData?.promoCode,
          discountPercent: targetOrder?.promoDiscountValue || overrideData?.discountPercent,
          totalPaid: finalCost,
          paymentMethod: overrideData?.paymentMethod || paymentForm.paymentMethod,
          cashier: user?.name || 'Admin Kasir',
          isPaid: true,
          status: 'Lunas',
          paidAt: settlementTimestamp,
          createdAt: settlementTimestamp
        };

        setReceiptTx(txData);
        setPaymentOrder(null);
        loadData();
      }
    } catch {
      alert('Gagal memproses pembayaran kasir.');
    }
  };

  // Print Receipt
  const handlePrint = () => {
    window.print();
  };

  // Export excel
  const handleExportExcel = () => {
    window.open('/api/export/transactions/excel', '_blank');
  };

  const filteredOrders = orders.filter((o) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      (o.id && o.id.toLowerCase().includes(s)) ||
      (o.customerName && o.customerName.toLowerCase().includes(s)) ||
      (o.whatsapp && o.whatsapp.includes(s)) ||
      (o.phoneType && o.phoneType.toLowerCase().includes(s))
    );
  });

  const navMenuItems = [
    { section: 'Operasional Utama' },
    { id: 'orders', label: 'Antrian Servis Unit', icon: <ClipboardList className="w-4 h-4 shrink-0" />, count: orders.length },
    { id: 'walkin', label: 'Intake Walk-in Meja 1', icon: <Plus className="w-4 h-4 shrink-0" /> },
    { id: 'prospects', label: 'Log Calon Pelanggan', icon: <UserPlus className="w-4 h-4 shrink-0" />, count: prospects.length },
    { id: 'cashier', label: 'Kasir & Pembayaran', icon: <Banknote className="w-4 h-4 shrink-0" /> },
    { id: 'transactions', label: 'Faktur & Riwayat Kasir', icon: <History className="w-4 h-4 shrink-0" />, count: transactions.length },
    { 
      id: 'warranties', 
      label: 'Klaim & Garansi Servis', 
      icon: <ShieldCheck className="w-4 h-4 shrink-0" />, 
      count: warranties.length 
    },
    
    { section: 'Workshop & Teknisi' },
    { id: 'technician', label: 'Meja Kerja Lab Teknisi', icon: <Wrench className="w-4 h-4 shrink-0" /> },
    { id: 'mitra', label: 'Mitra & Komisi Driver', icon: <Users className="w-4 h-4 shrink-0" />, count: mitras.length },
    { id: 'customers', label: 'Akun Pelanggan (Customer)', icon: <UserCheck className="w-4 h-4 shrink-0" />, count: customers.length },

    { section: 'Promosi & Sistem' },
    { id: 'promos', label: 'Banner & Voucher Promo', icon: <Gift className="w-4 h-4 shrink-0" />, count: promos.length },
    { id: 'logs', label: 'Log Audit Keamanan', icon: <ShieldCheck className="w-4 h-4 shrink-0" />, count: activityLogs.length },
    ...(String(user?.username || '').toLowerCase() === 'ferdinand' || user?.role === 'superadmin' ? [
      { id: 'server', label: 'Server & DB Monitor', icon: <Database className="w-4 h-4 shrink-0 text-amber-400" /> }
    ] : [])
  ];

  if (authLoading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <NLoadingSpinner size="lg" text="Memverifikasi sesi staf..." theme="dark" />
      </div>
    );
  }

  return (
    <div className="admin-layout-root min-h-screen flex bg-slate-100 text-slate-900 font-sans">
      
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR */}
      <aside className={`fixed lg:sticky top-0 left-0 h-screen w-72 bg-slate-950 text-white z-50 flex flex-col shrink-0 border-r border-slate-800 shadow-2xl transition-transform duration-300 ease-in-out ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      }`}>
        
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-800/80 bg-slate-900/60">
          <Link to="/" className="flex items-center gap-3 no-underline text-white">
            <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-amber-500 shadow-lg shadow-amber-500/20 shrink-0">
              <img 
                src={logoImg} 
                alt="Logo Ngalam Fix Pro" 
                className="w-full h-full object-cover" 
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/images/logo-ngalam-fix-pro.jpg"; }}
              />
            </div>
            <div>
              <div className="text-base font-black tracking-tight text-white leading-tight">Ngalam Fix Pro</div>
              <div className="text-[11px] font-extrabold tracking-wider text-amber-400 uppercase mt-0.5">Workshop Console</div>
            </div>
          </Link>
        </div>

        {/* Sidebar Nav Items */}
        <nav className="flex-1 p-3.5 overflow-y-auto flex flex-col gap-1.5">
          {navMenuItems.map((item, idx) => {
            if (item.section) {
              return (
                <div key={idx} className="px-3 pt-3.5 pb-1 text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {item.section}
                </div>
              );
            }

            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`admin-sidebar-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all text-left cursor-pointer ${
                  isActive
                    ? "active bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                    : "text-slate-300 hover:text-white hover:bg-slate-900 border border-transparent"
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate flex-1">{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive 
                      ? "bg-slate-950 text-amber-400" 
                      : "bg-slate-800 text-slate-300"
                  }`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

        </nav>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-900/60">
          <div className="flex items-center gap-3 p-3 bg-slate-900 border border-slate-800 rounded-xl mb-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center font-black text-sm shadow-md shrink-0">
              {(user?.name || user?.username || "A")[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {user?.name || user?.username || "Staf Admin"}
              </div>
              <div className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                {user?.role || "Admin Super"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => { await logoutStaff(); navigate("/admin/login"); }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-bold transition-all border border-red-500/20 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun</span>
          </button>

          {/* Fernova Engineering Watermark */}
          <div className="mt-3 pt-3 border-t border-slate-800/60 flex flex-col items-center justify-center gap-1.5">
            <span className="text-[9.5px] tracking-wider text-slate-500 uppercase font-medium">Platform Architected by</span>
            <img 
              src={fernovaLogo} 
              alt="Fernova" 
              className="h-6 object-contain opacity-90 hover:opacity-100 transition-opacity" 
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = "/images/fernova-logo.png";
              }}
            />
          </div>
        </div>
      </aside>

      {/* RIGHT MAIN WRAPPER */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto bg-slate-50">
        
        {/* TOP BAR */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 sm:px-8 py-4 flex items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Toggle Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {navMenuItems.find(m => m.id === activeTab)?.label || "Dashboard Panel"}
                </h1>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">
                Pusat kendali operasional workshop, intake walk-in kasir &amp; kontrol lab.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Tombol Cepat Cek Garansi Admin */}
            <button
              type="button"
              onClick={() => setActiveTab('warranties')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'warranties'
                  ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                  : 'bg-amber-50 hover:bg-amber-100/80 text-amber-900 border border-amber-200 shadow-2xs'
              }`}
              title="Cek Status Garansi Unit & Kelola Klaim Pelanggan"
            >
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Cek Garansi Unit</span>
            </button>

            {dbStatus && (
              <div 
                title={dbStatus.connected ? "Database PostgreSQL Terhubung & Siap Digunakan" : "Mode Penyimpanan Lokal"}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs ${
                  dbStatus.connected 
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}
              >
                <Database className="w-3.5 h-3.5 text-emerald-600" />
                <span className="inline">
                  {dbStatus.connected ? "Terhubung Database" : "Mode Penyimpanan Lokal"}
                </span>
              </div>
            )}

            <button
              onClick={loadData}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all text-xs flex items-center gap-1.5 font-bold cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
          </div>
        </header>

        {/* CONTENT CONTAINER */}
        <main className="admin-content-body flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto space-y-6">

          {activeTab === "orders" && (
            <OrdersTab
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              handleExportExcel={handleExportExcel}
              loading={loading}
              filteredOrders={filteredOrders}
              warranties={warranties}
              onGoToWarranty={() => setActiveTab('warranties')}
              onOrderUpdated={(updated) => {
                setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
                loadData();
              }}
              onSelectOrderForPayment={(o) => {
                const numericCost = Number(String(o.subtotal || o.cost || o.estimatedCost || "0").replace(/\D/g, "")) || 0;
                const defaultTotal = numericCost > 0 ? numericCost : 250000;
                const defaultService = 100000;
                const defaultPart = Math.max(0, defaultTotal - defaultService);
                const defaultOther = 0;
                const defaultSubtotal = defaultPart + defaultService + defaultOther;

                // Hitung diskon promo otomatis by system jika tiket memiliki promo
                let discountAmt = 0;
                if (o.promoCode) {
                  const discountPct = Number(o.promoDiscountValue) || 10;
                  const minSpend = Number(o.promoMinSpend) || 0;
                  if (defaultSubtotal >= minSpend) {
                    discountAmt = Math.round(defaultSubtotal * (discountPct / 100));
                    if (o.promoMaxDiscount && Number(o.promoMaxDiscount) > 0) {
                      discountAmt = Math.min(discountAmt, Number(o.promoMaxDiscount));
                    }
                  }
                }
                const finalAmt = Math.max(0, defaultSubtotal - discountAmt);

                setPaymentOrder(o);
                setPaymentForm({
                  partCost: defaultPart,
                  serviceCost: defaultService,
                  otherCost: defaultOther,
                  otherCostNotes: '',
                  subtotal: defaultSubtotal,
                  discountAmount: discountAmt,
                  finalAmount: finalAmt,
                  paymentMethod: "Tunai (Cash)",
                  notes: o.promoCode 
                    ? `Promo ${o.promoCode} (${o.promoDiscountValue || 5}%): Diskon ${formatRp(discountAmt)} (Dipotong by system)`
                    : (o.affiliateRef ? `Komisi Mitra 5%: ${o.partnerName || o.affiliateMitraName || o.affiliateRef}` : "")
                });
                setActiveTab("cashier");
              }}
            />
          )}

          {activeTab === "technician" && (
            <TechnicianTab
              orders={orders}
              techSuccess={techSuccess}
              techFilter={techFilter}
              setTechFilter={setTechFilter}
              loading={loading}
              handleUpdateStep={handleUpdateStep}
            />
          )}

          {activeTab === "walkin" && (
            <WalkinTab
              walkin={walkin}
              setWalkin={setWalkin}
              walkinSuccess={walkinSuccess}
              handleWalkinSubmit={handleWalkinSubmit}
              loadData={loadData}
              currentUser={user}
              onGoToCashier={(order) => {
                const numericCost = Number(String(order.subtotal || order.cost || order.estimatedCost || "0").replace(/\D/g, "")) || 0;
                const defaultTotal = numericCost > 0 ? numericCost : 250000;
                const defaultService = 100000;
                const defaultPart = Math.max(0, defaultTotal - defaultService);
                const defaultOther = 0;
                const defaultSubtotal = defaultPart + defaultService + defaultOther;

                let discountAmt = 0;
                if (order.promoCode) {
                  const discountPct = Number(order.promoDiscountValue) || 10;
                  const minSpend = Number(order.promoMinSpend) || 0;
                  if (defaultSubtotal >= minSpend) {
                    discountAmt = Math.round(defaultSubtotal * (discountPct / 100));
                    if (order.promoMaxDiscount && Number(order.promoMaxDiscount) > 0) {
                      discountAmt = Math.min(discountAmt, Number(order.promoMaxDiscount));
                    }
                  }
                }
                const finalAmt = Math.max(0, defaultSubtotal - discountAmt);

                setPaymentOrder(order);
                setPaymentForm({
                  partCost: defaultPart,
                  serviceCost: defaultService,
                  otherCost: defaultOther,
                  otherCostNotes: '',
                  subtotal: defaultSubtotal,
                  discountAmount: discountAmt,
                  finalAmount: finalAmt,
                  paymentMethod: "Tunai (Cash)",
                  notes: order.promoCode 
                    ? `Promo ${order.promoCode} (${order.promoDiscountValue || 5}%): Diskon ${formatRp(discountAmt)} (Dipotong by system)`
                    : (order.affiliateRef ? `Komisi Mitra 5%: ${order.partnerName || order.affiliateMitraName || order.affiliateRef}` : "")
                });
                setActiveTab("cashier");
              }}
            />
          )}

          {activeTab === "prospects" && (
            <ProspectsTab
              prospects={prospects}
              loading={loading}
              onRefresh={loadData}
              onConvertToWalkin={handleConvertToWalkin}
              onToast={(type, msg) => alert(msg)}
            />
          )}

          {activeTab === "cashier" && (
            <CashierTab
              bookingSearchInput={bookingSearchInput}
              setBookingSearchInput={setBookingSearchInput}
              handleSearchBookingCode={handleSearchBookingCode}
              bookingSearchError={bookingSearchError}
              paymentOrder={paymentOrder}
              setPaymentOrder={setPaymentOrder}
              paymentForm={paymentForm}
              setPaymentForm={setPaymentForm}
              handleSettlePayment={handleSettlePayment}
              handlePreviewReceipt={handlePreviewReceipt}
              setActiveTab={setActiveTab}
              recentTransactions={transactions}
              onReprintReceipt={(tx) => setReceiptTx(tx)}
            />
          )}

          {activeTab === "transactions" && (
            <TransactionsTab
              transactions={transactions}
              setTransactions={setTransactions}
              loading={loading}
              handleExportExcel={handleExportExcel}
              setReceiptTx={setReceiptTx}
              warranties={warranties}
              onGoToWarranty={() => setActiveTab('warranties')}
            />
          )}

          {activeTab === "mitra" && (
            <MitraTab
              mitras={mitras}
              loading={loading}
              payoutModalMitra={payoutModalMitra}
              setPayoutModalMitra={setPayoutModalMitra}
              payoutAmount={payoutAmount}
              setPayoutAmount={setPayoutAmount}
              handlePayoutSubmit={handlePayoutSubmit}
              onMitraUpdated={handleMitraUpdated}
              onRefresh={loadData}
              currentUser={user}
            />
          )}

          {activeTab === "customers" && (
            <CustomersTab
              customers={customers}
              loading={loading}
              onCustomerUpdated={handleCustomerUpdated}
              currentUser={user}
              onRefresh={loadData}
            />
          )}

          {activeTab === "warranties" && (
            <WarrantyTab
              warranties={warranties}
              stats={warrantyStats}
              loading={loading}
              onRefresh={loadData}
            />
          )}

          {activeTab === "promos" && (
            <PromosTab promos={promos} onRefresh={loadData} setPromos={setPromos} />
          )}

          {activeTab === "logs" && (
            <LogsTab activityLogs={activityLogs} currentUser={user} onRefresh={loadData} />
          )}

          {activeTab === "server" && (
            <ServerMonitorTab currentUser={user} onLogsCleared={loadData} />
          )}

          <ReceiptModal
            receiptTx={receiptTx}
            setReceiptTx={setReceiptTx}
            printAreaRef={printAreaRef}
            handlePrint={handlePrint}
            onConfirmSettle={(tx) => handleSettlePayment(null, tx)}
          />
        </main>
      </div>

    </div>
  );
}
