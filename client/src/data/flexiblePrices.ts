/**
 * FLEXIBLE PRICING DATABASE & ESTIMATOR (NGALAM FIX PRO)
 * Berdasarkan LIST SPAREPART MALANG(FLEXIBLE).csv:
 * - Aturan Harga: Harga Dasar CSV x 1.20 (kenaikan / margin 20%)
 * - Jika tidak ada di list CSV atau harga kosong: Start from Rp 100.000
 * - Jasa Pasang Fleksibel: Mulai Rp 150.000 (Tingkat kesulitan engsel Flip & Fold)
 */

export interface FlexibleItem {
  id: string;
  title: string;
  brand: string;
  basePrice: number;
  partPrice: number;
  serviceFee: number;
  subtotal: number;
  totalPrice: number;
  models: string[];
}

export interface FlexibleEstimateResult {
  found: boolean;
  item?: FlexibleItem;
  partPrice: number;
  serviceFee: number;
  totalPrice: number;
  formattedPartPrice: string;
  formattedServiceFee: string;
  formattedTotalPrice: string;
  partTitle: string;
  warranty: string;
  warrantyNote: string;
  time: string;
}

export function formatRupiah(num: number): string {
  return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

/**
 * Daftar Item Fleksibel Samsung Z Flip & Z Fold dari CSV:
 * - FLEX SAM ZFLIP 1 (145.000 x 1.20 = 174.000)
 * - FLEX SAM ZFLIP 1 5G (145.000 x 1.20 = 174.000)
 * - FLEX SAM ZFLIP 3 (120.000 x 1.20 = 144.000)
 * - FLEX SAM ZFLIP 4 (180.000 x 1.20 = 216.000)
 * - FLEX SAM ZFLIP 5 (Kosong -> Start from 100.000)
 * - FLEX SAM ZFLIP 6 (250.000 x 1.20 = 300.000)
 * - FLEX SAM ZFLIP 7 (250.000 x 1.20 = 300.000)
 * - FLEX SAM ZFOLD 1 (115.000 x 1.20 = 138.000)
 * - FLEX SAM ZFOLD 3 (90.000 x 1.20 = 108.000)
 * - FLEX SAM ZFOLD 4 (210.000 x 1.20 = 252.000)
 * - FLEX SAM ZFOLD 5 (110.000 x 1.20 = 132.000)
 * - FLEX SAM ZFOLD 6 (110.000 x 1.20 = 132.000)
 */
export const FLEXIBLE_ITEMS: FlexibleItem[] = [
  {
    id: "flex-zflip-1",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 1",
    brand: "samsung",
    basePrice: 145000,
    partPrice: 174000,
    serviceFee: 150000,
    subtotal: 324000,
    totalPrice: 324000,
    models: ["z flip 1", "z flip 4g", "galaxy z flip", "sm-f700"]
  },
  {
    id: "flex-zflip-1-5g",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 1 5G",
    brand: "samsung",
    basePrice: 145000,
    partPrice: 174000,
    serviceFee: 150000,
    subtotal: 324000,
    totalPrice: 324000,
    models: ["z flip 1 5g", "z flip 5g", "sm-f707"]
  },
  {
    id: "flex-zflip-3",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 3",
    brand: "samsung",
    basePrice: 120000,
    partPrice: 144000,
    serviceFee: 150000,
    subtotal: 294000,
    totalPrice: 294000,
    models: ["z flip 3", "galaxy z flip 3", "sm-f711"]
  },
  {
    id: "flex-zflip-4",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 4",
    brand: "samsung",
    basePrice: 180000,
    partPrice: 216000,
    serviceFee: 150000,
    subtotal: 366000,
    totalPrice: 366000,
    models: ["z flip 4", "galaxy z flip 4", "sm-f721"]
  },
  {
    id: "flex-zflip-5",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 5",
    brand: "samsung",
    basePrice: 100000, // Tidak ada di list harga -> start from 100k
    partPrice: 100000,
    serviceFee: 150000,
    subtotal: 250000,
    totalPrice: 250000,
    models: ["z flip 5", "galaxy z flip 5", "sm-f731"]
  },
  {
    id: "flex-zflip-6",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 6",
    brand: "samsung",
    basePrice: 250000,
    partPrice: 300000,
    serviceFee: 150000,
    subtotal: 450000,
    totalPrice: 450000,
    models: ["z flip 6", "galaxy z flip 6", "sm-f741"]
  },
  {
    id: "flex-zflip-7",
    title: "FLEXIBLE SAMSUNG GALAXY Z FLIP 7",
    brand: "samsung",
    basePrice: 250000,
    partPrice: 300000,
    serviceFee: 150000,
    subtotal: 450000,
    totalPrice: 450000,
    models: ["z flip 7", "galaxy z flip 7"]
  },
  {
    id: "flex-zfold-1",
    title: "FLEXIBLE SAMSUNG GALAXY Z FOLD 1",
    brand: "samsung",
    basePrice: 115000,
    partPrice: 138000,
    serviceFee: 200000,
    subtotal: 338000,
    totalPrice: 338000,
    models: ["z fold 1", "galaxy fold", "sm-f900", "sm-f907"]
  },
  {
    id: "flex-zfold-3",
    title: "FLEXIBLE SAMSUNG GALAXY Z FOLD 3",
    brand: "samsung",
    basePrice: 90000,
    partPrice: 108000,
    serviceFee: 200000,
    subtotal: 308000,
    totalPrice: 308000,
    models: ["z fold 3", "galaxy z fold 3", "sm-f926"]
  },
  {
    id: "flex-zfold-4",
    title: "FLEXIBLE SAMSUNG GALAXY Z FOLD 4",
    brand: "samsung",
    basePrice: 210000,
    partPrice: 252000,
    serviceFee: 200000,
    subtotal: 452000,
    totalPrice: 452000,
    models: ["z fold 4", "galaxy z fold 4", "sm-f936"]
  },
  {
    id: "flex-zfold-5",
    title: "FLEXIBLE SAMSUNG GALAXY Z FOLD 5",
    brand: "samsung",
    basePrice: 110000,
    partPrice: 132000,
    serviceFee: 200000,
    subtotal: 332000,
    totalPrice: 332000,
    models: ["z fold 5", "galaxy z fold 5", "sm-f946"]
  },
  {
    id: "flex-zfold-6",
    title: "FLEXIBLE SAMSUNG GALAXY Z FOLD 6",
    brand: "samsung",
    basePrice: 110000,
    partPrice: 132000,
    serviceFee: 200000,
    subtotal: 332000,
    totalPrice: 332000,
    models: ["z fold 6", "galaxy z fold 6", "sm-f956"]
  }
];

function normalizeModel(str: string): string {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const FLEX_LOOKUP: Record<string, FlexibleItem> = {};
FLEXIBLE_ITEMS.forEach((item) => {
  item.models.forEach((m) => {
    FLEX_LOOKUP[normalizeModel(m)] = item;
  });
});

/**
 * Mendapatkan estimasi harga servis fleksibel
 * - Jika terdaftar di CSV: Part Price (Dasar x 1.20) + Jasa Pasang Mulai Rp 150.000
 * - Jika tidak ada di CSV: Start from Rp 100.000 untuk part + Jasa Pasang Mulai Rp 100.000
 */
export function getFlexibleEstimate(brand: string, modelName: string): FlexibleEstimateResult {
  const cleanBrand = (brand || '').toLowerCase().trim();
  const cleanModel = (modelName || '').toLowerCase().trim();
  const norm = normalizeModel(cleanModel);

  let matched: FlexibleItem | undefined = undefined;

  if (cleanBrand === 'samsung' || norm.includes('zflip') || norm.includes('zfold') || norm.includes('fold') || norm.includes('flip')) {
    matched = FLEX_LOOKUP[norm];

    if (!matched) {
      for (const [key, item] of Object.entries(FLEX_LOOKUP)) {
        if (norm.includes(key) || key.includes(norm)) {
          matched = item;
          break;
        }
      }
    }
  }

  if (matched) {
    return {
      found: true,
      item: matched,
      partPrice: matched.partPrice,
      serviceFee: matched.serviceFee,
      totalPrice: matched.totalPrice,
      formattedPartPrice: formatRupiah(matched.partPrice),
      formattedServiceFee: `Start from ${formatRupiah(matched.serviceFee)}`,
      formattedTotalPrice: `${formatRupiah(matched.partPrice)} + Jasa`,
      partTitle: `${matched.title} (Original Quality)`,
      warranty: 'Garansi 30 Hari',
      warrantyNote: 'Garansi Resmi Fleksibel & Engsel (1 Bulan Penuh)',
      time: '2 - 4 Jam'
    };
  }

  // Jika tidak ada di list harga CSV: Start from Rp 100.000
  return {
    found: false,
    partPrice: 100000,
    serviceFee: 100000,
    totalPrice: 200000,
    formattedPartPrice: 'Start from Rp 100.000',
    formattedServiceFee: 'Start from Rp 100.000',
    formattedTotalPrice: 'Start from Rp 100.000 + Part',
    partTitle: 'Fleksibel Original Grade Presisi',
    warranty: 'Garansi 30 Hari',
    warrantyNote: 'Garansi Resmi Fleksibel Sambungan & Jalur (1 Bulan)',
    time: '1 - 3 Jam'
  };
}
