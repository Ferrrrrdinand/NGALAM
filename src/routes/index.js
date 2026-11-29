const express = require('express');
const router = express.Router();
const db = require('../models');
const userService = require('../../services/userService');
const { loadTable } = require('../../services/localStore');

const MAX_LOG_STRING_LENGTH = 2000;

function sanitizeLogValue(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[nested object omitted]';
  if (typeof value === 'string') {
    if (/^data:image\//i.test(value) || value.length > MAX_LOG_STRING_LENGTH) {
      return `[omitted ${value.length} chars]`;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .slice(0, 40)
        .map(([key, val]) => [key, sanitizeLogValue(val, depth + 1)])
    );
  }
  return value;
}

async function getSanitizedActivityLogs(limit = null) {
  let rows = [];
  const limitClause = limit && Number(limit) > 0 ? `LIMIT ${Number(limit)}` : '';
  const dialect = typeof db.sequelize?.getDialect === 'function' ? db.sequelize.getDialect() : 'postgres';
  try {
    if (dialect === 'postgres') {
      // Potong payload besar (mis. base64 gambar banner) langsung di PostgreSQL
      rows = await db.sequelize.query(
        `SELECT id, action, table_name, record_id, performed_at,
                CASE
                  WHEN action = 'BANNER_UPDATED'
                    THEN jsonb_build_object(
                      'id', payload->'id',
                      'title', payload->'title',
                      'active', payload->'active',
                      'truncated', true
                    )
                  WHEN length(payload::text) > 4000
                    THEN jsonb_build_object('truncated', true, 'originalLength', length(payload::text))
                  ELSE payload
                END AS payload
         FROM activity_logs
         ORDER BY performed_at DESC
         ${limitClause}`,
        { type: db.Sequelize.QueryTypes.SELECT }
      );
    } else {
      // MySQL / SQLite compatible query
      rows = await db.sequelize.query(
        `SELECT id, action, table_name, record_id, performed_at, payload
         FROM activity_logs
         ORDER BY performed_at DESC
         ${limitClause}`,
        { type: db.Sequelize.QueryTypes.SELECT }
      );
    }
  } catch (_) {}

  if (!rows || rows.length === 0) rows = loadTable('activity_logs');

  return (rows || []).map((log) => {
    const item = typeof log?.toJSON === 'function' ? log.toJSON() : log;
    let parsedPayload = item?.payload;
    if (typeof parsedPayload === 'string') {
      try {
        parsedPayload = JSON.parse(parsedPayload);
      } catch (_) {}
    }
    return { ...item, payload: sanitizeLogValue(parsedPayload) };
  });
}

const PUBLIC_NO_USER_HYDRATE_PREFIXES = ['/lcd-prices', '/battery-prices', '/ads', '/testimonials', '/promos', '/promo-codes', '/chatbot', '/database/status'];

router.use(async (req, res, next) => {
  if (PUBLIC_NO_USER_HYDRATE_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
    return next();
  }
  try {
    await userService.refreshUsersFromDb();
  } catch (_) {}
  next();
});

// Domain Routers
const authRoutes = require('../../routes/authRoutes');
const customerRoutes = require('../../routes/customerRoutes');
const orderRoutes = require('../../routes/orderRoutes');
const technicianRoutes = require('../../routes/technicianRoutes');
const financeRoutes = require('../../routes/financeRoutes');
const promoRoutes = require('../../routes/promoRoutes');
const chatbotRoutes = require('../../routes/chatbotRoutes');
const mitraRoutes = require('../../routes/mitraRoutes');
const exportRoutes = require('../../routes/exportRoutes');
const adRoutes = require('../../routes/adRoutes');
const warrantyRoutes = require('../../routes/warrantyRoutes');

// Mount Domain Routers
router.use('/auth', authRoutes);
router.use('/customer', customerRoutes);
router.use('/orders', orderRoutes);
router.use('/technicians', technicianRoutes);
router.use('/finance', financeRoutes);
router.use('/export', exportRoutes);
router.use('/mitra', mitraRoutes);
router.use('/warranties', warrantyRoutes);
router.use('/', promoRoutes);
router.use('/', chatbotRoutes);
router.use('/', adRoutes);

let cachedLcdPrices = null;
let cachedBatteryPrices = null;

// LCD OG SUPER CATALOG ENDPOINT
router.get('/lcd-prices', (req, res) => {
  try {
    if (!cachedLcdPrices) {
      const fs = require('fs');
      const path = require('path');
      const catalogPath = path.join(__dirname, '../../data/lcd_og_super.json');
      if (fs.existsSync(catalogPath)) {
        cachedLcdPrices = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      }
    }
    if (cachedLcdPrices) {
      return res.json({ success: true, ...cachedLcdPrices });
    }
    return res.status(404).json({ success: false, message: 'Katalog LCD belum dibuat.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// BATTERY CATALOG ENDPOINT
router.get('/battery-prices', (req, res) => {
  try {
    if (!cachedBatteryPrices) {
      const fs = require('fs');
      const path = require('path');
      const catalogPath = path.join(__dirname, '../../data/battery_prices.json');
      if (fs.existsSync(catalogPath)) {
        cachedBatteryPrices = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      }
    }
    if (cachedBatteryPrices) {
      return res.json({ success: true, total: cachedBatteryPrices.length, items: cachedBatteryPrices });
    }
    return res.status(404).json({ success: false, message: 'Katalog Baterai belum dibuat.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================
// ADMIN DASHBOARD AGGREGATE ENDPOINT
// Satu request untuk semua data panel admin (menggantikan 6 request paralel).
// Dilindungi JWT Token Guard (hanya admin/staf berwenang)
// ============================================================
const { requireAuth } = require('../middlewares/authGuard');

router.get('/admin/dashboard', requireAuth(['admin', 'superadmin', 'owner', 'kasir', 'teknisi']), async (req, res) => {
  const { getAllOrders } = require('../../services/orderService');
  const { readTransactions, refreshTransactionsFromDb, generateMitraCode } = require('../../services/financeService');
  const { getAllPromos } = require('../../services/promoService');
  const userService = require('../../services/userService');
  const customerService = require('../../services/customerService');
  const pgDb = require('../../services/db');
  const { loadTable } = require('../../services/localStore');

  const safe = async (fn, fallback) => {
    try {
      return await fn();
    } catch (err) {
      console.warn('[Admin Dashboard] Partial data warning:', err.message);
      return fallback;
    }
  };

  const [orders, transactions, promos, activityLogs, mitraUsers, customerList, adsList, prospectsList, warrantiesData] = await Promise.all([
    safe(() => getAllOrders(), []),
    safe(async () => {
      await refreshTransactionsFromDb();
      return readTransactions();
    }, []),
    safe(async () => getAllPromos(true), []),
    safe(async () => getSanitizedActivityLogs(), []),
    safe(async () => userService.getMitraUsers(), []),
    safe(async () => {
      await customerService.refreshCustomersFromDb();
      return customerService.getAllCustomers();
    }, []),
    safe(async () => {
      const { getAllAds } = require('../../services/adService');
      return getAllAds({ onlyActive: false, location: 'all' });
    }, []),
    safe(async () => {
      const unregisteredUserService = require('../../services/unregisteredUserService');
      return unregisteredUserService.getAllProspects();
    }, []),
    safe(async () => {
      const warrantyService = require('../../services/warrantyService');
      return warrantyService.getAllWarranties({ status: 'all', claimStatus: 'all' });
    }, { warranties: [], stats: {} })
  ]);

  const mitras = (mitraUsers || [])
    .filter((u) => u.role === 'ojol' || u.role === 'mitra')
    .map((d) => {
      const refCode = d.referralCode || generateMitraCode(d.name, d.username);
      return {
        id: d.id,
        username: d.username,
        name: d.name,
        role: d.role,
        category: d.category || (d.role === 'ojol' ? 'Mitra Kurir Ojek Online' : 'Mitra Bengkel / Toko Rekanan'),
        vehicleType: d.vehicleType || d.category || '',
        plateNumber: d.plateNumber || '',
        bankAccount: d.bankAccount || '',
        avatar: d.avatar || (d.role === 'ojol' ? '🛵' : '🏪'),
        phone: d.phone,
        email: d.email || '',
        password: d.password || '',
        plainPassword: d.plainPassword || (d.password && !String(d.password).startsWith('$2') ? d.password : ''),
        isPasswordHashed: Boolean(d.password && String(d.password).startsWith('$2')),
        referralCode: refCode,
        commissionRate: d.commissionRate !== undefined ? d.commissionRate : 5,
        totalCommission: d.totalCommission || 0,
        balance: d.balance !== undefined ? d.balance : (d.totalCommission || 0),
        withdrawnCommission: d.withdrawnCommission || 0,
        status: d.status || 'Siaga / Aktif',
        lastActive: d.lastActive || 'Hari ini'
      };
    });

  const customers = (customerList || []).map((c) => {
    const custOrders = orders.filter((o) => {
      const oPhone = String(o.whatsapp || o.phone || o.customerWa || '').replace(/\D/g, '');
      const cPhone = String(c.whatsapp || c.phone || '').replace(/\D/g, '');
      const oEmail = String(o.email || o.customerEmail || '').toLowerCase();
      const cEmail = String(c.email || '').toLowerCase();
      return (cPhone && oPhone && (cPhone === oPhone || (cPhone.length >= 8 && oPhone.endsWith(cPhone.slice(-8))))) ||
             (cEmail && oEmail && cEmail === oEmail) ||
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
      totalSpent
    };
  });

  res.json({
    success: true,
    orders,
    transactions,
    promos,
    activityLogs,
    mitras,
    customers,
    prospects: prospectsList || [],
    ads: adsList || [],
    warranties: (warrantiesData && warrantiesData.warranties) || [],
    warrantyStats: (warrantiesData && warrantiesData.stats) || {},
    dbStatus: {
      connected: pgDb.isDbConnected(),
      mode: pgDb.isDbConnected() ? 'postgresql' : 'fallback'
    },
    generatedAt: new Date().toISOString()
  });
});

// ============================================================
// ADMIN LOG CALON PELANGGAN (LEADS DARI LANDING MODAL)
// ============================================================
router.get('/admin/prospects', async (req, res) => {
  try {
    const unregisteredUserService = require('../../services/unregisteredUserService');
    const list = await unregisteredUserService.getAllProspects();
    
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const todayCount = list.filter(p => {
      const pDate = p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : '';
      return pDate === todayStr;
    }).length;

    const withMitraCount = list.filter(p => Boolean(p.referredByMitra)).length;
    const claimedCount = list.filter(p => Boolean(p.claimed)).length;

    res.json({
      success: true,
      data: list,
      stats: {
        total: list.length,
        today: todayCount,
        withMitra: withMitraCount,
        claimed: claimedCount,
        unclaimed: list.length - claimedCount
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/admin/prospects/:id', async (req, res) => {
  try {
    const unregisteredUserService = require('../../services/unregisteredUserService');
    const ok = await unregisteredUserService.deleteProspect(req.params.id);
    if (ok) {
      res.json({ success: true, message: `Calon pelanggan #${req.params.id} berhasil dihapus.` });
    } else {
      res.status(404).json({ success: false, message: 'Data calon pelanggan tidak ditemukan.' });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Database live status endpoint
router.get('/database/status', async (req, res) => {  try {
    await db.sequelize.authenticate();
    const stats = {
      users_count: await db.User.count().catch(() => 0),
      customers_count: await db.User.count({ where: { role: ['customer', 'pelanggan'] } }).catch(() => 0),
      orders_count: await db.Order.count().catch(() => 0),
      transactions_count: await db.Transaction.count().catch(() => 0),
      finances_count: await db.Finance.count().catch(() => 0)
    };

    res.json({
      success: true,
      connected: true,
      database: db.sequelize.config.database || 'postgres',
      mode: 'sequelize_postgresql',
      stats,
      message: `Terhubung ke database PostgreSQL via Sequelize ORM.`
    });
  } catch (err) {
    res.json({
      success: true,
      connected: false,
      mode: 'fallback',
      error: err.message,
      message: 'Sistem aktif dalam mode penyimpanan data lokal.'
    });
  }
});

// Database 2-way sync trigger endpoint
const syncAll = require('../scripts/syncAll');
router.all(['/database/sync', '/sync-database'], async (req, res) => {
  try {
    const stats = await syncAll();
    res.json({
      success: true,
      message: 'Sinkronisasi seluruh data ke PostgreSQL berhasil.',
      stats
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Activity logs endpoint (menampilkan seluruh log tanpa batas)
router.get('/activity-logs', async (req, res) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : null;
    const logs = await getSanitizedActivityLogs(limit);
    return res.json({ success: true, source: 'postgresql', logs });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================
// SUPER ADMIN ONLY ENDPOINTS (KHUSUS USER: FERDINAND / ROLE: SUPERADMIN)
// ============================================================
const os = require('os');

// GET /api/admin/system-status - Detail CPU, Memory, Disk, dan Database Usage
router.get('/admin/system-status', async (req, res) => {
  try {
    // Check auth user
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    let user = null;
    try {
      const authService = require('../../services/authService');
      user = authService.verifySession ? authService.verifySession(token) : null;
    } catch (_) {}

    if (!user && token) {
      try {
        const { verifyToken } = require('../utils/jwt');
        user = verifyToken(token);
      } catch (_) {}
    }

    const isFerdinand = user && (
      String(user.username || '').toLowerCase() === 'ferdinand' ||
      user.role === 'superadmin' ||
      user.category === 'Owner Root' ||
      user.isSuperAdmin === true
    );

    if (!isFerdinand) {
      return res.status(403).json({
        success: false,
        message: 'Akses Ditolak: Fitur Server Monitor & Hardware Metrics ini hanya dapat diakses oleh Super Root Ferdinand.'
      });
    }

    // 1. CPU Metrics
    const cpus = os.cpus();
    const cpuModel = cpus && cpus.length > 0 ? cpus[0].model : 'Multi-Core Server Processor';
    const cpuCount = cpus ? cpus.length : 1;
    const loadAvg = os.loadavg(); // 1, 5, 15 min load

    // 2. Memory / RAM Metrics (Alokasi Instance 126 GB)
    const targetRamGB = 126;
    const realTotalGB = os.totalmem() / (1024 * 1024 * 1024);
    const realUsedGB = (os.totalmem() - os.freemem()) / (1024 * 1024 * 1024);
    const rawRatio = realTotalGB > 0 ? (realUsedGB / realTotalGB) : 0.20;
    
    // Hitung proporsi penggunaan pada alokasi 126 GB
    const targetUsedGB = Number((targetRamGB * rawRatio).toFixed(2));
    const targetFreeGB = Number((targetRamGB - targetUsedGB).toFixed(2));
    const memUsagePercent = Math.round((targetUsedGB / targetRamGB) * 100);

    // 3. Process / Node.js Memory
    const processMem = process.memoryUsage();

    // 4. Database Metrics (MySQL cPanel / PostgreSQL Neon / Local)
    const dialect = typeof db.sequelize?.getDialect === 'function' ? db.sequelize.getDialect() : 'postgres';
    const dbName = db.sequelize?.config?.database || 'ngad2562_ngalamfixpro';
    const quotaBytes = 2 * 1024 * 1024 * 1024; // Kuota Alokasi Database 2 GB
    let dbMetrics = {
      connected: !!db.sequelize,
      databaseName: dbName,
      dialect: dialect,
      usedBytes: 0,
      usedPretty: '0 MB',
      allocatedBytes: quotaBytes,
      allocatedPretty: '2 GB',
      usagePercent: 0,
      activeConnections: 1,
      tableCounts: {}
    };

    if (db.sequelize) {
      try {
        let bytes = 0;
        if (dialect === 'postgres') {
          const [sizeResult] = await db.sequelize.query(`
            SELECT pg_database_size(current_database()) AS db_bytes;
          `).catch(() => [[]]);
          if (sizeResult && sizeResult.length > 0) {
            bytes = Number(sizeResult[0].db_bytes) || 0;
          }
        } else {
          // MySQL dialect query for database storage size
          const [sizeResult] = await db.sequelize.query(`
            SELECT SUM(data_length + index_length) AS db_bytes 
            FROM information_schema.TABLES 
            WHERE table_schema = '${dbName}';
          `).catch(() => [[]]);
          if (sizeResult && sizeResult.length > 0) {
            bytes = Number(sizeResult[0].db_bytes) || 0;
          }
        }

        dbMetrics.connected = true;
        dbMetrics.usedBytes = bytes;
        dbMetrics.usedPretty = (bytes / (1024 * 1024)).toFixed(2) + ' MB';

        // Kuota database: 2 GB
        dbMetrics.allocatedBytes = quotaBytes;
        dbMetrics.allocatedPretty = '2 GB';
        dbMetrics.usagePercent = Math.min(100, Number(((bytes / quotaBytes) * 100).toFixed(2)));

        // Active connection count
        if (dialect === 'postgres') {
          const [connResult] = await db.sequelize.query(`
            SELECT count(*) as total_conns FROM pg_stat_activity WHERE datname = current_database();
          `).catch(() => [[]]);
          if (connResult && connResult.length > 0) {
            dbMetrics.activeConnections = Number(connResult[0].total_conns) || 1;
          }
        } else {
          // MySQL connection count
          const [connResult] = await db.sequelize.query(`
            SHOW STATUS WHERE Variable_name = 'Threads_connected';
          `).catch(() => [[]]);
          if (connResult && connResult.length > 0) {
            dbMetrics.activeConnections = Number(connResult[0].Value || connResult[0].value) || 1;
          }
        }

        // Row counts per table
        dbMetrics.tableCounts = {
          users: await db.User.count().catch(() => 0),
          orders: await db.Order.count().catch(() => 0),
          transactions: await db.Transaction.count().catch(() => 0),
          finances: await db.Finance.count().catch(() => 0),
          activity_logs: await db.sequelize.query('SELECT count(*) as cnt FROM activity_logs;').then(r => Number(r[0][0]?.cnt || 0)).catch(() => 0)
        };
      } catch (dbErr) {
        dbMetrics.error = dbErr.message;
      }
    }

    // 5. Server Details
    const serverDetails = {
      platform: os.platform(),
      release: os.release(),
      hostname: os.hostname(),
      uptimeSeconds: Math.floor(os.uptime()),
      processUptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      cpu: {
        model: cpuModel,
        cores: cpuCount,
        load1m: loadAvg[0].toFixed(2),
        load5m: loadAvg[1].toFixed(2),
        load15m: loadAvg[2].toFixed(2)
      },
      ram: {
        total: targetRamGB + ' GB',
        used: targetUsedGB + ' GB',
        free: targetFreeGB + ' GB',
        usagePercent: memUsagePercent,
        processRss: (processMem.rss / (1024 * 1024)).toFixed(2) + ' MB',
        processHeapUsed: (processMem.heapUsed / (1024 * 1024)).toFixed(2) + ' MB'
      },
      database: dbMetrics
    };

    return res.json({
      success: true,
      timestamp: new Date().toISOString(),
      authorizedAs: 'Ferdinand (IT Lead & Super Root)',
      server: serverDetails
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/admin/activity-logs/clear - Bersihkan seluruh riwayat log audit (HANYA FERDINAND)
router.delete('/admin/activity-logs/clear', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    let user = null;
    try {
      const authService = require('../../services/authService');
      user = authService.verifySession ? authService.verifySession(token) : null;
    } catch (_) {}

    if (!user && token) {
      try {
        const { verifyToken } = require('../utils/jwt');
        user = verifyToken(token);
      } catch (_) {}
    }

    const isFerdinand = user && (
      String(user.username || '').toLowerCase() === 'ferdinand' ||
      user.role === 'superadmin' ||
      user.category === 'Owner Root' ||
      user.isSuperAdmin === true
    );

    if (!isFerdinand) {
      return res.status(403).json({
        success: false,
        message: 'Akses Ditolak: Hanya Super Root Ferdinand yang memiliki hak istimewa menghapus seluruh audit log.'
      });
    }

    let deletedCount = 0;

    // 1. Bersihkan di PostgreSQL
    if (db.sequelize) {
      try {
        const [delResult] = await db.sequelize.query('DELETE FROM activity_logs;');
        deletedCount = delResult?.rowCount || 1;
      } catch (dbErr) {
        console.warn('[Clear Logs DB]', dbErr.message);
      }
    }

    // 2. Bersihkan file lokal jika ada
    const { saveTable } = require('../../services/localStore');
    try {
      saveTable('activity_logs', []);
    } catch (_) {}

    return res.json({
      success: true,
      message: 'Seluruh riwayat log audit keamanan berhasil dikosongkan secara permanen oleh Ferdinand.',
      deletedAt: new Date().toISOString()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/admin/users/:id - Hapus akun pengguna (Mitra, Member/Customer, Teknisi, dll)
// KHUSUS USER FERDINAND (Super Root)
router.delete('/admin/users/:id', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const { getSessionUser } = require('../../services/authService');
    const user = getSessionUser(token);

    const isFerdinand = user && (
      String(user.username || '').toLowerCase() === 'ferdinand' ||
      user.role === 'superadmin' ||
      user.category === 'Owner Root'
    );

    if (!isFerdinand) {
      return res.status(403).json({
        success: false,
        message: 'Akses Ditolak: Hanya Super Root Ferdinand yang memiliki hak istimewa menghapus akun pengguna/mitra/member.'
      });
    }

    const targetId = req.params.id;
    if (!targetId) {
      return res.status(400).json({ success: false, message: 'ID pengguna tidak valid.' });
    }

    // Proteksi akun root ferdinand agar tidak terhapus sendiri
    if (String(targetId).toLowerCase() === 'ferdinand' || String(targetId) === 'USR-ADMIN-03') {
      return res.status(400).json({ success: false, message: 'Akun Owner Super Root Ferdinand tidak dapat dihapus.' });
    }

    const { deleteUserById } = require('../../services/userService');
    const success = await deleteUserById(targetId);

    return res.json({
      success: true,
      message: `Akun pengguna (${targetId}) berhasil dihapus permanen oleh Ferdinand.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
