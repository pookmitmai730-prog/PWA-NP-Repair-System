import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, Marker, Popup, Tooltip, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { MapPin, Layers, CheckCircle2, RefreshCw, CalendarDays, Droplets, X, Gauge, Eye, EyeOff, Search, Wrench, Users, FileCheck2, Save, Flame, GitBranch, Sliders, Camera, Trash2 } from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App หลัก
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

// 📊 ข้อมูลชีต Teams ใน Google Sheets (PWA_Repair_Database_V2)
const TEAMS_SHEET_ID = "1HRtEV0cZbGlbn1KZ7B34sQk8l1jBQT-7CE2hRNloOo";
const TEAMS_SHEET_GID = "92380056";

// 📊 ข้อมูลชีต HydrantFlushLogs ใน Google Sheets (PWA_Repair_Database_V2)
const FLUSH_LOGS_SHEET_ID = "1HRtEV0cZbGlbn1KZ7B34sQk8l1jBQT-7CE2hRNloOo";
const FLUSH_LOGS_SHEET_GID = "1539224571";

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

const getWaysReportValue = (job) => {
  return String(
    job?.WaysReport ||
    job?.waysReport ||
    job?.WayReport ||
    job?.wayReport ||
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

const toBangkokDateTimeLocalStr = (dateObj) => {
  if (!dateObj || isNaN(dateObj.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(dateObj);
  const y = parts.find(p => p.type === 'year')?.value || '';
  const m = parts.find(p => p.type === 'month')?.value || '';
  const d = parts.find(p => p.type === 'day')?.value || '';
  const h = parts.find(p => p.type === 'hour')?.value || '00';
  const min = parts.find(p => p.type === 'minute')?.value || '00';
  return `${y}-${m}-${d}T${h}:${min}`;
};

// แปลงวันที่จากชีต HydrantFlushLogs (รองรับ Date string, พ.ศ. ภาษาไทย และ ISO) ให้เป็นรูปแบบ datetime-local
const parseSheetDateTimeToLocalInput = (rawVal) => {
  if (!rawVal) return '';
  const str = String(rawVal).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) {
    return str.slice(0, 16);
  }
  const thaiMonths = {
    'มกราคม': '01', 'กุมภาพันธ์': '02', 'มีนาคม': '03', 'เมษายน': '04',
    'พฤษภาคม': '05', 'มิถุนายน': '06', 'กรกฎาคม': '07', 'สิงหาคม': '08',
    'กันยายน': '09', 'ตุลาคม': '10', 'พฤศจิกายน': '11', 'ธันวาคม': '12'
  };
  const thaiMatch = str.match(/(\d{1,2})\s+([^\s]+)\s+(\d{4})(?:.*?(\d{1,2})[:.](\d{2}))?/);
  if (thaiMatch && thaiMonths[thaiMatch[2]]) {
    const day = thaiMatch[1].padStart(2, '0');
    const month = thaiMonths[thaiMatch[2]];
    let year = parseInt(thaiMatch[3], 10);
    if (year > 2400) year -= 543;
    const hh = (thaiMatch[4] || '00').padStart(2, '0');
    const mm = (thaiMatch[5] || '00').padStart(2, '0');
    return `${year}-${month}-${day}T${hh}:${mm}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return toBangkokDateTimeLocalStr(d);
  }
  return '';
};

// แปลงลิงก์ Google Drive ให้แสดงผลในแท็ก <img> ได้ง่ายขึ้น
const convertDriveUrlToDisplayable = (rawUrl) => {
  const url = String(rawUrl || '').trim();
  if (!url || url === '-') return '';
  if (url.startsWith('data:image/') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }
  const fileMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w1000`;
  }
  const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1] && url.includes('drive.google.com')) {
    return `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w1000`;
  }
  return url;
};

const normalizePhotoObj = (val) => {
  if (!val) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '-') return null;
    const displayUrl = convertDriveUrlToDisplayable(trimmed);
    return {
      name: 'รูปภาพในฐานข้อมูล',
      dataUrl: displayUrl,
      originalUrl: trimmed,
      isExisting: true
    };
  }
  if (typeof val === 'object') {
    const rawSrc =
      val.dataUrl ||
      val.url ||
      val.photoUrl ||
      val.driveUrl ||
      val.thumbnailLink ||
      val.link ||
      val.src ||
      val.originalUrl ||
      '';
    const trimmed = String(rawSrc).trim();
    if (!trimmed || trimmed === '-') return null;
    const displayUrl = convertDriveUrlToDisplayable(trimmed);
    return {
      ...val,
      name: val.name || 'รูปภาพในฐานข้อมูล',
      dataUrl: displayUrl,
      originalUrl: val.originalUrl || trimmed,
      isExisting: val.isExisting !== false
    };
  }
  return null;
};

const findHydrantFlushLog = (logsMap, hydrant) => {
  if (!logsMap || !hydrant) return null;
  const candidates = [
    hydrant.id,
    hydrant.hydrantId,
    hydrant.hydrantCode,
    String(hydrant.hydrantCode || '').trim().toUpperCase(),
    String(hydrant.title || '').trim().toUpperCase()
  ].filter(Boolean);

  for (const key of candidates) {
    if (logsMap[key]) return logsMap[key];
  }

  const targetCode = String(hydrant.hydrantCode || hydrant.title || '').trim().toUpperCase();
  if (!targetCode) return null;

  return (
    Object.values(logsMap).find(
      (item) => String(item?.hydrantCode || item?.hydrantId || '').trim().toUpperCase() === targetCode
    ) || null
  );
};

// 🖼️ ย่อขนาดรูปภาพฝั่ง Client ก่อนแปลงเป็น Base64 เพื่อให้ส่งไป Google Apps Script ได้ไวและเสถียร
const compressImageFileToDataUrl = (file, maxWidth = 1280, quality = 0.75) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(originalDataUrl);
      img.onload = () => {
        let targetWidth = img.width;
        let targetHeight = img.height;
        if (targetWidth > maxWidth) {
          targetHeight = Math.round((targetHeight * maxWidth) / targetWidth);
          targetWidth = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(originalDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });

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

// 📥 ดึงข้อมูลบันทึกการระบายตะกอนจากชีต HydrantFlushLogs (พร้อมรูปภาพทั้ง 3 ช่วง)
const fetchHydrantFlushLogsFromSheet = async () => {
  try {
    const appRes = await fetch(`${WEB_APP_URL}?action=hydrantFlushLogs`, { cache: 'no-store' });
    if (appRes.ok) {
      const appData = await appRes.json();
      const rawList = Array.isArray(appData)
        ? appData
        : Array.isArray(appData?.data)
        ? appData.data
        : Array.isArray(appData?.logs)
        ? appData.logs
        : [];
      if (rawList.length > 0) {
        const map = {};
        rawList.forEach((item) => {
          const code = String(item.HydrantCode || item.hydrantCode || '').trim();
          const id = String(item.HydrantID || item.hydrantId || code).trim();
          if (!code && !id) return;
          const record = {
            flushId: item.FlushID || item.flushId || '',
            hydrantId: id,
            hydrantCode: code,
            dmaZone: item.DmaZone || item.dmaZone || '',
            lat: parseFloat(item.Latitude || item.lat) || 0,
            lng: parseFloat(item.Longitude || item.lng) || 0,
            coordinates: item.Coordinates || item.coordinates || '',
            pressure: String(item.PressureBar ?? item.pressure ?? '1.00'),
            orificeDiameterMm: String(item.OrificeDiameterMm ?? item.orificeDiameterMm ?? '100'),
            dischargeCoeff: parseFloat(item.DischargeCoeff ?? item.dischargeCoeff ?? 0.62) || 0.62,
            flushStartTime: parseSheetDateTimeToLocalInput(item.FlushStartTime || item.flushStartTime),
            flushEndTime: parseSheetDateTimeToLocalInput(item.FlushEndTime || item.flushEndTime),
            durationMinutes: parseFloat(item.DurationMinutes ?? item.durationMinutes ?? 0) || 0,
            flowRateM3PerHr: parseFloat(item.FlowRateM3PerHr ?? item.flowRateM3PerHr ?? 0) || 0,
            flushVolume: String(item.FlushVolume ?? item.flushVolume ?? ''),
            photos: {
              before: normalizePhotoObj(item.PhotoBefore || item.photoBefore || item.BeforePhoto || item.ImageBefore || item.BeforeUrl || item.photos?.before),
              during: normalizePhotoObj(item.PhotoDuring || item.photoDuring || item.DuringPhoto || item.ImageDuring || item.DuringUrl || item.photos?.during),
              after: normalizePhotoObj(item.PhotoAfter || item.photoAfter || item.AfterPhoto || item.ImageAfter || item.AfterUrl || item.photos?.after)
            }
          };
          if (id) map[id] = record;
          if (code) map[code.toUpperCase()] = record;
        });
        return map;
      }
    }
  } catch (err) {
    console.warn("Fallback to gviz for HydrantFlushLogs:", err);
  }

  const gvizUrl = `https://docs.google.com/spreadsheets/d/${FLUSH_LOGS_SHEET_ID}/gviz/tq?tqx=out:json&gid=${FLUSH_LOGS_SHEET_GID}`;
  const response = await fetch(gvizUrl, { cache: 'no-store' });
  if (!response.ok) return {};

  const rawText = await response.text();
  const jsonMatch = rawText.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/);
  if (!jsonMatch || !jsonMatch[1]) return {};

  const parsed = JSON.parse(jsonMatch[1]);
  const cols = parsed?.table?.cols || [];
  const rows = parsed?.table?.rows || [];

  const colIndexMap = {};
  cols.forEach((col, idx) => {
    const key = String(col?.label || col?.id || '').trim().toLowerCase();
    if (key) colIndexMap[key] = idx;
  });

  const getCell = (cells, keys, fallbackIdx = -1) => {
    for (const k of keys) {
      const idx = colIndexMap[k];
      if (idx !== undefined && cells[idx]) {
        return cells[idx].f ?? cells[idx].v ?? '';
      }
    }
    if (fallbackIdx >= 0 && cells[fallbackIdx]) {
      return cells[fallbackIdx].f ?? cells[fallbackIdx].v ?? '';
    }
    return '';
  };

  const map = {};
  rows.forEach((r) => {
    const cells = r?.c || [];
    const flushId = String(getCell(cells, ['flushid'], 0)).trim();
    const hydrantId = String(getCell(cells, ['hydrantid'], 1)).trim();
    const hydrantCode = String(getCell(cells, ['hydrantcode'], 2)).trim();
    if (!hydrantCode || hydrantCode.toLowerCase() === 'hydrantcode') return;

    const record = {
      flushId,
      hydrantId: hydrantId || hydrantCode,
      hydrantCode,
      dmaZone: String(getCell(cells, ['dmazone'], 3)).trim(),
      lat: parseFloat(getCell(cells, ['latitude'], 4)) || 0,
      lng: parseFloat(getCell(cells, ['longitude'], 5)) || 0,
      coordinates: String(getCell(cells, ['coordinates'], 6)).trim(),
      pressure: String(getCell(cells, ['pressurebar', 'pressure'], 7) || '1.00').trim(),
      orificeDiameterMm: String(getCell(cells, ['orificediametermm', 'orificediameter'], 8) || '100').trim(),
      dischargeCoeff: parseFloat(getCell(cells, ['dischargecoeff'], 9)) || 0.62,
      flushStartTime: parseSheetDateTimeToLocalInput(getCell(cells, ['flushstarttime'], 10)),
      flushEndTime: parseSheetDateTimeToLocalInput(getCell(cells, ['flushendtime'], 11)),
      durationMinutes: parseFloat(getCell(cells, ['durationminutes', 'duration'], 12)) || 0,
      flowRateM3PerHr: parseFloat(getCell(cells, ['flowratem3perhr'], 13)) || 0,
      flushVolume: String(getCell(cells, ['flushvolume', 'volumem3'], 14)).trim(),
      photos: {
        before: normalizePhotoObj(getCell(cells, ['photobefore', 'beforephoto', 'imgbefore', 'imagebefore', 'beforeurl'], 15)),
        during: normalizePhotoObj(getCell(cells, ['photoduring', 'duringphoto', 'imgduring', 'imageduring', 'duringurl'], 16)),
        after: normalizePhotoObj(getCell(cells, ['photoafter', 'afterphoto', 'imgafter', 'imageafter', 'afterurl'], 17))
      }
    };
    map[record.hydrantId] = record;
    map[hydrantCode.toUpperCase()] = record;
  });

  return map;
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

// 🚿 คำนวณปริมาณน้ำระบายตะกอนตามหลักชลศาสตร์ (Orifice Discharge: Q = Cd * A * sqrt(2 * dP / rho), V = Q * t)
const calculateFlushVolumeM3 = ({ startTimeStr, endTimeStr, pressureBar, orificeDiameterMm = 100, dischargeCoeff = 0.62 }) => {
  const startMs = new Date(startTimeStr).getTime();
  const endMs = new Date(endTimeStr).getTime();
  const pressure = parseFloat(pressureBar);
  const diaMm = parseFloat(orificeDiameterMm);
  const cd = parseFloat(dischargeCoeff);

  if (
    isNaN(startMs) ||
    isNaN(endMs) ||
    endMs <= startMs ||
    isNaN(pressure) ||
    pressure <= 0 ||
    isNaN(diaMm) ||
    diaMm <= 0 ||
    isNaN(cd) ||
    cd <= 0
  ) {
    return {
      durationSeconds: 0,
      durationMinutes: 0,
      flowRateM3PerSec: 0,
      flowRateM3PerHr: 0,
      volumeM3: 0,
      isValid: false
    };
  }

  const durationSeconds = (endMs - startMs) / 1000;
  const durationMinutes = durationSeconds / 60;
  const radiusM = (diaMm / 1000) / 2;
  const areaM2 = Math.PI * radiusM * radiusM;
  const deltaPPa = pressure * 100000;
  const waterDensityKgPerM3 = 1000;
  const velocityMPerSec = Math.sqrt((2 * deltaPPa) / waterDensityKgPerM3);
  const flowRateM3PerSec = cd * areaM2 * velocityMPerSec;
  const volumeM3 = flowRateM3PerSec * durationSeconds;

  return {
    durationSeconds,
    durationMinutes,
    flowRateM3PerSec,
    flowRateM3PerHr: flowRateM3PerSec * 3600,
    volumeM3,
    isValid: true
  };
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
      const hydrantCode = attrs.code || attrs.CODE || attrs.id || attrs.ID || attrs.hydrant_id || attrs.HYDRANT_ID || attrs.name || attrs.NAME || `FH-${String(rowIdx + 1).padStart(3, '0')}`;
      const title = attrs.name || attrs.NAME || attrs.label || attrs.LABEL || hydrantCode;

      coordsList.forEach(([lat, lng], ptIdx) => {
        if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
          hydrants.push({ id: `hydrant-${rowIdx}-${ptIdx}`, hydrantCode, title, lat, lng, attrs });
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
      const title = attrs.name || attrs.NAME || attrs.label || attrs.LABEL || (sizeIdVal ? `แนวท่อ sizeId: ${sizeIdVal}` : sizeVal ? `แนวท่อขนาด ${sizeVal}` : `แนวท่อ #${rowIdx + 1}`);
      const style = getPipeStyleBySizeId(sizeIdVal, sizeVal);

      lines.forEach((positions, lineIdx) => {
        if (Array.isArray(positions) && positions.length >= 2) {
          pipes.push({ id: `pipe-${rowIdx}-${lineIdx}`, title, sizeIdVal, sizeVal, style, positions, attrs });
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
      const title = attrs.name || attrs.NAME || attrs.label || attrs.LABEL || attrs.code || attrs.CODE || attrs.id || attrs.ID || `ประตูน้ำ #${rowIdx + 1}`;

      coordsList.forEach(([lat, lng], ptIdx) => {
        if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
          valves.push({ id: `valve-${rowIdx}-${ptIdx}`, title, lat, lng, attrs });
        }
      });
    });
    return valves;
  });

// 🔥 Component ย่อยสำหรับ Popup จุดดับเพลิง และ Modal แก้ไขข้อมูลระบายตะกอน
function FireHydrantPopupContent({ hydrant, savedLog, onSaveFlushLog, onClose }) {
  const defaultPressure = useMemo(() => {
    const attrPressure = parseFloat(hydrant?.attrs?.pressure ?? hydrant?.attrs?.PRESSURE ?? '');
    return !isNaN(attrPressure) && attrPressure > 0 ? String(attrPressure) : '1.00';
  }, [hydrant]);

  const defaultStartTime = useMemo(() => toBangkokDateTimeLocalStr(new Date()), []);
  const defaultEndTime = useMemo(() => toBangkokDateTimeLocalStr(new Date(Date.now() + 10 * 60 * 1000)), []);

  const coordText = `${Number(hydrant.lat || 0).toFixed(6)}, ${Number(hydrant.lng || 0).toFixed(6)}`;

  const [pressureInput, setPressureInput] = useState(savedLog?.pressure ?? defaultPressure);
  const [orificeDiaMm, setOrificeDiaMm] = useState(savedLog?.orificeDiameterMm ?? '100');
  const [flushStartTimeInput, setFlushStartTimeInput] = useState(savedLog?.flushStartTime ?? savedLog?.flushTime ?? defaultStartTime);
  const [flushEndTimeInput, setFlushEndTimeInput] = useState(savedLog?.flushEndTime ?? defaultEndTime);
  const [photos, setPhotos] = useState({
    before: normalizePhotoObj(savedLog?.photos?.before),
    during: normalizePhotoObj(savedLog?.photos?.during),
    after: normalizePhotoObj(savedLog?.photos?.after)
  });
  const [deletedPhotos, setDeletedPhotos] = useState({
    before: null,
    during: null,
    after: null
  });
  const [savedNotice, setSavedNotice] = useState('');
  const [isSavingFlush, setIsSavingFlush] = useState(false);

  useEffect(() => {
    if (savedLog) {
      setPressureInput(savedLog.pressure ?? defaultPressure);
      setOrificeDiaMm(savedLog.orificeDiameterMm ?? '100');
      setFlushStartTimeInput(savedLog.flushStartTime || savedLog.flushTime || defaultStartTime);
      setFlushEndTimeInput(savedLog.flushEndTime || defaultEndTime);
      setPhotos({
        before: normalizePhotoObj(savedLog.photos?.before),
        during: normalizePhotoObj(savedLog.photos?.during),
        after: normalizePhotoObj(savedLog.photos?.after)
      });
    } else {
      setPressureInput(defaultPressure);
      setOrificeDiaMm('100');
      setFlushStartTimeInput(defaultStartTime);
      setFlushEndTimeInput(defaultEndTime);
      setPhotos({ before: null, during: null, after: null });
    }
    setDeletedPhotos({ before: null, during: null, after: null });
  }, [savedLog, defaultPressure, defaultStartTime, defaultEndTime]);

  const calcResult = useMemo(() => {
    return calculateFlushVolumeM3({
      startTimeStr: flushStartTimeInput,
      endTimeStr: flushEndTimeInput,
      pressureBar: pressureInput,
      orificeDiameterMm: orificeDiaMm,
      dischargeCoeff: 0.62
    });
  }, [flushStartTimeInput, flushEndTimeInput, pressureInput, orificeDiaMm]);

  const autoFlushVolumeText = calcResult.isValid ? calcResult.volumeM3.toFixed(3) : '0.000';

  const handlePhotoChange = async (stageKey, e) => {
    e.stopPropagation();
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file, 1280, 0.75);
      setPhotos((prev) => {
        const oldPhoto = prev[stageKey];
        if (oldPhoto?.isExisting && oldPhoto?.originalUrl) {
          setDeletedPhotos((delPrev) => ({
            ...delPrev,
            [stageKey]: oldPhoto.originalUrl
          }));
        }
        return {
          ...prev,
          [stageKey]: {
            name: file.name,
            dataUrl: compressedDataUrl,
            isExisting: false
          }
        };
      });
      setSavedNotice('');
    } catch (err) {
      console.error('Error reading/compressing flush photo:', err);
    }
  };

  const handleRemovePhoto = (stageKey, e) => {
    e.preventDefault();
    e.stopPropagation();
    setPhotos((prev) => {
      const oldPhoto = prev[stageKey];
      if (oldPhoto?.isExisting && oldPhoto?.originalUrl) {
        setDeletedPhotos((delPrev) => ({
          ...delPrev,
          [stageKey]: oldPhoto.originalUrl
        }));
      }
      return {
        ...prev,
        [stageKey]: null
      };
    });
    setSavedNotice('');
  };

  const handleSaveClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const record = {
      flushId: savedLog?.flushId || '',
      hydrantId: hydrant.id,
      hydrantCode: hydrant.hydrantCode,
      coordinates: coordText,
      lat: Number(hydrant.lat || 0),
      lng: Number(hydrant.lng || 0),
      pressure: pressureInput,
      orificeDiameterMm: orificeDiaMm,
      dischargeCoeff: 0.62,
      flushStartTime: flushStartTimeInput,
      flushTime: flushStartTimeInput,
      flushEndTime: flushEndTimeInput,
      durationMinutes: calcResult.isValid ? Number(calcResult.durationMinutes.toFixed(2)) : 0,
      flowRateM3PerHr: calcResult.isValid ? Number(calcResult.flowRateM3PerHr.toFixed(3)) : 0,
      flushVolume: autoFlushVolumeText,
      photos,
      deletedPhotos,
      updatedAt: new Date().toISOString()
    };

    if (typeof onSaveFlushLog === 'function') {
      setIsSavingFlush(true);
      try {
        await onSaveFlushLog(record);
        setDeletedPhotos({ before: null, during: null, after: null });
        setSavedNotice('บันทึกข้อมูลและรูปภาพลงฐานข้อมูล (HydrantFlushLogs) เรียบร้อยแล้ว');
      } finally {
        setIsSavingFlush(false);
      }
    } else {
      setSavedNotice('บันทึกข้อมูลและรูปภาพเรียบร้อยแล้ว');
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="p-1.5 space-y-2 text-xs font-sans text-slate-800 min-w-[265px] max-w-[360px] max-h-[520px] overflow-y-auto pr-1"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
        <span className="font-bold text-orange-700 text-xs">
          {savedLog ? 'แก้ไขข้อมูลระบายตะกอน' : 'ข้อมูลจุดดับเพลิง / ระบายตะกอน'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
            {savedLog?.flushId ? savedLog.flushId : 'จุดดับเพลิง'}
          </span>
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 1. รหัสดับเพลิง */}
      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">1. รหัสดับเพลิง</label>
        <input
          type="text"
          readOnly
          value={hydrant.hydrantCode}
          className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-slate-800"
        />
      </div>

      {/* 2. พิกัด */}
      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">2. พิกัด</label>
        <input
          type="text"
          readOnly
          value={coordText}
          className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono text-slate-700"
        />
      </div>

      {/* 3. แรงดัน และขนาดปากจ่าย */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="space-y-0.5">
          <label className="block text-[11px] font-bold text-slate-600">
            3. แรงดัน (บาร์)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="เช่น 1.20"
            value={pressureInput}
            onChange={(e) => { setPressureInput(e.target.value); setSavedNotice(''); }}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
          />
        </div>
        <div className="space-y-0.5">
          <label className="block text-[11px] font-bold text-slate-600">
            ปากจ่าย (มม.)
          </label>
          <input
            type="number"
            step="1"
            min="1"
            value={orificeDiaMm}
            onChange={(e) => { setOrificeDiaMm(e.target.value); setSavedNotice(''); }}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
          />
        </div>
      </div>

      {/* 4. เวลาเปิดระบายตะกอน */}
      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">4. เวลาเปิดระบายตะกอน</label>
        <input
          type="datetime-local"
          value={flushStartTimeInput}
          onChange={(e) => { setFlushStartTimeInput(e.target.value); setSavedNotice(''); }}
          className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
        />
      </div>

      {/* 5. วันเวลาปิดระบายตะกอน */}
      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">5. วันเวลาปิดระบายตะกอน</label>
        <input
          type="datetime-local"
          value={flushEndTimeInput}
          onChange={(e) => { setFlushEndTimeInput(e.target.value); setSavedNotice(''); }}
          className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
        />
      </div>

      {/* 6. ปริมาณน้ำที่ระบายตะกอน (คำนวณอัตโนมัติ) */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between text-[11px]">
          <label className="font-bold text-slate-600">6. ปริมาณน้ำระบายตะกอน (ลบ.ม.)</label>
          <span className="text-[10px] font-bold text-blue-600">
            {calcResult.isValid ? `${calcResult.durationMinutes.toFixed(1)} นาที` : 'ตรวจสอบเวลา'}
          </span>
        </div>
        <input
          type="text"
          readOnly
          value={autoFlushVolumeText}
          className="w-full bg-blue-50/80 border border-blue-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-blue-800"
        />
        {calcResult.isValid && (
          <p className="text-[10px] text-slate-500 leading-tight">
            อัตราไหล ~{calcResult.flowRateM3PerHr.toFixed(2)} ลบ.ม./ชม. (สูตร Q = Cd·A·√(2ΔP/ρ), Cd=0.62)
          </p>
        )}
      </div>

      {/* 7. รูปภาพ 3 ช่วง (ก่อน / ระหว่าง / หลังระบายตะกอน) */}
      <div className="space-y-1.5 pt-1 border-t border-slate-200">
        <label className="block text-[11px] font-bold text-slate-700">
          7. ภาพประกอบการระบายตะกอน (ช่วงละ 1 ภาพ)
        </label>
        {[
          { key: 'before', label: 'ก่อนระบายตะกอน' },
          { key: 'during', label: 'ระหว่างระบายตะกอน' },
          { key: 'after', label: 'หลังระบายตะกอน' }
        ].map((stage) => {
          const currentPhoto = photos[stage.key];
          return (
            <div key={stage.key} className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1 flex-wrap">
                  <Camera className="w-3 h-3 text-orange-600" />
                  {stage.label}
                  {currentPhoto?.isExisting && (
                    <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                      ในฐานข้อมูล
                    </span>
                  )}
                  {currentPhoto && currentPhoto.isExisting === false && (
                    <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">
                      รูปใหม่
                    </span>
                  )}
                </span>
                {currentPhoto && (
                  <button
                    type="button"
                    onClick={(e) => handleRemovePhoto(stage.key, e)}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> ลบ
                  </button>
                )}
              </div>

              <input
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoChange(stage.key, e)}
                onClick={(e) => e.stopPropagation()}
                className="block w-full text-[10px] text-slate-600 file:mr-2 file:py-0.5 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-bold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100 cursor-pointer"
              />

              {currentPhoto?.dataUrl ? (
                <a
                  href={currentPhoto.originalUrl || currentPhoto.dataUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="block group"
                  title="คลิกเพื่อเปิดดูรูปขนาดเต็ม"
                >
                  <img
                    src={currentPhoto.dataUrl}
                    alt={stage.label}
                    onError={(e) => {
                      if (currentPhoto.originalUrl && e.currentTarget.src !== currentPhoto.originalUrl) {
                        e.currentTarget.src = currentPhoto.originalUrl;
                      }
                    }}
                    className="w-full h-24 object-cover rounded border border-slate-200 group-hover:opacity-90 transition"
                  />
                </a>
              ) : (
                <p className="text-[10px] text-slate-400 italic">ยังไม่มีรูปภาพช่วงนี้</p>
              )}
              {deletedPhotos[stage.key] && !currentPhoto && (
                <p className="text-[10px] text-rose-600 font-semibold">
                  ภาพเดิมจะถูกลบออกจากฐานข้อมูลเมื่อกดบันทึก
                </p>
              )}
              {deletedPhotos[stage.key] && currentPhoto && (
                <p className="text-[10px] text-amber-700 font-semibold">
                  ภาพเดิมจะถูกลบออกจากฐานข้อมูลและแทนที่ด้วยภาพใหม่เมื่อกดบันทึก
                </p>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleSaveClick}
        disabled={isSavingFlush}
        className="w-full bg-orange-600 hover:bg-orange-700 text-white py-1.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
      >
        <Save className="w-3.5 h-3.5" />
        {isSavingFlush ? 'กำลังบันทึก...' : savedLog ? 'บันทึกการแก้ไข' : 'บันทึก'}
      </button>

      {savedNotice && (
        <p className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 leading-snug">
          {savedNotice}
        </p>
      )}
    </div>
  );
}

// 🖱️ ดักจับคลิกบนแผนที่
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng);
    },
  });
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
  const [hydrantFlushLogs, setHydrantFlushLogs] = useState({});

  // 🔍 สถานะค้นหาจุดดับเพลิงจากรหัสดับเพลิงเพื่อแก้ไขข้อมูลระบายตะกอน
  const [hydrantSearchCode, setHydrantSearchCode] = useState('');
  const [hydrantSearchMessage, setHydrantSearchMessage] = useState('');
  const [editingHydrant, setEditingHydrant] = useState(null);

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
  const pendingWinSnapshotRef = useRef('');

  const [selectedWaysReport, setSelectedWaysReport] = useState('ALL');

  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [batchSelectedTeam, setBatchSelectedTeam] = useState('');
  const [customTeamAssignments, setCustomTeamAssignments] = useState({});
  const [actionDmaUpdatedKeys, setActionDmaUpdatedKeys] = useState({});
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');

  const [showPendingMarkers, setShowPendingMarkers] = useState(true);
  const [showCompletedMarkers, setShowCompletedMarkers] = useState(true);
  const [mapLayerMode, setMapLayerMode] = useState('streets');

  const todayStr = toBangkokDateStr(new Date());

  const fetchFlushLogsList = useCallback(async () => {
    try {
      const logsMap = await fetchHydrantFlushLogsFromSheet();
      if (logsMap && typeof logsMap === 'object') {
        setHydrantFlushLogs((prev) => ({
          ...prev,
          ...logsMap
        }));
      }
    } catch (err) {
      console.error('Error loading HydrantFlushLogs:', err);
    }
  }, []);

  const handleSaveHydrantFlushLog = useCallback(async (record) => {
    const matchedZone = dmaZones.find((z) =>
      isPointInPolygon({ lat: record.lat, lng: record.lng }, z.paths)
    );

    const enrichedRecord = {
      ...record,
      dmaZone: matchedZone?.name || record.dmaZone || 'นอกเขต DMA / ไม่ระบุ'
    };

    setHydrantFlushLogs((prev) => {
      const next = { ...prev, [record.hydrantId]: enrichedRecord };
      if (record.hydrantCode) {
        next[record.hydrantCode.toUpperCase()] = enrichedRecord;
      }
      return next;
    });

    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'saveHydrantFlush',
          deleteOldPhotos: true,
          deletedPhotos: record.deletedPhotos || {},
          payload: enrichedRecord,
          ...enrichedRecord
        })
      });
    } catch (err) {
      console.error('Error syncing hydrant flush log to Google Sheet:', err);
    }
  }, [dmaZones]);

  const handleSearchHydrantByCode = async () => {
    const q = hydrantSearchCode.trim().toUpperCase();
    if (!q) {
      setHydrantSearchMessage('กรุณากรอกรหัสดับเพลิง เช่น FH-009');
      return;
    }
    setHydrantSearchMessage('');

    let matchedLog =
      hydrantFlushLogs[q] ||
      Object.values(hydrantFlushLogs).find(
        (l) => String(l?.hydrantCode || '').trim().toUpperCase() === q
      );

    if (!matchedLog) {
      try {
        const freshLogs = await fetchHydrantFlushLogsFromSheet();
        setHydrantFlushLogs((prev) => ({ ...prev, ...freshLogs }));
        matchedLog =
          freshLogs[q] ||
          Object.values(freshLogs).find(
            (l) => String(l?.hydrantCode || '').trim().toUpperCase() === q
          );
      } catch (err) {
        console.error('Error refreshing flush logs during search:', err);
      }
    }

    let matchedHydrant = fireHydrants.find(
      (h) => String(h.hydrantCode || '').trim().toUpperCase() === q
    );

    if (!matchedHydrant && !hasLoadedHydrantsRef.current) {
      try {
        const loaded = await loadFireHydrantsFromGpkg(FIREHYDRANT_GPKG_URL);
        setFireHydrants(loaded);
        hasLoadedHydrantsRef.current = true;
        matchedHydrant = loaded.find(
          (h) => String(h.hydrantCode || '').trim().toUpperCase() === q
        );
      } catch (err) {
        console.error('Error loading hydrants during search:', err);
      }
    }

    if (matchedHydrant || matchedLog) {
      const targetHydrant = matchedHydrant || {
        id: matchedLog.hydrantId,
        hydrantCode: matchedLog.hydrantCode || q,
        title: matchedLog.hydrantCode || q,
        lat: matchedLog.lat || 0,
        lng: matchedLog.lng || 0,
        attrs: {}
      };
      setEditingHydrant(targetHydrant);
      setHydrantSearchMessage(
        matchedLog
          ? `พบข้อมูลเดิมในตาราง HydrantFlushLogs (${matchedLog.flushId || targetHydrant.hydrantCode})`
          : `พบจุดดับเพลิง ${targetHydrant.hydrantCode} (ยังไม่มีประวัติบันทึกเดิม)`
      );
    } else {
      setEditingHydrant(null);
      setHydrantSearchMessage(`ไม่พบรหัสดับเพลิง "${q}" ในแผนที่หรือตาราง HydrantFlushLogs`);
    }
  };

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
    const targetJobs = displayedPendingJobsInDma.filter((j, idx) =>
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
  }, [batchSelectedTeam, selectedDmaZone, selectedRowKeys, displayedPendingJobsInDma]);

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
          next[z.id] = prev[z.id] !== undefined ? prev[z.id] : true;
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
    fetchFlushLogsList();
  }, [fetchFlushLogsList]);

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

  const isZoneFloatingVisible = (zoneId) => visibleFloatingZones[zoneId] !== false;

  const toggleZoneFloating = (zoneId) => {
    setVisibleFloatingZones((prev) => ({
      ...prev,
      [zoneId]: !(prev[zoneId] !== false)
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
              const wayText = getWaysReportValue(job) || '-';
              const jobIdText = job.JobID || job.receivedNo || job.id || '-';
              const timeText = formatThaiDateTime(job.Timestamp || job.timestamp);
              const locText = job.Location || '-';
              const descText = job.IssueType || job.Description || '-';

              return `
                <tr data-row-key="${escapeHtml(rowKey)}">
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
      `<option value="ALL" ${waysFilter === 'ALL' ? 'selected' : ''}>ทั้งหมด (${basePendingJobsInSelectedDma.length})</option>`,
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
            <p>แสดง ${rows.length} รายการ • เลือกไว้ ${selectedKeys.length} รายการ • เลือกทีมซ่อมแล้วกดปุ่ม "บันทึกข้อมูล" เพื่ออัปเดต ActionDma = "${escapeHtml(zone.name)}"</p>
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
            const chosenDmaLabel = ${JSON.stringify(zone.name)};

            const getCheckedKeys = () =>
              Array.from(document.querySelectorAll('.row-check:checked')).map((el) => el.value);

            const syncSelectAllState = () => {
              const allChecks = Array.from(document.querySelectorAll('.row-check'));
              if (checkAllEl) {
                checkAllEl.checked = allChecks.length > 0 && allChecks.every((c) => c.checked);
              }
              if (window.opener && typeof window.opener.__onDmaPendingSelectionChange === 'function') {
                window.opener.__onDmaPendingSelectionChange(getCheckedKeys());
              }
            };

            syncSelectAllState();

            if (checkAllEl) {
              checkAllEl.addEventListener('change', function() {
                document.querySelectorAll('.row-check').forEach((c) => {
                  c.checked = checkAllEl.checked;
                });
                syncSelectAllState();
              });
            }

            document.querySelectorAll('.row-check').forEach((c) => {
              c.addEventListener('change', syncSelectAllState);
            });

            if (waysEl) {
              waysEl.addEventListener('change', function() {
                if (window.opener && typeof window.opener.__onDmaPendingWaysFilterChange === 'function') {
                  window.opener.__onDmaPendingWaysFilterChange(waysEl.value);
                }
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
  }, [basePendingJobsInSelectedDma.length, getEffectiveActionDma, getEffectiveTechnician]);

  const handleOpenPendingNewWindow = () => {
    if (!selectedDmaZone) return;
    const initialKeys = displayedPendingJobsInDma.map((j, idx) => getJobUniqueKey(j, idx));
    const defaultTeam = batchSelectedTeam || teamNamesFromTable[0] || '';
    setSelectedRowKeys(initialKeys);
    setBatchSelectedTeam(defaultTeam);
    setSaveSuccessMessage('');

    const newWin = window.open('', '_blank', 'width=1280,height=820,resizable=yes,scrollbars=yes');
    if (newWin) {
      externalPendingWinRef.current = newWin;
      pendingWinSnapshotRef.current = JSON.stringify({
        zoneId: selectedDmaZone.id,
        ways: selectedWaysReport,
        count: displayedPendingJobsInDma.length,
        waysChoices: waysReportChoices,
        teams: teamNamesFromTable
      });
      setIsPendingWindowOpen(false);
      renderPendingJobsInNewWindow(
        newWin,
        selectedDmaZone,
        displayedPendingJobsInDma,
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

  // อัปเดตหน้าต่างใหม่เฉพาะเมื่อโซน/ตัวกรอง/รายการงาน/รายชื่อทีมเปลี่ยน เพื่อไม่ให้ document.write ทับขณะกำลังเลือกทีมซ่อม
  useEffect(() => {
    const win = externalPendingWinRef.current;
    if (!win || win.closed || !selectedDmaZone) return;

    const snapshot = JSON.stringify({
      zoneId: selectedDmaZone.id,
      ways: selectedWaysReport,
      count: displayedPendingJobsInDma.length,
      waysChoices: waysReportChoices,
      teams: teamNamesFromTable
    });

    if (snapshot !== pendingWinSnapshotRef.current) {
      pendingWinSnapshotRef.current = snapshot;
      renderPendingJobsInNewWindow(
        win,
        selectedDmaZone,
        displayedPendingJobsInDma,
        selectedWaysReport,
        waysReportChoices,
        teamNamesFromTable,
        selectedRowKeys,
        batchSelectedTeam
      );
    }
  }, [
    selectedWaysReport,
    displayedPendingJobsInDma,
    waysReportChoices,
    teamNamesFromTable,
    selectedDmaZone,
    selectedRowKeys,
    batchSelectedTeam,
    renderPendingJobsInNewWindow
  ]);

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
              fetchFlushLogsList();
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
                  <th className="p-3 font-bold">ทีมซ่อมปัจจุบัน / เลือกทีมซ่อมใหม่</th>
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
                      <td className="p-3">
                        <select
                          value={currentTech === '-' ? '' : currentTech}
                          onChange={(e) => {
                            const nextTeam = e.target.value;
                            setCustomTeamAssignments((prev) => ({ ...prev, [rowKey]: nextTeam }));
                            setSelectedRowKeys((prev) => (prev.includes(rowKey) ? prev : [...prev, rowKey]));
                            setBatchSelectedTeam(nextTeam);
                            setSaveSuccessMessage('');
                          }}
                          className="bg-white border border-indigo-200 rounded-lg px-2 py-1 text-xs font-bold text-indigo-900 cursor-pointer max-w-[260px]"
                        >
                          <option value="">-- เลือกทีมซ่อม --</option>
                          {currentTech && currentTech !== '-' && !teamNamesFromTable.includes(currentTech) && (
                            <option value={currentTech}>{currentTech}</option>
                          )}
                          {teamNamesFromTable.map((teamName) => (
                            <option key={teamName} value={teamName}>{teamName}</option>
                          ))}
                        </select>
                      </td>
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

      {/* 🗺️ แผนที่ Leaflet พร้อมแถบสลับโหมดแผนที่/สัญลักษณ์จุดซ่อมด้านบน และเมนูควบคุมป๊อบอัพลอยด้านขวา */}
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
              title="คลิกเพื่อแสดงหรือซ่อนจุดซ่อมที่รอดำเนินการ (สีแดง)"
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
              title="คลิกเพื่อแสดงหรือซ่อนจุดซ่อมที่ดำเนินการแล้ว (สีเขียว)"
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
              title="คลิกเพื่อโหลดและแสดงหรือซ่อนเลเยอร์เส้นแนวท่อ"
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
              title="คลิกเพื่อโหลดและแสดงหรือซ่อนเลเยอร์ตำแหน่งประตูน้ำ"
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
              title="คลิกเพื่อโหลดและแสดงหรือซ่อนเลเยอร์จุดดับเพลิง"
            >
              <Flame className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <span>จุดดับเพลิง{loadingHydrants ? ' (กำลังโหลด...)' : hasLoadedHydrantsRef.current ? ` (${fireHydrants.length})` : ''}</span>
              {showFireHydrants ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 🔍 ช่องค้นหาจุดดับเพลิงจากรหัสดับเพลิง — แสดงเฉพาะตอนที่เลือกแสดงข้อมูลดับเพลิง */}
        {showFireHydrants && (
          <div className="bg-orange-50/70 border border-orange-200/80 px-3 py-2 rounded-2xl flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[260px]">
              <Flame className="w-4 h-4 text-orange-600 shrink-0" />
              <span className="text-xs font-bold text-orange-800">ค้นหาจุดดับเพลิง (แก้ไขระบายตะกอน):</span>
              <input
                type="text"
                value={hydrantSearchCode}
                onChange={(e) => setHydrantSearchCode(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSearchHydrantByCode(); }}
                placeholder="กรอกรหัสดับเพลิง เช่น FH-009"
                className="bg-white border border-orange-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-800 w-52 outline-none focus:ring-2 focus:ring-orange-400/40"
              />
              <button
                type="button"
                onClick={handleSearchHydrantByCode}
                className="bg-orange-600 hover:bg-orange-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition"
              >
                <Search className="w-3.5 h-3.5" />
                ค้นหา / แก้ไข
              </button>
              {hydrantSearchCode && (
                <button
                  type="button"
                  onClick={() => { setHydrantSearchCode(''); setHydrantSearchMessage(''); setEditingHydrant(null); }}
                  className="text-xs text-slate-500 hover:text-slate-700 font-bold px-2 py-1 cursor-pointer"
                >
                  ล้าง
                </button>
              )}
            </div>
            {hydrantSearchMessage && (
              <span className="text-[11px] font-bold text-orange-800 bg-white border border-orange-200 px-2.5 py-1 rounded-xl">
                {hydrantSearchMessage}
              </span>
            )}
          </div>
        )}

        {/* คำอธิบายสีขนาดเส้นท่อเมื่อเปิดแสดงเลเยอร์เส้นแนวท่อ */}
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
            <MapContainer
              center={defaultCenter}
              zoom={10}
              style={{ width: '100%', height: '100%' }}
            >
              <TileLayer
                attribution={currentTile.attribution}
                url={currentTile.url}
              />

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
                      <Tooltip
                        permanent
                        direction="center"
                        className="dma-floating-pressure-tooltip"
                      >
                        <div className="px-2.5 py-1 rounded-xl bg-white/95 border border-slate-200 shadow-md text-slate-800 font-sans leading-tight text-center pointer-events-none">
                          <div className="text-[11px] font-bold" style={{ color: zone.color }}>
                            {zone.name}
                          </div>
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

              {showPipes && pipes.map((pipe) => (
                <Polyline
                  key={pipe.id}
                  positions={pipe.positions}
                  pathOptions={pipe.style}
                >
                  <Popup>
                    <div className="p-1 space-y-1 text-xs font-sans text-slate-800 min-w-[190px]">
                      <div className="flex items-center justify-between gap-2 border-b pb-1">
                        <span className="font-bold text-sky-700">{pipe.title}</span>
                        <span className="bg-sky-100 text-sky-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          เส้นแนวท่อ
                        </span>
                      </div>
                      {Object.entries(pipe.attrs || {}).slice(0, 6).map(([k, v]) => (
                        <p key={k} className="text-[11px] text-slate-600">
                          <strong>{k}:</strong> {v}
                        </p>
                      ))}
                    </div>
                  </Popup>
                </Polyline>
              ))}

              {showCompletedMarkers && filteredCompletedJobs.map((job, idx) => {
                const lat = parseFloat(job.Latitude || job.latitude);
                const lng = parseFloat(job.Longitude || job.longitude);
                const technicianName = getEffectiveTechnician(job, idx);
                return (
                  <Marker key={`done-${getJobUniqueKey(job, idx)}`} position={[lat, lng]} icon={smallGreenDotIcon}>
                    <Popup>
                      <div className="p-1 space-y-1 text-xs font-sans text-slate-800">
                        <div className="flex items-center justify-between gap-2 border-b pb-1">
                          <span className="font-mono font-bold text-blue-600">
                            {job.JobID || job.receivedNo || '-'}
                          </span>
                          <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            ดำเนินการแล้ว
                          </span>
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
                        <p className="text-[11px] text-slate-700"><strong>ทีมซ่อม:</strong> {technicianName}</p>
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
                          <span className="font-mono font-bold text-blue-600">
                            {job.JobID || job.receivedNo || '-'}
                          </span>
                          <span className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            รอดำเนินการ
                          </span>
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

              {showValves && valves.map((valve) => (
                <Marker
                  key={valve.id}
                  position={[valve.lat, valve.lng]}
                  icon={valveIcon}
                >
                  <Popup>
                    <div className="p-1 space-y-1 text-xs font-sans text-slate-800 min-w-[180px]">
                      <div className="flex items-center justify-between gap-2 border-b pb-1">
                        <span className="font-bold text-sky-800">{valve.title}</span>
                        <span className="bg-cyan-100 text-cyan-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          ประตูน้ำ
                        </span>
                      </div>
                      {Object.entries(valve.attrs || {}).slice(0, 6).map(([k, v]) => (
                        <p key={k} className="text-[11px] text-slate-600">
                          <strong>{k}:</strong> {v}
                        </p>
                      ))}
                      <p className="text-[10px] text-slate-400 font-mono">
                        {valve.lat.toFixed(6)}, {valve.lng.toFixed(6)}
                      </p>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {showFireHydrants && fireHydrants.map((hydrant) => (
                <Marker
                  key={hydrant.id}
                  position={[hydrant.lat, hydrant.lng]}
                  icon={fireHydrantIcon}
                >
                  <Popup>
                    <FireHydrantPopupContent
                      hydrant={hydrant}
                      savedLog={findHydrantFlushLog(hydrantFlushLogs, hydrant)}
                      onSaveFlushLog={handleSaveHydrantFlushLog}
                    />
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
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: zone.color }}
                          />
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {zone.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 pl-4 mt-0.5">
                          แรงดัน: <span className="font-bold text-slate-700">{Number(currentPressure).toFixed(2)} บาร์</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleZoneFloating(zone.id);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                          isShown
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isShown ? (
                          <>
                            <Eye className="w-3 h-3" /> แสดง
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" /> ปิด
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* 🪟 Modal แก้ไขข้อมูลการระบายตะกอนเมื่อค้นหาด้วยรหัสดับเพลิง */}
      {editingHydrant && (
        <div
          className="fixed inset-0 z-[2000] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingHydrant(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <FireHydrantPopupContent
              hydrant={editingHydrant}
              savedLog={findHydrantFlushLog(hydrantFlushLogs, editingHydrant)}
              onSaveFlushLog={handleSaveHydrantFlushLog}
              onClose={() => setEditingHydrant(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
