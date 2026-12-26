import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, Marker, Popup, Tooltip, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { MapPin, Layers, CheckCircle2, RefreshCw, CalendarDays, Droplets, X, Gauge, Eye, EyeOff, Search, Wrench, Users, FileCheck2, Save, Flame, GitBranch, Sliders } from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App หลัก
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

// 📊 ข้อมูลชีต Teams ใน Google Sheets (PWA_Repair_Database_V2)
const TEAMS_SHEET_ID = "1HRtEV0cZbGlbn1KZ7B34sQk8l1jBQT-7CE2hRNloOo";
const TEAMS_SHEET_GID = "92380056";

// 🗺️ พาธไฟล์ขอบเขตพื้นที่ DMA, จุดดับเพลิง, เส้นแนวท่อ และประตูน้ำ (.gpkg) ในโฟลเดอร์ public/
const DMA_GPKG_URL = "/B5522027_DMA_BOUNDARY.gpkg";
const FIREHYDRANT_GPKG_URL = "/B5522027_FIREHYDRANT.gpkg";
const PIPE_GPKG_URL = "/B5522027_PIPE.gpkg";
const VALVE_GPKG_URL = "/B5522027_VALVE.gpkg";

// 🖼️ พาธรูปสัญลักษณ์จุดดับเพลิงและประตูน้ำในโฟลเดอร์ public/
const FIREHYDRANT_ICON_URL = "/Firehydrant100.png";
const VALVE_ICON_URL = "/Valve1.png";

// 📍 จุดศูนย์กลางแผนที่เริ่มต้นที่จังหวัดนครพนม
const defaultCenter = [17.4157, 104.7877];

const ZONE_PALETTE = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#4f46e5', '#65a30d'];

// 📋 รายการรหัสและชื่อ DMA / MM
const OFFICIAL_DMA_ENTRIES = [
  { code: 'MM-01-01', area: 'โรงกรองน้ำ กปภ.สาขานครพนม', label: 'MM-01-01 : โรงกรองน้ำ กปภ.สาขานครพนม' },
  { code: 'DMA-04', area: 'ถนนหลังโรงพยาบาล', label: 'DMA-04 : ถนนหลังโรงพยาบาล' },
  { code: 'DMA-05-01', area: 'สี่แยกนิติพลคลินิก (ตู้หน้า ธ.ไทยเครดิต)', label: 'DMA-05-01 : สี่แยกนิติพลคลินิก (ตู้หน้า ธ.ไทยเครดิต)' },
  { code: 'DMA-06', area: 'จ่ายบ้านหนองจันทร์', label: 'DMA-06 : จ่ายบ้านหนองจันทร์' },
  { code: 'DMA-07', area: 'จ่ายบ้านน้อยใต้,แฟลตตำรวจ', label: 'DMA-07 : จ่ายบ้านน้อยใต้,แฟลตตำรวจ' },
  { code: 'DMA-03', area: 'ข้างสำนักงานประปา', label: 'DMA-03 : ข้างสำนักงานประปา' },
  { code: 'DMA-05-02', area: 'สี่แยกนิติพลข้างร้านยาง (ตู้หน้าตึกนิติพล)', label: 'DMA-05-02 : สี่แยกนิติพลข้างร้านยาง (ตู้หน้าตึกนิติพล)' },
  { code: 'DMA-02', area: 'ถนนหลังสำนักงานประปา', label: 'DMA-02 : ถนนหลังสำนักงานประปา' },
  { code: 'DMA-01', area: 'หน้า นรข', label: 'DMA-01 : หน้า นรข' },
  { code: 'MM-03', area: 'โรงกรองน้ำนครพนม(ถังสูง)', label: 'MM-03 : โรงกรองน้ำนครพนม(ถังสูง)' },
  { code: 'DMA-09', area: 'สะพานมิตรภาพ', label: 'DMA-09 : สะพานมิตรภาพ' },
  { code: 'P3-DMA-09', area: 'บ้านสำราญดง ม.2', label: 'P3-DMA-09 : บ้านสำราญดง ม.2' },
  { code: 'DMA-10', area: 'ถนนบายพาสแยกท่าควาย', label: 'DMA-10 : ถนนบายพาสแยกท่าควาย' },
  { code: 'P3-DMA-10-1', area: 'บ้านนาสมดี', label: 'P3-DMA-10-1 : บ้านนาสมดี' },
  { code: 'P3-MM-03-01', area: 'ศูนย์การขนส่งชายแดน จ.นครพนม', label: 'P3-MM-03-01 : ศูนย์การขนส่งชายแดน จ.นครพนม' },
  { code: 'P3-MM-03-1', area: 'บ้านไผ่ล้อม', label: 'P3-MM-03-1 : บ้านไผ่ล้อม' },
  { code: 'P3-MM-03-3', area: 'บ้านเนินสะอาด', label: 'P3-MM-03-3 : บ้านเนินสะอาด' },
  { code: 'P3-MM-03-4', area: 'บ้านดอนยานาง', label: 'P3-MM-03-4 : บ้านดอนยานาง' },
  { code: 'DMA-08', area: 'จ่ายโรงแรมบุญดารา , ท่าค้อ', label: 'DMA-08 : จ่ายโรงแรมบุญดารา , ท่าค้อ' },
  { code: 'P3-DMA-08-1', area: 'น.ค่ายพระยอดเมืองขวางจ่ายภายในค่าย', label: 'น.ค่ายพระยอดเมืองขวางจ่ายภายในค่าย' },
  { code: 'RWM-02', area: 'น้ำดิบโรงกรองน้ำท่าอุเทน', label: 'RWM-02 : น้ำดิบโรงกรองน้ำท่าอุเทน' },
  { code: 'MM-02', area: 'โรงกรองน้ำหน่วยบริการท่าอุเทน', label: 'MM-02 : โรงกรองน้ำหน่วยบริการท่าอุเทน' },
  { code: 'P3-MM-02-1', area: 'บ้านโนนตาล', label: 'P3-MM-02-1 : บ้านโนนตาล' },
  { code: 'MM-02-01', area: 'น.ท่าอุเทนจ่ายท่าจำปา', label: 'MM-02-01 : น.ท่าอุเทนจ่ายท่าจำปา' },
  { code: 'P3-MM-02-01-2', area: 'บ้านคำพอก', label: 'P3-MM-02-01-2 : บ้านคำพอก' }
];

// 🔄 แปลงรหัส/ชื่อเฉพาะที่ระบุให้ตรงตามชื่อที่ต้องการ
const CUSTOM_ZONE_OVERRIDES = {
  '6af04d4f8d0faf878827f0ec': 'NO DMA',
  '6af04d4f8d0faf878827f0f0': 'น.ค่ายพระยอดเมืองขวางจ่ายภายนอกค่าย',
  '6af04d4f8d0faf878827f0f1': 'น.ค่ายพระยอดเมืองขวางจ่ายภายในค่าย',
};

// 🔎 ช่วยดึงค่าจาก attributes โดยไม่สนตัวพิมพ์เล็ก-ใหญ่
const pickAttrValue = (attrs, candidateKeys, fallback = '-') => {
  if (!attrs || typeof attrs !== 'object') return fallback;
  const entries = Object.entries(attrs);
  for (const key of candidateKeys) {
    const targetLower = String(key).toLowerCase();
    const matched = entries.find(([k, v]) => String(k).toLowerCase() === targetLower && v !== null && v !== undefined && String(v).trim() !== '');
    if (matched) return String(matched[1]).trim();
  }
  return fallback;
};

const getWaysReportValue = (job) => {
  return String(
    job?.WaysReport ||
    job?.waysReport ||
    job?.WayReport ||
    job?.wayReport ||
    job?.ReportChannel ||
    job?.Channel ||
    job?.channel ||
    job?.Source ||
    job?.['ช่องทางรับแจ้ง'] ||
    job?.['ช่องทาง'] ||
    ''
  ).trim();
};

const getJobUniqueKey = (job, fallbackIdx = 0) => {
  return String(job?.JobID || job?.jobId || job?.receivedNo || job?.id || job?.sheetRowKey || `job-${fallbackIdx}`);
};

const toBangkokDateStr = (dateObj) => {
  if (!dateObj || isNaN(dateObj.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(dateObj);
  const y = parts.find(p => p.type === 'year')?.value || '';
  const m = parts.find(p => p.type === 'month')?.value || '';
  const d = parts.find(p => p.type === 'day')?.value || '';
  return `${y}-${m}-${d}`;
};

const parseTeamNameAndPhones = (rawText, extraPhone = '') => {
  const combinedInput = `${String(rawText || '')} ${String(extraPhone || '')}`.trim();
  if (!combinedInput || combinedInput === '-') {
    return { baseName: '', phones: [] };
  }

  const phones = [];
  const seenPhones = new Set();
  const addPhone = (rawPhone) => {
    const cleaned = String(rawPhone || '').replace(/[^\d]/g, '');
    if (cleaned.length >= 8 && !seenPhones.has(cleaned)) {
      seenPhones.add(cleaned);
      phones.push(cleaned);
    }
  };

  const parenMatches = combinedInput.match(/\(([^()]*)\)/g) || [];
  parenMatches.forEach((p) => {
    const inner = p.slice(1, -1).trim();
    if (/^\d[\d\s\-]{7,14}$/.test(inner)) {
      addPhone(inner);
    }
  });

  const rawPhoneMatches = combinedInput.match(/\b0\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}\b/g) || [];
  rawPhoneMatches.forEach((m) => addPhone(m));

  const baseName = combinedInput
    .replace(/\((?:\s*[-–—.,/\\]*\s*)\)/g, ' ')
    .replace(/\(\s*0\d[\d\s\-]{6,14}\s*\)/g, ' ')
    .replace(/\b0\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { baseName, phones };
};

const fetchTeamsFromGoogleSheet = async () => {
  try {
    const appRes = await fetch(`${WEB_APP_URL}?action=teams`, { cache: 'no-store' });
    if (appRes.ok) {
      const appData = await appRes.json();
      const rawList = Array.isArray(appData)
        ? appData
        : Array.isArray(appData?.data)
        ? appData.data
        : Array.isArray(appData?.teams)
        ? appData.teams
        : [];
      if (rawList.length > 0) {
        return rawList;
      }
    }
  } catch (appErr) {
    console.warn("Fallback to gviz for Teams sheet:", appErr);
  }

  const gvizUrl = `https://docs.google.com/spreadsheets/d/${TEAMS_SHEET_ID}/gviz/tq?tqx=out:json&gid=${TEAMS_SHEET_GID}`;
  const response = await fetch(gvizUrl, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`ไม่สามารถโหลดชีต Teams ได้ (HTTP ${response.status})`);
  }

  const rawText = await response.text();
  const jsonMatch = rawText.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/);
  if (!jsonMatch || !jsonMatch[1]) {
    throw new Error('รูปแบบข้อมูลจาก Google Sheets ไม่ถูกต้อง');
  }

  const parsed = JSON.parse(jsonMatch[1]);
  const cols = parsed?.table?.cols || [];
  const rows = parsed?.table?.rows || [];

  const colIndexMap = {};
  cols.forEach((col, idx) => {
    const key = String(col?.label || col?.id || '').trim().toLowerCase();
    if (key) colIndexMap[key] = idx;
  });

  const nameIdx = colIndexMap['teamname'] ?? colIndexMap['name'] ?? 0;
  const posIdx = colIndexMap['position'] ?? 1;
  const phoneIdx = colIndexMap['phone'] ?? 2;
  const roleIdx = colIndexMap['role'] ?? -1;

  const list = [];
  rows.forEach((r) => {
    const cells = r?.c || [];
    const getCellVal = (i) => {
      if (i < 0 || !cells[i]) return '';
      const v = cells[i].v;
      return v === null || v === undefined ? '' : String(v).trim();
    };

    const teamName = getCellVal(nameIdx);
    const position = getCellVal(posIdx);
    const phone = getCellVal(phoneIdx);
    const role = getCellVal(roleIdx);

    if (!teamName || teamName.toLowerCase() === 'teamname') return;

    list.push({ teamName, position, phone, role });
  });

  return list;
};

const applyCustomZoneOverride = (rawLabel) => {
  if (!rawLabel) return rawLabel;
  const trimmed = String(rawLabel).trim();
  const lower = trimmed.toLowerCase();

  for (const [key, replacement] of Object.entries(CUSTOM_ZONE_OVERRIDES)) {
    if (lower === key.toLowerCase() || lower.includes(key.toLowerCase())) {
      return replacement;
    }
  }
  return trimmed;
};

const OFFICIAL_DMA_BY_CODE = OFFICIAL_DMA_ENTRIES.reduce((acc, item) => {
  acc[item.code] = item.label;
  return acc;
}, {});

const normalizeCodeForMatch = (rawStr) => {
  if (!rawStr) return '';
  const cleaned = String(rawStr)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/_/g, '-');

  if (OFFICIAL_DMA_BY_CODE[cleaned]) return cleaned;

  const rwmMatch = cleaned.match(/^RWM-?0*(\d+)$/);
  if (rwmMatch) {
    return `RWM-${rwmMatch[1].padStart(2, '0')}`;
  }

  const dmaMatch = cleaned.match(/^(P3-)?DMA-?0*(\d+)(?:-(.+))?$/);
  if (dmaMatch) {
    const prefix = dmaMatch[1] ? 'P3-DMA' : 'DMA';
    const num = dmaMatch[2].padStart(2, '0');
    const sub = dmaMatch[3] ? `-${dmaMatch[3].replace(/^0+(?=\d)/, '')}` : '';
    const code = `${prefix}-${num}${sub}`;
    if (OFFICIAL_DMA_BY_CODE[code]) return code;

    const rawSub = dmaMatch[3] ? `-${dmaMatch[3]}` : '';
    const codeWithRawSub = `${prefix}-${num}${rawSub}`;
    return OFFICIAL_DMA_BY_CODE[codeWithRawSub] ? codeWithRawSub : code;
  }

  const mmMatch = cleaned.match(/^(P3-)?MM-?(\d{2})(?:-?(\d+))?(?:-(.+))?$/);
  if (mmMatch) {
    const prefix = mmMatch[1] ? 'P3-MM' : 'MM';
    const p1 = mmMatch[2];
    const p2 = mmMatch[3] ? `-${mmMatch[3]}` : '';
    const p3 = mmMatch[4] ? `-${mmMatch[4]}` : '';
    return `${prefix}-${p1}${p2}${p3}`;
  }

  return cleaned;
};

const resolveZoneLabelFromRow = (rowValues, columns, geomIdx, rowIndex) => {
  const attrTexts = [];
  rowValues.forEach((val, cIdx) => {
    if (cIdx === geomIdx || val === null || val === undefined) return;
    if (typeof val === 'string' || typeof val === 'number') {
      const str = String(val).trim();
      if (str !== '') attrTexts.push(str);
    }
  });

  for (const text of attrTexts) {
    const overridden = applyCustomZoneOverride(text);
    if (overridden !== text) {
      return { code: text, label: overridden };
    }
  }

  for (const text of attrTexts) {
    const codeTokenMatch = text.match(/\b((?:P3-)?(?:DMA|MM|RWM)[\s_-]*\d+(?:[\s_-]*\d+)*)\b/i);
    if (codeTokenMatch) {
      const normCode = normalizeCodeForMatch(codeTokenMatch[1]);
      if (OFFICIAL_DMA_BY_CODE[normCode]) {
        return {
          code: normCode,
          label: applyCustomZoneOverride(OFFICIAL_DMA_BY_CODE[normCode])
        };
      }
      const restArea = text
        .replace(codeTokenMatch[0], '')
        .replace(/^[\s:\-–]+/, '')
        .trim();
      const rawCombined = restArea ? `${normCode} : ${restArea}` : normCode;
      return {
        code: normCode,
        label: applyCustomZoneOverride(rawCombined)
      };
    }
  }

  for (const text of attrTexts) {
    const cleanText = text.replace(/\s+/g, '');
    const matchedEntry = OFFICIAL_DMA_ENTRIES.find((entry) => {
      const cleanArea = entry.area.replace(/\s+/g, '');
      return cleanText.includes(cleanArea) || cleanArea.includes(cleanText);
    });
    if (matchedEntry) {
      return {
        code: matchedEntry.code,
        label: applyCustomZoneOverride(matchedEntry.label)
      };
    }
  }

  const meaningfulText = attrTexts.find((t) => !/^\d+$/.test(t));
  if (meaningfulText) {
    return {
      code: `DMA-${rowIndex + 1}`,
      label: applyCustomZoneOverride(meaningfulText)
    };
  }

  const fallbackEntry = OFFICIAL_DMA_ENTRIES[rowIndex % OFFICIAL_DMA_ENTRIES.length];
  return {
    code: fallbackEntry.code,
    label: applyCustomZoneOverride(fallbackEntry.label)
  };
};

// 🔴 Custom Marker สีแดงขนาดเล็ก (จุดซ่อมที่รอดำเนินการ)
const smallRedDotIcon = L.divIcon({
  className: 'custom-red-dot',
  html: `<div style="width: 12px; height: 12px; background-color: #ef4444; border: 2px solid #ffffff; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6]
});

// 🟢 Custom Marker สีเขียวขนาดเล็ก (จุดซ่อมที่ดำเนินการแล้ว)
const smallGreenDotIcon = L.divIcon({
  className: 'custom-green-dot',
  html: `<div style="width: 12px; height: 12px; background-color: #10b981; border: 2px solid #ffffff; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6]
});

// 🔥 Custom Marker จุดดับเพลิงขนาดเล็กลงอีกครึ่งหนึ่ง (8x8 px)
const fireHydrantIcon = L.icon({
  iconUrl: FIREHYDRANT_ICON_URL,
  iconSize: [8, 8],
  iconAnchor: [4, 4],
  popupAnchor: [0, -4],
  className: 'custom-fire-hydrant-img'
});

// 🚰 Custom Marker ตำแหน่งประตูน้ำขนาดเล็กลงอีกครึ่งหนึ่ง (8x8 px)
const valveIcon = L.icon({
  iconUrl: VALVE_ICON_URL,
  iconSize: [8, 8],
  iconAnchor: [4, 4],
  popupAnchor: [0, -4],
  className: 'custom-valve-img'
});

// 🎨 กำหนดสีและความหนาของเส้นแนวท่อโดยใช้ sizeId
const getPipeStyleBySizeId = (rawSizeId, fallbackRawSize = '') => {
  const key = String(rawSizeId ?? '').trim();

  const sizeIdColorMap = {
    '1': { color: '#ec4899', weight: 2.2, opacity: 0.9 },
    '2': { color: '#db2777', weight: 2.5, opacity: 0.92 },
    '3': { color: '#eab308', weight: 2.8, opacity: 0.92 },
    '4': { color: '#16a34a', weight: 3.2, opacity: 0.92 },
    '5': { color: '#2563eb', weight: 3.6, opacity: 0.94 },
    '6': { color: '#dc2626', weight: 4.0, opacity: 0.94 },
    '7': { color: '#78350f', weight: 4.3, opacity: 0.95 },
    '8': { color: '#7c3aed', weight: 4.6, opacity: 0.95 },
    '9': { color: '#0d9488', weight: 5.0, opacity: 0.95 },
    '20': { color: '#f472b6', weight: 2.2, opacity: 0.9 },
    '25': { color: '#f472b6', weight: 2.2, opacity: 0.9 },
    '32': { color: '#ec4899', weight: 2.4, opacity: 0.9 },
    '40': { color: '#db2777', weight: 2.5, opacity: 0.92 },
    '50': { color: '#be185d', weight: 2.7, opacity: 0.92 },
    '63': { color: '#f59e0b', weight: 2.8, opacity: 0.92 },
    '75': { color: '#eab308', weight: 2.9, opacity: 0.92 },
    '100': { color: '#eab308', weight: 3.1, opacity: 0.94 },
    '110': { color: '#eab308', weight: 3.2, opacity: 0.94 },
    '150': { color: '#15803d', weight: 3.5, opacity: 0.94 },
    '160': { color: '#15803d', weight: 3.6, opacity: 0.94 },
    '200': { color: '#3b82f6', weight: 3.8, opacity: 0.94 },
    '225': { color: '#2563eb', weight: 4.0, opacity: 0.94 },
    '250': { color: '#ef4444', weight: 4.2, opacity: 0.95 },
    '300': { color: '#dc2626', weight: 4.5, opacity: 0.95 },
    '315': { color: '#991b1b', weight: 4.6, opacity: 0.95 },
    '400': { color: '#7c3aed', weight: 5.0, opacity: 0.95 },
    '630': { color: '#0f766e', weight: 5.4, opacity: 0.95 }
  };

  if (key && sizeIdColorMap[key]) {
    return sizeIdColorMap[key];
  }

  const fallbackSource = key || String(fallbackRawSize ?? '').trim();
  const sizeNum = parseFloat(fallbackSource.replace(/[^\d.]/g, ''));
  if (!isNaN(sizeNum) && sizeNum > 0) {
    if (sizeNum >= 100 && sizeNum <= 110) return { color: '#eab308', weight: 3.1, opacity: 0.94 };
    if (sizeNum < 50) return { color: '#ec4899', weight: 2.2, opacity: 0.9 };
    if (sizeNum === 50) return { color: '#db2777', weight: 2.5, opacity: 0.9 };
    if (sizeNum >= 150 && sizeNum <= 160) return { color: '#16a34a', weight: 3.2, opacity: 0.9 };
    if (sizeNum >= 200 && sizeNum <= 225) return { color: '#2563eb', weight: 3.6, opacity: 0.9 };
    if (sizeNum >= 250 && sizeNum <= 280) return { color: '#dc2626', weight: 4.0, opacity: 0.92 };
    if (sizeNum >= 300 && sizeNum <= 315) return { color: '#78350f', weight: 4.3, opacity: 0.92 };
    if (sizeNum === 400) return { color: '#7c3aed', weight: 4.8, opacity: 0.95 };
    if (sizeNum === 630) return { color: '#0d9488', weight: 5.4, opacity: 0.95 };
  }

  return { color: '#64748b', weight: 3, opacity: 0.85 };
};

const formatThaiDateTime = (rawDate) => {
  if (!rawDate || rawDate === '-') return '-';
  let dateObj = null;

  if (typeof rawDate === 'string' && rawDate.includes('/') && !rawDate.includes('T')) {
    const [datePart, timePart] = rawDate.trim().split(' ');
    const parts = datePart.split('/');
    if (parts.length === 3) {
      let year = parseInt(parts[2], 10);
      if (year > 2400) year -= 543;
      const month = String(parts[1]).padStart(2, '0');
      const day = String(parts[0]).padStart(2, '0');
      const timeStr = timePart ? timePart : '00:00';
      dateObj = new Date(`${year}-${month}-${day}T${timeStr}`);
    }
  } else {
    dateObj = new Date(rawDate);
  }

  if (!dateObj || isNaN(dateObj.getTime())) return String(rawDate);

  const thaiMonthsFull = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(dateObj);

  const getPart = (type) => parts.find(p => p.type === type)?.value || '';
  const day = parseInt(getPart('day'), 10);
  const monthIdx = parseInt(getPart('month'), 10) - 1;
  const yearBE = parseInt(getPart('year'), 10) + 543;
  const hour = getPart('hour');
  const minute = getPart('minute');

  return `${day} ${thaiMonthsFull[monthIdx]} ${yearBE} เวลา ${hour}.${minute} น.`;
};

const getPolygonCentroid = (paths) => {
  if (!Array.isArray(paths) || paths.length === 0) return defaultCenter;
  let latSum = 0;
  let lngSum = 0;
  let count = 0;
  paths.forEach(([lat, lng]) => {
    if (!isNaN(lat) && !isNaN(lng)) {
      latSum += lat;
      lngSum += lng;
      count += 1;
    }
  });
  return count > 0 ? [latSum / count, lngSum / count] : defaultCenter;
};

const isPointInPolygon = (point, polygonPaths) => {
  const x = point.lat;
  const y = point.lng;
  let inside = false;
  for (let i = 0, j = polygonPaths.length - 1; i < polygonPaths.length; j = i++) {
    const xi = polygonPaths[i][0], yi = polygonPaths[i][1];
    const xj = polygonPaths[j][0], yj = polygonPaths[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

const calculateDailyFlowRate = (sizeMm, pressureBar) => {
  if (!sizeMm || isNaN(sizeMm) || sizeMm <= 0) return 0;
  const pipeRadiusM = (sizeMm / 1000) / 2;
  const pipeAreaM2 = Math.PI * Math.pow(pipeRadiusM, 2);
  const leakAreaRatio = 0.02;
  const effectiveLeakAreaM2 = pipeAreaM2 * leakAreaRatio;
  const pressurePa = pressureBar * 100000;
  const velocity = Math.sqrt((2 * pressurePa) / 1000);
  const flowRateM3PerSec = effectiveLeakAreaM2 * velocity * 0.62;
  return flowRateM3PerSec * 86400;
};

const createWkbReader = (blob) => {
  let offset = 0;
  if (blob[0] === 0x47 && blob[1] === 0x50) {
    const flags = blob[3];
    const envelopeType = (flags >> 1) & 0x07;
    const envelopeSizes = [0, 32, 48, 48, 64];
    offset = 8 + (envelopeSizes[envelopeType] || 0);
  }
  const view = new DataView(blob.buffer, blob.byteOffset + offset, blob.byteLength - offset);
  let pos = 0;

  const readUint32 = (littleEndian) => {
    const val = view.getUint32(pos, littleEndian);
    pos += 4;
    return val;
  };

  const readDouble = (littleEndian) => {
    const val = view.getFloat64(pos, littleEndian);
    pos += 8;
    return val;
  };

  const normalizeWkbType = (rawType) => {
    if (rawType >= 1000 && rawType < 2000) return rawType - 1000;
    if (rawType >= 2000 && rawType < 3000) return rawType - 2000;
    if (rawType >= 3000 && rawType < 4000) return rawType - 3000;
    if (rawType > 0x20000000) return rawType & 0xff;
    return rawType;
  };

  return { view, getPos: () => pos, hasBytes: (n) => pos + n <= view.byteLength, readUint8: () => view.getUint8(pos++), readUint32, readDouble, normalizeWkbType };
};

const parseGeoPackageGeometry = (blob) => {
  if (!blob || blob.length < 8) return [];
  const r = createWkbReader(blob);

  const parseWkbGeometry = () => {
    if (!r.hasBytes(5)) return [];
    const littleEndian = r.readUint8() === 1;
    const wkbType = r.normalizeWkbType(r.readUint32(littleEndian));
    const polygons = [];

    if (wkbType === 3) {
      const numRings = r.readUint32(littleEndian);
      for (let ringIdx = 0; ringIdx < numRings; ringIdx++) {
        const numPoints = r.readUint32(littleEndian);
        const ring = [];
        for (let ptIdx = 0; ptIdx < numPoints; ptIdx++) {
          if (!r.hasBytes(16)) break;
          const x = r.readDouble(littleEndian);
          const y = r.readDouble(littleEndian);
          if (!isNaN(y) && !isNaN(x)) ring.push([y, x]);
        }
        if (ring.length > 0 && ringIdx === 0) polygons.push(ring);
      }
    } else if (wkbType === 6) {
      const numPolygons = r.readUint32(littleEndian);
      for (let i = 0; i < numPolygons; i++) {
        polygons.push(...parseWkbGeometry());
      }
    }
    return polygons;
  };

  try {
    return parseWkbGeometry();
  } catch (err) {
    console.error("Error parsing GPKG geometry:", err);
    return [];
  }
};

const parseGeoPackagePoint = (blob) => {
  if (!blob || blob.length < 8) return [];
  const r = createWkbReader(blob);

  const parseWkbPoint = () => {
    if (!r.hasBytes(5)) return [];
    const littleEndian = r.readUint8() === 1;
    const wkbType = r.normalizeWkbType(r.readUint32(littleEndian));
    const points = [];

    if (wkbType === 1) {
      if (r.hasBytes(16)) {
        const x = r.readDouble(littleEndian);
        const y = r.readDouble(littleEndian);
        if (!isNaN(y) && !isNaN(x)) points.push([y, x]);
      }
    } else if (wkbType === 4) {
      const numPoints = r.readUint32(littleEndian);
      for (let i = 0; i < numPoints; i++) {
        points.push(...parseWkbPoint());
      }
    }
    return points;
  };

  try {
    return parseWkbPoint();
  } catch (err) {
    console.error("Error parsing GPKG point geometry:", err);
    return [];
  }
};

const parseGeoPackageLineString = (blob) => {
  if (!blob || blob.length < 8) return [];
  const r = createWkbReader(blob);

  const parseWkbLine = () => {
    if (!r.hasBytes(5)) return [];
    const littleEndian = r.readUint8() === 1;
    const wkbType = r.normalizeWkbType(r.readUint32(littleEndian));
    const lines = [];

    if (wkbType === 2) {
      const numPoints = r.readUint32(littleEndian);
      const line = [];
      for (let ptIdx = 0; ptIdx < numPoints; ptIdx++) {
        if (!r.hasBytes(16)) break;
        const x = r.readDouble(littleEndian);
        const y = r.readDouble(littleEndian);
        if (!isNaN(y) && !isNaN(x)) line.push([y, x]);
      }
      if (line.length >= 2) lines.push(line);
    } else if (wkbType === 5) {
      const numLines = r.readUint32(littleEndian);
      for (let i = 0; i < numLines; i++) {
        lines.push(...parseWkbLine());
      }
    }
    return lines;
  };

  try {
    return parseWkbLine();
  } catch (err) {
    console.error("Error parsing GPKG linestring geometry:", err);
    return [];
  }
};

const withGpkgDatabase = async (url, labelDescription, extractRows) => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`ไม่พบไฟล์ ${url} (HTTP ${response.status}) — ตรวจสอบว่าวางไฟล์ไว้ที่โฟลเดอร์ public/ แล้ว`);
  }

  const buffer = await response.arrayBuffer();
  const SQL = await initSqlJs({ locateFile: () => sqlWasmUrl });
  const db = new SQL.Database(new Uint8Array(buffer));

  try {
    const contentsRes = db.exec(
      "SELECT table_name FROM gpkg_contents WHERE data_type = 'features' LIMIT 1"
    );
    const tableName = contentsRes?.[0]?.values?.[0]?.[0];
    if (!tableName) {
      throw new Error(`ไม่พบตารางข้อมูล${labelDescription} (features) ในไฟล์ .gpkg`);
    }

    const geomColRes = db.exec(
      `SELECT column_name FROM gpkg_geometry_columns WHERE table_name = '${String(tableName).replace(/'/g, "''")}' LIMIT 1`
    );
    const geomCol = geomColRes?.[0]?.values?.[0]?.[0] || 'geom';

    const rowsRes = db.exec(`SELECT * FROM "${String(tableName).replace(/"/g, '""')}"`);
    if (!rowsRes || rowsRes.length === 0) return [];

    const { columns, values } = rowsRes[0];
    const geomIdx = columns.findIndex(c => String(c).toLowerCase() === String(geomCol).toLowerCase());
    return extractRows({ columns, values, geomIdx });
  } finally {
    db.close();
  }
};

const extractFeatureAttrs = (row, columns, geomIdx) => {
  const attrs = {};
  columns.forEach((colName, cIdx) => {
    if (cIdx === geomIdx) return;
    const val = row[cIdx];
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      attrs[colName] = String(val).trim();
    }
  });
  return attrs;
};

const loadDmaBoundariesFromGpkg = (url) =>
  withGpkgDatabase(url, 'เชิงพื้นที่', ({ columns, values, geomIdx }) => {
    const zones = [];
    values.forEach((row, idx) => {
      const rings = parseGeoPackageGeometry(geomIdx >= 0 ? row[geomIdx] : null);
      const resolved = resolveZoneLabelFromRow(row, columns, geomIdx, idx);
      const color = ZONE_PALETTE[idx % ZONE_PALETTE.length];

      rings.forEach((path, ringIdx) => {
        if (Array.isArray(path) && path.length >= 3) {
          zones.push({
            id: `${resolved.code}-${idx}-${ringIdx}`,
            name: resolved.label,
            color,
            pressureBar: 1.0,
            esp32DeviceId: `ESP32-${resolved.code}`,
            paths: path,
            centroid: getPolygonCentroid(path)
          });
        }
      });
    });
    return zones;
  });

const loadFireHydrantsFromGpkg = (url) =>
  withGpkgDatabase(url, 'จุดดับเพลิง', ({ columns, values, geomIdx }) => {
    const hydrants = [];
    values.forEach((row, rowIdx) => {
      const coordsList = parseGeoPackagePoint(geomIdx >= 0 ? row[geomIdx] : null);
      const attrs = extractFeatureAttrs(row, columns, geomIdx);
      const hydrantCode = pickAttrValue(
        attrs,
        ['hydrant_id', 'hydrantId', 'firehydrant_id', 'code', 'id', 'fid', 'name', 'รหัสดับเพลิง'],
        `FH-${String(rowIdx + 1).padStart(3, '0')}`
      );
      const hydrantSize = pickAttrValue(
        attrs,
        ['size', 'sizeId', 'size_id', 'diameter', 'dia', 'hydrant_size', 'pipesize', 'ขนาด', 'ขนาดดับเพลิง'],
        '-'
      );
      const title = attrs.name || attrs.NAME || attrs.label || attrs.LABEL || hydrantCode;

      coordsList.forEach(([lat, lng], ptIdx) => {
        if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
          hydrants.push({
            id: `hydrant-${rowIdx}-${ptIdx}`,
            hydrantCode,
            hydrantSize,
            title,
            lat,
            lng,
            attrs
          });
        }
      });
    });
    return hydrants;
  });

const loadPipesFromGpkg = (url) =>
  withGpkgDatabase(url, 'เส้นแนวท่อ', ({ columns, values, geomIdx }) => {
    const pipes = [];
    values.forEach((row, rowIdx) => {
      const lines = parseGeoPackageLineString(geomIdx >= 0 ? row[geomIdx] : null);
      const attrs = extractFeatureAttrs(row, columns, geomIdx);
      const sizeIdVal = attrs.sizeId ?? attrs.sizeID ?? attrs.SIZEID ?? attrs.size_id ?? attrs.SIZE_ID ?? '';
      const sizeVal = sizeIdVal || attrs.size || attrs.SIZE || attrs.diameter || attrs.DIAMETER || attrs.pipesize || attrs.PIPESIZE || attrs.dia || attrs.DIA || '';
      const pipeCode = pickAttrValue(
        attrs,
        ['pipe_id', 'pipeId', 'code', 'id', 'fid', 'name', 'รหัสท่อ'],
        `PIPE-${String(rowIdx + 1).padStart(3, '0')}`
      );
      const pipeSizeDisplay = pickAttrValue(
        attrs,
        ['size', 'sizeId', 'size_id', 'diameter', 'dia', 'pipesize', 'pipe_size', 'ขนาด', 'ขนาดท่อ'],
        sizeVal || '-'
      );
      const pipeType = pickAttrValue(
        attrs,
        ['typeId', 'type_id', 'type', 'pipeType', 'pipe_type', 'material', 'mat', 'ชนิด', 'ชนิดท่อ'],
        '-'
      );
      const pipeClass = pickAttrValue(
        attrs,
        ['class', 'classId', 'class_id', 'pipeClass', 'pipe_class', 'คลาส', 'คลาสท่อ'],
        '-'
      );
      const installYear = pickAttrValue(
        attrs,
        ['year', 'installYear', 'install_year', 'yearInstall', 'year_install', 'year_inst', 'yr', 'ปีที่ติดตั้ง', 'ปีติดตั้ง'],
        '-'
      );
      const title = attrs.name || attrs.NAME || attrs.label || attrs.LABEL || pipeCode;
      const style = getPipeStyleBySizeId(sizeIdVal, sizeVal);

      lines.forEach((positions, lineIdx) => {
        if (Array.isArray(positions) && positions.length >= 2) {
          pipes.push({
            id: `pipe-${rowIdx}-${lineIdx}`,
            pipeCode,
            pipeSizeDisplay,
            pipeType,
            pipeClass,
            installYear,
            title,
            sizeIdVal,
            sizeVal,
            style,
            positions,
            attrs
          });
        }
      });
    });
    return pipes;
  });

const loadValvesFromGpkg = (url) =>
  withGpkgDatabase(url, 'ประตูน้ำ', ({ columns, values, geomIdx }) => {
    const valves = [];
    values.forEach((row, rowIdx) => {
      const coordsList = parseGeoPackagePoint(geomIdx >= 0 ? row[geomIdx] : null);
      const attrs = extractFeatureAttrs(row, columns, geomIdx);
      const valveCode = pickAttrValue(
        attrs,
        ['valve_id', 'valveId', 'code', 'id', 'fid', 'name', 'รหัสประตูน้ำ'],
        `V-${String(rowIdx + 1).padStart(3, '0')}`
      );
      const valveSize = pickAttrValue(
        attrs,
        ['size', 'sizeId', 'size_id', 'diameter', 'dia', 'valve_size', 'pipesize', 'ขนาด', 'ขนาดประตูน้ำ'],
        '-'
      );
      const title = attrs.name || attrs.NAME || attrs.label || attrs.LABEL || valveCode;

      coordsList.forEach(([lat, lng], ptIdx) => {
        if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
          valves.push({
            id: `valve-${rowIdx}-${ptIdx}`,
            valveCode,
            valveSize,
            title,
            lat,
            lng,
            attrs
          });
        }
      });
    });
    return valves;
  });

// 🖱️ ดักจับคลิกบนแผนที่
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng);
    },
  });
  return null;
}

// 🗺️ ดักจับการคลิกและย้ายมุมมองแผนที่ภายใน Modal แก้ไขพิกัด
function EditCoordsMapController({ lat, lng, onPickCoords }) {
  const map = useMapEvents({
    click: (e) => {
      onPickCoords(e.latlng.lat, e.latlng.lng);
    },
  });

  useEffect(() => {
    if (!isNaN(lat) && !isNaN(lng)) {
      map.setView([lat, lng], map.getZoom(), { animate: true });
    }
  }, [lat, lng, map]);

  return null;
}

export default function DmaMapReport({ jobs: propJobs, teams: propTeams = [] }) {
  const [jobsData, setJobsData] = useState([]);
  const [teamsData, setTeamsData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dmaZones, setDmaZones] = useState([]);
  const [loadingDma, setLoadingDma] = useState(false);
  const [dmaError, setDmaError] = useState('');

  const [fireHydrants, setFireHydrants] = useState([]);
  const [loadingHydrants, setLoadingHydrants] = useState(false);
  const [hydrantsError, setHydrantsError] = useState('');
  const [showFireHydrants, setShowFireHydrants] = useState(false);
  const hasLoadedHydrantsRef = useRef(false);

  const [pipes, setPipes] = useState([]);
  const [loadingPipes, setLoadingPipes] = useState(false);
  const [pipesError, setPipesError] = useState('');
  const [showPipes, setShowPipes] = useState(false);
  const hasLoadedPipesRef = useRef(false);

  const [valves, setValves] = useState([]);
  const [loadingValves, setLoadingValves] = useState(false);
  const [valvesError, setValvesError] = useState('');
  const [showValves, setShowValves] = useState(false);
  const hasLoadedValvesRef = useRef(false);

  const [esp32PressuresByZone] = useState({});
  const [visibleFloatingZones, setVisibleFloatingZones] = useState({});
  const [zoneSearchQuery, setZoneSearchQuery] = useState('');
  const [reportType, setReportType] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [clickedReport, setClickedReport] = useState(null);

  const [selectedDmaZone, setSelectedDmaZone] = useState(null);
  const [isPendingWindowOpen, setIsPendingWindowOpen] = useState(false);
  const externalPendingWinRef = useRef(null);

  const [selectedWaysReport, setSelectedWaysReport] = useState('ALL');

  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [batchSelectedTeam, setBatchSelectedTeam] = useState('');
  const [customTeamAssignments, setCustomTeamAssignments] = useState({});
  const [actionDmaUpdatedKeys, setActionDmaUpdatedKeys] = useState({});
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');

  // 📍 State สำหรับหน้าต่างแก้ไขพิกัดจุดซ่อม
  const [editingCoordsJob, setEditingCoordsJob] = useState(null);
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [isSavingCoords, setIsSavingCoords] = useState(false);

  const handleOpenEditCoords = (job) => {
    setEditingCoordsJob(job);
    setEditLat(String(job.Latitude || job.latitude || ''));
    setEditLng(String(job.Longitude || job.longitude || ''));
  };

  const handleSaveCoords = async (e) => {
    e.preventDefault();
    if (!editingCoordsJob) return;
    const latNum = parseFloat(editLat);
    const lngNum = parseFloat(editLng);
    if (isNaN(latNum) || isNaN(lngNum)) {
      alert('กรุณากรอกค่าพิกัด Latitude และ Longitude เป็นตัวเลขที่ถูกต้อง');
      return;
    }

    setIsSavingCoords(true);
    const targetKey = getJobUniqueKey(editingCoordsJob);

    setJobsData((prevList) =>
      (prevList || []).map((item, idx) => {
        if (getJobUniqueKey(item, idx) === targetKey) {
          return {
            ...item,
            Latitude: latNum,
            latitude: latNum,
            Longitude: lngNum,
            longitude: lngNum
          };
        }
        return item;
      })
    );

    await syncJobUpdateToSheet(editingCoordsJob, {
      Latitude: latNum,
      latitude: latNum,
      Longitude: lngNum,
      longitude: lngNum
    });

    setIsSavingCoords(false);
    setEditingCoordsJob(null);
    setSaveSuccessMessage(`อัปเดตพิกัด (${latNum.toFixed(6)}, ${lngNum.toFixed(6)}) เรียบร้อยแล้ว`);
  };

  const [showPendingMarkers, setShowPendingMarkers] = useState(true);
  const [showCompletedMarkers, setShowCompletedMarkers] = useState(true);
  const [mapLayerMode, setMapLayerMode] = useState('streets');

  const todayStr = toBangkokDateStr(new Date());

  useEffect(() => {
    const fontHref = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap';
    if (!document.querySelector(`link[href="${fontHref}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = fontHref;
      document.head.appendChild(link);
    }
  }, []);

  const parseJobDate = (rawDate) => {
    if (!rawDate || rawDate === '-') return null;
    let parsedDate;
    if (typeof rawDate === 'string' && rawDate.includes('/')) {
      const parts = rawDate.split(' ')[0].split('/');
      if (parts.length === 3) {
        let year = parseInt(parts[2], 10);
        if (year > 2400) year -= 543;
        parsedDate = new Date(`${year}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`);
      }
    } else {
      parsedDate = new Date(rawDate);
    }
    return parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate : null;
  };

  const teamNamesFromTable = useMemo(() => {
    const groupedByName = new Map();

    const addEntry = (rawName, rawPhone = '') => {
      const { baseName, phones } = parseTeamNameAndPhones(rawName, rawPhone);
      if (!baseName) return;

      const key = baseName.toLowerCase();
      if (!groupedByName.has(key)) {
        groupedByName.set(key, { baseName, phones: new Set() });
      }
      const entry = groupedByName.get(key);
      phones.forEach((p) => entry.phones.add(p));
    };

    const extractFromCollection = (col) => {
      if (!col) return;
      const items = Array.isArray(col) ? col : typeof col === 'object' ? Object.values(col) : [];
      items.forEach((item) => {
        if (typeof item === 'string') {
          addEntry(item);
        } else if (item && typeof item === 'object') {
          const namePart = item.teamName || item.TeamName || item.name || item.Name || item.team || item.Team || item.title || item.Title || '';
          const phonePart = item.phone || item.Phone || item.tel || item.Tel || item.mobile || item.Mobile || '';
          addEntry(namePart, phonePart);
        }
      });
    };

    extractFromCollection(propTeams);
    extractFromCollection(teamsData);

    if (groupedByName.size === 0 && Array.isArray(jobsData)) {
      jobsData.forEach((job) => {
        addEntry(job?.Technician || job?.technician || job?.Team || '');
      });
    }

    return Array.from(groupedByName.values()).map(({ baseName, phones }) => {
      const phoneList = Array.from(phones);
      return phoneList.length > 0 ? `${baseName} (${phoneList.join(') (')})` : baseName;
    });
  }, [propTeams, teamsData, jobsData]);

  const waysReportChoices = useMemo(() => {
    const uniqueWays = new Set();
    (jobsData || []).forEach((job) => {
      const val = getWaysReportValue(job);
      if (val) uniqueWays.add(val);
    });
    return Array.from(uniqueWays);
  }, [jobsData]);

  const getEffectiveTechnician = useCallback((job, fallbackIdx = 0) => {
    const key = getJobUniqueKey(job, fallbackIdx);
    if (customTeamAssignments[key] !== undefined) {
      return customTeamAssignments[key];
    }
    return job?.Technician || job?.technician || job?.Team || '-';
  }, [customTeamAssignments]);

  const getEffectiveActionDma = useCallback((job, fallbackIdx = 0) => {
    const key = getJobUniqueKey(job, fallbackIdx);
    if (actionDmaUpdatedKeys[key]) {
      return actionDmaUpdatedKeys[key];
    }
    return String(job?.ActionDma || job?.actionDma || '').trim();
  }, [actionDmaUpdatedKeys]);

  const syncJobUpdateToSheet = async (job, payloadFields) => {
    const jobId = job?.JobID || job?.jobId || job?.receivedNo || job?.id || '';
    if (!jobId) return;
    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateJob',
          JobID: jobId,
          jobId,
          ...payloadFields
        })
      });
    } catch (err) {
      console.error('Error syncing job update to Google Sheet:', err);
    }
  };

  const filteredCompletedJobs = useMemo(() => {
    const now = new Date();
    return (jobsData || []).filter(job => {
      const status = (job.Status || job.status || '').toUpperCase();
      if (status !== 'COMPLETED') return false;

      const lat = parseFloat(job.Latitude || job.latitude);
      const lng = parseFloat(job.Longitude || job.longitude);
      if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return false;

      const rawClosed = job.ClosedAt || job.closedAt;

      if (startDate || endDate) {
        if (!rawClosed || rawClosed === '-') return false;
        const closedDate = parseJobDate(rawClosed);
        const closedDateStr = toBangkokDateStr(closedDate);
        if (!closedDateStr) return false;
        if (startDate && closedDateStr < startDate) return false;
        if (endDate && closedDateStr > endDate) return false;
      } else if (reportType !== 'all') {
        if (!rawClosed || rawClosed === '-') return false;
        const closedDate = parseJobDate(rawClosed);
        const closedDateStr = toBangkokDateStr(closedDate);
        if (!closedDateStr) return false;

        if (reportType === 'daily') {
          if (closedDateStr !== todayStr) return false;
        } else if (reportType === 'weekly') {
          const diffDays = Math.ceil(Math.abs(now - closedDate) / (1000 * 60 * 60 * 24));
          if (diffDays > 7) return false;
        } else if (reportType === 'monthly') {
          if (closedDate.getMonth() !== now.getMonth() || closedDate.getFullYear() !== now.getFullYear()) return false;
        }
      }
      return true;
    });
  }, [jobsData, reportType, startDate, endDate, todayStr]);

  const filteredPendingJobs = useMemo(() => {
    const now = new Date();
    return (jobsData || []).filter(job => {
      const status = (job.Status || job.status || '').toUpperCase();
      if (status === 'COMPLETED' || status === 'UNREPAIRABLE') return false;

      const lat = parseFloat(job.Latitude || job.latitude);
      const lng = parseFloat(job.Longitude || job.longitude);
      if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return false;

      const rawReported = job.Timestamp || job.timestamp || job.ReceivedAt || job.receivedAt;

      if (startDate || endDate) {
        if (!rawReported || rawReported === '-') return false;
        const reportedDate = parseJobDate(rawReported);
        const reportedDateStr = toBangkokDateStr(reportedDate);
        if (!reportedDateStr) return false;
        if (startDate && reportedDateStr < startDate) return false;
        if (endDate && reportedDateStr > endDate) return false;
      } else if (reportType !== 'all') {
        if (!rawReported || rawReported === '-') return false;
        const reportedDate = parseJobDate(rawReported);
        const reportedDateStr = toBangkokDateStr(reportedDate);
        if (!reportedDateStr) return false;

        if (reportType === 'daily') {
          if (reportedDateStr !== todayStr) return false;
        } else if (reportType === 'weekly') {
          const diffDays = Math.ceil(Math.abs(now - reportedDate) / (1000 * 60 * 60 * 24));
          if (diffDays > 7) return false;
        } else if (reportType === 'monthly') {
          if (reportedDate.getMonth() !== now.getMonth() || reportedDate.getFullYear() !== now.getFullYear()) return false;
        }
      }
      return true;
    });
  }, [jobsData, reportType, startDate, endDate, todayStr]);

  const basePendingJobsInSelectedDma = useMemo(() => {
    if (!selectedDmaZone) return [];
    return filteredPendingJobs.filter((job) => {
      const lat = parseFloat(job.Latitude || job.latitude);
      const lng = parseFloat(job.Longitude || job.longitude);
      return isPointInPolygon({ lat, lng }, selectedDmaZone.paths);
    });
  }, [selectedDmaZone, filteredPendingJobs]);

  const displayedPendingJobsInDma = useMemo(() => {
    if (selectedWaysReport === 'ALL') return basePendingJobsInSelectedDma;
    return basePendingJobsInSelectedDma.filter((job) => getWaysReportValue(job) === selectedWaysReport);
  }, [basePendingJobsInSelectedDma, selectedWaysReport]);

  const handleSaveBatchTeamAndAction = useCallback(async (chosenTeamOverride = null, explicitSelectedKeys = null) => {
    const chosenTeam = chosenTeamOverride || batchSelectedTeam;
    if (!chosenTeam || !selectedDmaZone) return;

    const chosenDmaName = selectedDmaZone.name;
    const activeKeys = Array.isArray(explicitSelectedKeys) ? explicitSelectedKeys : selectedRowKeys;
    const targetJobs = basePendingJobsInSelectedDma.filter((j, idx) =>
      activeKeys.includes(getJobUniqueKey(j, idx))
    );
    if (targetJobs.length === 0) return;

    setIsBatchSaving(true);
    setSaveSuccessMessage('');
    const targetKeySet = new Set(targetJobs.map((j, idx) => getJobUniqueKey(j, idx)));

    setCustomTeamAssignments((prev) => {
      const next = { ...prev };
      targetKeySet.forEach((k) => { next[k] = chosenTeam; });
      return next;
    });

    setActionDmaUpdatedKeys((prev) => {
      const next = { ...prev };
      targetKeySet.forEach((k) => { next[k] = chosenDmaName; });
      return next;
    });

    setJobsData((prevList) =>
      (prevList || []).map((item, idx) => {
        const k = getJobUniqueKey(item, idx);
        if (targetKeySet.has(k)) {
          return {
            ...item,
            Technician: chosenTeam,
            technician: chosenTeam,
            Team: chosenTeam,
            ActionDma: chosenDmaName,
            actionDma: chosenDmaName
          };
        }
        return item;
      })
    );

    for (const job of targetJobs) {
      await syncJobUpdateToSheet(job, {
        Technician: chosenTeam,
        technician: chosenTeam,
        Team: chosenTeam,
        ActionDma: chosenDmaName,
        actionDma: chosenDmaName
      });
    }

    setSaveSuccessMessage(`บันทึกข้อมูล ${targetJobs.length} รายการ และอัปเดต ActionDma = "${chosenDmaName}" เรียบร้อยแล้ว`);
    setIsBatchSaving(false);
  }, [batchSelectedTeam, selectedDmaZone, selectedRowKeys, basePendingJobsInSelectedDma]);

  const fetchTeamsList = async () => {
    try {
      const sheetTeams = await fetchTeamsFromGoogleSheet();
      if (Array.isArray(sheetTeams) && sheetTeams.length > 0) {
        setTeamsData(sheetTeams);
      }
    } catch (error) {
      console.error("Error fetching teams from sheet:", error);
    }
  };

  const fetchJobsFromSheet = async () => {
    setLoading(true);
    try {
      const response = await fetch(WEB_APP_URL);
      const data = await response.json();
      if (Array.isArray(data)) {
        setJobsData(data);
      } else if (data && typeof data === 'object') {
        const list = Array.isArray(data.data) ? data.data : Object.values(data);
        setJobsData(list);
        if (Array.isArray(data.teams) && data.teams.length > 0) {
          setTeamsData(data.teams);
        } else if (data.teams && typeof data.teams === 'object') {
          setTeamsData(Object.values(data.teams));
        }
      }
    } catch (error) {
      console.error("Error fetching jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDmaBoundaries = async () => {
    setLoadingDma(true);
    setDmaError('');
    try {
      const zones = await loadDmaBoundariesFromGpkg(DMA_GPKG_URL);
      setDmaZones(zones);
      setVisibleFloatingZones((prev) => {
        const next = {};
        zones.forEach((z) => {
          next[z.id] = prev[z.id] !== undefined ? prev[z.id] : false;
        });
        return next;
      });
    } catch (error) {
      console.error("Error loading DMA boundary file:", error);
      setDmaError(error?.message || `ไม่สามารถโหลดไฟล์ ${DMA_GPKG_URL} ได้`);
      setDmaZones([]);
    } finally {
      setLoadingDma(false);
    }
  };

  const fetchFireHydrants = async () => {
    setLoadingHydrants(true);
    setHydrantsError('');
    hasLoadedHydrantsRef.current = true;
    try {
      const hydrants = await loadFireHydrantsFromGpkg(FIREHYDRANT_GPKG_URL);
      setFireHydrants(hydrants);
    } catch (error) {
      console.error("Error loading fire hydrant file:", error);
      setHydrantsError(error?.message || `ไม่สามารถโหลดไฟล์ ${FIREHYDRANT_GPKG_URL} ได้`);
      setFireHydrants([]);
    } finally {
      setLoadingHydrants(false);
    }
  };

  const fetchPipes = async () => {
    setLoadingPipes(true);
    setPipesError('');
    hasLoadedPipesRef.current = true;
    try {
      const pipeList = await loadPipesFromGpkg(PIPE_GPKG_URL);
      setPipes(pipeList);
    } catch (error) {
      console.error("Error loading pipe file:", error);
      setPipesError(error?.message || `ไม่สามารถโหลดไฟล์ ${PIPE_GPKG_URL} ได้`);
      setPipes([]);
    } finally {
      setLoadingPipes(false);
    }
  };

  const fetchValves = async () => {
    setLoadingValves(true);
    setValvesError('');
    hasLoadedValvesRef.current = true;
    try {
      const valveList = await loadValvesFromGpkg(VALVE_GPKG_URL);
      setValves(valveList);
    } catch (error) {
      console.error("Error loading valve file:", error);
      setValvesError(error?.message || `ไม่สามารถโหลดไฟล์ ${VALVE_GPKG_URL} ได้`);
      setValves([]);
    } finally {
      setLoadingValves(false);
    }
  };

  useEffect(() => {
    fetchDmaBoundaries();
    fetchTeamsList();
  }, []);

  useEffect(() => {
    if (showFireHydrants && !hasLoadedHydrantsRef.current) fetchFireHydrants();
  }, [showFireHydrants]);

  useEffect(() => {
    if (showPipes && !hasLoadedPipesRef.current) fetchPipes();
  }, [showPipes]);

  useEffect(() => {
    if (showValves && !hasLoadedValvesRef.current) fetchValves();
  }, [showValves]);

  useEffect(() => {
    if (propJobs && Array.isArray(propJobs) && propJobs.length > 0) {
      setJobsData(propJobs);
    } else {
      fetchJobsFromSheet();
    }
  }, [propJobs]);

  const handleClearDateFilter = () => {
    setStartDate('');
    setEndDate('');
  };

  const isZoneFloatingVisible = (zoneId) => visibleFloatingZones[zoneId] === true;

  const toggleZoneFloating = (zoneId) => {
    setVisibleFloatingZones((prev) => ({
      ...prev,
      [zoneId]: !(prev[zoneId] === true)
    }));
  };

  const setAllFloatingZones = (show) => {
    const next = {};
    dmaZones.forEach((z) => { next[z.id] = show; });
    setVisibleFloatingZones(next);
  };

  const filteredDmaZonesForMenu = useMemo(() => {
    const q = zoneSearchQuery.trim().toLowerCase();
    if (!q) return dmaZones;
    return dmaZones.filter((z) => String(z.name || '').toLowerCase().includes(q));
  }, [dmaZones, zoneSearchQuery]);

  const activeFloatingCount = useMemo(
    () => dmaZones.filter((z) => isZoneFloatingVisible(z.id)).length,
    [dmaZones, visibleFloatingZones]
  );

  const renderPendingJobsInNewWindow = useCallback((win, zone, rows, waysFilter, waysOptions, teamsList, selectedKeys, currentBatchTeam) => {
    if (!win || win.closed || !zone) return;

    const escapeHtml = (str) =>
      String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const rowsHtml =
      rows.length === 0
        ? `<tr><td colspan="7" style="text-align:center;padding:36px;color:#94a3b8;font-weight:600;">ไม่พบจุดซ่อมที่ยังไม่ดำเนินการตามเงื่อนไขที่เลือก</td></tr>`
        : rows
            .map((job, idx) => {
              const rowKey = getJobUniqueKey(job, idx);
              const isChecked = selectedKeys.includes(rowKey);
              const techName = getEffectiveTechnician(job, idx);
              const actionVal = getEffectiveActionDma(job, idx);
              const wayRaw = getWaysReportValue(job);
              const wayText = wayRaw || '-';
              const jobIdText = job.JobID || job.receivedNo || job.id || '-';
              const timeText = formatThaiDateTime(job.Timestamp || job.timestamp);
              const locText = job.Location || '-';
              const descText = job.IssueType || job.Description || '-';

              return `
                <tr data-row-key="${escapeHtml(rowKey)}" data-way="${escapeHtml(wayRaw)}">
                  <td style="text-align:center;padding:12px;">
                    <input type="checkbox" class="row-check" value="${escapeHtml(rowKey)}" ${isChecked ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;" />
                  </td>
                  <td style="padding:12px;font-family:'Sarabun','Noto Sans Thai',monospace;font-weight:700;color:#1d4ed8;">${escapeHtml(jobIdText)}</td>
                  <td style="padding:12px;color:#475569;">${escapeHtml(timeText)}</td>
                  <td style="padding:12px;">
                    <div style="font-weight:700;color:#0f172a;">${escapeHtml(locText)}</div>
                    <div style="font-size:12px;color:#64748b;margin-top:2px;">${escapeHtml(descText)}</div>
                  </td>
                  <td style="padding:12px;">
                    <span style="display:inline-block;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:600;">
                      ${escapeHtml(wayText)}
                    </span>
                  </td>
                  <td style="padding:12px;font-weight:700;color:#312e81;" class="cell-team">${escapeHtml(techName)}</td>
                  <td style="padding:12px;text-align:center;" class="cell-action">
                    <span style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;${
                      actionVal
                        ? 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;'
                        : 'background:#f1f5f9;color:#64748b;border:1px solid #e2e8f0;'
                    }">
                      ${escapeHtml(actionVal || '-')}
                    </span>
                  </td>
                </tr>
              `;
            })
            .join('');

    const waysOptionHtml = [
      `<option value="ALL" ${waysFilter === 'ALL' ? 'selected' : ''}>ทั้งหมด (${rows.length})</option>`,
      ...waysOptions.map(
        (w) => `<option value="${escapeHtml(w)}" ${waysFilter === w ? 'selected' : ''}>${escapeHtml(w)}</option>`
      )
    ].join('');

    const teamOptionHtml = [
      `<option value="">-- เลือกทีมซ่อมใหม่จากตาราง Teams --</option>`,
      ...teamsList.map(
        (t) => `<option value="${escapeHtml(t)}" ${currentBatchTeam === t ? 'selected' : ''}>${escapeHtml(t)}</option>`
      )
    ].join('');

    const html = `
      <!DOCTYPE html>
      <html lang="th">
      <head>
        <meta charset="UTF-8" />
        <title>จุดซ่อมที่ยังไม่ดำเนินการ - ${escapeHtml(zone.name)}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <style>
          * { box-sizing: border-box; font-family: 'Sarabun', 'Noto Sans Thai', sans-serif; }
          body { margin: 0; font-family: 'Sarabun', 'Noto Sans Thai', sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.5; }
          .topbar { background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%); color: #fff; padding: 20px 28px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12); }
          .topbar h1 { margin: 0; font-size: 20px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
          .badge-dot { width: 12px; height: 12px; border-radius: 50%; background: ${escapeHtml(zone.color || '#38bdf8')}; border: 2px solid #fff; display: inline-block; }
          .topbar p { margin: 4px 0 0; font-size: 13px; color: #dbeafe; }
          .controls { max-width: 1360px; margin: 20px auto 0; padding: 0 20px; }
          .control-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 16px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; box-shadow: 0 2px 8px rgba(15,23,42,0.04); }
          .control-group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
          .control-group label { font-size: 13px; font-weight: 700; color: #1e293b; }
          select { padding: 10px 14px; border-radius: 12px; border: 1px solid #cbd5e1; font-size: 13px; font-weight: 700; color: #0f172a; background: #f8fafc; cursor: pointer; min-width: 260px; }
          select.team-select { background: #eef2ff; border-color: #a5b4fc; color: #1e1b4b; }
          .btn-save { background: #059669; color: #fff; border: none; padding: 10px 18px; border-radius: 12px; font-size: 13px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 6px rgba(5, 150, 105, 0.25); }
          .btn-save:hover { background: #047857; }
          .status-pill { font-size: 12px; font-weight: 700; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 6px 12px; border-radius: 999px; display: none; }
          .table-wrap { max-width: 1360px; margin: 16px auto 32px; padding: 0 20px; }
          .table-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 14px rgba(15,23,42,0.05); }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          thead { background: #f1f5f9; color: #334155; border-bottom: 2px solid #e2e8f0; }
          th { padding: 14px 12px; text-align: left; font-weight: 700; }
          tbody tr { border-bottom: 1px solid #f1f5f9; transition: background 0.15s ease; }
          tbody tr:hover { background: #f8fafc; }
        </style>
      </head>
      <body>
        <div class="topbar">
          <div>
            <h1><span class="badge-dot"></span> จุดซ่อมที่ยังไม่ดำเนินการ — ${escapeHtml(zone.name)}</h1>
            <p id="winSummaryText">แสดง ${rows.length} รายการ • เลือกไว้ ${selectedKeys.length} รายการ • เลือกทีมซ่อมแล้วกดปุ่ม "บันทึกข้อมูล" เพื่ออัปเดต ActionDma = "${escapeHtml(zone.name)}"</p>
          </div>
        </div>

        <div class="controls">
          <div class="control-card">
            <div class="control-group">
              <label for="winWaysFilter">เงื่อนไขการกรอง (ช่องทางรับแจ้ง):</label>
              <select id="winWaysFilter">${waysOptionHtml}</select>
            </div>
            <div class="control-group">
              <label for="winTeamSelect">เลือกทีมซ่อมใหม่ (ตาราง Teams):</label>
              <select id="winTeamSelect" class="team-select">${teamOptionHtml}</select>
              <button type="button" id="winSaveBtn" class="btn-save">บันทึกข้อมูล (อัปเดต ActionDma)</button>
              <span id="winSaveBanner" class="status-pill">บันทึกข้อมูลและอัปเดต ActionDma = "${escapeHtml(zone.name)}" เรียบร้อยแล้ว</span>
            </div>
          </div>
        </div>

        <div class="table-wrap">
          <div class="table-card">
            <table>
              <thead>
                <tr>
                  <th style="width:44px;text-align:center;"><input type="checkbox" id="winCheckAll" style="width:16px;height:16px;cursor:pointer;" /></th>
                  <th>เลขที่รับแจ้ง</th>
                  <th>วันเวลารับแจ้ง</th>
                  <th>สถานที่ / รายละเอียด</th>
                  <th>ช่องทางรับแจ้ง</th>
                  <th>ทีมซ่อมปัจจุบัน</th>
                  <th style="text-align:center;">ชื่อ DMA</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>

        <script>
          (function() {
            const waysEl = document.getElementById('winWaysFilter');
            const teamEl = document.getElementById('winTeamSelect');
            const saveBtnEl = document.getElementById('winSaveBtn');
            const checkAllEl = document.getElementById('winCheckAll');
            const bannerEl = document.getElementById('winSaveBanner');
            const summaryEl = document.getElementById('winSummaryText');
            const chosenDmaLabel = ${JSON.stringify(zone.name)};

            const getVisibleRows = () =>
              Array.from(document.querySelectorAll('tbody tr[data-row-key]')).filter(
                (tr) => tr.style.display !== 'none'
              );

            const getCheckedKeys = () =>
              getVisibleRows()
                .map((tr) => tr.querySelector('.row-check'))
                .filter((c) => c && c.checked)
                .map((c) => c.value);

            const updateSummary = () => {
              const visibleCount = getVisibleRows().length;
              const checkedCount = getCheckedKeys().length;
              if (summaryEl) {
                summaryEl.textContent = 'แสดง ' + visibleCount + ' รายการ • เลือกไว้ ' + checkedCount + ' รายการ • เลือกทีมซ่อมแล้วกดปุ่ม "บันทึกข้อมูล" เพื่ออัปเดต ActionDma = "' + chosenDmaLabel + '"';
              }
            };

            const syncSelectAllState = () => {
              const visibleChecks = getVisibleRows()
                .map((tr) => tr.querySelector('.row-check'))
                .filter(Boolean);
              if (checkAllEl) {
                checkAllEl.checked = visibleChecks.length > 0 && visibleChecks.every((c) => c.checked);
              }
              updateSummary();
              if (window.opener && typeof window.opener.__onDmaPendingSelectionChange === 'function') {
                window.opener.__onDmaPendingSelectionChange(getCheckedKeys());
              }
            };

            // กรองแถวในตารางทันทีโดยไม่ต้องรีโหลดหน้าต่างใหม่
            const applyLocalFilter = (selectedWay) => {
              document.querySelectorAll('tbody tr[data-row-key]').forEach((tr) => {
                const rowWay = tr.getAttribute('data-way') || '';
                if (!selectedWay || selectedWay === 'ALL' || rowWay === selectedWay) {
                  tr.style.display = '';
                } else {
                  tr.style.display = 'none';
                }
              });
              syncSelectAllState();
            };

            syncSelectAllState();

            if (checkAllEl) {
              checkAllEl.addEventListener('change', function() {
                getVisibleRows().forEach((tr) => {
                  const c = tr.querySelector('.row-check');
                  if (c) c.checked = checkAllEl.checked;
                });
                syncSelectAllState();
              });
            }

            document.querySelectorAll('.row-check').forEach((c) => {
              c.addEventListener('change', syncSelectAllState);
            });

            if (waysEl) {
              waysEl.addEventListener('change', function() {
                applyLocalFilter(waysEl.value);
              });
            }

            if (teamEl) {
              teamEl.addEventListener('change', function() {
                if (bannerEl) bannerEl.style.display = 'none';
                if (window.opener && typeof window.opener.__onDmaPendingTeamSelectionChange === 'function') {
                  window.opener.__onDmaPendingTeamSelectionChange(teamEl.value);
                }
              });
            }

            if (saveBtnEl) {
              saveBtnEl.addEventListener('click', function() {
                const chosenTeam = teamEl ? teamEl.value : '';
                if (!chosenTeam) {
                  alert('กรุณาเลือกทีมซ่อมใหม่ก่อนกดบันทึกข้อมูล');
                  return;
                }
                const keys = getCheckedKeys();
                if (keys.length === 0) {
                  alert('กรุณาเลือกรายการจุดซ่อมอย่างน้อย 1 รายการ');
                  return;
                }

                keys.forEach((k) => {
                  const row = document.querySelector('tr[data-row-key="' + CSS.escape(k) + '"]');
                  if (row) {
                    const teamCell = row.querySelector('.cell-team');
                    const actionCell = row.querySelector('.cell-action');
                    if (teamCell) teamCell.textContent = chosenTeam;
                    if (actionCell) {
                      const span = document.createElement('span');
                      span.style.cssText = 'display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;';
                      span.textContent = chosenDmaLabel;
                      actionCell.innerHTML = '';
                      actionCell.appendChild(span);
                    }
                  }
                });

                if (bannerEl) bannerEl.style.display = 'inline-block';

                if (window.opener && typeof window.opener.__onDmaPendingBatchSaveClick === 'function') {
                  window.opener.__onDmaPendingBatchSaveClick(chosenTeam, keys);
                }
              });
            }
          })();
        </script>
      </body>
      </html>
    `;

    win.document.open();
    win.document.write(html);
    win.document.close();
  }, [getEffectiveActionDma, getEffectiveTechnician]);

  const handleOpenPendingNewWindow = () => {
    if (!selectedDmaZone) return;
    const initialKeys = basePendingJobsInSelectedDma.map((j, idx) => getJobUniqueKey(j, idx));
    const defaultTeam = batchSelectedTeam || teamNamesFromTable[0] || '';
    setSelectedRowKeys(initialKeys);
    setBatchSelectedTeam(defaultTeam);
    setSaveSuccessMessage('');

    const newWin = window.open('', '_blank', 'width=1280,height=820,resizable=yes,scrollbars=yes');
    if (newWin) {
      externalPendingWinRef.current = newWin;
      setIsPendingWindowOpen(false);
      renderPendingJobsInNewWindow(
        newWin,
        selectedDmaZone,
        basePendingJobsInSelectedDma,
        selectedWaysReport,
        waysReportChoices,
        teamNamesFromTable,
        initialKeys,
        defaultTeam
      );
    } else {
      setIsPendingWindowOpen(true);
    }
  };

  const windowHandlersRef = useRef({});
  windowHandlersRef.current = {
    onWaysChange: (nextWay) => setSelectedWaysReport(nextWay),
    onTeamChange: (chosenTeam) => setBatchSelectedTeam(chosenTeam),
    onSelectionChange: (keys) => setSelectedRowKeys(keys),
    onBatchSave: (chosenTeam, keys) => handleSaveBatchTeamAndAction(chosenTeam, keys)
  };

  useEffect(() => {
    window.__onDmaPendingWaysFilterChange = (nextWay) => windowHandlersRef.current.onWaysChange(nextWay);
    window.__onDmaPendingTeamSelectionChange = (chosenTeam) => windowHandlersRef.current.onTeamChange(chosenTeam);
    window.__onDmaPendingSelectionChange = (keys) => windowHandlersRef.current.onSelectionChange(keys);
    window.__onDmaPendingBatchSaveClick = (chosenTeam, keys) => windowHandlersRef.current.onBatchSave(chosenTeam, keys);
    return () => {
      delete window.__onDmaPendingWaysFilterChange;
      delete window.__onDmaPendingTeamSelectionChange;
      delete window.__onDmaPendingSelectionChange;
      delete window.__onDmaPendingBatchSaveClick;
    };
  }, []);

  // เก็บค่าล่าสุดของทีมที่เลือกและแถวที่ติ๊กไว้ เพื่อไม่ให้เกิดปัญหาค่าเก่าเวลาหน้าต่างอัปเดต
  const batchSelectedTeamRef = useRef(batchSelectedTeam);
  const selectedRowKeysRef = useRef(selectedRowKeys);

  useEffect(() => {
    batchSelectedTeamRef.current = batchSelectedTeam;
  }, [batchSelectedTeam]);

  useEffect(() => {
    selectedRowKeysRef.current = selectedRowKeys;
  }, [selectedRowKeys]);

  // ปิดการรีเฟรชหน้าต่างป๊อปอัพอัตโนมัติ เพื่อไม่ให้ลิสต์บ็อกซ์เด้งหายขณะคลิกใช้งาน

  const getZonePressureBar = (zone) => {
    const realtimeVal = esp32PressuresByZone[zone.id];
    const parsed = parseFloat(realtimeVal);
    return !isNaN(parsed) && parsed > 0 ? parsed : zone.pressureBar;
  };

  const handleSelectDmaZone = (zone) => {
    setSelectedDmaZone(zone);
    setSelectedWaysReport('ALL');
    setIsPendingWindowOpen(false);
    setSaveSuccessMessage('');
  };

  const handleMapClick = (latlng) => {
    const clickedPoint = { lat: latlng.lat, lng: latlng.lng };
    const matchedZone = dmaZones.find(zone => isPointInPolygon(clickedPoint, zone.paths));

    if (matchedZone) {
      setSelectedDmaZone(matchedZone);
      const zonePressure = getZonePressureBar(matchedZone);
      const jobsInZone = filteredCompletedJobs.filter(job => {
        const lat = parseFloat(job.Latitude || job.latitude);
        const lng = parseFloat(job.Longitude || job.longitude);
        return isPointInPolygon({ lat, lng }, matchedZone.paths);
      });

      let grandTotalLoss = 0;
      let totalValidJobs = 0;

      const pipeStatsMap = jobsInZone.reduce((acc, job) => {
        const type = job.PipeType || job.pipeType || '';
        const rawSize = job.PipeSize || job.pipeSize || '';
        const sizeNum = parseFloat(rawSize) || 0;

        if (!type || type === '-' || type === 'ไม่ระบุชนิด' || !rawSize || rawSize === '-' || sizeNum <= 0) {
          return acc;
        }

        const dateStart = parseJobDate(job.Timestamp || job.timestamp);
        const dateEnd = parseJobDate(job.ClosedAt || job.closedAt);

        let durationDays = 1;
        if (dateStart && dateEnd && dateEnd >= dateStart) {
          durationDays = Math.max((dateEnd - dateStart) / (1000 * 60 * 60 * 24), 0.04);
        }

        const totalLossForJob = calculateDailyFlowRate(sizeNum, zonePressure) * durationDays;
        const label = `ท่อ ${type} ขนาด ${rawSize} มม.`;

        if (!acc[label]) {
          acc[label] = { count: 0, totalLoss: 0, sizeNum };
        }
        acc[label].count += 1;
        acc[label].totalLoss += totalLossForJob;

        grandTotalLoss += totalLossForJob;
        totalValidJobs += 1;
        return acc;
      }, {});

      const sortedPipes = Object.entries(pipeStatsMap).sort((a, b) => b[1].sizeNum - a[1].sizeNum);

      setClickedReport({
        zoneName: matchedZone.name,
        color: matchedZone.color,
        pressure: zonePressure,
        totalJobs: totalValidJobs,
        grandTotalLoss: grandTotalLoss.toFixed(1),
        sortedPipes,
        position: [latlng.lat, latlng.lng]
      });
    } else {
      setClickedReport(null);
    }
  };

  const getTileLayerConfig = () => {
    switch (mapLayerMode) {
      case 'satellite':
        return {
          url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          attribution: '&copy; Esri'
        };
      case 'topo':
        return {
          url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
          attribution: '&copy; OpenTopoMap'
        };
      case 'streets':
      default:
        return {
          url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          attribution: '&copy; OpenStreetMap'
        };
    }
  };

  const currentTile = getTileLayerConfig();
  const isAnyGpkgLoading = loadingDma || loadingHydrants || loadingPipes || loadingValves;

  return (
    <div
      style={{ fontFamily: "'Sarabun', 'Noto Sans Thai', sans-serif" }}
      className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-slate-800"
    >
      {/* 🌟 ส่วนหัวรายงานและตัวกรองช่วงเวลา */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-2xl">
              <MapPin className="w-5 h-5" />
            </div>
            แผนที่คำนวณปริมาณน้ำสูญเสียสะสม
          </h2>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium flex-wrap">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            จุดซ่อมที่ดำเนินการแล้ว {filteredCompletedJobs.length} จุด (สีเขียว) • จุดซ่อมที่รอดำเนินการ {filteredPendingJobs.length} จุด (สีแดง) • แรงดันอ้างอิง 1.0 บาร์ (รอเชื่อมต่อ ESP32 Realtime)
            {loadingDma && <span>• กำลังโหลดขอบเขต DMA...</span>}
            {!loadingDma && dmaZones.length > 0 && <span>• ขอบเขต DMA ({dmaZones.length} พื้นที่)</span>}
            {dmaError && <span className="text-rose-600">• {dmaError}</span>}
            {loadingPipes && <span>• กำลังโหลดเส้นแนวท่อ...</span>}
            {showPipes && !loadingPipes && pipes.length > 0 && <span>• เส้นแนวท่อ ({pipes.length} แนว)</span>}
            {pipesError && <span className="text-rose-600">• {pipesError}</span>}
            {loadingValves && <span>• กำลังโหลดประตูน้ำ...</span>}
            {showValves && !loadingValves && valves.length > 0 && <span>• ประตูน้ำ ({valves.length} จุด)</span>}
            {valvesError && <span className="text-rose-600">• {valvesError}</span>}
            {loadingHydrants && <span>• กำลังโหลดจุดดับเพลิง...</span>}
            {showFireHydrants && !loadingHydrants && fireHydrants.length > 0 && <span>• จุดดับเพลิง ({fireHydrants.length} จุด)</span>}
            {hydrantsError && <span className="text-rose-600">• {hydrantsError}</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <div className="bg-slate-50 border border-slate-200 p-2 rounded-2xl flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 px-1 text-slate-600 text-xs font-bold">
              <CalendarDays className="w-4 h-4 text-blue-600" />
              <span>ช่วงวันที่:</span>
            </div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-700"
            />
            <span className="text-xs text-slate-400 font-bold">ถึง</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-700"
            />
            {(startDate || endDate) && (
              <button
                onClick={handleClearDateFilter}
                className="bg-rose-50 hover:bg-rose-100 text-rose-600 px-2 py-1 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> ล้าง
              </button>
            )}
          </div>

          <div className="bg-slate-100 p-1.5 rounded-2xl flex flex-wrap gap-1">
            {[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'daily', label: 'วันนี้' },
              { id: 'weekly', label: '7 วัน' },
              { id: 'monthly', label: 'เดือนนี้' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setReportType(tab.id); setStartDate(''); setEndDate(''); }}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  !startDate && !endDate && reportType === tab.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              fetchJobsFromSheet();
              fetchDmaBoundaries();
              fetchTeamsList();
              if (showFireHydrants || hasLoadedHydrantsRef.current) fetchFireHydrants();
              if (showPipes || hasLoadedPipesRef.current) fetchPipes();
              if (showValves || hasLoadedValvesRef.current) fetchValves();
            }}
            disabled={loading || isAnyGpkgLoading}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-2 shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${(loading || isAnyGpkgLoading) ? 'animate-spin' : ''}`} />
            {(loading || isAnyGpkgLoading) ? 'กำลังโหลด...' : 'รีเฟรช'}
          </button>
        </div>
      </div>

      {/* 📌 เมื่อคลิกเลือกพื้นที่ DMA ให้แสดงปุ่ม "แสดงจุดซ่อมที่ยังไม่ดำเนินการ" */}
      {selectedDmaZone && (
        <div className="bg-white border border-blue-200 p-4 rounded-3xl shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: selectedDmaZone.color }}
            />
            <div>
              <p className="text-xs text-slate-500 font-medium">พื้นที่ DMA ที่เลือก</p>
              <h3 className="text-sm font-bold text-slate-900">
                {selectedDmaZone.name}{' '}
                <span className="text-xs font-semibold text-rose-600">
                  (จุดซ่อมที่ยังไม่ดำเนินการ {basePendingJobsInSelectedDma.length} จุด)
                </span>
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleOpenPendingNewWindow}
              className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              แสดงจุดซ่อมที่ยังไม่ดำเนินการ
            </button>
            <button
              type="button"
              onClick={() => { setSelectedDmaZone(null); setIsPendingWindowOpen(false); }}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" /> ปิด
            </button>
          </div>
        </div>
      )}

      {/* 📋 Fallback กรณีเบราว์เซอร์บล็อกหน้าต่างใหม่ */}
      {isPendingWindowOpen && selectedDmaZone && (
        <div className="bg-white border border-slate-200 p-5 rounded-3xl shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-rose-600" />
                จุดซ่อมที่ยังไม่ดำเนินการ — {selectedDmaZone.name} ({displayedPendingJobsInDma.length} จุด)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                เลือกทีมซ่อมใหม่แล้วกดปุ่ม "บันทึกข้อมูล" เพื่ออัปเดตข้อมูลที่เลือกและตั้ง ActionDma = &quot;{selectedDmaZone.name}&quot;
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPendingWindowOpen(false)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              ปิด
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-xs font-bold text-slate-700">เงื่อนไขการกรอง (ช่องทางรับแจ้ง):</label>
              <select
                value={selectedWaysReport}
                onChange={(e) => setSelectedWaysReport(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value="ALL">ทั้งหมด ({basePendingJobsInSelectedDma.length})</option>
                {waysReportChoices.map((wayVal) => (
                  <option key={wayVal} value={wayVal}>{wayVal}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Users className="w-4 h-4 text-indigo-600" />
                เลือกทีมซ่อมใหม่:
              </label>
              <select
                value={batchSelectedTeam}
                onChange={(e) => { setBatchSelectedTeam(e.target.value); setSaveSuccessMessage(''); }}
                className="bg-indigo-50 border border-indigo-300 rounded-xl px-3 py-2 text-xs font-bold text-indigo-900 cursor-pointer"
              >
                <option value="">-- เลือกทีมซ่อมใหม่จากตาราง Teams --</option>
                {teamNamesFromTable.map((teamName) => (
                  <option key={teamName} value={teamName}>{teamName}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleSaveBatchTeamAndAction()}
                disabled={isBatchSaving || !batchSelectedTeam || selectedRowKeys.length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isBatchSaving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
              </button>
              {saveSuccessMessage && (
                <span className="text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-full">
                  {saveSuccessMessage}
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="p-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={
                        displayedPendingJobsInDma.length > 0 &&
                        displayedPendingJobsInDma.every((j, idx) =>
                          selectedRowKeys.includes(getJobUniqueKey(j, idx))
                        )
                      }
                      onChange={() => {
                        const allKeys = displayedPendingJobsInDma.map((j, idx) => getJobUniqueKey(j, idx));
                        const allSelected = allKeys.length > 0 && allKeys.every((k) => selectedRowKeys.includes(k));
                        setSelectedRowKeys(allSelected ? [] : allKeys);
                      }}
                      className="w-4 h-4 cursor-pointer"
                    />
                  </th>
                  <th className="p-3 font-bold">เลขที่รับแจ้ง</th>
                  <th className="p-3 font-bold">วันเวลารับแจ้ง</th>
                  <th className="p-3 font-bold">สถานที่ / รายละเอียด</th>
                  <th className="p-3 font-bold">WaysReport</th>
                  <th className="p-3 font-bold">ทีมซ่อมปัจจุบัน</th>
                  <th className="p-3 font-bold text-center">ActionDma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedPendingJobsInDma.map((job, idx) => {
                  const rowKey = getJobUniqueKey(job, idx);
                  const isChecked = selectedRowKeys.includes(rowKey);
                  const currentTech = getEffectiveTechnician(job, idx);
                  const currentAction = getEffectiveActionDma(job, idx);
                  const wayVal = getWaysReportValue(job) || '-';

                  return (
                    <tr key={rowKey} className="hover:bg-blue-50/40">
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            setSelectedRowKeys((prev) =>
                              prev.includes(rowKey) ? prev.filter((k) => k !== rowKey) : [...prev, rowKey]
                            )
                          }
                          className="w-4 h-4 cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-mono font-bold text-blue-700">{job.JobID || job.receivedNo || '-'}</td>
                      <td className="p-3 text-slate-600">{formatThaiDateTime(job.Timestamp || job.timestamp)}</td>
                      <td className="p-3 text-slate-800 font-medium">{job.Location || '-'}</td>
                      <td className="p-3">{wayVal}</td>
                      <td className="p-3 font-bold text-indigo-800">{currentTech}</td>
                      <td className="p-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[11px] border ${
                          currentAction
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          {currentAction && <FileCheck2 className="w-3.5 h-3.5" />}
                          {currentAction || '-'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 🗺️ แผนที่ Leaflet */}
      <div className="bg-white p-3 rounded-3xl shadow-sm border border-slate-100 space-y-3">
        <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-2xl flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 px-1 flex-wrap">
            <Layers className="w-4 h-4 text-blue-600" />
            <span>เลือกรูปแบบแผนที่:</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'streets', label: '🗺️ แผนที่ถนน' },
                { id: 'satellite', label: '🛰️ ดาวเทียม' },
                { id: 'topo', label: '⛰️ ภูมิประเทศ' }
              ].map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setMapLayerMode(mode.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs ${
                    mapLayerMode === mode.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-600">เลเยอร์ข้อมูล:</span>

            <button
              type="button"
              onClick={() => setShowPendingMarkers((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-2 cursor-pointer ${
                showPendingMarkers
                  ? 'bg-red-50 border-red-200 text-red-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 opacity-75 hover:opacity-100'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-red-500 border-2 border-white shadow-xs shrink-0" />
              <span>จุดซ่อมที่รอดำเนินการ ({filteredPendingJobs.length})</span>
              {showPendingMarkers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowCompletedMarkers((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-2 cursor-pointer ${
                showCompletedMarkers
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 opacity-75 hover:opacity-100'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow-xs shrink-0" />
              <span>จุดซ่อมที่ดำเนินการแล้ว ({filteredCompletedJobs.length})</span>
              {showCompletedMarkers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowPipes((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-2 cursor-pointer ${
                showPipes
                  ? 'bg-sky-50 border-sky-200 text-sky-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 opacity-75 hover:opacity-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>เส้นแนวท่อ{loadingPipes ? ' (กำลังโหลด...)' : hasLoadedPipesRef.current ? ` (${pipes.length})` : ''}</span>
              {showPipes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowValves((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-2 cursor-pointer ${
                showValves
                  ? 'bg-cyan-50 border-cyan-200 text-cyan-800 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 opacity-75 hover:opacity-100'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-sky-700 shrink-0" />
              <span>ประตูน้ำ{loadingValves ? ' (กำลังโหลด...)' : hasLoadedValvesRef.current ? ` (${valves.length})` : ''}</span>
              {showValves ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowFireHydrants((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-2 cursor-pointer ${
                showFireHydrants
                  ? 'bg-orange-50 border-orange-200 text-orange-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 opacity-75 hover:opacity-100'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <span>จุดดับเพลิง{loadingHydrants ? ' (กำลังโหลด...)' : hasLoadedHydrantsRef.current ? ` (${fireHydrants.length})` : ''}</span>
              {showFireHydrants ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* คำอธิบายสีขนาดเส้นท่อ */}
        {showPipes && (
          <div className="bg-sky-50/70 border border-sky-200/80 px-3 py-2 rounded-2xl flex items-center gap-3 flex-wrap text-[11px] font-semibold text-slate-700">
            <span className="font-bold text-sky-800">สีเส้นแนวท่อ (ขนาดโดยประมาณ):</span>
            {[
              { color: '#ec4899', label: '< 50 มม.' },
              { color: '#eab308', label: '100–110 มม.' },
              { color: '#15803d', label: '150–160 มม.' },
              { color: '#2563eb', label: '200–225 มม.' },
              { color: '#dc2626', label: '250–300 มม.' },
              { color: '#7c3aed', label: '400 มม.' },
              { color: '#0f766e', label: '630 มม.' }
            ].map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                <span className="w-3.5 h-1 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-8 xl:col-span-9 relative w-full h-[620px] rounded-2xl overflow-hidden border border-slate-200">
            <MapContainer center={defaultCenter} zoom={10} style={{ width: '100%', height: '100%' }}>
              <TileLayer attribution={currentTile.attribution} url={currentTile.url} />
              <MapClickHandler onMapClick={handleMapClick} />

              {dmaZones.map((zone) => {
                const currentPressure = getZonePressureBar(zone);
                const isRealtimeConnected = esp32PressuresByZone[zone.id] !== undefined && esp32PressuresByZone[zone.id] !== null;
                const showFloating = isZoneFloatingVisible(zone.id);
                const isSelectedZone = selectedDmaZone?.id === zone.id;

                return (
                  <Polygon
                    key={zone.id}
                    positions={zone.paths}
                    eventHandlers={{ click: () => handleSelectDmaZone(zone) }}
                    pathOptions={{
                      color: zone.color,
                      fillColor: zone.color,
                      fillOpacity: isSelectedZone ? 0.3 : 0.15,
                      weight: isSelectedZone ? 3.5 : 2
                    }}
                  >
                    {showFloating && (
                      <Tooltip permanent direction="center" className="dma-floating-pressure-tooltip">
                        <div className="px-2.5 py-1 rounded-xl bg-white/95 border border-slate-200 shadow-md text-slate-800 font-sans leading-tight text-center pointer-events-none">
                          <div className="text-[11px] font-bold" style={{ color: zone.color }}>{zone.name}</div>
                          <div className="text-[11px] font-extrabold text-slate-900 mt-0.5">
                            แรงดัน: {Number(currentPressure).toFixed(2)} บาร์
                          </div>
                          <div className="text-[9px] text-slate-500 mt-0.5">
                            {isRealtimeConnected ? 'ESP32 Realtime' : 'รอเชื่อมต่อ ESP32'}
                          </div>
                        </div>
                      </Tooltip>
                    )}
                  </Polygon>
                );
              })}

              {/* 🔵 เส้นแนวท่อ: แสดง รหัสท่อ, ขนาดท่อ, ชนิดท่อ, คลาสท่อ, ปีที่ติดตั้ง */}
              {showPipes && pipes.map((pipe) => (
                <Polyline key={pipe.id} positions={pipe.positions} pathOptions={pipe.style}>
                  <Popup>
                    <div className="p-1 space-y-1 text-xs font-sans text-slate-800 min-w-[200px]">
                      <div className="flex items-center justify-between gap-2 border-b pb-1">
                        <span className="font-bold text-sky-700">รายละเอียดเส้นแนวท่อ</span>
                        <span className="bg-sky-100 text-sky-700 text-[10px] font-bold px-2 py-0.5 rounded-full">เส้นแนวท่อ</span>
                      </div>
                      <p className="text-[11px] text-slate-700"><strong>รหัสท่อ:</strong> <span className="font-mono font-bold text-slate-900">{pipe.pipeCode}</span></p>
                      <p className="text-[11px] text-slate-700"><strong>ขนาดท่อ:</strong> {pipe.pipeSizeDisplay}</p>
                      <p className="text-[11px] text-slate-700"><strong>ชนิดท่อ:</strong> {pipe.pipeType}</p>
                      <p className="text-[11px] text-slate-700"><strong>คลาสท่อ:</strong> {pipe.pipeClass}</p>
                      <p className="text-[11px] text-slate-700"><strong>ปีที่ติดตั้ง:</strong> {pipe.installYear}</p>
                    </div>
                  </Popup>
                </Polyline>
              ))}

              {/* จุดที่ 3: จุดซ่อมสีเขียว (คลิก 1 ครั้งดูข้อมูล และกดปุ่ม "แก้ไขพิกัด" ใน Popup) */}
              {showCompletedMarkers && filteredCompletedJobs.map((job, idx) => {
                const lat = parseFloat(job.Latitude || job.latitude);
                const lng = parseFloat(job.Longitude || job.longitude);
                const technicianName = getEffectiveTechnician(job, idx);
                const matchedZone = dmaZones.find((zone) => isPointInPolygon({ lat, lng }, zone.paths));
                const zonePressure = matchedZone ? getZonePressureBar(matchedZone) : 1.0;
                const rawSize = job.PipeSize || job.pipeSize || '';
                const sizeNum = parseFloat(rawSize) || 0;
                const dateStart = parseJobDate(job.Timestamp || job.timestamp);
                const dateEnd = parseJobDate(job.ClosedAt || job.closedAt);
                let durationDays = 1;
                if (dateStart && dateEnd && dateEnd >= dateStart) {
                  durationDays = Math.max((dateEnd - dateStart) / (1000 * 60 * 60 * 24), 0.04);
                }
                const estimatedLoss = sizeNum > 0 ? calculateDailyFlowRate(sizeNum, zonePressure) * durationDays : null;

                return (
                  <Marker
                    key={`done-${getJobUniqueKey(job, idx)}`}
                    position={[lat, lng]}
                    icon={smallGreenDotIcon}
                  >
                    <Popup>
                      <div className="p-1 space-y-1 text-xs font-sans text-slate-800">
                        <div className="flex items-center justify-between gap-2 border-b pb-1">
                          <span className="font-mono font-bold text-blue-600">{job.JobID || job.receivedNo || '-'}</span>
                          <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">ดำเนินการแล้ว</span>
                        </div>
                        <p><strong>สถานที่:</strong> {job.Location || '-'}</p>
                        <p>
                          <strong>ชนิด/ขนาดท่อ:</strong>{' '}
                          <span className="text-orange-600 font-bold">
                            {job.PipeType && job.PipeType !== '-' && job.PipeSize && job.PipeSize !== '-'
                              ? `${job.PipeType} (${job.PipeSize} มม.)`
                              : (job.Equipment || job.equipment || 'อื่นๆ')}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500"><strong>แจ้ง:</strong> {formatThaiDateTime(job.Timestamp || job.timestamp)}</p>
                        <p className="text-[11px] text-slate-500"><strong>ซ่อมเสร็จ:</strong> {formatThaiDateTime(job.ClosedAt || job.closedAt)}</p>
                        <p className="text-[11px] text-blue-700 font-bold">
                          <strong>คาดการณ์ปริมาณน้ำสูญเสีย:</strong>{' '}
                          {estimatedLoss !== null ? `~${estimatedLoss.toFixed(1)} ลบ.ม.` : 'ไม่สามารถคำนวณได้ (ไม่ระบุขนาดท่อ)'}
                        </p>
                        {estimatedLoss !== null && (
                          <div className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-[10px] text-slate-600 leading-relaxed">
                            <p className="font-semibold text-slate-700">หมายเหตุสูตรคำนวณ (Orifice Flow):</p>
                            <p>• Q = Cd × A × √(2P/ρ) × 86,400 × วัน</p>
                            <p>• รูรั่ว 2% ของพื้นที่หน้าตัดท่อ, Cd = 0.62, ρ = 1,000 กก./ลบ.ม.</p>
                            <p>• แรงดันอ้างอิง: {Number(zonePressure).toFixed(2)} บาร์ | ระยะเวลา: {durationDays.toFixed(2)} วัน</p>
                          </div>
                        )}
                        <p className="text-[11px] text-slate-700"><strong>ทีมซ่อม:</strong> {technicianName}</p>
                        <div className="flex items-center justify-between gap-2 pt-1.5 mt-1 border-t border-slate-200 flex-wrap">
                          <span className="text-[10px] text-slate-500 font-mono">
                            พิกัด: {lat.toFixed(6)}, {lng.toFixed(6)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditCoords(job);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs"
                          >
                            แก้ไขพิกัด
                          </button>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {showPendingMarkers && filteredPendingJobs.map((job, idx) => {
                const lat = parseFloat(job.Latitude || job.latitude);
                const lng = parseFloat(job.Longitude || job.longitude);
                const technicianName = getEffectiveTechnician(job, idx);
                return (
                  <Marker key={`pending-${getJobUniqueKey(job, idx)}`} position={[lat, lng]} icon={smallRedDotIcon}>
                    <Popup>
                      <div className="p-1 space-y-1 text-xs font-sans text-slate-800">
                        <div className="flex items-center justify-between gap-2 border-b pb-1">
                          <span className="font-mono font-bold text-blue-600">{job.JobID || job.receivedNo || '-'}</span>
                          <span className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded-full">รอดำเนินการ</span>
                        </div>
                        <p><strong>สถานที่:</strong> {job.Location || '-'}</p>
                        <p>
                          <strong>ชนิด/ขนาดท่อ:</strong>{' '}
                          <span className="text-orange-600 font-bold">
                            {job.PipeType && job.PipeType !== '-' && job.PipeSize && job.PipeSize !== '-'
                              ? `${job.PipeType} (${job.PipeSize} มม.)`
                              : (job.Equipment || job.equipment || 'อื่นๆ')}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500"><strong>แจ้ง:</strong> {formatThaiDateTime(job.Timestamp || job.timestamp)}</p>
                        <p className="text-[11px] text-slate-700"><strong>ทีมซ่อม:</strong> {technicianName}</p>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {/* 🚰 ประตูน้ำ: แสดง รหัสประตูน้ำ, ขนาดประตูน้ำ, พิกัด */}
              {showValves && valves.map((valve) => (
                <Marker key={valve.id} position={[valve.lat, valve.lng]} icon={valveIcon}>
                  <Popup>
                    <div className="p-1 space-y-1 text-xs font-sans text-slate-800 min-w-[200px]">
                      <div className="flex items-center justify-between gap-2 border-b pb-1">
                        <span className="font-bold text-sky-800">รายละเอียดประตูน้ำ</span>
                        <span className="bg-cyan-100 text-cyan-800 text-[10px] font-bold px-2 py-0.5 rounded-full">ประตูน้ำ</span>
                      </div>
                      <p className="text-[11px] text-slate-700"><strong>รหัสประตูน้ำ:</strong> <span className="font-mono font-bold text-slate-900">{valve.valveCode}</span></p>
                      <p className="text-[11px] text-slate-700"><strong>ขนาดประตูน้ำ:</strong> {valve.valveSize}</p>
                      <p className="text-[11px] text-slate-700"><strong>พิกัด:</strong> <span className="font-mono">{valve.lat.toFixed(6)}, {valve.lng.toFixed(6)}</span></p>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* 🔥 จุดดับเพลิง: แสดง รหัสดับเพลิง, ขนาดดับเพลิง, พิกัด */}
              {showFireHydrants && fireHydrants.map((hydrant) => (
                <Marker
                  key={hydrant.id}
                  position={[hydrant.lat, hydrant.lng]}
                  icon={fireHydrantIcon}
                >
                  <Popup>
                    <div className="p-1 space-y-1 text-xs font-sans text-slate-800 min-w-[200px]">
                      <div className="flex items-center justify-between gap-2 border-b pb-1">
                        <span className="font-bold text-orange-700">รายละเอียดจุดดับเพลิง</span>
                        <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded-full">จุดดับเพลิง</span>
                      </div>
                      <p className="text-[11px] text-slate-700"><strong>รหัสดับเพลิง:</strong> <span className="font-mono font-bold text-slate-900">{hydrant.hydrantCode}</span></p>
                      <p className="text-[11px] text-slate-700"><strong>ขนาดดับเพลิง:</strong> {hydrant.hydrantSize}</p>
                      <p className="text-[11px] text-slate-700"><strong>พิกัด:</strong> <span className="font-mono">{hydrant.lat.toFixed(6)}, {hydrant.lng.toFixed(6)}</span></p>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {clickedReport && (
                <Popup position={clickedReport.position} onClose={() => setClickedReport(null)}>
                  <div className="p-1.5 min-w-[260px] font-sans text-slate-800 space-y-2">
                    <div className="border-b border-slate-200 pb-1">
                      <span
                        className="text-[10px] font-bold text-white px-2 py-0.5 rounded"
                        style={{ backgroundColor: clickedReport.color }}
                      >
                        รายงานน้ำสูญเสียสะสม (รูรั่ว 2%)
                      </span>
                      <h4 className="font-bold text-xs text-slate-900 mt-1">{clickedReport.zoneName}</h4>
                      <p className="text-[10px] text-slate-500">แรงดัน {Number(clickedReport.pressure).toFixed(2)} Bar • คำนวณจากวันแจ้งถึงวันซ่อม</p>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-lg space-y-1 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-slate-600">จำนวนจุดซ่อมท่อในพื้นที่:</span>
                        <span className="font-bold text-emerald-600">{clickedReport.totalJobs} จุด</span>
                      </div>
                      <div className="flex justify-between items-center border-t border-slate-200 pt-1">
                        <span className="font-bold text-slate-800">ปริมาณน้ำสูญเสียรวมสะสม:</span>
                        <span className="font-bold text-blue-700 text-sm">~{clickedReport.grandTotalLoss} ลบ.ม.</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        <Droplets className="w-3.5 h-3.5 text-blue-500" />
                        รายละเอียดแยกตามขนาดท่อ:
                      </p>
                      {clickedReport.sortedPipes.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">ไม่มีข้อมูลท่อที่มีขนาดระบุในช่วงเวลานี้</p>
                      ) : (
                        <ul className="space-y-1 text-xs max-h-36 overflow-y-auto pr-1">
                          {clickedReport.sortedPipes.map(([pipeLabel, data], i) => (
                            <li key={i} className="flex justify-between items-center bg-blue-50/60 px-2 py-1 rounded text-[11px]">
                              <span className="font-medium text-slate-700">{pipeLabel} ({data.count} จุด)</span>
                              <span className="font-bold text-blue-700">~{data.totalLoss.toFixed(1)} ลบ.ม.</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </Popup>
              )}
            </MapContainer>
          </div>

          <aside className="lg:col-span-4 xl:col-span-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex flex-col h-[620px]">
            <div className="space-y-2.5 pb-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-blue-100 text-blue-700 rounded-xl">
                    <Gauge className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">ขอบเขตพื้นที่ DMA</h3>
                    <p className="text-[10px] text-slate-500">
                      แสดงอยู่ {activeFloatingCount} / {dmaZones.length} พื้นที่
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAllFloatingZones(true)}
                  disabled={dmaZones.length === 0}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Eye className="w-3.5 h-3.5" /> แสดงทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() => setAllFloatingZones(false)}
                  disabled={dmaZones.length === 0}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <EyeOff className="w-3.5 h-3.5" /> ซ่อนทั้งหมด
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={zoneSearchQuery}
                  onChange={(e) => setZoneSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อพื้นที่ DMA..."
                  className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                {zoneSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setZoneSearchQuery('')}
                    className="text-slate-400 hover:text-slate-600 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-2.5 space-y-1.5 overflow-y-auto pr-1 flex-1">
              {loadingDma ? (
                <div className="text-center py-10 text-xs text-slate-400">กำลังโหลดรายชื่อพื้นที่ DMA...</div>
              ) : filteredDmaZonesForMenu.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-400">
                  {dmaZones.length === 0 ? 'ไม่พบข้อมูลขอบเขตพื้นที่ DMA' : 'ไม่พบพื้นที่ที่ค้นหา'}
                </div>
              ) : (
                filteredDmaZonesForMenu.map((zone) => {
                  const isShown = isZoneFloatingVisible(zone.id);
                  const currentPressure = getZonePressureBar(zone);
                  const isSelected = selectedDmaZone?.id === zone.id;
                  return (
                    <div
                      key={zone.id}
                      onClick={() => handleSelectDmaZone(zone)}
                      className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 border-blue-400 shadow-xs'
                          : isShown
                          ? 'bg-white border-slate-200 shadow-2xs hover:border-blue-300'
                          : 'bg-slate-100/80 border-slate-200/70 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: zone.color }} />
                          <span className="text-xs font-bold text-slate-800 truncate">{zone.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 pl-4 mt-0.5">
                          แรงดัน: <span className="font-bold text-slate-700">{Number(currentPressure).toFixed(2)} บาร์</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleZoneFloating(zone.id); }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                          isShown ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isShown ? (<><Eye className="w-3 h-3" /> แสดง</>) : (<><EyeOff className="w-3 h-3" /> ปิด</>)}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* 📝 กล่องแก้ไขพิกัดพร้อมแผนที่เลื่อนหาตำแหน่งได้ */}
          {editingCoordsJob && (() => {
            const parsedEditLat = parseFloat(editLat);
            const parsedEditLng = parseFloat(editLng);
            const hasValidCoords = !isNaN(parsedEditLat) && !isNaN(parsedEditLng);
            const markerCenter = hasValidCoords ? [parsedEditLat, parsedEditLng] : defaultCenter;

            return (
              <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <form
                  onSubmit={handleSaveCoords}
                  className="bg-white rounded-3xl shadow-xl border border-slate-200 max-w-lg w-full p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-emerald-600" />
                        แก้ไขพิกัดจุดซ่อม
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        เลขที่รับแจ้ง:{' '}
                        <span className="font-mono font-bold text-blue-600">
                          {editingCoordsJob.JobID || editingCoordsJob.receivedNo || '-'}
                        </span>
                        {' '}• คลิกบนแผนที่หรือลากหมุดสีเขียวเพื่อเปลี่ยนตำแหน่ง
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingCoordsJob(null)}
                      className="text-slate-400 hover:text-slate-600 p-1 rounded-xl cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* 🗺️ แผนที่เลือกตำแหน่งใหม่ */}
                  <div className="w-full h-[240px] rounded-2xl overflow-hidden border border-slate-200">
                    <MapContainer
                      center={markerCenter}
                      zoom={16}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <TileLayer
                        attribution={currentTile.attribution}
                        url={currentTile.url}
                      />
                      <EditCoordsMapController
                        lat={parsedEditLat}
                        lng={parsedEditLng}
                        onPickCoords={(newLat, newLng) => {
                          setEditLat(newLat.toFixed(6));
                          setEditLng(newLng.toFixed(6));
                        }}
                      />
                      {hasValidCoords && (
                        <Marker
                          position={markerCenter}
                          icon={smallGreenDotIcon}
                          draggable={true}
                          eventHandlers={{
                            dragend: (e) => {
                              const pos = e.target.getLatLng();
                              setEditLat(pos.lat.toFixed(6));
                              setEditLng(pos.lng.toFixed(6));
                            }
                          }}
                        />
                      )}
                    </MapContainer>
                  </div>

                  {/* ช่องกรอกพิกัดแบบแก้ไขตัวเลขได้โดยตรง */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Latitude (ละติจูด)</label>
                      <input
                        type="text"
                        value={editLat}
                        onChange={(e) => setEditLat(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-mono text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500/30"
                        placeholder="เช่น 17.415700"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Longitude (ลองจิจูด)</label>
                      <input
                        type="text"
                        value={editLng}
                        onChange={(e) => setEditLng(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-mono text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500/30"
                        placeholder="เช่น 104.787700"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditingCoordsJob(null)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingCoords}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      {isSavingCoords ? 'กำลังบันทึก...' : 'บันทึกพิกัด'}
                    </button>
                  </div>
                </form>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
