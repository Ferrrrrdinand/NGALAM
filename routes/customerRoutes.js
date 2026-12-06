/**
 * NGALAM FIX PRO - Customer Authentication & Portal Routes
 * Dedicated routes for customer login, member registration, personal device service history,
 * 90-day official lab warranty tracking, and PostgreSQL database synchronization.
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getAllOrders } = require('../services/orderService');
const {
  refreshCustomersFromDb,
  findCustomerByIdentifier,
  findCustomerByEmail,
  findCustomerByPhone,
  registerNewCustomer,
  getAllCustomers,
  upsertGoogleCustomer,
  updateCustomerById,
} = require('../services/customerService');
const { readTransactions, refreshTransactionsFromDb } = require('../services/financeService');
const userService = require('../services/userService');
const db = require('../services/db');
const { generateToken, verifyToken } = require('../src/utils/jwt');
const { verifyPassword } = require('../src/utils/security');
const { sendAuthError } = require('../src/utils/authError');
const { isValidEmail, normalizeEmail } = require('../src/utils/phone');
const { authRateLimiter } = require('../src/middlewares/security');
const unregisteredUserService = require('../services/unregisteredUserService');

router.use(async (req, res, next) => {
  try {
    await Promise.all([
      refreshCustomersFromDb(),
      refreshTransactionsFromDb()
    ]);
  } catch (_) {}
  next();
});

// ============================================================
// Google OAuth & Session Helpers
// ============================================================
const OAUTH_STATES = new Map();
const OAUTH_STATE_TTL = 10 * 60 * 1000;

function cleanupOAuthStates() {
  const now = Date.now();
  for (const [state, createdAt] of OAUTH_STATES.entries()) {
    if (now - createdAt > OAUTH_STATE_TTL) OAUTH_STATES.delete(state);
  }
}

function getBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  if (host) return `${proto}://${host}`;
  const configured = (process.env.APP_URL || '').trim();
  return configured ? configured.replace(/\/$/, '') : 'http://localhost:3000';
}

function getGoogleRedirectUri(req) {
  return process.env.GOOGLE_REDIRECT_URI || `${getBaseUrl(req)}/api/customer/auth/google/callback`;
}

function parseAuthCookies(req) {
  const list = {};
  const raw = req.headers.cookie;
  if (!raw) return list;
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    list[key] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return list;
}

function getCustomerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader) return authHeader.replace(/^Bearer\s+/i, '');
  const cookies = parseAuthCookies(req);
  return cookies.ngalam_customer_token || req.query.token || '';
}

function setCustomerTokenCookie(res, token, maxAge) {
  const cookieValue = `ngalam_customer_token=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
  const existing = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', existing ? [].concat(existing, cookieValue) : cookieValue);
}

function buildCustomerSession(cust, tokenInfo, rememberMe, extra = {}) {
  const hasPhone = Boolean(cust.whatsapp && String(cust.whatsapp).trim());
  const refCode = cust.referralCode || (customerService.generateCustomerReferralCode ? customerService.generateCustomerReferralCode(cust) : `MBR-${String(cust.name || 'MEMBER').replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}-${String(cust.whatsapp || '').slice(-4) || '2026'}`);

  return {
    isCustomer: true,
    accountType: cust.accountType || 'customer',
    id: cust.id,
    mitraId: cust.mitraId || '',
    username: cust.username || '',
    referralCode: refCode,
    name: cust.name,
    whatsapp: cust.whatsapp || '',
    email: cust.email || '',
    district: cust.district || '',
    referredByMitra: cust.referredByMitra || '',
    avatar: cust.avatar || '',
    needsPhone: !hasPhone,
    totalOrders: extra.totalOrders || 0,
    activeOrders: extra.activeOrders || 0,
    completedOrders: extra.completedOrders || 0,
    activeWarranties: extra.activeWarranties || 0,
    affiliate: {
      referralCode: refCode,
      affiliateUrl: extra.affiliateUrl || `/pesan-servis?ref=${refCode}`,
      commissionRate: 5,
      balance: Number(cust.balance || 0),
      totalCommission: Number(cust.totalCommission || 0),
      withdrawnCommission: Number(cust.withdrawnCommission || 0),
      commissionHistory: Array.isArray(cust.commissionHistory) ? cust.commissionHistory : [],
      bankAccount: cust.bankAccount || '',
      totalReferredOrders: extra.totalReferredOrders || (Array.isArray(extra.referredOrders) ? extra.referredOrders.length : 0),
      referredOrders: extra.referredOrders || []
    },
    databaseConnected: true,
    token: tokenInfo ? tokenInfo.token : '',
    rememberMe: Boolean(rememberMe),
    expiresIn: tokenInfo ? tokenInfo.expiresIn : '',
    maxAge: tokenInfo ? tokenInfo.maxAge : 0,
    loginAt: new Date().toISOString()
  };
}

function isMitraRole(role) {
  return ['mitra', 'ojol', 'kurir'].includes(String(role || '').toLowerCase());
}

function isCustomerRole(role) {
  return ['customer', 'pelanggan'].includes(String(role || '').toLowerCase());
}

function findMitraAccount(identifier) {
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return null;
  return userService.getAllUsers().find((user) => {
    if (!isMitraRole(user.role)) return false;
    const username = String(user.username || '').toLowerCase();
    const email = String(user.email || '').toLowerCase();
    return username === clean || email === clean || phonesMatch(user.phone, clean);
  }) || null;
}

function findMitraById(id) {
  const clean = String(id || '').trim().toLowerCase();
  if (!clean) return null;
  return userService.getAllUsers().find((user) => {
    if (!isMitraRole(user.role)) return false;
    return String(user.id || '').toLowerCase() === clean || String(user.username || '').toLowerCase() === clean;
  }) || null;
}

function buildMitraCustomerData(mitra) {
  return {
    accountType: 'mitra',
    id: mitra.id,
    mitraId: mitra.id,
    username: mitra.username || '',
    name: mitra.name || mitra.username || 'Mitra',
    whatsapp: mitra.phone || '',
    email: mitra.email || '',
    district: '',
    referralCode: mitra.referralCode || '',
    avatar: mitra.avatar || '🛵',
    needsPhone: !mitra.phone
  };
}

async function buildMitraCustomerLogin(req, mitra, rememberMe) {
  const contact = mitra.phone || mitra.email || '';
  const matched = await getCombinedCustomerOrders(
    String(contact).toLowerCase(),
    mitra.phone || '',
    mitra.email || ''
  );
  const formattedList = matched.map(formatCustomerOrder);
  const activeWarrantiesCount = formattedList.filter((order) => order.warranty && order.warranty.isActive).length;
  const jwtInfo = generateToken({
    customerId: mitra.id,
    userId: mitra.id,
    name: mitra.name,
    username: mitra.username,
    whatsapp: mitra.phone || '',
    email: mitra.email || '',
    role: 'customer',
    accountType: 'mitra',
    mitraId: mitra.id
  }, rememberMe);
  const customer = buildCustomerSession(buildMitraCustomerData(mitra), jwtInfo, rememberMe, {
    totalOrders: formattedList.length,
    activeOrders: formattedList.filter((order) => order.step < 5).length,
    completedOrders: formattedList.filter((order) => order.step >= 5).length,
    activeWarranties: activeWarrantiesCount
  });
  return { customer, orders: formattedList, jwtInfo };
}

/**
 * Hitung Status Garansi Resmi Workshop Lab
 * Countdown 30/90 hari resmi dimulai ketika kasir menyelesaikan pembayaran!
 */
function calculateWarranty(orderDateStr, step = 5, ticketId = '', phoneType = '', customerName = '', damageTypeOrDesc = '', statusStr = '', isPaid = false, paidAt = '') {
  // Tentukan durasi garansi: Baterai = 90 Hari, lainnya 7 s/d 30 Hari
  const damageStr = String(damageTypeOrDesc || '').toLowerCase();
  let warrantyDurationDays = 30; // default 1 bulan
  let warrantyTypeLabel = 'Garansi Servis (30 Hari / 1 Bulan)';

  if (/baterai|battery|batre/i.test(damageStr)) {
    warrantyDurationDays = 90; // Khusus Baterai: 90 Hari (3 Bulan)
    warrantyTypeLabel = 'Garansi Baterai Original (90 Hari / 3 Bulan)';
  } else if (/software|virus|malware|flash|bootloop|sandi|pola/i.test(damageStr)) {
    warrantyDurationDays = 7; // Software: 1 Minggu
    warrantyTypeLabel = 'Garansi Software & Sistem (7 Hari / 1 Minggu)';
  } else if (/cas|charge|charger|port|konektor/i.test(damageStr)) {
    warrantyDurationDays = 14; // Port Cas: 2 Minggu
    warrantyTypeLabel = 'Garansi Port Charger (14 Hari / 2 Minggu)';
  } else {
    warrantyDurationDays = 30; // LCD, OLED, Kaca OCA, Fleksibel, IC Motherboard, Kamera OIS: 1 Bulan
    warrantyTypeLabel = 'Garansi Servis Hardware (30 Hari / 1 Bulan)';
  }

  const sText = String(statusStr || '').toLowerCase();
  const isCompletedOrPaid = isPaid === true ||
    Boolean(paidAt) ||
    sText.includes('lunas') ||
    (parseInt(step, 10) >= 5 && (sText.includes('selesai') || sText.includes('ambil')));

  const formatDate = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const cleanNum = String(ticketId).replace(/[^0-9]/g, '').slice(-8) || `${warrantyDurationDays}D`;
  const warrantyCode = `GAR-${warrantyDurationDays}D-${cleanNum}`;

  // JIKA BELUM LUNAS DI KASIR: Countdown belum berjalan
  if (!isCompletedOrPaid) {
    return {
      warrantyCode,
      warrantyTypeLabel,
      durationDays: warrantyDurationDays,
      startDate: 'Belum Mulai (Menunggu Pelunasan)',
      endDate: `+${warrantyDurationDays} Hari setelah kasir menyelesaikan pembayaran`,
      daysRemaining: warrantyDurationDays,
      isExpired: false,
      isActive: false,
      countdownStarted: false,
      isPendingCompletion: true,
      statusLabel: `⏳ Garansi Siaga (Countdown ${warrantyDurationDays} Hari mulai ketika kasir menyelesaikan pembayaran)`,
      statusBadgeClass: 'pending',
      coverage: 'Garansi Komponen/Sparepart Asli, Kalibrasi Hardware & Bebas Biaya Jasa Pemasangan Ulang',
      claimWaUrl: '#'
    };
  }

  // JIKA SUDAH LUNAS: Countdown 30/90 hari berjalan sejak waktu kasir menyelesaikan pembayaran!
  let paymentDate = new Date();
  const dateCandidate = paidAt || orderDateStr;
  if (dateCandidate) {
    const parsed = new Date(dateCandidate);
    if (!isNaN(parsed.getTime())) {
      paymentDate = parsed;
    }
  }

  const startDate = new Date(paymentDate);
  const endDate = new Date(startDate.getTime() + (warrantyDurationDays * 24 * 60 * 60 * 1000));
  const today = new Date();

  const diffTime = endDate.getTime() - today.getTime();
  const daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const isExpired = diffTime <= 0;

  const startDateFormatted = formatDate(startDate);
  const endDateFormatted = formatDate(endDate);

  let statusLabel = '';
  let statusBadgeClass = '';
  if (!isExpired) {
    statusLabel = `🛡️ ${warrantyTypeLabel} Aktif (Sisa ${daysRemaining} Hari • Dimulai saat pelunasan kasir)`;
    statusBadgeClass = 'active';
  } else {
    statusLabel = `⚠️ Masa Garansi ${warrantyDurationDays} Hari Telah Berakhir (${endDateFormatted})`;
    statusBadgeClass = 'expired';
  }

  // Pre-filled WhatsApp claim message
  const waText = encodeURIComponent(
    `Halo Admin & CS Ngalam Fix Pro,\n\nSaya ingin klaim ${warrantyTypeLabel} untuk unit servis saya:\n` +
    `• Nomor Tiket: ${ticketId || '-'}\n` +
    `• Tipe Smartphone: ${phoneType || '-'}\n` +
    `• Nama Pemilik: ${customerName || '-'}\n` +
    `• Kode Sertifikat: ${warrantyCode}\n` +
    `• Masa Berlaku: s/d ${endDateFormatted} (Sisa ${daysRemaining} Hari)\n\n` +
    `Mohon dibantu jadwal pengecekan unit di workshop. Terima kasih!`
  );
  const claimWaUrl = `https://wa.me/628113185858?text=${waText}`;

  return {
    warrantyCode,
    warrantyTypeLabel,
    durationDays: warrantyDurationDays,
    startDate: startDateFormatted,
    endDate: endDateFormatted,
    daysRemaining: daysRemaining,
    isExpired: isExpired,
    isActive: !isExpired,
    countdownStarted: true,
    isPendingCompletion: false,
    statusLabel,
    statusBadgeClass,
    coverage: 'Garansi Komponen/Sparepart Asli, Kalibrasi Hardware & Bebas Biaya Jasa Pemasangan Ulang',
    claimWaUrl
  };
}

// Helper to format order for transparent customer tracking & member area
function formatCustomerOrder(o) {
  if (!o) return null;
  const step = parseInt(o.step || o.currentStep || 1, 10);
  const statusStr = o.status || o.statusText || '';
  const costStr = typeof o.cost === 'string' && o.cost
    ? o.cost
    : o.estimatedCost ? `Rp ${Number(o.estimatedCost).toLocaleString('id-ID')}` : 'Rp 250.000';

  const ticketId = o.id || 'NGF-TICKET';
  const phoneType = o.phoneType || o.brandModel || 'Smartphone';
  const customerName = o.customerName || o.name || 'Pelanggan Ngalam Fix Pro';
  const damageText = o.damageDescription || o.damage || o.damageType || (Array.isArray(o.problemTags) ? o.problemTags.join(' ') : 'Servis Komponen');
  const isPaid = Boolean(o.paid || o.paidAt || (typeof o.statusText === 'string' && o.statusText.toLowerCase().includes('lunas')) || (typeof o.status === 'string' && o.status.toLowerCase().includes('lunas')));
  const warranty = calculateWarranty(o.createdAt || o.paidAt, step, ticketId, phoneType, customerName, damageText, statusStr, isPaid, o.paidAt);

  return {
    id: ticketId,
    customerName: customerName,
    whatsapp: o.whatsapp || o.customerWa || o.phone || o.customerPhone || '',
    email: o.email || '',
    district: o.district || o.domicile || o.address || 'Malang Raya',
    phoneType: phoneType,
    modelColor: o.modelColor || '',
    damageDescription: o.damageDescription || o.damage || (Array.isArray(o.problemTags) ? o.problemTags.join(', ') : 'Servis Komponen & Hardware'),
    technician: typeof o.technician === 'string' ? o.technician : (o.assignedTechnician ? o.assignedTechnician.name : 'Workshop Meja 1'),
    cost: costStr,
    duration: o.duration || o.estimatedDuration || o.estimatedTime || '30 - 60 Menit',
    status: statusStr || 'Registrasi & Masuk',
    step: step,
    diagnoseNote: o.diagnoseNote || o.technicianNotes || 'Unit sedang dalam penanganan teknisi meja lab workshop.',
    createdAt: o.createdAt || 'Baru Masuk',
    warranty: warranty,
    isPartner: !!o.isPartner,
    partnerName: o.partnerName || ''
  };
}

/**
 * Normalisasi nomor telepon Indonesia (mengubah +62 / 62 menjadi format standar 08...)
 */
function normalizePhone(val) {
  if (!val) return '';
  let digits = String(val).replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = '0' + digits.slice(2);
  } else if (!digits.startsWith('0') && digits.length >= 9) {
    digits = '0' + digits;
  }
  return digits;
}

function phonesMatch(p1, p2) {
  const norm1 = normalizePhone(p1);
  const norm2 = normalizePhone(p2);
  if (!norm1 || !norm2) return false;
  if (norm1 === norm2) return true;
  if (norm1.length >= 9 && norm2.length >= 9) {
    return norm1.slice(-9) === norm2.slice(-9);
  }
  return false;
}

/**
 * Helper untuk mengambil seluruh riwayat servis gabungan (Orders + POS Transactions)
 */
async function getCombinedCustomerOrders(cleanId, additionalWa = '', additionalEmail = '') {
  const rawOrders = await getAllOrders();
  const rawTransactions = readTransactions();

  const matched = [];
  const seenIds = new Set();
  const targetId = (cleanId || '').toLowerCase();
  const targetWa = additionalWa || cleanId;
  const targetEmail = (additionalEmail || '').toLowerCase();

  // 1. Dari data orders.json / Tiket Servis
  rawOrders.forEach(o => {
    const id = (o.id || '').toLowerCase();
    const wa = o.whatsapp || o.customerWa || o.phone || o.customerPhone || '';
    const email = (o.email || '').toLowerCase();

    let isMatch = false;
    if (id === targetId || id.includes(targetId)) isMatch = true;
    if (phonesMatch(wa, targetWa) || phonesMatch(wa, targetId)) isMatch = true;
    if (email && (email === targetId || (targetEmail && email === targetEmail))) isMatch = true;

    if (isMatch) {
      const orderId = (o.id || '').toUpperCase();
      if (!seenIds.has(orderId)) {
        seenIds.add(orderId);
        matched.push(o);
      }
    }
  });

  // 2. Dari data transactions.json (Faktur Kasir Workshop yang selesai)
  rawTransactions.forEach(tx => {
    const ticketId = (tx.ticketId || tx.invoiceNumber || '').toUpperCase();
    if (seenIds.has(ticketId)) return;

    const wa = tx.customerPhone || '';
    const email = (tx.customerEmail || '').toLowerCase();

    let isMatch = false;
    if (ticketId.toLowerCase() === targetId) isMatch = true;
    if (phonesMatch(wa, targetWa) || phonesMatch(wa, targetId)) isMatch = true;
    if (email && (email === targetId || (targetEmail && email === targetEmail))) isMatch = true;

    if (isMatch) {
      seenIds.add(ticketId);
      matched.push({
        id: ticketId,
        customerName: tx.customerName || 'Pelanggan Ngalam Fix Pro',
        whatsapp: tx.customerPhone || '-',
        email: tx.customerEmail || '',
        district: 'Malang',
        phoneType: tx.phoneType || 'Smartphone',
        modelColor: '',
        damageDescription: tx.serviceItem || 'Servis Komponen & Hardware',
        technician: tx.technician || 'Workshop Lab',
        cost: `Rp ${Number(tx.totalPaid || 0).toLocaleString('id-ID')}`,
        duration: 'Selesai',
        status: 'Selesai & Lunas Kasir',
        step: 5,
        diagnoseNote: `Faktur kasir resmi: ${tx.invoiceNumber} via ${tx.paymentMethod}. Pengerjaan selesai dan terproteksi garansi resmi lab (${/baterai|battery/i.test(tx.serviceItem || '') ? '90 Hari Baterai' : '7 s/d 30 Hari'}).`,
        createdAt: tx.displayTime || tx.paidAt
      });
    }
  });

  return matched;
}

/**
 * Helper untuk mengambil daftar pesanan yang direferensikan oleh kode afiliasi member
 */
async function getReferredOrdersForMember(refCode) {
  if (!refCode) return [];
  const cleanRef = String(refCode).trim().toUpperCase();
  const allOrders = await getAllOrders();
  const matched = [];
  const seenIds = new Set();

  allOrders.forEach(o => {
    if (o.affiliateRef && String(o.affiliateRef).trim().toUpperCase() === cleanRef) {
      const orderId = String(o.id || '').toUpperCase();
      if (!seenIds.has(orderId)) {
        seenIds.add(orderId);
        const costNum = Number(o.cost || o.totalPaid || o.estimatedCost || 0);
        const commAmt = Number(o.affiliateCommission) || Math.round(costNum * 0.05);
        const isPaid = Boolean(o.paid || (o.currentStep >= 5 || o.step >= 5) || o.affiliateCommissionStatus === 'paid');
        matched.push({
          id: orderId,
          ticketId: orderId,
          customerName: o.customerName || 'Teman Member',
          phoneType: o.phoneType || o.brandModel || 'Smartphone',
          cost: costNum,
          commissionAmount: commAmt,
          commissionRate: 5,
          isPaid,
          status: isPaid ? 'Lunas & Komisi Siap Cair' : 'Menunggu Pelunasan di Kasir',
          createdAt: o.createdAt || 'Baru Masuk'
        });
      }
    }
  });

  return matched;
}

// POST /api/customer/register
router.post('/register', async (req, res) => {
  try {
    const { name, whatsapp, email = '', district = 'Klojen, Kota Malang', pin = '', password = '', referredByMitra = '' } = req.body;
    const secret = String(password || pin || '').trim();
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi.' });
    }
    if (!whatsapp || !whatsapp.trim()) {
      return res.status(400).json({ success: false, message: 'Nomor WhatsApp aktif wajib diisi.' });
    }
    if (secret.length < 6) {
      return res.status(400).json({ success: false, message: 'Password wajib diisi minimal 6 karakter.' });
    }

    const cleanWa = normalizePhone(whatsapp);
    const cleanEmail = normalizeEmail(email);
    if (!cleanWa || cleanWa.length < 9 || cleanWa.length > 15) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PHONE',
        field: 'whatsapp',
        message: 'Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx.'
      });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EMAIL',
        field: 'email',
        message: 'Format email tidak valid.'
      });
    }

    const existingPhone = findCustomerByPhone(cleanWa);
    if (existingPhone) {
      return res.status(409).json({
        success: false,
        alreadyRegistered: true,
        code: 'CUSTOMER_PHONE_TAKEN',
        field: 'whatsapp',
        message: `Nomor WhatsApp/telepon (${cleanWa}) sudah terdaftar sebagai akun member atas nama "${existingPhone.name}". Setiap member wajib memiliki nomor telepon yang berbeda dan unik untuk mendapatkan akses member. Silakan langsung masuk.`
      });
    }

    const existingEmail = cleanEmail ? findCustomerByEmail(cleanEmail) : null;
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        alreadyRegistered: true,
        code: 'CUSTOMER_EMAIL_TAKEN',
        field: 'email',
        message: `Email sudah terdaftar sebagai member (${existingEmail.name}). Silakan langsung masuk.`
      });
    }

    await userService.refreshUsersFromDb();
    const registeredUser = userService.findUser(cleanWa) || (cleanEmail ? userService.findUser(cleanEmail) : null);
    if (registeredUser) {
      const isMitra = isMitraRole(registeredUser.role);
      const isCustomer = isCustomerRole(registeredUser.role);
      return res.status(409).json({
        success: false,
        code: 'CUSTOMER_PHONE_TAKEN',
        field: userService.findUser(cleanWa) ? 'whatsapp' : 'email',
        message: isCustomer
          ? `Nomor WhatsApp/telepon (${cleanWa}) sudah terdaftar sebagai member. Setiap member wajib memiliki nomor telepon yang berbeda dan unik.`
          : isMitra
          ? 'Kontak ini sudah terdaftar sebagai mitra. Masuk ke portal pelanggan menggunakan username atau nomor WhatsApp akun mitra Anda.'
          : 'Kontak ini sudah terdaftar sebagai akun staf. Gunakan kontak lain.'
      });
    }

    const newCust = await registerNewCustomer({
      name,
      whatsapp: cleanWa,
      email: cleanEmail,
      district,
      password: secret,
      pin: secret,
      referredByMitra,
      registeredVia: 'Portal Pelanggan Web'
    });

    const matched = await getCombinedCustomerOrders(cleanWa.toLowerCase(), cleanWa, cleanEmail);
    const formattedList = matched.map(formatCustomerOrder);
    const activeWarrantiesCount = formattedList.filter(o => o.warranty && o.warranty.isActive).length;

    const isRememberReg = req.body.rememberMe === true || req.body.rememberMe === 'true' || req.body.remember === true;
    const regJwtInfo = generateToken({
      customerId: newCust.id || newCust.whatsapp,
      name: newCust.name,
      whatsapp: newCust.whatsapp,
      email: newCust.email,
      role: 'customer'
    }, isRememberReg);

    const customerSession = {
      isCustomer: true,
      id: newCust.id,
      name: newCust.name,
      whatsapp: newCust.whatsapp,
      email: newCust.email,
      district: newCust.district,
      referredByMitra: newCust.referredByMitra || '',
      needsPhone: !newCust.whatsapp,
      totalOrders: formattedList.length,
      activeOrders: formattedList.filter(o => o.step < 5).length,
      completedOrders: formattedList.filter(o => o.step >= 5).length,
      activeWarranties: activeWarrantiesCount,
      databaseConnected: true,
      token: regJwtInfo.token,
      rememberMe: isRememberReg,
      expiresIn: regJwtInfo.expiresIn,
      maxAge: regJwtInfo.maxAge,
      loginAt: new Date().toISOString()
    };

    res.setHeader('Set-Cookie', `ngalam_customer_token=${regJwtInfo.token}; Path=/; Max-Age=${regJwtInfo.maxAge}; SameSite=Lax`);
    res.status(201).json({
      success: true,
      message: `Registrasi berhasil! Selamat bergabung, ${newCust.name}! Anda mendapatkan voucher diskon 5% member baru (Kode: MEMBER5) untuk transaksi minimal Rp 500.000 (1x pakai).`,
      customer: customerSession,
      orders: formattedList,
      memberVoucher: {
        code: 'MEMBER5',
        discount: '5%',
        minSpend: 500000,
        description: 'Potongan diskon 5% sekali pakai khusus member baru dengan minimal transaksi Rp 500.000.'
      }
    });
  } catch (err) {
    return sendAuthError(res, err, 'Pendaftaran pelanggan gagal.');
  }
});

// POST /api/customer/login
// POST /api/customer/login (Max 30 attempts per 15 minutes per IP to prevent brute-force)
router.post('/login', authRateLimiter(30, 15 * 60 * 1000), async (req, res) => {
  try {
    const { identifier = '', pin = '', password = '' } = req.body;
    const isRemember = req.body.rememberMe === true || req.body.rememberMe === 'true' || req.body.remember === true;
    const cleanId = (identifier || '').trim().toLowerCase();
    const secret = String(password || pin || '').trim();

    if (!cleanId) {
      return res.status(400).json({
        success: false,
        code: 'IDENTIFIER_REQUIRED',
        field: 'identifier',
        message: 'Email, nomor WhatsApp, atau username mitra wajib diisi.'
      });
    }
    if (!secret) {
      return res.status(400).json({
        success: false,
        code: 'PASSWORD_REQUIRED',
        field: 'password',
        message: 'Password wajib diisi.'
      });
    }

    let mitraAccount = null;
    try {
      const usersReady = await userService.refreshUsersFromDb();
      if (usersReady) mitraAccount = findMitraAccount(cleanId);
    } catch (_) {}

    if (mitraAccount && verifyPassword(secret, mitraAccount.password)) {
      const result = await buildMitraCustomerLogin(req, mitraAccount, isRemember);
      try {
        db.logActivity('CUSTOMER_LOGIN', 'users', mitraAccount.id, {
          name: mitraAccount.name,
          whatsapp: mitraAccount.phone || '',
          accountType: 'mitra',
          loginAt: result.customer.loginAt
        });
      } catch (_) {}
      res.setHeader('Set-Cookie', `ngalam_customer_token=${result.jwtInfo.token}; Path=/; Max-Age=${result.jwtInfo.maxAge}; SameSite=Lax`);
      return res.json({
        success: true,
        message: `Selamat datang kembali, ${mitraAccount.name}! Akun mitra Anda juga aktif sebagai pelanggan.`,
        customer: result.customer,
        orders: result.orders
      });
    }

    const registeredCust = mitraAccount
      ? (findCustomerByPhone(cleanId) || findCustomerByEmail(cleanId))
      : findCustomerByIdentifier(cleanId);

    if (registeredCust) {
      const validCustSecret = registeredCust.passwordHash || registeredCust.pin || '';
      if (verifyPassword(secret, validCustSecret)) {
        const matchedOrders = await getCombinedCustomerOrders(cleanId, registeredCust.whatsapp, registeredCust.email);
        const formattedList = matchedOrders.map(formatCustomerOrder);
        const activeWarrantiesCount = formattedList.filter(o => o.warranty && o.warranty.isActive).length;

        const jwtInfo = generateToken({
          customerId: registeredCust.id || registeredCust.whatsapp,
          name: registeredCust.name,
          whatsapp: registeredCust.whatsapp,
          email: registeredCust.email,
          role: 'customer',
          accountType: 'customer'
        }, isRemember);

        const customerSession = buildCustomerSession(registeredCust, jwtInfo, isRemember, {
          totalOrders: formattedList.length,
          activeOrders: formattedList.filter((o) => o.step < 5).length,
          completedOrders: formattedList.filter((o) => o.step >= 5).length,
          activeWarranties: activeWarrantiesCount
        });

        try {
          db.logActivity('CUSTOMER_LOGIN', 'customers', registeredCust.id || registeredCust.whatsapp, {
            name: registeredCust.name,
            whatsapp: registeredCust.whatsapp,
            district: registeredCust.district,
            loginAt: customerSession.loginAt
          });
        } catch (_) {}

        res.setHeader('Set-Cookie', `ngalam_customer_token=${jwtInfo.token}; Path=/; Max-Age=${jwtInfo.maxAge}; SameSite=Lax`);
        return res.json({
          success: true,
          message: `Selamat datang kembali, ${registeredCust.name}!`,
          customer: customerSession,
          orders: formattedList
        });
      }
    }

    if (mitraAccount) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_MITRA_PASSWORD',
        field: 'password',
        message: 'Kata sandi akun mitra salah. Periksa kembali kata sandi Anda.'
      });
    }

    if (registeredCust) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_PASSWORD',
        field: 'password',
        message: 'Password atau PIN pelanggan tidak sesuai. Silakan coba lagi.'
      });
    }

    return res.status(404).json({
      success: false,
      needRegister: true,
      code: 'ACCOUNT_NOT_FOUND',
      field: 'identifier',
      message: 'Akun tidak ditemukan. Daftar sebagai pelanggan atau masuk menggunakan akun mitra Anda.'
    });
  } catch (err) {
    return sendAuthError(res, err, 'Login pelanggan gagal.');
  }
});

// GET /api/customer/orders
router.get('/orders', async (req, res) => {
  try {
    let query = (req.query.query || '').trim().toLowerCase();
    
    // Auto-detect dari sesi token JWT jika query parameter tidak disertakan
    if (!query) {
      const token = getCustomerToken(req);
      if (token) {
        const payload = verifyToken(token);
        if (payload) {
          query = (payload.whatsapp || payload.phone || payload.email || payload.customerId || '').trim().toLowerCase();
        }
      }
    }

    if (!query) {
      return res.status(400).json({ success: false, message: 'Nomor WhatsApp atau Nomor Tiket wajib diisi.' });
    }
    const cleanDigits = query.replace(/\D/g, '');
    const matched = await getCombinedCustomerOrders(query, cleanDigits);

    if (matched.length === 0) {
      return res.json({
        success: true,
        count: 0,
        customer: {
          name: 'Pelanggan Member',
          whatsapp: query,
          email: '',
          district: 'Malang',
          totalOrders: 0,
          activeOrders: 0,
          completedOrders: 0,
          activeWarranties: 0
        },
        orders: [],
        message: 'Belum ada riwayat transaksi atau unit servis untuk akun ini.'
      });
    }

    const formattedList = matched.map(formatCustomerOrder);
    const primary = formattedList[0];

    const isReadyOrDoneOrder = (o) => {
      const step = parseInt(o.step || o.currentStep || 1, 10);
      const st = String(o.status || o.statusText || '').toLowerCase();
      return step >= 4 || st.includes('siap') || st.includes('ambil') || st.includes('selesai') || st.includes('lunas');
    };

    const activeOrdersCount = formattedList.filter(o => !isReadyOrDoneOrder(o)).length;
    const completedOrdersCount = formattedList.filter(o => isReadyOrDoneOrder(o)).length;
    const activeWarrantiesCount = formattedList.filter(o => o.warranty && o.warranty.isActive).length;

    let memberWarranties = [];
    try {
      const warrantyService = require('../services/warrantyService');
      memberWarranties = await warrantyService.getWarrantiesByCustomer(
        primary.customerId || '',
        primary.whatsapp || query,
        primary.email || ''
      );
    } catch (_) {}

    const custObj = findCustomerByIdentifier(query) ||
      findCustomerByPhone(primary.whatsapp || query) ||
      findCustomerByEmail(primary.email || query);

    let affiliateData = null;
    if (custObj) {
      const myRefCode = custObj.referralCode || (customerService.generateCustomerReferralCode ? customerService.generateCustomerReferralCode(custObj) : `MBR-${String(custObj.name || 'MEMBER').replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}-${String(custObj.whatsapp || '').slice(-4) || '2026'}`);
      custObj.referralCode = myRefCode;
      const refOrders = await getReferredOrdersForMember(myRefCode);
      affiliateData = {
        referralCode: myRefCode,
        affiliateUrl: `/pesan-servis?ref=${myRefCode}`,
        commissionRate: 5,
        balance: Number(custObj.balance || 0),
        totalCommission: Number(custObj.totalCommission || 0),
        withdrawnCommission: Number(custObj.withdrawnCommission || 0),
        commissionHistory: Array.isArray(custObj.commissionHistory) ? custObj.commissionHistory : [],
        bankAccount: custObj.bankAccount || '',
        totalReferredOrders: refOrders.length,
        referredOrders: refOrders
      };
    }

    res.json({
      success: true,
      count: formattedList.length,
      customer: {
        name: primary.customerName,
        whatsapp: primary.whatsapp,
        email: primary.email,
        district: primary.district,
        totalOrders: formattedList.length,
        activeOrders: activeOrdersCount,
        completedOrders: completedOrdersCount,
        activeWarranties: memberWarranties.length > 0 ? memberWarranties.filter(w => w.isActive).length : activeWarrantiesCount,
        affiliate: affiliateData
      },
      orders: formattedList,
      warranties: memberWarranties
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/customer/warranties - Ambil riwayat garansi khusus untuk akun member
router.get('/warranties', async (req, res) => {
  try {
    const token = getCustomerToken(req);
    const decoded = token ? verifyToken(token) : null;
    const customerId = (decoded && (decoded.customerId || decoded.id)) || req.query.customerId || '';
    const phone = (decoded && (decoded.whatsapp || decoded.phone)) || req.query.phone || req.query.whatsapp || '';
    const email = (decoded && decoded.email) || req.query.email || '';

    if (!customerId && !phone && !email) {
      return res.status(401).json({ success: false, message: 'Harap masuk ke akun member terlebih dahulu.' });
    }

    const warrantyService = require('../services/warrantyService');
    const memberWarranties = await warrantyService.getWarrantiesByCustomer(customerId, phone, email);

    return res.json({
      success: true,
      count: memberWarranties.length,
      data: memberWarranties
    });
  } catch (err) {
    console.error('[Get Customer Warranties Error]', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/customer/claim-warranty - Pengajuan Klaim Garansi Resmi dari Akun Pelanggan
router.post('/claim-warranty', async (req, res) => {
  try {
    const {
      ticketId,
      warrantyCode,
      phoneType,
      customerName,
      whatsapp,
      damageDescription,
      issueComplaint,
      claimMethod = 'Datang Langsung ke Workshop',
      notes = ''
    } = req.body;

    const targetKey = warrantyCode || ticketId;
    if (!targetKey) {
      return res.status(400).json({ success: false, message: 'Nomor Tiket servis atau Kode Garansi wajib disertakan.' });
    }
    if (!issueComplaint || !String(issueComplaint).trim()) {
      return res.status(400).json({ success: false, message: 'Harap jelaskan kendala atau keluhan unit untuk pengajuan klaim garansi.' });
    }

    const warrantyService = require('../services/warrantyService');
    const cleanId = String(ticketId || warrantyCode).trim();
    
    // Cari apakah order terkait perlu di-sync ke garansi terlebih dahulu jika belum tercatat
    let existingWarr = await warrantyService.findWarranty(targetKey);
    if (!existingWarr && ticketId) {
      const cleanDigits = String(ticketId).replace(/\D/g, '');
      const matched = await getCombinedCustomerOrders(cleanId, cleanDigits);
      if (matched.length > 0) {
        existingWarr = await warrantyService.createOrUpdateWarrantyForOrder(matched[0]);
      }
    }

    const claimResult = await warrantyService.submitWarrantyClaim(
      existingWarr ? existingWarr.warranty_code : targetKey,
      {
        complaint: issueComplaint,
        claimMethod,
        customerName,
        whatsapp,
        notes
      }
    );

    const w = claimResult.warranty;
    const claimReceipt = claimResult.claimReceipt;

    return res.json({
      success: true,
      claimId: claimReceipt.claimId,
      ticketId: w.order_id || cleanId,
      customerName: w.customer_name,
      whatsapp: w.customer_whatsapp,
      phoneType: w.brand_model,
      warrantyCode: w.warranty_code,
      warrantyType: w.warranty_type_label,
      claimDate: w.endDateFormatted,
      complaint: claimReceipt.complaint,
      claimMethod: claimReceipt.claimMethod,
      claimWaUrl: w.claimWaUrl,
      warranty: w,
      message: 'Pengajuan klaim garansi resmi Anda berhasil dicatat dalam database lab workshop.'
    });
  } catch (err) {
    console.error('[Claim Warranty Error]', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/customer/lookup (Pencarian data member terdaftar untuk auto-fill formulir)
router.get('/lookup', async (req, res) => {
  try {
    const identifier = (req.query.identifier || req.query.phone || '').trim().toLowerCase();
    if (!identifier) {
      return res.status(400).json({ success: false, message: 'Nomor WhatsApp atau Email wajib diisi.' });
    }
    const registeredCust = findCustomerByIdentifier(identifier);
    if (!registeredCust) {
      return res.status(404).json({ success: false, message: 'Pelanggan belum terdaftar.' });
    }
    res.json({
      success: true,
      customer: {
        name: registeredCust.name,
        whatsapp: registeredCust.whatsapp,
        email: registeredCust.email || '',
        district: registeredCust.district || 'Malang',
        referredByMitra: registeredCust.referredByMitra || ''
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Status Database Pelanggan
router.get('/database-status', async (req, res) => {
  const customers = getAllCustomers();
  res.json({
    success: true,
    mode: 'database_mode',
    totalCustomersCount: customers.length
  });
});

// GET /api/customer/list - Daftar semua akun pelanggan untuk admin
router.get('/list', async (req, res) => {
  try {
    await refreshCustomersFromDb();
    const customers = getAllCustomers();
    const orders = await getAllOrders();

    const formatted = customers.map(c => {
      const custPhone = normalizePhone(c.whatsapp || c.phone || '');
      const custEmail = String(c.email || '').toLowerCase();
      const custOrders = orders.filter(o => {
        const oPhone = normalizePhone(o.whatsapp || o.phone || o.customerWa || '');
        const oEmail = String(o.email || o.customerEmail || '').toLowerCase();
        return (custPhone && oPhone && phonesMatch(custPhone, oPhone)) ||
               (custEmail && oEmail && custEmail === oEmail) ||
               (o.customerId && o.customerId === c.id);
      });

      const totalSpent = custOrders.reduce((sum, o) => sum + (Number(o.price || o.totalAmount || o.paidAmount) || 0), 0);

      return {
        id: c.id,
        name: c.name,
        username: c.username || `cust_${(c.whatsapp || c.id || '').replace(/\D/g, '')}`,
        whatsapp: c.whatsapp,
        phone: c.whatsapp,
        email: c.email || '',
        district: c.district || 'Kota Malang',
        password: c.pin || c.passwordHash || '',
        plainPassword: c.plainPassword || (c.pin && !String(c.pin).startsWith('$2') ? c.pin : ''),
        isPasswordHashed: Boolean((c.pin && String(c.pin).startsWith('$2')) || (c.passwordHash && String(c.passwordHash).startsWith('$2'))),
        referredByMitra: c.referredByMitra || '',
        registeredAt: c.registeredAt || 'Baru Terdaftar',
        registeredVia: c.registeredVia || 'Web',
        status: c.status || 'Aktif',
        ordersCount: custOrders.length,
        totalSpent,
        orders: custOrders.slice(0, 5).map(o => ({
          id: o.id,
          phoneType: o.phoneType,
          status: o.status,
          price: o.price,
          createdAt: o.createdAt
        }))
      };
    });

    res.json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/customer/:id - Ubah / edit data pelanggan oleh admin
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};
    const updated = await updateCustomerById(id, updates);
    if (!updated) {
      return res.status(404).json({ success: false, message: `Pelanggan dengan ID "${id}" tidak ditemukan.` });
    }
    try {
      db.logActivity('CUSTOMER_UPDATED_BY_ADMIN', 'customers', id, {
        id: updated.id,
        name: updated.name,
        whatsapp: updated.whatsapp,
        district: updated.district,
        updates
      });
    } catch (_) {}
    res.json({
      success: true,
      message: `Data pelanggan "${updated.name}" berhasil diperbarui.`,
      data: updated
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/customer/logout
router.post('/logout', (req, res) => {
  try {
    const token = getCustomerToken(req);
    const session = verifyToken(token);
    if (session) {
      db.logActivity('CUSTOMER_LOGOUT', 'customers', session.customerId || session.id || session.name, {
        name: session.name,
        whatsapp: session.whatsapp || '',
        accountType: session.accountType || 'customer'
      });
    }
  } catch (_) {}
  res.setHeader('Set-Cookie', 'ngalam_customer_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  res.json({
    success: true,
    message: 'Berhasil keluar dari akun member pelanggan.'
  });
});

// ============================================================
// GOOGLE OAUTH 2.0 & CUSTOMER SESSION
// ============================================================

// GET /api/customer/auth/google
// Mulai login Google. Tambahkan URL ini sebagai tombol "Masuk dengan Google".
router.get('/auth/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.redirect(`${getBaseUrl(req)}/login?auth=google&error=google_not_configured`);
  }

  cleanupOAuthStates();
  const state = crypto.randomBytes(24).toString('hex');
  OAUTH_STATES.set(state, Date.now());
  res.setHeader('Set-Cookie', `ngalam_oauth_state=${state}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax`);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleRedirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account'
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

// GET /api/customer/auth/google/callback
// Callback URL resmi yang didaftarkan di Google Cloud Console.
router.get('/auth/google/callback', async (req, res) => {
  const frontendBase = getBaseUrl(req);
  const failRedirect = (reason) => res.redirect(`${frontendBase}/login?auth=google&error=${encodeURIComponent(reason)}`);

  try {
    const { code, state, error } = req.query;
    if (error) return failRedirect(error);
    if (!code) return failRedirect('missing_code');
    const cookieState = parseAuthCookies(req).ngalam_oauth_state;
    const stateIsValid = Boolean(state) && (OAUTH_STATES.has(state) || cookieState === state);
    if (!stateIsValid) return failRedirect('invalid_state');
    OAUTH_STATES.delete(state);
    res.setHeader('Set-Cookie', 'ngalam_oauth_state=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return failRedirect('google_not_configured');

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getGoogleRedirectUri(req),
        grant_type: 'authorization_code'
      }).toString()
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return failRedirect(tokenData.error || 'token_exchange_failed');
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const profile = await profileRes.json().catch(() => ({}));
    if (!profileRes.ok || !profile.email) return failRedirect('profile_fetch_failed');

    const profileEmail = normalizeEmail(profile.email);
    const profileGoogleId = String(profile.sub || '');
    
    await userService.refreshUsersFromDb();
    const linkedUser = userService.findUser(profileEmail);

    if (linkedUser && !isMitraRole(linkedUser.role) && !isCustomerRole(linkedUser.role)) {
      return failRedirect('staff_account_exists');
    }

    if (linkedUser && isMitraRole(linkedUser.role)) {
      const jwtInfo = generateToken({
        customerId: linkedUser.id,
        userId: linkedUser.id,
        name: linkedUser.name,
        username: linkedUser.username,
        whatsapp: linkedUser.phone || '',
        email: linkedUser.email || profileEmail,
        role: 'customer',
        accountType: 'mitra',
        mitraId: linkedUser.id
      }, true);
      setCustomerTokenCookie(res, jwtInfo.token, jwtInfo.maxAge);
      return res.redirect(`${frontendBase}/login?auth=google${linkedUser.phone ? '' : '&needsPhone=1'}`);
    }

    let unregUser = null;
    const tempUserId = parseAuthCookies(req).ngalam_temp_user_id || '';
    if (tempUserId) {
      unregUser = await unregisteredUserService.findUnregisteredById(tempUserId);
    }
    
    if (!unregUser) {
      const allUnreg = await require('../src/models').UnregisteredUser.findAll({
        where: { claimed: false },
        order: [['created_at', 'DESC']],
        limit: 10
      });
      unregUser = allUnreg.find(u => u.email === profileEmail) || null;
    }

    const nameToUse = unregUser ? unregUser.name : (profile.name || profileEmail.split('@')[0]);
    const phoneToUse = unregUser ? unregUser.phone : '';
    const refMitraToUse = unregUser ? unregUser.referredByMitra : (parseAuthCookies(req).ngalam_affiliate_ref || '');
    const refCodeToUse = unregUser ? unregUser.referralCode : '';

    const cust = await upsertGoogleCustomer({
      googleId: profileGoogleId,
      email: profileEmail,
      name: nameToUse,
      phone: phoneToUse,
      avatar: profile.picture || '',
      referredByMitra: refMitraToUse,
      referralCode: refCodeToUse
    });
    
    if (unregUser) {
      await unregisteredUserService.markAsClaimed(unregUser.id);
    }

    const jwtInfo = generateToken({
      customerId: cust.id || cust.whatsapp || cust.email,
      name: cust.name,
      whatsapp: cust.whatsapp || '',
      email: cust.email || '',
      role: 'customer',
      accountType: 'customer'
    }, true);

    setCustomerTokenCookie(res, jwtInfo.token, jwtInfo.maxAge);
    try {
      db.logActivity('CUSTOMER_LOGIN_GOOGLE', 'customers', cust.id || cust.email, {
        name: cust.name,
        email: cust.email,
        whatsapp: cust.whatsapp || '',
        provider: 'Google OAuth 2.0'
      });
    } catch (_) {}
    const redirectParams = new URLSearchParams();
    redirectParams.set('auth', 'google');
    redirectParams.set('token', jwtInfo.token);
    if (!cust.whatsapp) redirectParams.set('needsPhone', '1');
    res.redirect(`${frontendBase}/login?${redirectParams.toString()}`);
  } catch (err) {
    console.error('[Google OAuth] Callback error:', err.message);
    return failRedirect('server_error');
  }
});

// GET /api/customer/me - Ambil sesi member dari cookie / token (dipakai setelah redirect OAuth)
router.get('/me', async (req, res) => {
  try {
    const token = getCustomerToken(req);
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_INVALID',
        message: 'Sesi member tidak valid atau sudah kedaluwarsa. Silakan login ulang.'
      });
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const maxAge = payload.exp ? Math.max(0, payload.exp - nowSec) : 86400;

    if (payload.accountType === 'mitra' || payload.role === 'mitra') {
      await userService.refreshUsersFromDb();
      const mitra = findMitraById(payload.mitraId || payload.customerId || payload.id || payload.username);
      if (!mitra) {
        return res.status(404).json({
          success: false,
          code: 'MITRA_ACCOUNT_NOT_FOUND',
          message: 'Akun mitra untuk sesi ini tidak ditemukan.'
        });
      }
      const matchedOrders = await getCombinedCustomerOrders(mitra.phone || mitra.email || '', mitra.phone || '', mitra.email || '');
      const formattedList = matchedOrders.map(formatCustomerOrder);
      const customerSession = buildCustomerSession(buildMitraCustomerData(mitra), { token, expiresIn: '', maxAge }, payload.rememberMe, {
        totalOrders: formattedList.length,
        activeOrders: formattedList.filter((order) => order.step < 5).length,
        completedOrders: formattedList.filter((order) => order.step >= 5).length,
        activeWarranties: formattedList.filter((order) => order.warranty && order.warranty.isActive).length
      });
      return res.json({ success: true, customer: customerSession });
    }

    // Pastikan sinkronisasi memori dengan database bila data baru diupdate/insert via OAuth
    await refreshCustomersFromDb(true);

    let cust = findCustomerByIdentifier(payload.customerId) ||
      (payload.email && findCustomerByEmail(payload.email)) ||
      (payload.whatsapp && findCustomerByIdentifier(payload.whatsapp));

    if (!cust && payload.googleId) {
      cust = findCustomerByGoogleId(payload.googleId);
    }

    if (!cust) {
      return res.status(404).json({
        success: false,
        code: 'CUSTOMER_ACCOUNT_NOT_FOUND',
        message: 'Akun pelanggan tidak ditemukan.'
      });
    }

    const customerSession = buildCustomerSession(cust, { token, expiresIn: '', maxAge }, payload.rememberMe);
    res.json({ success: true, customer: customerSession });
  } catch (err) {
    return sendAuthError(res, err, 'Gagal memuat sesi pelanggan.');
  }
});

// POST /api/customer/complete-profile - Nomor telepon wajib dilengkapi setelah registrasi Google
router.post('/complete-profile', async (req, res) => {
  try {
    const token = getCustomerToken(req);
    const payload = verifyToken(token);
    if (!payload || payload.role !== 'customer') {
      return res.status(401).json({
        success: false,
        code: 'SESSION_INVALID',
        message: 'Sesi member tidak valid. Silakan login ulang.'
      });
    }

    const rawPhone = String(req.body.whatsapp || req.body.phone || '').trim();
    const digits = normalizePhone(rawPhone);
    if (!digits || digits.length < 9 || digits.length > 15) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PHONE',
        field: 'whatsapp',
        message: 'Nomor WhatsApp aktif wajib diisi dengan format yang benar.'
      });
    }

    if (payload.accountType === 'mitra') {
      await userService.refreshUsersFromDb();
      const mitra = findMitraById(payload.mitraId || payload.customerId || payload.username);
      if (!mitra) {
        return res.status(404).json({
          success: false,
          code: 'MITRA_ACCOUNT_NOT_FOUND',
          message: 'Akun mitra tidak ditemukan.'
        });
      }
      const duplicateUser = userService.getAllUsers().find((user) =>
        String(user.id || '') !== String(mitra.id || '') && phonesMatch(user.phone, digits)
      );
      if (duplicateUser) {
        return res.status(409).json({
          success: false,
          code: 'PHONE_TAKEN',
          field: 'whatsapp',
          message: 'Nomor WhatsApp sudah digunakan akun lain.'
        });
      }
      if (findCustomerByPhone(digits)) {
        return res.status(409).json({
          success: false,
          code: 'PHONE_TAKEN',
          field: 'whatsapp',
          message: 'Nomor WhatsApp sudah terdaftar sebagai akun pelanggan.'
        });
      }

      mitra.phone = digits;
      await userService.saveMitraUsers(userService.getMitraUsers().map((user) =>
        String(user.id) === String(mitra.id) ? mitra : user
      ));
      const jwtInfo = generateToken({
        customerId: mitra.id,
        userId: mitra.id,
        name: mitra.name,
        username: mitra.username,
        whatsapp: mitra.phone,
        email: mitra.email || '',
        role: 'customer',
        accountType: 'mitra',
        mitraId: mitra.id
      }, true);
      setCustomerTokenCookie(res, jwtInfo.token, jwtInfo.maxAge);
      return res.json({
        success: true,
        message: 'Nomor WhatsApp akun mitra berhasil disimpan.',
        customer: buildCustomerSession(buildMitraCustomerData(mitra), jwtInfo, true)
      });
    }

    const cust = findCustomerByIdentifier(payload.customerId) ||
      findCustomerByEmail(payload.email);
    if (!cust) {
      return res.status(404).json({
        success: false,
        code: 'CUSTOMER_ACCOUNT_NOT_FOUND',
        message: 'Akun pelanggan tidak ditemukan.'
      });
    }

    const duplicate = findCustomerByPhone(digits);
    if (duplicate && String(duplicate.id) !== String(cust.id)) {
      return res.status(409).json({
        success: false,
        code: 'PHONE_TAKEN',
        field: 'whatsapp',
        message: 'Nomor WhatsApp ini sudah digunakan akun pelanggan lain.'
      });
    }
    await userService.refreshUsersFromDb();
    const staffOrMitra = userService.findUser(digits);
    if (staffOrMitra && !isCustomerRole(staffOrMitra.role)) {
      return res.status(409).json({
        success: false,
        code: isMitraRole(staffOrMitra.role) ? 'MITRA_ACCOUNT_EXISTS' : 'STAFF_ACCOUNT_EXISTS',
        field: 'whatsapp',
        message: isMitraRole(staffOrMitra.role)
          ? 'Nomor WhatsApp ini terdaftar sebagai mitra. Masuk melalui akun mitra Anda.'
          : 'Nomor WhatsApp ini terdaftar sebagai akun staf.'
      });
    }

    const updated = await updateCustomerById(cust.id, {
      whatsapp: digits,
      district: (req.body.district || cust.district || 'Malang').trim()
    });

    // Sinkronkan juga dengan data calon pelanggan jika nomor WA sama
    try {
      await unregisteredUserService.syncProspectWithMember({
        phone: digits,
        name: updated.name,
        email: updated.email,
        customerId: updated.id,
        referredByMitra: updated.referredByMitra
      });
    } catch (_) {}

    try {
      db.logActivity('PROFILE_COMPLETED', 'customers', updated.id || updated.whatsapp, {
        id: updated.id,
        name: updated.name,
        whatsapp: updated.whatsapp,
        district: updated.district
      });
    } catch (_) {}

    const jwtInfo = generateToken({
      customerId: updated.id || updated.whatsapp,
      name: updated.name,
      whatsapp: updated.whatsapp,
      email: updated.email,
      role: 'customer',
      accountType: 'customer'
    }, true);

    setCustomerTokenCookie(res, jwtInfo.token, jwtInfo.maxAge);
    res.json({
      success: true,
      message: 'Nomor WhatsApp berhasil disimpan.',
      customer: buildCustomerSession(updated, jwtInfo, true)
    });
  } catch (err) {
    return sendAuthError(res, err, 'Gagal melengkapi profil pelanggan.');
  }
});

// POST /api/customer/request-payout - Penarikan saldo komisi afiliasi member
router.post('/request-payout', async (req, res) => {
  try {
    const token = getCustomerToken(req);
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({ success: false, message: 'Silakan masuk ke akun member Anda terlebih dahulu.' });
    }
    const cust = findCustomerByIdentifier(payload.customerId) ||
      findCustomerByEmail(payload.email) ||
      findCustomerByIdentifier(payload.whatsapp);
    if (!cust) {
      return res.status(404).json({ success: false, message: 'Akun pelanggan tidak ditemukan.' });
    }

    const { bankName, accountNumber, accountHolder, amount } = req.body;
    const withdrawAmount = Math.max(0, parseInt(amount, 10) || 0);
    const currentBalance = Number(cust.balance || 0);

    if (withdrawAmount < 10000) {
      return res.status(400).json({ success: false, message: 'Minimal penarikan saldo komisi adalah Rp 10.000.' });
    }
    if (withdrawAmount > currentBalance) {
      return res.status(400).json({ success: false, message: `Saldo komisi tidak mencukupi. Saldo Anda saat ini Rp ${currentBalance.toLocaleString('id-ID')}` });
    }
    if (!bankName || !accountNumber) {
      return res.status(400).json({ success: false, message: 'Nama Bank / E-Wallet dan Nomor Rekening wajib diisi.' });
    }

    const bankAccountStr = `${bankName.trim()} - ${accountNumber.trim()} (a.n ${accountHolder ? accountHolder.trim() : cust.name})`;
    cust.balance = currentBalance - withdrawAmount;
    cust.withdrawnCommission = (Number(cust.withdrawnCommission) || 0) + withdrawAmount;
    cust.bankAccount = bankAccountStr;
    if (!Array.isArray(cust.commissionHistory)) cust.commissionHistory = [];

    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');

    cust.commissionHistory.unshift({
      id: `WD-MBR-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      type: 'payout',
      title: 'Pencairan Saldo Komisi Afiliasi Member',
      amount: withdrawAmount,
      bankInfo: bankAccountStr,
      status: 'Sedang Diproses Kasir',
      createdAt: `${dateStr}, ${timeStr}`
    });

    await customerService.saveCustomerRecord(cust);

    try {
      db.logActivity('MEMBER_PAYOUT_REQUEST', 'customers', cust.id, {
        name: cust.name,
        amount: withdrawAmount,
        bankAccount: bankAccountStr,
        remainingBalance: cust.balance
      });
    } catch (_) {}

    return res.json({
      success: true,
      message: `Permintaan penarikan komisi Rp ${withdrawAmount.toLocaleString('id-ID')} berhasil diajukan! Kasir/Admin akan mentransfer ke ${bankAccountStr}.`,
      balance: cust.balance,
      withdrawnCommission: cust.withdrawnCommission,
      commissionHistory: cust.commissionHistory
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/customer/download-qr-zip - Unduh file ZIP 100 QR Code Member (In-Memory, tanpa simpan ke disk)
router.get('/download-qr-zip', async (req, res) => {
  try {
    const JSZip = require('jszip');
    const QRCode = require('qrcode');
    const { codes, batch } = req.query;

    const allCustomers = await getAllCustomers();
    const host = req.get('host') || 'ngalamfixpro.com';
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const baseUrl = `${proto}://${host}`;

    // Siapkan daftar 100 member
    const totalSlots = Math.max(100, allCustomers.length);
    const full100List = [];
    for (let i = 1; i <= totalSlots; i++) {
      const numStr = String(i).padStart(3, '0');
      const defaultCode = `MBR-${numStr}`;
      const defaultId = `USR-MBR-PRE-${numStr}`;
      const cust = allCustomers[i - 1];

      if (cust) {
        full100List.push({
          index: i,
          numStr,
          id: cust.id || defaultId,
          code: cust.memberCode || defaultCode,
          name: cust.name || `Member Prioritas #${numStr}`,
          phone: cust.whatsapp || cust.phone || '',
          url: `${baseUrl}/lacak?search=${encodeURIComponent(cust.whatsapp || cust.phone || cust.id)}&member=${encodeURIComponent(cust.id || defaultCode)}`
        });
      } else {
        full100List.push({
          index: i,
          numStr,
          id: defaultId,
          code: defaultCode,
          name: '',
          phone: '',
          url: `${baseUrl}/lacak?member=${defaultCode}`
        });
      }
    }

    let targetItems = [];
    if (codes && typeof codes === 'string') {
      const splitCodes = codes.split(',').map(c => c.trim().toUpperCase()).filter(Boolean);
      targetItems = full100List.filter(m => splitCodes.includes(m.code) || splitCodes.includes(m.id));
    } else if (batch === '1') {
      targetItems = full100List.slice(0, 25);
    } else if (batch === '2') {
      targetItems = full100List.slice(25, 50);
    } else if (batch === '3') {
      targetItems = full100List.slice(50, 75);
    } else if (batch === '4') {
      targetItems = full100List.slice(75, 100);
    } else {
      targetItems = full100List.slice(0, 100);
    }

    if (targetItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Tidak ada member yang dipilih.' });
    }

    const zip = new JSZip();
    const folder = zip.folder('QR_Member_NgalamFixPro') || zip;
    let addedCount = 0;

    const { getOrSaveQrAsset } = require('../services/qrAssetService');

    for (const m of targetItems) {
      const pngBuffer = await QRCode.toBuffer(m.url, {
        width: 500,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'H'
      });
      const safeName = (m.name || 'SiapPakai').replace(/[^a-zA-Z0-9_-]/g, '_');
      folder.file(`QR_${m.code}_${safeName}.png`, pngBuffer);
      addedCount++;

      // Simpan aset QR Member langsung ke PostgreSQL
      getOrSaveQrAsset({
        type: 'member',
        code: m.code,
        targetUrl: m.url,
        name: m.name,
        metadata: { id: m.id, phone: m.phone, downloadedAt: new Date().toISOString() }
      }).catch(() => {});
    }

    const manifest = targetItems.map((m, idx) => 
      `${String(idx + 1).padStart(3, '0')}. ${m.code} | Nama: ${m.name || '(Belum Terisi)'} | WA: ${m.phone || '-'} | URL: ${m.url}`
    ).join('\n');

    const readme = `========================================================================\n` +
      `NGALAM FIX PRO - KOLEKSI 100 KARTU QR CODE MEMBER PRIORITAS RESMI\n` +
      `========================================================================\n` +
      `Tanggal Unduh: ${new Date().toLocaleString('id-ID')}\n` +
      `Jumlah File  : ${addedCount} Item (In-Memory Generated)\n` +
      `Diskon Member: 5% Potongan Servis Resmi\n\n` +
      `Daftar Kartu Member:\n` + manifest;

    folder.file('README_DAFTAR_MEMBER.txt', readme);

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 }
    });

    const filename = targetItems.length >= 100
      ? '100_QR_Code_Member_NgalamFixPro.zip'
      : `QR_Code_Member_${addedCount}_Pilihan.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', zipBuffer.length);

    try {
      db.logActivity('MEMBER_QR_ZIP_DOWNLOADED', 'customers', targetItems.length >= 100 ? 'ALL_100' : 'SELECTED_BATCH', {
        count: addedCount,
        sampleCodes: targetItems.slice(0, 8).map(m => m.code).join(', '),
        downloadedAt: new Date().toISOString()
      });
    } catch (_) {}

    return res.end(zipBuffer);
  } catch (err) {
    console.error('[Download Member QR Zip Error]', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
module.exports.formatCustomerOrder = formatCustomerOrder;
module.exports.calculateWarranty = calculateWarranty;

