/**
 * NGALAM FIX PRO - Orders & Service Tickets Routes
 * Dedicated routes for repair orders, tickets, and tracking lookup.
 */

const express = require('express');
const router = express.Router();
const {
  getAllOrders,
  appendOrder,
  updateOrder,
  clearAllOrders,
} = require('../services/orderService');
const { handleOrderStepChange } = require('../services/technicianService');
const { incrementUsage } = require('../services/promoCodeService');
const { formatCustomerOrder } = require('./customerRoutes');

// GET /api/orders
router.get('/', async (req, res) => {
  try {
    const orders = await getAllOrders();
    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/orders/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const orders = await getAllOrders();
    const query = id.trim().toUpperCase();
    const cleanDigits = id.replace(/\D/g, '');
    const found = orders.find(
      (o) => (o.id && o.id.toUpperCase() === query) ||
        (cleanDigits && cleanDigits.length >= 4 && o.id && o.id.replace(/\D/g, '').endsWith(cleanDigits)) ||
        (o.whatsapp && o.whatsapp.includes(query)) ||
        (cleanDigits && cleanDigits.length >= 6 && (o.whatsapp || o.customerWa || o.phone || o.customerPhone || '').replace(/\D/g, '').includes(cleanDigits)) ||
        (o.email && o.email.toUpperCase() === query)
    );
    if (!found) {
      return res.status(404).json({ success: false, message: 'Nomor tiket, WhatsApp, atau Email tidak ditemukan.' });
    }
    try {
      const db = require('../services/db');
      db.logActivity('ORDER_TRACKED', 'orders', found.id, {
        id: found.id,
        customerName: found.customerName || 'Pelanggan',
        phoneType: found.phoneType || found.brandModel || 'HP',
        query: id
      });
    } catch (_) {}
    res.json({ success: true, data: formatCustomerOrder(found) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/orders
router.post('/', async (req, res) => {
  try {
    const orderData = { ...req.body };
    if (!orderData.customerName && (orderData.buyerName || orderData.name)) {
      orderData.customerName = orderData.buyerName || orderData.name;
    }
    if (!orderData.whatsapp && (orderData.buyerPhone || orderData.phone || orderData.customerPhone)) {
      orderData.whatsapp = orderData.buyerPhone || orderData.phone || orderData.customerPhone;
    }
    if (!orderData.phoneType) {
      orderData.phoneType = orderData.phoneType || orderData.deviceType || orderData.model || 'Smartphone';
    }

    if (!orderData.customerName || !orderData.phoneType) {
      return res.status(400).json({
        success: false,
        message: 'Nama pelanggan dan tipe HP wajib diisi.',
      });
    }

    if (orderData.promoCode) {
      try {
        const { findPromoByCode } = require('../services/promoCodeService');
        const promoInfo = findPromoByCode(orderData.promoCode);
        if (promoInfo) {
          orderData.promoCode = promoInfo.code;
          orderData.promoName = promoInfo.name;
          orderData.promoDiscountValue = promoInfo.discountValue; // e.g. 10 (%)
          orderData.promoDiscountType = promoInfo.discountType;
          orderData.promoMinSpend = promoInfo.minSpend;
          orderData.promoMaxDiscount = promoInfo.maxDiscount;
        }
        incrementUsage(orderData.promoCode);
      } catch (pErr) {
        console.warn('[OrderRoutes] Promo lookup error:', pErr.message);
      }
    }

    // Pemrosesan Afiliasi Mitra (QR Code Scan, Referral Link, atau Profil Pelanggan)
    let affiliateCode = (orderData.affiliateRef || orderData.referralCode || req.query.ref || '').trim().toUpperCase();

    // Jika tidak menyertakan kode secara manual, cek apakah nomor WA / email pelanggan terhubung dengan mitra rujukan
    if (!affiliateCode) {
      try {
        const customerService = require('../services/customerService');
        await customerService.refreshCustomersFromDb();
        const custPhone = orderData.whatsapp || orderData.phone || orderData.customerPhone || '';
        const foundCust = customerService.findCustomerByIdentifier(custPhone) || (orderData.email ? customerService.findCustomerByIdentifier(orderData.email) : null);
        if (foundCust && foundCust.referredByMitra) {
          affiliateCode = String(foundCust.referredByMitra).trim().toUpperCase();
        }
      } catch (_) {}
    }

    if (affiliateCode) {
      try {
        const userService = require('../services/userService');
        await userService.refreshUsersFromDb();
        const users = userService.getAllUsers();
        const mitra = users.find(u => 
          (u.referralCode && String(u.referralCode).toUpperCase() === affiliateCode) ||
          (u.referral_code && String(u.referral_code).toUpperCase() === affiliateCode) ||
          (u.username && String(u.username).toUpperCase() === affiliateCode)
        );

        if (mitra) {
          const rate = mitra.commissionRate !== undefined ? Number(mitra.commissionRate) : 5;

          orderData.isPartner = true;
          orderData.partnerName = mitra.name;
          orderData.affiliateRef = mitra.referralCode || mitra.referral_code || affiliateCode;
          orderData.affiliateMitraName = mitra.name;
          orderData.affiliateType = 'mitra';
          orderData.affiliateCommissionRate = rate;
          orderData.affiliateCommission = 0; // Menunggu pelunasan kasir/admin
          orderData.affiliateCommissionStatus = 'pending';
          console.log(`[OrderRoutes] Order berhasil dikoneksikan ke mitra ${mitra.name} (${orderData.affiliateRef}) dengan komisi ${rate}%`);
        } else {
          // Cek apakah referral dari Member (Pelanggan)
          const customerService = require('../services/customerService');
          const memberAffiliate = customerService.findCustomerByReferralCode(affiliateCode);
          if (memberAffiliate) {
            orderData.isPartner = true;
            orderData.partnerName = memberAffiliate.name;
            orderData.affiliateRef = memberAffiliate.referralCode || affiliateCode;
            orderData.affiliateMitraName = memberAffiliate.name;
            orderData.affiliateType = 'member';
            orderData.affiliateCommissionRate = 5;
            orderData.affiliateCommission = 0;
            orderData.affiliateCommissionStatus = 'pending';
            console.log(`[OrderRoutes] Order berhasil dikoneksikan ke referral Member ${memberAffiliate.name} (${orderData.affiliateRef}) dengan komisi 5%`);
          }
        }

        if (orderData.affiliateRef) {
          // Hubungkan pelanggan (baik tamu maupun akun terdaftar) ke mitra/member ini secara permanen
          try {
            const customerService = require('../services/customerService');
            const custPhone = orderData.whatsapp || orderData.phone || orderData.customerPhone || '';
            if (custPhone) {
              await customerService.ensureCustomerAccount({
                name: orderData.customerName || 'Pelanggan Tamu',
                whatsapp: custPhone,
                email: orderData.email || '',
                district: orderData.district || 'Malang',
                referredByMitra: orderData.affiliateRef,
                registeredVia: 'guest_booking_referral'
              });
            }
          } catch (linkErr) {
            console.warn('[OrderRoutes] Auto-linking customer to affiliate warning:', linkErr.message);
          }
        }
      } catch (affErr) {
        console.warn('[OrderRoutes] Affiliate processing warning:', affErr.message);
      }
    }

    const newOrder = await appendOrder(orderData);

    // Jika order langsung berstatus lunas saat dibuat, proses komisi langsung
    if (orderData.paid === true && orderData.affiliateRef) {
      try {
        const costNum = Number(orderData.cost || orderData.totalPaid || orderData.estimatedCost || 0);
        const rate = Number(orderData.affiliateCommissionRate || 5);
        const commAmt = Math.round(costNum * (rate / 100));
        if (commAmt > 0) {
          const isMember = orderData.affiliateType === 'member' || String(orderData.affiliateRef).startsWith('MBR-');
          if (isMember) {
            const customerService = require('../services/customerService');
            await customerService.recordCustomerCommission(orderData.affiliateRef, commAmt, newOrder.id, {
              customerName: orderData.customerName,
              phoneType: orderData.phoneType,
              cost: costNum
            });
          } else {
            const { recordMitraCommission } = require('../services/financeService');
            await recordMitraCommission(orderData.affiliateRef, commAmt, newOrder.id);
          }
          await updateOrder(newOrder.id, {
            affiliateCommission: commAmt,
            affiliateCommissionStatus: 'paid',
            affiliateCommissionPaidAt: new Date().toISOString()
          });
        }
      } catch (_) {}
    }
    res.status(201).json({
      success: true,
      message: 'Tiket servis berhasil didaftarkan dan disimpan ke database!',
      data: newOrder,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Helper Handler untuk Update Order (PUT & PATCH)
async function handleUpdateOrder(req, res) {
  try {
    const { id } = req.params;
    const updates = { ...req.body };
    const { getOrderById } = require('../services/orderService');
    const existing = await getOrderById(id);

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Tiket tidak ditemukan untuk diperbarui.' });
    }

    // Jika pembayaran lunas dikonfirmasi kasir/admin:
    // Cek apakah order memiliki mitra referral untuk dicairkan komisinya
    const isPayingNow = updates.paid === true || updates.currentStep === 5 || updates.step === 5 || (typeof updates.statusText === 'string' && updates.statusText.toLowerCase().includes('lunas'));
    if (isPayingNow && !updates.paidAt) {
      updates.paidAt = new Date().toISOString();
    }
    const affiliateRef = existing.affiliateRef || updates.affiliateRef || existing.referralCode || updates.referralCode;
    const isAffiliatePending = existing.affiliateCommissionStatus !== 'paid' && Boolean(affiliateRef);

    if (isPayingNow && isAffiliatePending) {
      try {
        const { recordMitraCommission } = require('../services/financeService');
        let finalCost = 0;
        const candidates = [
          updates.cost, updates.totalPaid, updates.price, updates.finalAmount, updates.total,
          existing.cost, existing.totalPaid, existing.price, existing.finalAmount, existing.estimatedCost
        ];
        for (const c of candidates) {
          if (typeof c === 'number' && c > 0) {
            finalCost = c;
            break;
          } else if (typeof c === 'string' && c.trim()) {
            const match = c.match(/(\d[\d\.,]*)/);
            if (match) {
              const num = Number(match[1].replace(/\./g, '').replace(/,/g, '')) || 0;
              if (num > 0) {
                finalCost = num;
                break;
              }
            }
          }
        }
        const rate = Number(existing.affiliateCommissionRate || updates.affiliateCommissionRate || 5);
        const commissionAmt = Math.round(finalCost * (rate / 100));

        if (commissionAmt > 0) {
          const isMember = existing.affiliateType === 'member' || updates.affiliateType === 'member' || String(affiliateRef).startsWith('MBR-');
          if (isMember) {
            const customerService = require('../services/customerService');
            await customerService.recordCustomerCommission(affiliateRef, commissionAmt, id, {
              customerName: existing.customerName || updates.customerName,
              phoneType: existing.phoneType || updates.phoneType,
              cost: finalCost
            });
          } else {
            const { recordMitraCommission } = require('../services/financeService');
            await recordMitraCommission(affiliateRef, commissionAmt, id);
          }
          updates.affiliateCommission = commissionAmt;
          updates.affiliateCommissionStatus = 'paid';
          updates.affiliateCommissionPaidAt = new Date().toISOString();
          console.log(`[OrderRoutes] Komisi afiliasi ${affiliateRef} (${isMember ? 'Member' : 'Mitra'}) sebesar Rp ${commissionAmt} berhasil dicatat dari order ${id}`);
        }
      } catch (commErr) {
        console.warn('[OrderRoutes] Gagal memproses komisi kasir mitra:', commErr.message);
      }
    }

    const updated = await updateOrder(id, updates);

    // Otomatis catat ke tabel garansi jika pesanan selesai atau siap diambil
    const stepVal = parseInt(updates.step || updates.currentStep || updated.step || updated.currentStep || 0, 10);
    const statusTextLower = String(updates.statusText || updates.status || updated.status || '').toLowerCase();
    const isCompletedOrReady = stepVal >= 4 || statusTextLower.includes('selesai') || statusTextLower.includes('siap') || statusTextLower.includes('ambil') || statusTextLower.includes('lunas') || updates.paid === true;

    if (isCompletedOrReady) {
      try {
        const warrantyService = require('../services/warrantyService');
        await warrantyService.createOrUpdateWarrantyForOrder(updated);
        console.log(`[OrderRoutes] Sertifikat garansi resmi otomatis tercatat di database untuk tiket ${id}`);
      } catch (warrErr) {
        console.warn('[OrderRoutes] Gagal mencatat garansi otomatis:', warrErr.message);
      }
    }

    if (updates.step !== undefined || updates.currentStep !== undefined) {
      try {
        await handleOrderStepChange(updated, updates.step || updates.currentStep);
      } catch (syncErr) {
        console.warn('[OrderRoutes] Error syncing technician presence on step change:', syncErr.message);
      }
    }

    res.json({
      success: true,
      message: `Tiket ${id} berhasil diperbarui.`,
      data: updated,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// PUT /api/orders/:id
router.put('/:id', handleUpdateOrder);

// PATCH /api/orders/:id
router.patch('/:id', handleUpdateOrder);

// POST /api/orders/clear - Dilindungi Autentikasi Admin Super User
router.post('/clear', async (req, res) => {
  try {
    const { verifySession, getAdminReferralCode } = require('../services/authService');
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '') || req.query.token;
    const session = verifySession(token);
    const code = req.body.adminCode || req.headers['x-admin-code'] || '';
    const masterCode = getAdminReferralCode();

    const isAuthorized = (session && (session.role === 'admin' || session.role === 'owner')) || 
                         (code && code.toUpperCase() === masterCode.toUpperCase());

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Pengosongan data antrean memerlukan otorisasi Admin Super User.'
      });
    }

    const success = await clearAllOrders();
    res.json({
      success,
      message: 'Semua data antrian tiket servis telah dikosongkan.',
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
