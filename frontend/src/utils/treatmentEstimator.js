/**
 * Disease- & Brand-Accurate Treatment, Tank, Dosage, and PKR Budget Estimator
 * Uses the matched PlantVillage pathology metadata (spray_volume, confidence, healthy gate)
 * and Pakistani market brand specs (dose_acre, tank_20l, price_pkr).
 */

function parseNumberRange(str) {
  if (!str) return null;
  const cleaned = String(str).replace(/,/g, '');
  const rangeMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:[-–]|to|سے)\s*(\d+(?:\.\d+)?)/i);
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1]);
    const b = parseFloat(rangeMatch[2]);
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  const singleMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (singleMatch) {
    const v = parseFloat(singleMatch[1]);
    return { min: v, max: v };
  }
  return null;
}

export function getSprayProtocol(diagnosis = {}) {
  const className = diagnosis.class_name || '';
  const sprayVol = String(diagnosis.spray_volume || '').trim();
  const isHealthy = Boolean(diagnosis.is_healthy);

  // Manual or flood-irrigation protocols
  if (sprayVol === 'Manual' || className === 'Grape___Esca_(Black_Measles)' || className === 'Tomato___Tomato_mosaic_virus') {
    return {
      mode: 'manual',
      labelEn: className.includes('Esca') ? 'Manual Trunk Paste (No Sprayer Tanks)' : 'Manual Hand/Tool Wash (No Foliar Spray)',
      labelUr: className.includes('Esca') ? 'تنوں پر برش سے پیسٹ لگائیں (اسپرے ڈولکی درکار نہیں)' : 'ہاتھ اور اوزار دھونے کا محلول (فولیئر اسپرے نہیں)',
      waterPerAcreL: 0,
      tanksPerAcre: 0,
      recommendedPasses: 1,
    };
  }

  if (className === 'Corn_(maize)___healthy' || className === 'Grape___healthy') {
    return {
      mode: 'flood',
      labelEn: 'Irrigation Flood / Fertigation Application',
      labelUr: 'آبپاشی کے پانی کے ساتھ زمین میں فلڈ کریں',
      waterPerAcreL: 0,
      tanksPerAcre: 0,
      recommendedPasses: 1,
    };
  }

  // Extract liters/hectare from pathology_metadata.json and map to realistic 20L knapsack tanks per acre
  const lhaMatch = sprayVol.match(/(\d+)\s*L\/ha/i);
  if (lhaMatch) {
    const lha = parseInt(lhaMatch[1], 10);
    // 1 ha = 2.471 acres -> round to practical 20L Pakistani knapsack tank counts (20 L/tank)
    let tanksPerAcre = 5;
    if (lha >= 480) tanksPerAcre = 10;      // 200 L/acre (mature apple canopy)
    else if (lha >= 380) tanksPerAcre = 8;  // 160 L/acre (orchard pome/stone fruit)
    else if (lha >= 320) tanksPerAcre = 7;  // 140 L/acre (cherry trees)
    else if (lha >= 240) tanksPerAcre = 6;  // 120 L/acre (high-coverage late blight / vines / bacterial spot)
    else tanksPerAcre = 5;                  // 100 L/acre (standard field row crops)

    const isEmergency =
      className.includes('Late_blight') ||
      className.includes('Apple_scab') ||
      className.includes('Downy') ||
      className.includes('Black_rot');

    return {
      mode: 'foliar',
      labelEn: `Foliar Knapsack Spray (${tanksPerAcre} × 20L tanks / acre)`,
      labelUr: `فی ایکڑ ${tanksPerAcre} ڈولکیاں (${tanksPerAcre * 20} لیٹر پانی)`,
      waterPerAcreL: tanksPerAcre * 20,
      tanksPerAcre,
      recommendedPasses: isEmergency ? 2 : 1,
    };
  }

  // Healthy foliar boosters or drip citrus fallback
  const tanksPerAcre = isHealthy ? 5 : 6;
  return {
    mode: 'foliar',
    labelEn: isHealthy
      ? `Optional Foliar Nutrition (${tanksPerAcre} × 20L tanks / acre)`
      : `Foliar Spray (${tanksPerAcre} × 20L tanks / acre)`,
    labelUr: `فی ایکڑ ${tanksPerAcre} ڈولکیاں (${tanksPerAcre * 20} لیٹر پانی)`,
    waterPerAcreL: tanksPerAcre * 20,
    tanksPerAcre,
    recommendedPasses: 1,
  };
}

function parseBrandSpecs(brandObj = {}, protocol = {}) {
  const priceStr = String(brandObj.price_pkr || '');
  const doseStr = String(brandObj.dose_acre || '');
  const tankStr = String(brandObj.tank_20l || '');

  // 1. Parse pack price cleanly by stripping (...) pack-size parenthetical first
  const priceOnlyStr = priceStr.replace(/\([^)]*\)/g, ' ');
  const priceRange = parseNumberRange(priceOnlyStr) || { min: 1400, max: 1800 };

  // 2. Parse dose per acre (handling "فی 100 لیٹر پانی", "فی 10 لیٹر پانی", "کلو", "گرام", "ml", "بوری", "فلڈ یا ... فولیر")
  let doseTargetStr = doseStr;
  if (doseTargetStr.includes('یا') && doseTargetStr.includes('فولیر')) {
    // e.g. "25 کلو گرام فی ایکڑ فلڈ یا 2 کلو فی ایکڑ فولیر" -> take foliar rate for spray calculation
    const parts = doseTargetStr.split('یا');
    doseTargetStr = parts[parts.length - 1];
  }

  // Strip the water volume phrase before parsing the chemical dose range
  const per100L = /فی\s*100\s*لیٹر/i.test(doseTargetStr);
  const per10L = /فی\s*10\s*لیٹر/i.test(doseTargetStr);
  const doseClean = doseTargetStr.replace(/فی\s*\d+\s*لیٹر.*/i, '').replace(/فی\s*ایکڑ.*/i, '');

  let unit = 'g';
  if (/ml|ملی\s*لیٹر/i.test(doseTargetStr) || /ml/i.test(tankStr)) {
    unit = 'ml';
  } else if (/بوری/i.test(doseTargetStr)) {
    unit = 'bag';
  } else if (/کلو/i.test(doseClean)) {
    unit = 'kg';
  } else if (/گرام/i.test(doseClean)) {
    unit = 'g';
  }

  let doseRange = parseNumberRange(doseClean);
  if (!doseRange) {
    // Fallback to manual paste/application = 1 pack per acre unit
    doseRange = { min: 1, max: 1 };
    if (protocol.mode === 'manual' || protocol.mode === 'flood') {
      unit = 'pack';
    }
  }

  // Normalize kg -> g for consistent quantity math
  if (unit === 'kg') {
    doseRange = { min: doseRange.min * 1000, max: doseRange.max * 1000 };
    unit = 'g';
  }

  // Scale concentrations expressed "per 100L" or "per 10L" water to actual per-acre water volume
  if (per100L) {
    const factor = (protocol.waterPerAcreL || 120) / 100;
    doseRange = {
      min: Math.round(doseRange.min * factor),
      max: Math.round(doseRange.max * factor),
    };
  } else if (per10L) {
    const factor = Math.max(2, (protocol.waterPerAcreL || 40) / 10);
    doseRange = {
      min: Math.round(doseRange.min * factor),
      max: Math.round(doseRange.max * factor),
    };
  }

  // 3. Parse retail pack size from price_pkr parentheses if stated (e.g. "(250 ml پیک)", "(1 کلو پیک)", "(50 کلو بوری)")
  let packSize = null;
  const packMatch = priceStr.match(/\(([^)]+)\)/);
  if (packMatch) {
    const pText = packMatch[1];
    const pNum = parseNumberRange(pText);
    if (pNum) {
      if (/کلو/i.test(pText)) {
        packSize = pNum.max * 1000;
      } else if (/ml|ملی/i.test(pText)) {
        packSize = pNum.max;
      } else if (/گرام/i.test(pText)) {
        packSize = pNum.max;
      }
    }
  }

  // Known standard Pakistan agrochemical retail pack sizes when price string omits parentheses
  if (!packSize) {
    const bName = String(brandObj.brand || '').toLowerCase();
    const KNOWN_BRAND_PACKS = [
      ['score 250', 250],
      ['tilt 250', 250],
      ['topas 100', 250],
      ['priaxor', 250],
      ['amistar top', 250],
      ['confidor', 250],
      ['admiral', 250],
      ['daconil', 500],
      ['kasumin', 500],
      ['oberon', 200],
      ['vertimec', 200],
      ['revus', 200],
      ['cabrio top', 600],
      ['melody duo', 600],
      ['antracol', 1000],
      ['acrobat mz', 1000],
      ['mancozeb', 1000],
      ['kumulus', 1000],
      ['engro zarkhez', 2000],
      ['polyfeed', 2000],
      ['potassium humate', 1000],
      ['potassium nitrate', 1000],
      ['kocide', 500],
      ['aliette', 500],
      ['topsin-m', 500],
      ['cuprocaffaro', 500],
      ['captan', 500],
      ['ridomil', 250],
      ['mospilan', 200],
      ['nativo', 150],
      ['bayleton', 100],
      ['actara', 80],
      ['calcium boron', 250],
      ['zinc', 250],
    ];
    for (const [needle, sz] of KNOWN_BRAND_PACKS) {
      if (bName.includes(needle)) {
        packSize = sz;
        break;
      }
    }
  }

  if (!packSize) {
    if (unit === 'bag' || unit === 'pack') {
      packSize = 1;
    } else if (unit === 'ml') {
      if (doseRange.max <= 125) packSize = 250;
      else if (doseRange.max <= 200) packSize = 200;
      else if (doseRange.max <= 300) packSize = 250;
      else packSize = 500;
    } else {
      if (doseRange.max <= 50) packSize = 50;
      else if (doseRange.max <= 150) packSize = 150;
      else if (doseRange.max <= 350) packSize = 250;
      else if (doseRange.max <= 650) packSize = 600;
      else packSize = 1000;
    }
  }

  return {
    priceMin: priceRange.min,
    priceMax: priceRange.max,
    dosePerAcreMin: doseRange.min,
    dosePerAcreMax: doseRange.max,
    unit,
    packSize,
  };
}

export function formatQuantity(amount, unit) {
  if (unit === 'bag') return `${Number(amount.toFixed(1))} بوری`;
  if (unit === 'pack') return `${Math.ceil(amount)} پیک`;
  if (unit === 'g') {
    if (amount >= 1000) {
      return `${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 2)} kg`;
    }
    return `${Math.round(amount)} g`;
  }
  if (unit === 'ml') {
    if (amount >= 1000) {
      return `${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 2)} L`;
    }
    return `${Math.round(amount)} ml`;
  }
  return `${Math.round(amount)} ${unit}`;
}

export function estimateTreatmentPlan({ diagnosis, acres = 2, brandIndex = 0, sprayPasses = 1 }) {
  const pm = diagnosis?.pakistan_market || {};
  const brands = pm.top_brands || [];
  const safeIdx = Math.min(Math.max(0, brandIndex), Math.max(0, brands.length - 1));
  const selectedBrand = brands[safeIdx] || {
    brand: 'Recommended Formulation',
    price_pkr: 'Rs. 1,500 - 1,800',
    dose_acre: '250 ml فی ایکڑ',
    tank_20l: '25 ml فی ڈولکی',
  };

  const protocol = getSprayProtocol(diagnosis);
  const specs = parseBrandSpecs(selectedBrand, protocol);
  const effectivePasses = protocol.mode === 'foliar' ? Math.max(1, sprayPasses) : 1;

  const tanksPerPass = Math.round(acres * protocol.tanksPerAcre);
  const totalTanks = tanksPerPass * effectivePasses;
  const totalWaterLiters = totalTanks * 20;

  // Quantity of active product needed across acres & spray passes
  const qtyMin = specs.dosePerAcreMin * acres * effectivePasses;
  const qtyMax = specs.dosePerAcreMax * acres * effectivePasses;

  // Packs farmer needs to purchase from dealer (ceil of max dosage / retail pack size)
  let packsNeeded = Math.max(1, Math.ceil(qtyMax / specs.packSize));
  if (specs.unit === 'bag') {
    packsNeeded = Math.max(1, Math.ceil(qtyMax));
  }

  // Dealer purchase cost (for whole packs required)
  const dealerCostMin = Math.round(packsNeeded * specs.priceMin);
  const dealerCostMax = Math.round(packsNeeded * specs.priceMax);

  // Proportional field consumption value (useful when 1 pack covers multiple acres, e.g., 50kg Potash bag)
  const usedRatioMin = qtyMin / specs.packSize;
  const usedRatioMax = qtyMax / specs.packSize;
  const fieldCostMin = Math.round(usedRatioMin * specs.priceMin);
  const fieldCostMax = Math.round(usedRatioMax * specs.priceMax);

  const isHealthy = Boolean(diagnosis?.is_healthy);
  const conf = diagnosis?.confidence ?? 0;
  const isConfident = Boolean(diagnosis?.is_confident) && conf >= 0.75;

  const formatQtyRange =
    Math.round(qtyMin) === Math.round(qtyMax)
      ? formatQuantity(qtyMax, specs.unit)
      : `${formatQuantity(qtyMin, specs.unit)} – ${formatQuantity(qtyMax, specs.unit)}`;

  return {
    selectedBrand,
    selectedBrandIndex: safeIdx,
    protocol,
    specs,
    effectivePasses,
    tanksPerPass,
    totalTanks,
    totalWaterLiters,
    qtyMin,
    qtyMax,
    qtyDisplay: formatQtyRange,
    packSizeDisplay: formatQuantity(specs.packSize, specs.unit),
    packsNeeded,
    dealerCostMin,
    dealerCostMax,
    fieldCostMin,
    fieldCostMax,
    perAcreFieldMin: Math.round(fieldCostMin / Math.max(0.5, acres)),
    perAcreFieldMax: Math.round(fieldCostMax / Math.max(0.5, acres)),
    isHealthy,
    isConfident,
    recommendedActionCostZero: !isConfident || isHealthy,
  };
}
