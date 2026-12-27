import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, Marker, Popup, Tooltip, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import {
  MapPin,
  Layers,
  RefreshCw,
  Droplets,
  X,
  Gauge,
  Eye,
  EyeOff,
  Search,
  Save,
  Flame,
  GitBranch,
  Sliders,
  Camera,
  Navigation,
  LocateFixed,
  ExternalLink,
  Clock,
  Route
} from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App หลัก
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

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

// 🧭 ไอคอนตำแหน่งปัจจุบันของผู้ใช้งาน (จุดสีน้ำเงินกระพริบ)
const userLocationIcon = L.divIcon({
  className: 'user-live-location-icon',
  html: `
    <div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;width:22px;height:22px;border-radius:9999px;background:rgba(37,99,235,0.28);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <span style="position:relative;width:13px;height:13px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 1px 6px rgba(15,23,42,0.4);"></span>
    </div>
  `,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -10]
});

// 🧮 แปลงคำแนะนำจาก OSRM เป็นภาษาไทยแบบเข้าใจง่าย
const formatOsrmStepThai = (step, targetTypeLabel = 'จุดดับเพลิง') => {
  if (!step || !step.maneuver) return 'ขับตรงไปตามเส้นทาง';
  const type = step.maneuver.type || '';
  const modifier = step.maneuver.modifier || '';
  const roadName = step.name ? ` เข้าสู่ ${step.name}` : '';

  const modMap = {
    'left': 'ซ้าย',
    'slight left': 'เบี่ยงซ้ายเล็กน้อย',
    'sharp left': 'หักศอกซ้าย',
    'right': 'ขวา',
    'slight right': 'เบี่ยงขวาเล็กน้อย',
    'sharp right': 'หักศอกขวา',
    'uturn': 'กลับรถ',
    'straight': 'ตรงไป'
  };
  const dir = modMap[modifier] || '';

  if (type === 'depart') return `เริ่มต้นออกเดินทาง${dir ? ` ${dir}` : ''}${roadName}`;
  if (type === 'arrive') return `ถึงจุดหมาย (${targetTypeLabel})`;
  if (type === 'turn' || type === 'end of road') return `เลี้ยว${dir}${roadName}`;
  if (type === 'fork') return `ชิด${dir}${roadName}`;
  if (type === 'roundabout' || type === 'rotary') return `เข้าวงเวียนแล้วออก${roadName}`;
  if (type === 'continue') return `ตรงไป${roadName}`;
  return `${dir ? `ไปทาง${dir}` : 'ขับตรงไป'}${roadName}`;
};

const formatDistanceThai = (meters) => {
  if (meters === null || meters === undefined || isNaN(meters)) return '-';
  if (meters < 1000) return `${Math.round(meters)} ม.`;
  return `${(meters / 1000).toFixed(2)} กม.`;
};

const formatDurationThai = (seconds) => {
  if (seconds === null || seconds === undefined || isNaN(seconds)) return '-';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} นาที`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} ชม. ${remMins} นาที` : `${hrs} ชม.`;
};

// 🎮 คอมโพเนนต์ช่วยควบคุมมุมมองแผนที่ (เลื่อนไปหาตำแหน่งผู้ใช้ หรือซูมคลุมเส้นทางนำทาง)
function MapViewportController({ userLocation, routeCoords, flyToTrigger, isNavigating }) {
  const map = useMap();
  const hasAutoCenteredRef = useRef(false);

  // เลื่อนแผนที่ไปหาตำแหน่งผู้ใช้ครั้งแรกเมื่อโหลดหน้าเสร็จ
  useEffect(() => {
    if (userLocation && !hasAutoCenteredRef.current && !isNavigating) {
      hasAutoCenteredRef.current = true;
      map.flyTo([userLocation.lat, userLocation.lng], 15, { duration: 1.0 });
    }
  }, [userLocation, map, isNavigating]);

  // เมื่อกดปุ่ม "ไปที่ตำแหน่งฉัน"
  useEffect(() => {
    if (flyToTrigger > 0 && userLocation) {
      map.flyTo([userLocation.lat, userLocation.lng], 16, { duration: 0.8 });
    }
  }, [flyToTrigger, userLocation, map]);

  // เมื่อมีเส้นทางนำทางใหม่ ให้ซูมพอดีกับทั้งเส้นทาง
  useEffect(() => {
    if (isNavigating && Array.isArray(routeCoords) && routeCoords.length >= 2) {
      const bounds = L.latLngBounds(routeCoords);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 17 });
    }
  }, [routeCoords, isNavigating, map]);

  return null;
}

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

// แปลงลิงก์ Google Drive หรือ URL รูปภาพให้แสดงผลในแท็ก <img> ได้
const toDisplayableImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const url = rawUrl.trim();
  if (!url || url === '-') return '';
  if (url.startsWith('data:image/')) return url;

  const driveFileMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveFileMatch && driveFileMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1000`;
  }
  const driveOpenMatch = url.match(/drive\.google\.com\/open\?id=([^&]+)/);
  if (driveOpenMatch && driveOpenMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${driveOpenMatch[1]}&sz=w1000`;
  }
  return url;
};

const normalizePhotoObj = (val) => {
  if (!val) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '-') return null;
    return {
      name: 'รูปภาพเดิม',
      dataUrl: toDisplayableImageUrl(trimmed),
      originalUrl: trimmed,
      isExisting: true
    };
  }
  if (typeof val === 'object' && (val.dataUrl || val.originalUrl)) {
    const raw = val.dataUrl || val.originalUrl;
    return {
      ...val,
      dataUrl: toDisplayableImageUrl(raw),
      originalUrl: val.originalUrl || raw,
      isExisting: val.isExisting !== false
    };
  }
  return null;
};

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

// 📥 ดึงข้อมูลบันทึกการระบายตะกอนจากชีต HydrantFlushLogs (ตรวจสอบจากฟิลด์ HydrantCode)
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

// 🔥 Custom Marker จุดดับเพลิงขนาด 8x8 px
const fireHydrantIcon = L.icon({
  iconUrl: FIREHYDRANT_ICON_URL,
  iconSize: [8, 8],
  iconAnchor: [4, 4],
  popupAnchor: [0, -4],
  className: 'custom-fire-hydrant-img'
});

// 🚰 Custom Marker ตำแหน่งประตูน้ำขนาด 8x8 px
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

// 🔥 ส่วนที่ 1: ฟอร์มบันทึกจุดระบายตะกอนใหม่ (เพิ่มปุ่ม "นำทาง" ด้านบน)
function HydrantNewFlushForm({ hydrant, onSaveFlushLog, onNavigate }) {
  const defaultPressure = useMemo(() => {
    const attrPressure = parseFloat(hydrant?.attrs?.pressure ?? hydrant?.attrs?.PRESSURE ?? '');
    return !isNaN(attrPressure) && attrPressure > 0 ? String(attrPressure) : '1.00';
  }, [hydrant]);

  // กำหนดค่าเริ่มต้นวันเวลาเปิดและปิดระบายตะกอนให้เป็นวันเวลาเดียวกัน
  const defaultStartTime = useMemo(() => toBangkokDateTimeLocalStr(new Date()), []);
  const defaultEndTime = defaultStartTime;

  const coordText = `${Number(hydrant.lat || 0).toFixed(6)}, ${Number(hydrant.lng || 0).toFixed(6)}`;

  const [pressureInput, setPressureInput] = useState(defaultPressure);
  const [orificeDiaMm, setOrificeDiaMm] = useState('100');
  const [flushStartTimeInput, setFlushStartTimeInput] = useState(defaultStartTime);
  const [flushEndTimeInput, setFlushEndTimeInput] = useState(defaultEndTime);
  const [photos, setPhotos] = useState({ before: null, during: null, after: null });
  const [savedNotice, setSavedNotice] = useState('');
  const [isSavingFlush, setIsSavingFlush] = useState(false);

  const calcResult = useMemo(() => {
    return calculateFlushVolumeM3({
      startTimeStr: flushStartTimeInput,
      endTimeStr: flushEndTimeInput,
      pressureBar: pressureInput,
      orificeDiameterMm: orificeDiaMm,
      dischargeCoeff: 0.62
    });
  }, [flushStartTimeInput, flushEndTimeInput, pressureInput, orificeDiaMm]);

  const autoFlushVolumeText = calcResult.isValid ? calcResult.volumeM3.toFixed(3) : '0';

  const handlePhotoChange = async (stageKey, e) => {
    e.stopPropagation();
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file, 1280, 0.75);
      setPhotos((prev) => ({
        ...prev,
        [stageKey]: { name: file.name, dataUrl: compressedDataUrl, isExisting: false }
      }));
      setSavedNotice('');
    } catch (err) {
      console.error('Error reading/compressing flush photo:', err);
    }
  };

  const handleSaveClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const record = {
      flushId: '',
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
      deletedPhotos: {},
      updatedAt: new Date().toISOString()
    };

    if (typeof onSaveFlushLog === 'function') {
      setIsSavingFlush(true);
      try {
        await onSaveFlushLog(record);
        setSavedNotice('บันทึกข้อมูลระบายตะกอนใหม่ลงฐานข้อมูลเรียบร้อยแล้ว');
      } finally {
        setIsSavingFlush(false);
      }
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="p-1.5 space-y-2 text-xs font-sans text-slate-800 min-w-[260px] max-w-[330px] max-h-[460px] overflow-y-auto pr-1"
    >
      {/* 🧭 ปุ่มนำทางส่วนบนสุดของป๊อบอัพ */}
      {typeof onNavigate === 'function' && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(hydrant);
          }}
          className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" />
          นำทางไปยังจุดนี้
        </button>
      )}

      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
        <span className="font-bold text-orange-700 text-xs">บันทึกจุดระบายตะกอนใหม่</span>
        <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
          จุดดับเพลิง
        </span>
      </div>

      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">1. รหัสดับเพลิง (HydrantCode)</label>
        <input
          type="text"
          readOnly
          value={hydrant.hydrantCode}
          className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-slate-800"
        />
      </div>

      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">2. พิกัด</label>
        <input
          type="text"
          readOnly
          value={coordText}
          className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono text-slate-700"
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div className="space-y-0.5">
          <label className="block text-[11px] font-bold text-slate-600">3. แรงดัน (บาร์)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={pressureInput}
            onChange={(e) => { setPressureInput(e.target.value); setSavedNotice(''); }}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
          />
        </div>
        <div className="space-y-0.5">
          <label className="block text-[11px] font-bold text-slate-600">ปากจ่าย (มม.)</label>
          <input
            type="number"
            step="1"
            min="1"
            value={orificeDiaMm}
            onChange={(e) => { setOrificeDiaMm(e.target.value); setSavedNotice(''); }}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
          />
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">4. เวลาเปิดระบายตะกอน</label>
        <input
          type="datetime-local"
          value={flushStartTimeInput}
          onChange={(e) => { setFlushStartTimeInput(e.target.value); setSavedNotice(''); }}
          className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
        />
      </div>

      <div className="space-y-0.5">
        <label className="block text-[11px] font-bold text-slate-600">5. วันเวลาปิดระบายตะกอน</label>
        <input
          type="datetime-local"
          value={flushEndTimeInput}
          onChange={(e) => { setFlushEndTimeInput(e.target.value); setSavedNotice(''); }}
          className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
        />
      </div>

      <div className="space-y-0.5">
        <div className="flex items-center justify-between text-[11px]">
          <label className="font-bold text-slate-600">6. ปริมาณน้ำระบายตะกอน (ลบ.ม.)</label>
          <span className="text-[10px] font-bold text-blue-600">
            {calcResult.isValid ? `${calcResult.durationMinutes.toFixed(1)} นาที` : '0 นาที'}
          </span>
        </div>
        <input
          type="text"
          readOnly
          value={autoFlushVolumeText}
          className="w-full bg-blue-50/80 border border-blue-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-blue-800"
        />
      </div>

      <div className="space-y-1.5 pt-1 border-t border-slate-200">
        <label className="block text-[11px] font-bold text-slate-700">7. แนบรูปภาพ (ก่อน / ระหว่าง / หลังทำ)</label>
        {[
          { key: 'before', label: 'ก่อนระบายตะกอน' },
          { key: 'during', label: 'ระหว่างระบายตะกอน' },
          { key: 'after', label: 'หลังระบายตะกอน' }
        ].map((stage) => (
          <div key={stage.key} className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 space-y-1">
            <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
              <Camera className="w-3 h-3 text-orange-600" />
              {stage.label}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoChange(stage.key, e)}
              onClick={(e) => e.stopPropagation()}
              className="block w-full text-[10px] text-slate-600 file:mr-2 file:py-0.5 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-bold file:bg-orange-50 file:text-orange-700 cursor-pointer"
            />
            {photos[stage.key]?.dataUrl && (
              <img src={photos[stage.key].dataUrl} alt={stage.label} className="w-full h-16 object-cover rounded border border-slate-200" />
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleSaveClick}
        disabled={isSavingFlush}
        className="w-full bg-orange-600 hover:bg-orange-700 text-white py-1.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
      >
        <Save className="w-3.5 h-3.5" />
        {isSavingFlush ? 'กำลังบันทึก...' : 'บันทึก'}
      </button>

      {savedNotice && (
        <p className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
          {savedNotice}
        </p>
      )}
    </div>
  );
}

export default function HydrantFlushForm({ onClose }) {
  const [dmaZones, setDmaZones] = useState([]);
  const [loadingDma, setLoadingDma] = useState(false);
  const [dmaError, setDmaError] = useState('');

  const [fireHydrants, setFireHydrants] = useState([]);
  const [loadingHydrants, setLoadingHydrants] = useState(false);
  const [hydrantsError, setHydrantsError] = useState('');
  const [showFireHydrants, setShowFireHydrants] = useState(true);
  const hasLoadedHydrantsRef = useRef(false);
  const [hydrantFlushLogs, setHydrantFlushLogs] = useState({});

  const [hydrantSearchCode, setHydrantSearchCode] = useState('');
  const [hydrantSearchMessage, setHydrantSearchMessage] = useState('');
  const [newRecordModalHydrant, setNewRecordModalHydrant] = useState(null);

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
  const [selectedDmaZone, setSelectedDmaZone] = useState(null);
  const [mapLayerMode, setMapLayerMode] = useState('streets');

  // 📍 สถานะตำแหน่งปัจจุบันของผู้ใช้งาน (อัปเดตตลอดเวลาด้วย watchPosition)
  const [userLocation, setUserLocation] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('searching'); // 'searching' | 'active' | 'error'
  const [gpsError, setGpsError] = useState('');
  const [flyToUserTrigger, setFlyToUserTrigger] = useState(0);

  // 🧭 สถานะระบบนำทางแบบเรียลไทม์ (รองรับทั้งจุดดับเพลิงและประตูน้ำ)
  const [navTarget, setNavTarget] = useState(null); // { code, typeLabel, lat, lng }
  const [navRoute, setNavRoute] = useState(null); // { coords, distance, duration, steps }
  const [navLoading, setNavLoading] = useState(false);
  const [navError, setNavError] = useState('');

  // 📡 เริ่มติดตามตำแหน่ง GPS ปัจจุบันตลอดเวลาเมื่อโหลดหน้า HydrantFlushForm
  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      setGpsError('เบราว์เซอร์ไม่รองรับการระบุตำแหน่ง (GPS)');
      return;
    }

    setGpsStatus('searching');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy || 0,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          updatedAt: new Date(pos.timestamp).toLocaleTimeString('th-TH')
        });
        setGpsStatus('active');
        setGpsError('');
      },
      (err) => {
        setGpsStatus('error');
        if (err.code === 1) {
          setGpsError('กรุณาอนุญาตการเข้าถึงตำแหน่ง (GPS)');
        } else if (err.code === 2) {
          setGpsError('ไม่สามารถระบุตำแหน่งได้ในขณะนี้');
        } else {
          setGpsError('หมดเวลาการค้นหาสัญญาณ GPS');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  // 🛣️ คำนวณเส้นทางนำทางด้วย OSRM (ดึงเส้นทางจริงบนถนน)
  const fetchNavigationRoute = useCallback(async (fromPos, toTarget) => {
    if (!fromPos || !toTarget) return;
    setNavLoading(true);
    setNavError('');
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${fromPos.lng},${fromPos.lat};${toTarget.lng},${toTarget.lat}?overview=full&geometries=geojson&steps=true`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('ไม่สามารถคำนวณเส้นทางได้');
      const data = await res.json();
      const route = data?.routes?.[0];
      if (!route) throw new Error('ไม่พบเส้นทางไปยังจุดหมายนี้');

      const coords = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
      const steps = route.legs?.[0]?.steps || [];
      setNavRoute({
        coords,
        distance: route.distance,
        duration: route.duration,
        steps
      });
    } catch (err) {
      console.error('Navigation route error:', err);
      setNavError(err?.message || 'เกิดข้อผิดพลาดในการคำนวณเส้นทาง');
      // Fallback: แสดงเส้นตรงชั่วคราวเพื่อให้ยังเห็นทิศทาง
      setNavRoute({
        coords: [
          [fromPos.lat, fromPos.lng],
          [toTarget.lat, toTarget.lng]
        ],
        distance: null,
        duration: null,
        steps: []
      });
    } finally {
      setNavLoading(false);
    }
  }, []);

  const handleStartNavigation = useCallback((target, typeLabel = 'จุดดับเพลิง') => {
    if (!target) return;
    setNewRecordModalHydrant(null);
    const normalizedTarget = {
      code: target.hydrantCode || target.valveCode || target.title || '-',
      typeLabel,
      lat: Number(target.lat),
      lng: Number(target.lng)
    };
    setNavTarget(normalizedTarget);
    if (userLocation) {
      fetchNavigationRoute(userLocation, normalizedTarget);
    } else {
      setNavError('กำลังรอสัญญาณ GPS ตำแหน่งปัจจุบันของคุณ...');
    }
  }, [userLocation, fetchNavigationRoute]);

  const handleStopNavigation = useCallback(() => {
    setNavTarget(null);
    setNavRoute(null);
    setNavError('');
  }, []);

  // อัปเดตเส้นทางนำทางอัตโนมัติเมื่อตำแหน่งผู้ใช้เปลี่ยน
  useEffect(() => {
    if (!navTarget || !userLocation) return;
    const timer = setTimeout(() => {
      fetchNavigationRoute(userLocation, navTarget);
    }, 1500);
    return () => clearTimeout(timer);
  }, [userLocation?.lat, userLocation?.lng, navTarget, fetchNavigationRoute]);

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

  const findFlushLogByHydrantCode = useCallback((code, logsSource = hydrantFlushLogs) => {
    const target = String(code || '').trim().toUpperCase();
    if (!target) return null;
    if (logsSource[target]) return logsSource[target];
    return (
      Object.values(logsSource).find(
        (item) => item && String(item.hydrantCode || '').trim().toUpperCase() === target
      ) || null
    );
  }, [hydrantFlushLogs]);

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

  // 🔍 ค้นหารหัสดับเพลิงจากจุดดับเพลิงบนแผนที่ (.gpkg) เท่านั้น ไม่ค้นหาจาก Google Sheets
  const inspectHydrantByCodeOrObj = useCallback(async (rawCode, presetHydrant = null) => {
    const q = String(rawCode || '').trim().toUpperCase();
    if (!q && !presetHydrant) {
      setHydrantSearchMessage('กรุณากรอกรหัสดับเพลิง เช่น FH-009');
      return;
    }

    let sourceHydrants = fireHydrants;
    if (sourceHydrants.length === 0 && !hasLoadedHydrantsRef.current) {
      try {
        const loaded = await loadFireHydrantsFromGpkg(FIREHYDRANT_GPKG_URL);
        setFireHydrants(loaded);
        hasLoadedHydrantsRef.current = true;
        sourceHydrants = loaded;
      } catch (err) {
        console.error('Error loading hydrants:', err);
      }
    }

    const matchedHydrant = presetHydrant || sourceHydrants.find(
      (h) => String(h.hydrantCode || '').trim().toUpperCase() === q
    );

    if (matchedHydrant) {
      setNewRecordModalHydrant(matchedHydrant);
      setHydrantSearchMessage(`พบจุดดับเพลิง "${matchedHydrant.hydrantCode}" บนแผนที่ — พร้อมบันทึกข้อมูลระบายตะกอน`);
    } else {
      setNewRecordModalHydrant(null);
      setHydrantSearchMessage(`ไม่พบรหัสดับเพลิง "${q}" บนแผนที่`);
    }
  }, [fireHydrants]);

  useEffect(() => {
    const fontHref = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap';
    if (!document.querySelector(`link[href="${fontHref}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = fontHref;
      document.head.appendChild(link);
    }
  }, []);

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

  const getZonePressureBar = (zone) => {
    const realtimeVal = esp32PressuresByZone[zone.id];
    const parsed = parseFloat(realtimeVal);
    return !isNaN(parsed) && parsed > 0 ? parsed : zone.pressureBar;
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
  const nextNavStep = navRoute?.steps?.length > 1 ? navRoute.steps[1] : navRoute?.steps?.[0];

  return (
    <div
      style={{ fontFamily: "'Sarabun', 'Noto Sans Thai', sans-serif" }}
      className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-slate-800"
    >
      {/* 🌟 ส่วนหัวหน้าลงข้อมูลระบายตะกอน */}
      <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <div className="p-2 bg-cyan-50 text-cyan-600 rounded-2xl">
              <Droplets className="w-5 h-5" />
            </div>
            แผนที่ลงข้อมูลระบายตะกอน
          </h2>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium flex-wrap">
            <MapPin className="w-3.5 h-3.5 text-cyan-500" />
            เลือกจุดดับเพลิงบนแผนที่หรือค้นหาจากรหัส HydrantCode เพื่อบันทึกข้อมูลระบายตะกอนใหม่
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

        <div className="flex items-center gap-2 flex-wrap">
          {/* สถานะ GPS ตำแหน่งปัจจุบัน */}
          <span
            className={`px-3 py-2 rounded-2xl text-[11px] font-bold inline-flex items-center gap-1.5 border ${
              gpsStatus === 'active'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : gpsStatus === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-blue-50 border-blue-200 text-blue-700'
            }`}
          >
            <LocateFixed className={`w-3.5 h-3.5 ${gpsStatus === 'searching' ? 'animate-pulse' : ''}`} />
            {gpsStatus === 'active'
              ? `GPS ออนไลน์ (${userLocation?.updatedAt || '-'})`
              : gpsStatus === 'error'
              ? gpsError || 'GPS ขัดข้อง'
              : 'กำลังค้นหา GPS...'}
          </span>

          <button
            onClick={() => {
              fetchDmaBoundaries();
              fetchFlushLogsList();
              if (showFireHydrants || hasLoadedHydrantsRef.current) fetchFireHydrants();
              if (showPipes || hasLoadedPipesRef.current) fetchPipes();
              if (showValves || hasLoadedValvesRef.current) fetchValves();
            }}
            disabled={isAnyGpkgLoading}
            className="bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-2 shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isAnyGpkgLoading ? 'animate-spin' : ''}`} />
            {isAnyGpkgLoading ? 'กำลังโหลด...' : 'รีเฟรช'}
          </button>

          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer"
            >
              ← กลับหน้าศูนย์ควบคุม
            </button>
          )}
        </div>
      </div>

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

        {/* 🔍 ค้นหารหัสดับเพลิงบนแผนที่ (HydrantCode) */}
        {showFireHydrants && (
          <div className="bg-orange-50/70 border border-orange-200/80 px-3 py-2 rounded-2xl flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[260px]">
              <Flame className="w-4 h-4 text-orange-600 shrink-0" />
              <span className="text-xs font-bold text-orange-800">ค้นหารหัสดับเพลิงบนแผนที่ (HydrantCode):</span>
              <input
                type="text"
                value={hydrantSearchCode}
                onChange={(e) => setHydrantSearchCode(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') inspectHydrantByCodeOrObj(hydrantSearchCode); }}
                placeholder="กรอกรหัสดับเพลิง เช่น FH-009"
                className="bg-white border border-orange-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-800 w-52 outline-none focus:ring-2 focus:ring-orange-400/40"
              />
              <button
                type="button"
                onClick={() => inspectHydrantByCodeOrObj(hydrantSearchCode)}
                className="bg-orange-600 hover:bg-orange-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition"
              >
                <Search className="w-3.5 h-3.5" />
                ค้นหา
              </button>
              {(hydrantSearchCode || hydrantSearchMessage) && (
                <button
                  type="button"
                  onClick={() => {
                    setHydrantSearchCode('');
                    setHydrantSearchMessage('');
                    setNewRecordModalHydrant(null);
                  }}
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
            {/* 🎯 ปุ่มลอยเลื่อนแผนที่ไปยังตำแหน่งปัจจุบัน */}
            <button
              type="button"
              onClick={() => setFlyToUserTrigger((c) => c + 1)}
              disabled={!userLocation}
              title="ไปที่ตำแหน่งปัจจุบันของฉัน"
              className="absolute top-3 right-3 z-[1000] bg-white/95 hover:bg-blue-50 text-blue-700 border border-slate-200 shadow-lg rounded-2xl px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <LocateFixed className="w-4 h-4" />
              ตำแหน่งฉัน
            </button>

            {/* 🧭 แผงควบคุมระบบนำทางแบบทันสมัย (Modern Navigation HUD) */}
            {navTarget && (
              <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[380px] z-[1000] bg-slate-900/95 backdrop-blur-md text-white rounded-3xl p-4 shadow-2xl border border-white/15 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 bg-blue-500/20 border border-blue-400/40 text-blue-300 rounded-2xl shrink-0">
                      <Navigation className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                        กำลังนำทางไปยัง{navTarget.typeLabel}
                      </p>
                      <h4 className="text-sm font-bold truncate">{navTarget.code}</h4>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleStopNavigation}
                    className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white transition cursor-pointer"
                    title="ปิดการนำทาง"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* สรุประยะทางและเวลา */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white/10 rounded-2xl px-3 py-2 border border-white/10">
                    <div className="text-[10px] text-slate-300 flex items-center gap-1">
                      <Route className="w-3 h-3 text-cyan-300" /> ระยะทางคงเหลือ
                    </div>
                    <div className="text-base font-extrabold text-white mt-0.5">
                      {navLoading ? '...' : formatDistanceThai(navRoute?.distance)}
                    </div>
                  </div>
                  <div className="bg-white/10 rounded-2xl px-3 py-2 border border-white/10">
                    <div className="text-[10px] text-slate-300 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-300" /> เวลาโดยประมาณ
                    </div>
                    <div className="text-base font-extrabold text-emerald-300 mt-0.5">
                      {navLoading ? '...' : formatDurationThai(navRoute?.duration)}
                    </div>
                  </div>
                </div>

                {/* คำแนะนำเลี้ยวถัดไป */}
                {nextNavStep && (
                  <div className="bg-blue-600/30 border border-blue-400/30 rounded-2xl px-3 py-2 text-xs text-blue-50 font-semibold leading-snug">
                    {formatOsrmStepThai(nextNavStep, navTarget.typeLabel)}
                  </div>
                )}

                {navError && (
                  <p className="text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded-xl px-2.5 py-1.5">
                    {navError}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${navTarget.lat},${navTarget.lng}&travelmode=driving`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 bg-white hover:bg-slate-100 text-slate-900 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    เปิดใน Google Maps
                  </a>
                  <button
                    type="button"
                    onClick={handleStopNavigation}
                    className="bg-rose-600 hover:bg-rose-700 text-white py-2 px-3.5 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    จบนำทาง
                  </button>
                </div>
              </div>
            )}

            <MapContainer center={defaultCenter} zoom={10} style={{ width: '100%', height: '100%' }}>
              <TileLayer attribution={currentTile.attribution} url={currentTile.url} />

              <MapViewportController
                userLocation={userLocation}
                routeCoords={navRoute?.coords}
                flyToTrigger={flyToUserTrigger}
                isNavigating={Boolean(navTarget)}
              />

              {/* 🛣️ เส้นทางนำทางบนแผนที่ */}
              {navRoute?.coords?.length >= 2 && (
                <>
                  <Polyline
                    positions={navRoute.coords}
                    pathOptions={{ color: '#0284c7', weight: 9, opacity: 0.35, lineCap: 'round', lineJoin: 'round' }}
                  />
                  <Polyline
                    positions={navRoute.coords}
                    pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }}
                  />
                </>
              )}

              {/* 📍 ตำแหน่งปัจจุบันของผู้ใช้งาน (อัปเดตเรียลไทม์) */}
              {userLocation && (
                <>
                  {userLocation.accuracy > 0 && (
                    <Circle
                      center={[userLocation.lat, userLocation.lng]}
                      radius={Math.min(userLocation.accuracy, 150)}
                      pathOptions={{
                        color: '#2563eb',
                        fillColor: '#3b82f6',
                        fillOpacity: 0.14,
                        weight: 1.5
                      }}
                    />
                  )}
                  <Marker
                    position={[userLocation.lat, userLocation.lng]}
                    icon={userLocationIcon}
                    zIndexOffset={1000}
                  >
                    <Popup>
                      <div className="p-1 text-xs font-sans space-y-0.5 text-slate-800">
                        <p className="font-bold text-blue-700">ตำแหน่งปัจจุบันของคุณ</p>
                        <p className="font-mono text-[11px]">
                          {userLocation.lat.toFixed(6)}, {userLocation.lng.toFixed(6)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          อัปเดตล่าสุด: {userLocation.updatedAt} (แม่นยำ ±{Math.round(userLocation.accuracy)} ม.)
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                </>
              )}

              {dmaZones.map((zone) => {
                const currentPressure = getZonePressureBar(zone);
                const isRealtimeConnected = esp32PressuresByZone[zone.id] !== undefined && esp32PressuresByZone[zone.id] !== null;
                const showFloating = isZoneFloatingVisible(zone.id);
                const isSelectedZone = selectedDmaZone?.id === zone.id;

                return (
                  <Polygon
                    key={zone.id}
                    positions={zone.paths}
                    eventHandlers={{ click: () => setSelectedDmaZone(zone) }}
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

              {/* 🚰 ประตูน้ำ: เพิ่มปุ่มนำทางส่วนบนสุดของป๊อบอัพ + แสดง รหัสประตูน้ำ, ขนาดประตูน้ำ, พิกัด */}
              {showValves && valves.map((valve) => (
                <Marker key={valve.id} position={[valve.lat, valve.lng]} icon={valveIcon}>
                  <Popup>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="p-1 space-y-1.5 text-xs font-sans text-slate-800 min-w-[210px]"
                    >
                      {/* 🧭 ปุ่มนำทางส่วนบนสุดของป๊อบอัพประตูน้ำ */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartNavigation(valve, 'ประตูน้ำ');
                        }}
                        className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        นำทางไปยังจุดนี้
                      </button>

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

              {showFireHydrants && fireHydrants.map((hydrant) => {
                const existingLog =
                  hydrantFlushLogs[hydrant.id] ||
                  findFlushLogByHydrantCode(hydrant.hydrantCode);

                return (
                  <Marker
                    key={hydrant.id}
                    position={[hydrant.lat, hydrant.lng]}
                    icon={fireHydrantIcon}
                  >
                    <Popup>
                      {existingLog ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 space-y-2 text-xs font-sans text-slate-800 min-w-[260px] max-w-[330px]"
                        >
                          {/* 🧭 ปุ่มนำทางส่วนบนสุดของป๊อบอัพ (กรณีมีข้อมูลแล้ว) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartNavigation(hydrant, 'จุดดับเพลิง');
                            }}
                            className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] cursor-pointer"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            นำทางไปยังจุดนี้
                          </button>

                          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                            <span className="font-bold text-emerald-700 text-xs">
                              {hydrant.hydrantCode} (มีข้อมูลแล้ว)
                            </span>
                            <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              บันทึกแล้ว
                            </span>
                          </div>

                          <div className="space-y-0.5 text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2">
                            <p><strong>FlushID:</strong> <span className="font-mono">{existingLog.flushId || '-'}</span></p>
                            <p><strong>แรงดัน:</strong> {existingLog.pressure || '-'} บาร์ • <strong>ปากจ่าย:</strong> {existingLog.orificeDiameterMm || '100'} มม.</p>
                            <p><strong>เวลาเปิด:</strong> {existingLog.flushStartTime ? formatThaiDateTime(existingLog.flushStartTime) : '-'}</p>
                            <p><strong>เวลาปิด:</strong> {existingLog.flushEndTime ? formatThaiDateTime(existingLog.flushEndTime) : '-'}</p>
                            <p><strong>ปริมาณน้ำ:</strong> <span className="font-bold text-blue-700">{existingLog.flushVolume || '0'} ลบ.ม.</span></p>
                          </div>

                          {/* แสดงรูปภาพ ก่อนทำ / ระหว่างทำ / หลังทำ (แบบดูอย่างเดียว) */}
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { key: 'before', label: 'ก่อนทำ' },
                              { key: 'during', label: 'ระหว่างทำ' },
                              { key: 'after', label: 'หลังทำ' }
                            ].map((stage) => {
                              const photo = normalizePhotoObj(existingLog?.photos?.[stage.key]);
                              return (
                                <div key={stage.key} className="space-y-0.5 text-center">
                                  <span className="block text-[10px] font-bold text-slate-600">{stage.label}</span>
                                  {photo?.dataUrl ? (
                                    <a href={photo.originalUrl || photo.dataUrl} target="_blank" rel="noreferrer">
                                      <img
                                        src={photo.dataUrl}
                                        alt={stage.label}
                                        className="w-full h-16 object-cover rounded border border-slate-200 bg-white hover:opacity-90"
                                      />
                                    </a>
                                  ) : (
                                    <div className="w-full h-16 rounded border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[9px] text-slate-400">
                                      ไม่มีรูป
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <HydrantNewFlushForm
                          hydrant={hydrant}
                          onSaveFlushLog={handleSaveHydrantFlushLog}
                          onNavigate={(h) => handleStartNavigation(h, 'จุดดับเพลิง')}
                        />
                      )}
                    </Popup>
                  </Marker>
                );
              })}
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
                      onClick={() => setSelectedDmaZone(zone)}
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
        </div>
      </div>

      {/* 🪟 ป๊อบอัป (Modal) กรณีค้นหารหัสดับเพลิงบนแผนที่เจอ -> แสดงฟอร์มรอการบันทึกข้อมูลระบายตะกอน */}
      {newRecordModalHydrant && (
        <div
          className="fixed inset-0 z-[2000] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNewRecordModalHydrant(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-4 max-w-md w-full space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-700">
                พบจุดดับเพลิง "{newRecordModalHydrant.hydrantCode}" — รอการบันทึกข้อมูลระบายตะกอน
              </span>
              <button
                type="button"
                onClick={() => setNewRecordModalHydrant(null)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <HydrantNewFlushForm
              hydrant={newRecordModalHydrant}
              onSaveFlushLog={handleSaveHydrantFlushLog}
              onNavigate={(h) => handleStartNavigation(h, 'จุดดับเพลิง')}
            />
          </div>
        </div>
      )}
    </div>
  );
}
