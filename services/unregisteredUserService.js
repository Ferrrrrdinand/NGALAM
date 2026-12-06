const crypto = require('crypto');
const db = require('./db');

let UnregisteredUser = null;
try {
  const models = require('../src/models');
  UnregisteredUser = models.UnregisteredUser;
} catch (_) {}

function generateUserReferralCode(name) {
  const clean = (name || '').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 5) || 'USER';
  const random = Math.floor(1000 + Math.random() * 9000);
  return `USR-${clean}-${random}`;
}

function normalizePhone(val) {
  if (!val) return '';
  let digits = String(val).replace(/\D/g, '');
  if (digits.startsWith('62')) digits = '0' + digits.slice(2);
  return digits;
}

/**
 * Simpan data calon pelanggan dari Landing Modal (atau modal awal website) ke Database.
 * Jika nomor WA sudah ada di calon pelanggan, langsung update record yang sama (tidak dipisah/duplikat).
 */
async function createUnregisteredUser({ name, phone, email = '', referredByMitra = '', registeredVia = 'Landing Modal' }) {
  const cleanName = (name || '').trim();
  const cleanPhone = normalizePhone(phone);
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanRefMitra = (referredByMitra || '').trim().toUpperCase();
  
  if (!cleanName || !cleanPhone) {
    throw new Error('Nama dan nomor WhatsApp wajib diisi');
  }

  // Cek apakah nomor WA sudah terdaftar sebagai Member aktif
  let existingMember = null;
  try {
    const customerService = require('./customerService');
    existingMember = customerService.findCustomerByPhone(cleanPhone);
  } catch (_) {}

  // Cek apakah calon pelanggan dengan nomor WA yang sama sudah ada -> update langsung, jangan duplikat!
  if (UnregisteredUser) {
    try {
      const existingProspect = await UnregisteredUser.findOne({
        where: { phone: cleanPhone }
      });
      if (existingProspect) {
        existingProspect.name = cleanName || existingProspect.name;
        if (cleanEmail) existingProspect.email = cleanEmail;
        if (cleanRefMitra && !existingProspect.referredByMitra) {
          existingProspect.referredByMitra = cleanRefMitra;
        }
        if (existingMember && !existingProspect.claimed) {
          existingProspect.claimed = true;
          existingProspect.claimedAt = new Date();
        }
        existingProspect.rawData = {
          ...(existingProspect.rawData || {}),
          name: existingProspect.name,
          phone: cleanPhone,
          referredByMitra: existingProspect.referredByMitra || null,
          updatedAt: new Date().toISOString(),
          ...(existingMember ? { memberId: existingMember.id, memberStatus: 'Member Terdaftar' } : {})
        };
        await existingProspect.save();
        return {
          id: existingProspect.id,
          name: existingProspect.name,
          phone: existingProspect.phone,
          referralCode: existingProspect.referralCode,
          referredByMitra: existingProspect.referredByMitra || null,
          claimed: Boolean(existingProspect.claimed),
          createdAt: existingProspect.created_at || new Date().toISOString()
        };
      }
    } catch (findErr) {
      console.warn('[UnregisteredUser] Check existing prospect warning:', findErr.message);
    }
  }
  
  const now = new Date();
  const id = `UNREG-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
  
  let referralCode = generateUserReferralCode(cleanName);
  
  const rawData = {
    createdAt: now.toISOString(),
    userAgent: 'web',
    name: cleanName,
    phone: cleanPhone,
    referredByMitra: cleanRefMitra || null,
    ...(existingMember ? { memberId: existingMember.id, memberStatus: 'Member Terdaftar' } : {})
  };

  let savedRecord = null;

  // 1. Coba simpan via Sequelize jika tersedia
  if (UnregisteredUser) {
    try {
      const existing = await UnregisteredUser.findOne({ where: { referralCode } });
      if (existing) {
        referralCode = generateUserReferralCode(cleanName + crypto.randomBytes(2).toString('hex'));
      }

      savedRecord = await UnregisteredUser.create({
        id,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail || null,
        referralCode,
        referredByMitra: cleanRefMitra || null,
        registeredVia,
        claimed: Boolean(existingMember),
        claimedAt: existingMember ? now : null,
        rawData
      });
    } catch (seqErr) {
      console.warn('[UnregisteredUser] Sequelize insert warning, trying direct pg query:', seqErr.message);
    }
  }

  // 2. Fallback / direct PostgreSQL query jika Sequelize tidak berhasil
  if (!savedRecord) {
    try {
      await db.ensureDbReady();
      const insertQuery = `
        INSERT INTO unregistered_users 
          (id, name, phone, email, referral_code, referred_by_mitra, registered_via, claimed, raw_data, created_at)
        VALUES 
          ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          referred_by_mitra = EXCLUDED.referred_by_mitra
        RETURNING *;
      `;
      const res = await db.query(insertQuery, [
        id,
        cleanName,
        cleanPhone,
        cleanEmail || null,
        referralCode,
        cleanRefMitra || null,
        registeredVia,
        false,
        JSON.stringify(rawData)
      ]);
      if (res && res.rows && res.rows[0]) {
        savedRecord = res.rows[0];
      }
    } catch (pgErr) {
      console.error('[UnregisteredUser] Direct PostgreSQL insert error:', pgErr.message);
      throw pgErr;
    }
  }

  // 3. Catat ke Activity Log sistem
  try {
    await db.logActivity('PROSPECT_CAPTURED', 'unregistered_users', id, {
      name: cleanName,
      phone: cleanPhone,
      referralCode,
      referredByMitra: cleanRefMitra || null,
      registeredVia,
      createdAt: now.toISOString()
    });
  } catch (_) {}

  return {
    id: savedRecord?.id || id,
    name: cleanName,
    phone: cleanPhone,
    referralCode: savedRecord?.referral_code || referralCode,
    referredByMitra: cleanRefMitra || null,
    claimed: false,
    createdAt: now.toISOString()
  };
}

/**
 * Sinkronkan / perbarui data calon pelanggan saat nomor WA yang sama mendaftar jadi Member
 */
async function syncProspectWithMember({ phone, name = '', email = '', customerId = '', referredByMitra = '' }) {
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) return null;

  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanRef = (referredByMitra || '').trim().toUpperCase();

  if (UnregisteredUser) {
    try {
      const prospects = await UnregisteredUser.findAll({
        where: { phone: cleanPhone }
      });
      if (prospects && prospects.length > 0) {
        for (const p of prospects) {
          if (cleanName) p.name = cleanName;
          if (cleanEmail) p.email = cleanEmail;
          if (cleanRef && !p.referredByMitra) {
            p.referredByMitra = cleanRef;
          }
          p.claimed = true;
          if (!p.claimedAt) p.claimedAt = new Date();
          p.rawData = {
            ...(typeof p.rawData === 'object' && p.rawData ? p.rawData : {}),
            name: p.name,
            phone: cleanPhone,
            email: p.email || null,
            memberId: customerId || (p.rawData && p.rawData.memberId) || null,
            memberStatus: 'Sudah Jadi Member',
            syncedAt: new Date().toISOString()
          };
          await p.save();
        }
        return prospects[0].toJSON ? prospects[0].toJSON() : prospects[0];
      }
    } catch (seqErr) {
      console.warn('[UnregisteredUser] syncProspectWithMember Sequelize warning:', seqErr.message);
    }
  }

  try {
    const res = await db.query(
      `UPDATE unregistered_users
       SET claimed = true,
           claimed_at = COALESCE(claimed_at, NOW()),
           name = COALESCE(NULLIF($2, ''), name),
           email = COALESCE(NULLIF($3, ''), email),
           referred_by_mitra = COALESCE(NULLIF(referred_by_mitra, ''), NULLIF($4, ''))
       WHERE phone = $1
       RETURNING *`,
      [cleanPhone, cleanName, cleanEmail, cleanRef]
    );
    return (res && res.rows && res.rows[0]) || null;
  } catch (_) {
    return null;
  }
}

/**
 * Ambil seluruh log calon pelanggan dari database untuk panel admin
 * Otomatis menyinkronkan status jika nomor WA sudah terdaftar sebagai Member.
 */
async function getAllProspects() {
  let rows = [];
  if (UnregisteredUser) {
    try {
      const users = await UnregisteredUser.findAll({ order: [['created_at', 'DESC']] });
      rows = users.map(u => {
        const j = u.toJSON ? u.toJSON() : u;
        return {
          ...j,
          createdAt: j.createdAt || j.created_at
        };
      });
    } catch (seqErr) {
      console.warn('[UnregisteredUser] Sequelize getAllProspects warning:', seqErr.message);
    }
  }

  if (rows.length === 0) {
    try {
      await db.ensureDbReady();
      const res = await db.query(`
        SELECT 
          id, 
          name, 
          phone, 
          email, 
          referral_code AS "referralCode", 
          referred_by_mitra AS "referredByMitra", 
          registered_via AS "registeredVia", 
          claimed, 
          claimed_at AS "claimedAt", 
          raw_data AS "rawData", 
          created_at AS "createdAt"
        FROM unregistered_users
        ORDER BY created_at DESC
      `);
      rows = res.rows || [];
    } catch (err) {
      console.error('[UnregisteredUser] getAllProspects error:', err.message);
      rows = [];
    }
  }

  // Cross-check dengan akun member terdaftar berdasarkan nomor WA yang sama
  try {
    const customerService = require('./customerService');
    const customers = customerService.getAllCustomers() || [];
    const memberByPhone = new Map();
    customers.forEach((c) => {
      const cp = normalizePhone(c.whatsapp || c.phone || '');
      if (cp) memberByPhone.set(cp, c);
    });

    rows = rows.map((p) => {
      const pp = normalizePhone(p.phone || '');
      const matchedMember = pp ? memberByPhone.get(pp) : null;
      if (matchedMember) {
        if (!p.claimed) {
          // Sinkronkan ke DB secara background agar status permanen terupdate
          syncProspectWithMember({
            phone: pp,
            name: matchedMember.name,
            email: matchedMember.email,
            customerId: matchedMember.id,
            referredByMitra: matchedMember.referredByMitra
          }).catch(() => {});
        }
        return {
          ...p,
          name: matchedMember.name || p.name,
          email: matchedMember.email || p.email,
          referredByMitra: matchedMember.referredByMitra || p.referredByMitra,
          claimed: true,
          claimedAt: p.claimedAt || matchedMember.registeredAt || new Date().toISOString(),
          memberId: matchedMember.id
        };
      }
      return p;
    });
  } catch (_) {}

  return rows;
}

async function findUnregisteredByPhone(phone) {
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) return null;
  
  if (UnregisteredUser) {
    try {
      return await UnregisteredUser.findOne({
        where: { phone: cleanPhone, claimed: false }
      });
    } catch (_) {}
  }

  try {
    const res = await db.query(
      'SELECT * FROM unregistered_users WHERE phone = $1 AND claimed = false LIMIT 1',
      [cleanPhone]
    );
    return res.rows[0] || null;
  } catch (_) {
    return null;
  }
}

async function findUnregisteredById(id) {
  if (UnregisteredUser) {
    try {
      return await UnregisteredUser.findByPk(id);
    } catch (_) {}
  }

  try {
    const res = await db.query('SELECT * FROM unregistered_users WHERE id = $1', [id]);
    return res.rows[0] || null;
  } catch (_) {
    return null;
  }
}

async function markAsClaimed(id) {
  try {
    if (UnregisteredUser) {
      const user = await UnregisteredUser.findByPk(id);
      if (user) {
        user.claimed = true;
        user.claimedAt = new Date();
        await user.save();
        return user;
      }
    }
  } catch (_) {}

  try {
    const res = await db.query(`
      UPDATE unregistered_users 
      SET claimed = true, claimed_at = NOW() 
      WHERE id = $1 
      RETURNING *
    `, [id]);
    return res.rows[0] || null;
  } catch (_) {
    return null;
  }
}

async function deleteProspect(id) {
  if (!id) return false;
  try {
    await db.query('DELETE FROM unregistered_users WHERE id = $1', [id]);
    await db.logActivity('PROSPECT_DELETE', 'unregistered_users', id, { id });
    return true;
  } catch (err) {
    console.error('[UnregisteredUser] deleteProspect error:', err.message);
    if (UnregisteredUser) {
      try {
        await UnregisteredUser.destroy({ where: { id } });
        return true;
      } catch (_) {}
    }
    return false;
  }
}

module.exports = {
  createUnregisteredUser,
  getAllProspects,
  findUnregisteredByPhone,
  findUnregisteredById,
  markAsClaimed,
  syncProspectWithMember,
  deleteProspect
};
