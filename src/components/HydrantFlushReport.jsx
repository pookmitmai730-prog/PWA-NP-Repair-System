import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Printer,
  RefreshCw,
  CalendarDays,
  Search,
  Droplets,
  Flame,
  Camera,
  MapPin,
  FileText,
  Image as ImageIcon,
  Pencil,
  Save,
  X,
  Trash2
} from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App หลัก
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

const THAI_MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

// 🗓️ แปลงวันที่จากโครงสร้างชีต HydrantFlushLogs
const parseSheetDate = (raw) => {
  if (!raw || raw === '-') return null;
  const str = String(raw).trim();

  // 1. รูปแบบ "2569-05-09 14:00" หรือ "2026-05-09 14:00" (ไม่มี Z)
  const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2})[:.](\d{2})(?::(\d{2}))?)?$/);
  if (ymdMatch) {
    let year = parseInt(ymdMatch[1], 10);
    if (year > 2400) year -= 543;
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    const hour = ymdMatch[4] ? parseInt(ymdMatch[4], 10) : 0;
    const minute = ymdMatch[5] ? parseInt(ymdMatch[5], 10) : 0;
    const second = ymdMatch[6] ? parseInt(ymdMatch[6], 10) : 0;
    const d = new Date(year, month, day, hour, minute, second);
    return isNaN(d.getTime()) ? null : d;
  }

  // 2. รูปแบบข้อความไทย เช่น "9 พฤษภาคม 2569 เวลา 14.16 น."
  const thaiMatch = str.match(
    /^(\d{1,2})\s+(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s+(\d{4})(?:.*?(?:เวลา\s*)?(\d{1,2})[.:](\d{2}))?/
  );
  if (thaiMatch) {
    const day = parseInt(thaiMatch[1], 10);
    const monthIdx = THAI_MONTHS_FULL.indexOf(thaiMatch[2]);
    let year = parseInt(thaiMatch[3], 10);
    if (year > 2400) year -= 543;
    const hour = thaiMatch[4] ? parseInt(thaiMatch[4], 10) : 0;
    const minute = thaiMatch[5] ? parseInt(thaiMatch[5], 10) : 0;
    const d = new Date(year, monthIdx, day, hour, minute, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  // 3. รูปแบบ ISO มาตรฐาน
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
};

const toDateTimeLocalValue = (raw) => {
  const dateObj = parseSheetDate(raw);
  if (!dateObj) return '';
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

const formatThaiDate = (rawDate) => {
  if (!rawDate || rawDate === '-') return '-';
  const dateObj = parseSheetDate(rawDate);
  if (!dateObj) return String(rawDate).trim();

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
  }).formatToParts(dateObj);

  const day = parseInt(parts.find(p => p.type === 'day')?.value || '0', 10);
  const monthIdx = parseInt(parts.find(p => p.type === 'month')?.value || '1', 10) - 1;
  const yearBE = parseInt(parts.find(p => p.type === 'year')?.value || '0', 10) + 543;

  return `${day} ${THAI_MONTHS_FULL[monthIdx]} ${yearBE}`;
};

const formatThaiTimeOnly = (rawDate) => {
  if (!rawDate || rawDate === '-') return '-';
  const dateObj = parseSheetDate(rawDate);
  if (!dateObj) return '-';

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(dateObj);

  const hour = parts.find(p => p.type === 'hour')?.value || '00';
  const minute = parts.find(p => p.type === 'minute')?.value || '00';
  return `${hour}.${minute} น.`;
};

const toBangkokDateStr = (rawDate) => {
  const dateObj = parseSheetDate(rawDate);
  if (!dateObj) return '';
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

// 🖼️ แปลงลิงก์รูปภาพ Google Drive ให้แสดงผลในแท็ก <img> ได้
const normalizeDriveImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const url = rawUrl.trim();
  if (!url || url === '-') return '';
  if (url.startsWith('data:image/')) return url;

  if (url.includes('drive.google.com') || url.includes('docs.google.com')) {
    const fileIdMatch =
      url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
      url.match(/\/d\/([a-zA-Z0-9_-]+)/) ||
      url.match(/[?&]id=([a-zA-Z0-9_-]+)/);

    if (fileIdMatch && fileIdMatch[1]) {
      return `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w1000`;
    }
  }

  return url;
};

// 🗜️ ย่อขนาดรูปภาพก่อนอัปโหลด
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

// 🧮 คำนวณปริมาณน้ำระบายตะกอน (ลบ.ม.)
const calculateFlushVolumeM3 = ({ startTimeStr, endTimeStr, pressureBar, orificeDiameterMm = 100, dischargeCoeff = 0.62 }) => {
  const startMs = parseSheetDate(startTimeStr)?.getTime() || new Date(startTimeStr).getTime();
  const endMs = parseSheetDate(endTimeStr)?.getTime() || new Date(endTimeStr).getTime();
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
      durationMinutes: 0,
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
    durationMinutes,
    flowRateM3PerHr: flowRateM3PerSec * 3600,
    volumeM3,
    isValid: true
  };
};

// 📥 ดึงข้อมูลเฉพาะจากแท็บ HydrantFlushLogs (คอลัมน์ A - T) ผ่าน Apps Script
const fetchHydrantFlushLogsOnly = async () => {
  const endpoint = `${WEB_APP_URL}?action=getHydrantFlushLogs&_t=${Date.now()}`;
  const response = await fetch(endpoint, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`ไม่สามารถเชื่อมต่อฐานข้อมูลได้ (HTTP ${response.status})`);
  }

  const json = await response.json();

  if (json && !Array.isArray(json) && json.status === 'error') {
    throw new Error(json.message || 'เกิดข้อผิดพลาดในการอ่านชีต HydrantFlushLogs');
  }

  const rows = Array.isArray(json) ? json : [];

  return rows
    .filter((row) => {
      if (!row || typeof row !== 'object') return false;
      const flushId = String(row.FlushID || '').trim();
      return flushId !== '' && flushId.toLowerCase() !== 'flushid';
    })
    .map((row) => ({
      FlushID: String(row.FlushID ?? '').trim(),
      HydrantID: String(row.HydrantID ?? '').trim(),
      HydrantCode: String(row.HydrantCode ?? '').trim(),
      DmaZone: String(row.DmaZone ?? '').trim(),
      Latitude: row.Latitude !== '' && row.Latitude !== null ? Number(row.Latitude) : null,
      Longitude: row.Longitude !== '' && row.Longitude !== null ? Number(row.Longitude) : null,
      Coordinates: String(row.Coordinates ?? '').trim(),
      PressureBar: row.PressureBar !== '' && row.PressureBar !== null ? Number(row.PressureBar) : null,
      OrificeDiameterMm: row.OrificeDiameterMm !== '' && row.OrificeDiameterMm !== null ? Number(row.OrificeDiameterMm) : null,
      DischargeCoeff: row.DischargeCoeff !== '' && row.DischargeCoeff !== null ? Number(row.DischargeCoeff) : null,
      FlushStartTime: String(row.FlushStartTime ?? '').trim(),
      FlushEndTime: String(row.FlushEndTime ?? '').trim(),
      DurationMinutes: row.DurationMinutes !== '' && row.DurationMinutes !== null ? Number(row.DurationMinutes) : null,
      FlowRateM3PerHr: row.FlowRateM3PerHr !== '' && row.FlowRateM3PerHr !== null ? Number(row.FlowRateM3PerHr) : null,
      FlushVolumeM3: row.FlushVolumeM3 !== '' && row.FlushVolumeM3 !== null ? Number(row.FlushVolumeM3) : null,
      PhotoBeforeUrl: String(row.PhotoBeforeUrl ?? '').trim(),
      PhotoDuringUrl: String(row.PhotoDuringUrl ?? '').trim(),
      PhotoAfterUrl: String(row.PhotoAfterUrl ?? '').trim(),
      RecordedAtBE: String(row.RecordedAtBE ?? '').trim(),
      CreatedAtISO: String(row.CreatedAtISO ?? '').trim()
    }));
};

// 🪟 ป๊อบอัพ (Modal) สำหรับแก้ไขแรงดัน ปากจ่าย เวลาที่ระบายตะกอน และแก้ไขรูปภาพ (ก่อนทำ / ระหว่างทำ / หลังทำ)
function EditFlushRecordModal({ record, onClose, onSave }) {
  const [pressureBar, setPressureBar] = useState(
    record.PressureBar !== null && record.PressureBar !== undefined ? String(record.PressureBar) : '1.0'
  );
  const [orificeDiaMm, setOrificeDiaMm] = useState(
    record.OrificeDiameterMm !== null && record.OrificeDiameterMm !== undefined ? String(record.OrificeDiameterMm) : '100'
  );
  const [flushStartTime, setFlushStartTime] = useState(() => toDateTimeLocalValue(record.FlushStartTime));
  const [flushEndTime, setFlushEndTime] = useState(() => toDateTimeLocalValue(record.FlushEndTime));

  const [photos, setPhotos] = useState(() => ({
    before: record.PhotoBeforeUrl
      ? { name: 'รูปภาพเดิม', dataUrl: normalizeDriveImageUrl(record.PhotoBeforeUrl), originalUrl: record.PhotoBeforeUrl, isExisting: true }
      : null,
    during: record.PhotoDuringUrl
      ? { name: 'รูปภาพเดิม', dataUrl: normalizeDriveImageUrl(record.PhotoDuringUrl), originalUrl: record.PhotoDuringUrl, isExisting: true }
      : null,
    after: record.PhotoAfterUrl
      ? { name: 'รูปภาพเดิม', dataUrl: normalizeDriveImageUrl(record.PhotoAfterUrl), originalUrl: record.PhotoAfterUrl, isExisting: true }
      : null
  }));
  const [deletedPhotos, setDeletedPhotos] = useState({ before: false, during: false, after: false });
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState('');

  // Ref สำหรับล้างค่า input[type="file"] เมื่อกดลบรูป เพื่อให้เลือกไฟล์ใหม่หรือไฟล์เดิมซ้ำได้ทันที
  const fileInputRefs = useRef({ before: null, during: null, after: null });

  const dischargeCoeff = record.DischargeCoeff ?? 0.62;

  const calcResult = useMemo(() => {
    return calculateFlushVolumeM3({
      startTimeStr: flushStartTime,
      endTimeStr: flushEndTime,
      pressureBar,
      orificeDiameterMm: orificeDiaMm,
      dischargeCoeff
    });
  }, [flushStartTime, flushEndTime, pressureBar, orificeDiaMm, dischargeCoeff]);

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
      setDeletedPhotos((prev) => ({ ...prev, [stageKey]: false }));
      setNotice('');
    } catch (err) {
      console.error('Error compressing photo:', err);
    } finally {
      if (fileInputRefs.current[stageKey]) {
        fileInputRefs.current[stageKey].value = '';
      }
    }
  };

  const handleRemovePhoto = (stageKey, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setPhotos((prev) => ({ ...prev, [stageKey]: null }));
    setDeletedPhotos((prev) => ({ ...prev, [stageKey]: true }));
    if (fileInputRefs.current[stageKey]) {
      fileInputRefs.current[stageKey].value = '';
    }
    setNotice('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setNotice('');

    const parsedPressure = parseFloat(pressureBar);
    const parsedOrifice = parseFloat(orificeDiaMm);

    const updatedRecord = {
      flushId: record.FlushID,
      hydrantId: record.HydrantID || record.HydrantCode,
      hydrantCode: record.HydrantCode,
      dmaZone: record.DmaZone,
      coordinates: record.Coordinates,
      lat: record.Latitude ?? 0,
      lng: record.Longitude ?? 0,
      pressure: isNaN(parsedPressure) ? String(record.PressureBar ?? 1.0) : String(parsedPressure),
      orificeDiameterMm: isNaN(parsedOrifice) ? String(record.OrificeDiameterMm ?? 100) : String(parsedOrifice),
      dischargeCoeff,
      flushStartTime,
      flushTime: flushStartTime,
      flushEndTime,
      durationMinutes: calcResult.isValid ? Number(calcResult.durationMinutes.toFixed(2)) : 0,
      flowRateM3PerHr: calcResult.isValid ? Number(calcResult.flowRateM3PerHr.toFixed(3)) : 0,
      flushVolume: calcResult.isValid ? calcResult.volumeM3.toFixed(3) : '0',
      photos,
      deletedPhotos,
      PhotoBeforeUrl: deletedPhotos.before ? '' : (photos.before?.dataUrl || ''),
      PhotoDuringUrl: deletedPhotos.during ? '' : (photos.during?.dataUrl || ''),
      PhotoAfterUrl: deletedPhotos.after ? '' : (photos.after?.dataUrl || ''),
      updatedAt: new Date().toISOString()
    };

    try {
      await onSave(updatedRecord, record);
      setNotice('บันทึกการแก้ไขเรียบร้อยแล้ว');
      setTimeout(() => {
        onClose();
      }, 600);
    } catch (err) {
      console.error('Error saving edit:', err);
      setNotice('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-[2000] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-4 max-w-md w-full space-y-2 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-orange-700 text-xs">
              แก้ไขข้อมูลจุดระบายตะกอน ({record.HydrantCode})
            </span>
            {record.FlushID && (
              <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded-full font-mono">
                {record.FlushID}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5 text-xs font-sans text-slate-800">
          <div className="space-y-0.5">
            <div className="text-[11px] font-bold text-slate-600">1. รหัสดับเพลิง (HydrantCode)</div>
            <div className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 select-all">
              {record.HydrantCode || '-'}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px] font-bold text-slate-600">2. พิกัด</div>
            <div className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-700 select-all">
              {record.Coordinates || '-'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="space-y-0.5">
              <label className="block text-[11px] font-bold text-slate-700">3. แรงดัน (บาร์) (แก้ไขได้)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={pressureBar}
                onChange={(e) => { setPressureBar(e.target.value); setNotice(''); }}
                className="w-full bg-white border border-orange-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
              />
            </div>
            <div className="space-y-0.5">
              <label className="block text-[11px] font-bold text-slate-700">ปากจ่าย (มม.) (แก้ไขได้)</label>
              <input
                type="number"
                step="1"
                min="1"
                value={orificeDiaMm}
                onChange={(e) => { setOrificeDiaMm(e.target.value); setNotice(''); }}
                className="w-full bg-white border border-orange-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
              />
            </div>
          </div>

          <div className="space-y-0.5">
            <label className="block text-[11px] font-bold text-slate-700">4. เวลาเปิดระบายตะกอน (แก้ไขได้)</label>
            <input
              type="datetime-local"
              value={flushStartTime}
              onChange={(e) => { setFlushStartTime(e.target.value); setNotice(''); }}
              className="w-full bg-white border border-orange-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
            />
          </div>

          <div className="space-y-0.5">
            <label className="block text-[11px] font-bold text-slate-700">5. วันเวลาปิดระบายตะกอน (แก้ไขได้)</label>
            <input
              type="datetime-local"
              value={flushEndTime}
              onChange={(e) => { setFlushEndTime(e.target.value); setNotice(''); }}
              className="w-full bg-white border border-orange-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/40"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <label className="font-bold text-slate-600">6. ปริมาณน้ำระบายตะกอน (ลบ.ม.)</label>
              <span className="text-[10px] font-bold text-blue-600">
                {calcResult.isValid ? `${calcResult.durationMinutes.toFixed(1)} นาที` : '0 นาที'}
              </span>
            </div>
            <input
              type="text"
              readOnly
              value={calcResult.isValid ? calcResult.volumeM3.toFixed(3) : '0'}
              className="w-full bg-blue-50/80 border border-blue-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-blue-800"
            />
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-600 leading-relaxed space-y-0.5">
              <div className="font-bold text-slate-700">หมายเหตุสูตรคำนวณ (Orifice Flow):</div>
              <div className="font-mono text-slate-800">V = Cd × A × √(2 × ΔP / ρ) × t</div>
              <div>
                โดย Cd = {dischargeCoeff}, A = π × (D/2)² (D = {orificeDiaMm || 0} มม.), ΔP = P × 100,000 Pa (P = {pressureBar || 0} บาร์), ρ = 1,000 กก./ลบ.ม., t = ระยะเวลา (วินาที)
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-200">
            <label className="block text-[11px] font-bold text-slate-700">7. แก้ไขรูปภาพ (ก่อน / ระหว่าง / หลังทำ)</label>
            {[
              { key: 'before', label: 'ก่อนระบายตะกอน' },
              { key: 'during', label: 'ระหว่างระบายตะกอน' },
              { key: 'after', label: 'หลังระบายตะกอน' }
            ].map((stage) => (
              <div key={stage.key} className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Camera className="w-3 h-3 text-orange-600" />
                    {stage.label}
                  </span>
                  {photos[stage.key]?.dataUrl && (
                    <button
                      type="button"
                      onClick={(e) => handleRemovePhoto(stage.key, e)}
                      className="text-[10px] font-bold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> ลบรูป
                    </button>
                  )}
                </div>
                <input
                  ref={(el) => { fileInputRefs.current[stage.key] = el; }}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoChange(stage.key, e)}
                  className="block w-full text-[10px] text-slate-600 file:mr-2 file:py-0.5 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-bold file:bg-orange-50 file:text-orange-700 cursor-pointer"
                />
                {photos[stage.key]?.dataUrl ? (
                  <img
                    src={photos[stage.key].dataUrl}
                    alt={stage.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-24 object-cover rounded border border-slate-200 bg-white"
                  />
                ) : (
                  <div className="w-full h-14 rounded border border-dashed border-slate-300 bg-white flex items-center justify-center text-[10px] text-slate-400">
                    {deletedPhotos[stage.key] ? 'ลบรูปภาพแล้ว (กดเลือกไฟล์ด้านบนเพื่ออัปโหลดใหม่)' : 'ไม่มีรูปภาพ'}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-1.5 px-3 rounded-lg text-xs font-bold transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-1.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
            </button>
          </div>

          {notice && (
            <p className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-center">
              {notice}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

export default function HydrantFlushReport() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // State สำหรับป๊อบอัพแก้ไขข้อมูล
  const [editingRecord, setEditingRecord] = useState(null);

  // 🔍 ตัวกรองข้อมูลสำหรับออกรายงาน
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDmaFilter, setSelectedDmaFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showPhotoEvidence, setShowPhotoEvidence] = useState(true);
  const [reportDocNo, setReportDocNo] = useState('กปภ.นพ. / รายงานการระบายตะกอน');
  const [inspectorName, setInspectorName] = useState('');

  useEffect(() => {
    const fontHref =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap';
    if (!document.querySelector(`link[href="${fontHref}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = fontHref;
      document.head.appendChild(link);
    }
  }, []);

  const loadFlushLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const records = await fetchHydrantFlushLogsOnly();
      setLogs(records);
    } catch (err) {
      console.error('Error loading HydrantFlushLogs:', err);
      setLogs([]);
      setErrorMsg(`ไม่สามารถดึงข้อมูลจากแท็บ HydrantFlushLogs ได้: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlushLogs();
  }, [loadFlushLogs]);

  // บันทึกการแก้ไขแรงดัน ปากจ่าย เวลา และรูปภาพไปยัง Google Sheets และอัปเดตหน้าจอทันที
  const handleSaveEditedRecord = useCallback(async (updatedRecord, originalRecord) => {
    await fetch(WEB_APP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'saveHydrantFlush',
        deleteOldPhotos: true,
        deletedPhotos: updatedRecord.deletedPhotos || {},
        payload: updatedRecord,
        ...updatedRecord
      })
    });

    setLogs((prev) =>
      prev.map((item) => {
        if (item.FlushID !== originalRecord.FlushID) return item;
        return {
          ...item,
          PressureBar: parseFloat(updatedRecord.pressure),
          OrificeDiameterMm: parseFloat(updatedRecord.orificeDiameterMm),
          FlushStartTime: updatedRecord.flushStartTime,
          FlushEndTime: updatedRecord.flushEndTime,
          DurationMinutes: updatedRecord.durationMinutes,
          FlowRateM3PerHr: updatedRecord.flowRateM3PerHr,
          FlushVolumeM3: Number(updatedRecord.flushVolume) || 0,
          PhotoBeforeUrl: updatedRecord.deletedPhotos?.before ? '' : (updatedRecord.photos?.before?.dataUrl || ''),
          PhotoDuringUrl: updatedRecord.deletedPhotos?.during ? '' : (updatedRecord.photos?.during?.dataUrl || ''),
          PhotoAfterUrl: updatedRecord.deletedPhotos?.after ? '' : (updatedRecord.photos?.after?.dataUrl || '')
        };
      })
    );
  }, []);

  // รายชื่อพื้นที่ DMA จริงที่มีในฐานข้อมูล HydrantFlushLogs
  const dmaOptions = useMemo(() => {
    const set = new Set();
    logs.forEach((item) => {
      if (item.DmaZone) set.add(item.DmaZone);
    });
    return Array.from(set);
  }, [logs]);

  // กรองรายการตามเงื่อนไขและเรียงลำดับจาก CreatedAtISO (คอลัมน์ T) ล่าสุดไปเก่าสุด
  const filteredLogs = useMemo(() => {
    return logs
      .filter((item) => {
        const q = searchQuery.trim().toLowerCase();
        if (q) {
          const match =
            item.FlushID.toLowerCase().includes(q) ||
            item.HydrantID.toLowerCase().includes(q) ||
            item.HydrantCode.toLowerCase().includes(q) ||
            item.DmaZone.toLowerCase().includes(q) ||
            item.Coordinates.toLowerCase().includes(q);
          if (!match) return false;
        }

        if (selectedDmaFilter !== 'ALL' && item.DmaZone !== selectedDmaFilter) {
          return false;
        }

        const dateStr = toBangkokDateStr(item.FlushStartTime || item.CreatedAtISO || item.RecordedAtBE);
        if (startDate && (!dateStr || dateStr < startDate)) return false;
        if (endDate && (!dateStr || dateStr > endDate)) return false;

        return true;
      })
      .sort((a, b) => {
        const tA = parseSheetDate(a.CreatedAtISO || a.FlushStartTime)?.getTime() || 0;
        const tB = parseSheetDate(b.CreatedAtISO || b.FlushStartTime)?.getTime() || 0;
        return tB - tA;
      });
  }, [logs, searchQuery, selectedDmaFilter, startDate, endDate]);

  // 📊 สรุปยอดรวมจากค่าจริงในคอลัมน์ M และ O ของฐานข้อมูล
  const summaryStats = useMemo(() => {
    let totalVolume = 0;
    let totalMinutes = 0;

    filteredLogs.forEach((item) => {
      if (typeof item.FlushVolumeM3 === 'number' && !isNaN(item.FlushVolumeM3)) {
        totalVolume += item.FlushVolumeM3;
      }
      if (typeof item.DurationMinutes === 'number' && !isNaN(item.DurationMinutes)) {
        totalMinutes += item.DurationMinutes;
      }
    });

    return {
      totalPoints: filteredLogs.length,
      totalVolumeM3: totalVolume,
      totalDurationMinutes: totalMinutes
    };
  }, [filteredLogs]);

  return (
    <div
      style={{ fontFamily: "'Sarabun', 'Noto Sans Thai', sans-serif" }}
      className="hydrant-report-root min-h-screen bg-slate-100 text-slate-900 py-6 px-4 print:bg-white print:p-0"
    >
      {/* 🖨️ CSS เฉพาะสำหรับการสั่งพิมพ์ A4: ซ่อนแถบเมนูและทุกส่วนของระบบหลัก ให้แสดงเฉพาะ .print-sheet */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 12mm 14mm 12mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          /* ซ่อนทุกองค์ประกอบในหน้าเว็บทั้งหมดก่อน (รวมแถบเมนูด้านบน Sidebar ฯลฯ) */
          body * {
            visibility: hidden !important;
          }
          /* แสดงเฉพาะตัวรายงาน (.print-sheet และองค์ประกอบภายใน) */
          .print-sheet,
          .print-sheet * {
            visibility: visible !important;
          }
          /* วางตัวรายงานชิดขอบบนสุดของหน้ากระดาษ ไม่ให้มีช่องว่างของแถบเมนูค้างอยู่ */
          .print-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          .no-print {
            display: none !important;
          }
          .keep-with-next {
            break-after: avoid;
            page-break-after: avoid;
          }
          .page-break-inside-avoid {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      {/* 🎛️ แถบเครื่องมือควบคุมและตัวกรอง (พื้นหลังโทนสีฟ้า และซ่อนเมื่อสั่งพิมพ์) */}
      <div className="no-print max-w-5xl mx-auto mb-5 bg-gradient-to-br from-sky-50 via-blue-50 to-sky-100 border border-sky-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-sky-600 text-white rounded-2xl shadow-sm">
              <Droplets className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-sky-950">
                รายงานปริมาณน้ำระบายตะกอนหัวดับเพลิง (Hydrant Flushing Report)
              </h1>
              <p className="text-xs text-sky-700 font-medium">
                ฐานข้อมูลแท็บ HydrantFlushLogs • ข้อมูลในระบบทั้งหมด {logs.length} รายการ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadFlushLogs}
              disabled={loading}
              className="bg-white/90 hover:bg-white text-sky-800 border border-sky-200 px-3.5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 text-sky-600 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'กำลังดึงข้อมูล...' : 'รีเฟรชข้อมูลจากชีต'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="bg-sky-700 hover:bg-sky-800 text-white px-5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              พิมพ์รายงาน / บันทึก PDF
            </button>
          </div>
        </div>

        {/* ตัวกรอง */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-sky-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหา FlushID / รหัสจุดดับเพลิง / พิกัด..."
              className="w-full bg-white/95 border border-sky-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <select
            value={selectedDmaFilter}
            onChange={(e) => setSelectedDmaFilter(e.target.value)}
            className="bg-white/95 border border-sky-200 rounded-xl px-3 py-2 text-xs font-bold text-sky-950 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          >
            <option value="ALL">ทุกพื้นที่ DMA ({logs.length} รายการ)</option>
            {dmaOptions.map((dma) => (
              <option key={dma} value={dma}>
                {dma}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 bg-white/95 border border-sky-200 rounded-xl px-2.5 py-1.5">
            <CalendarDays className="w-4 h-4 text-sky-600 shrink-0" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 w-full focus:outline-none"
            />
            <span className="text-sky-400 text-xs">-</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 w-full focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between bg-white/95 border border-sky-200 rounded-xl px-3 py-2 text-xs font-bold text-sky-950 cursor-pointer">
            <span className="flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-orange-600" />
              แนบภาพถ่ายประกอบในรายงาน
            </span>
            <input
              type="checkbox"
              checked={showPhotoEvidence}
              onChange={(e) => setShowPhotoEvidence(e.target.checked)}
              className="w-4 h-4 accent-sky-600 cursor-pointer"
            />
          </label>
        </div>

        {/* ช่องระบุหัวข้อเอกสารและผู้จัดทำ */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-sky-900 shrink-0">หัวข้อ/เลขที่รายงาน:</span>
            <input
              type="text"
              value={reportDocNo}
              onChange={(e) => setReportDocNo(e.target.value)}
              className="w-full bg-white/95 border border-sky-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-sky-900 shrink-0">ผู้จัดทำ / ผู้ควบคุมงาน:</span>
            <input
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              placeholder="ระบุชื่อ-สกุล และตำแหน่ง (สำหรับแสดงท้ายรายงาน)"
              className="w-full bg-white/95 border border-sky-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 font-medium">
            {errorMsg}
          </div>
        )}
      </div>

      {/* 📄 กระดาษรายงาน A4 (ส่วนนี้เท่านั้นที่จะแสดงในพรีวิวก่อนพิมพ์) */}
      <div className="print-sheet max-w-5xl mx-auto bg-white border border-slate-200 rounded-3xl shadow-md p-8 md:p-10 space-y-6">
        {/* ส่วนหัวเอกสารราชการ (แสดงเฉพาะหัวกระดาษ กปภ.สาขานครพนม) */}
        <div className="border-b-2 border-sky-700 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
              <Flame className="w-3.5 h-3.5 text-orange-600" />
              การประปาส่วนภูมิภาคสาขานครพนม
            </div>
            <h2 className="text-xl font-bold text-slate-900 pt-1">
              รายงานผลการปฏิบัติงานระบายตะกอนในเส้นท่อ (หัวดับเพลิง)
            </h2>
            <p className="text-xs text-slate-600">
              {reportDocNo}
              {selectedDmaFilter !== 'ALL' ? ` • พื้นที่: ${selectedDmaFilter}` : ' • พื้นที่: ทุกเขตจ่ายน้ำ (DMA)'}
              {(startDate || endDate)
                ? ` • ช่วงวันที่: ${startDate ? formatThaiDate(startDate) : 'เริ่มต้น'} ถึง ${endDate ? formatThaiDate(endDate) : 'ปัจจุบัน'}`
                : ''}
            </p>
          </div>

          <div className="text-left sm:text-right text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 shrink-0">
            <div className="font-bold text-slate-800">วันที่พิมพ์รายงาน</div>
            <div>{formatThaiDate(new Date().toISOString())}</div>
            <div className="text-[11px] text-slate-500">เวลา {formatThaiTimeOnly(new Date().toISOString())}</div>
          </div>
        </div>

        {/* การ์ดสรุปผลภาพรวม (KPI Summary 2 กล่องหลัก) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 page-break-inside-avoid">
          <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4">
            <div className="text-xs font-bold text-sky-800 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-600" />
              จำนวนครั้งที่ระบายตะกอน
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {summaryStats.totalPoints} <span className="text-xs font-bold text-slate-600">รายการ</span>
            </div>
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4">
            <div className="text-xs font-bold text-blue-800 flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-blue-600" />
              ปริมาณน้ำระบายสะสมรวม
            </div>
            <div className="text-2xl font-extrabold text-blue-900 mt-1">
              {summaryStats.totalVolumeM3.toFixed(3)} <span className="text-xs font-bold text-slate-600">ลบ.ม.</span>
            </div>
          </div>
        </div>

        {/* ตารางสรุปรายละเอียดตามคอลัมน์ A - O ของ HydrantFlushLogs */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-sky-700" />
            ตารางบันทึกข้อมูลการระบายตะกอนแยกตามจุดดับเพลิง
          </h3>

          <div className="overflow-x-auto border border-slate-300 rounded-xl">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-sky-900 text-white">
                  <th className="py-2.5 px-2.5 text-center border-r border-sky-800 w-10">ลำดับ</th>
                  <th className="py-2.5 px-3 text-left border-r border-sky-800">รหัสจุดดับเพลิง / พื้นที่ DMA</th>
                  <th className="py-2.5 px-3 text-center border-r border-sky-800">วันที่ระบายตะกอน</th>
                  <th className="py-2.5 px-3 text-center border-r border-sky-800">แรงดัน / หัวจ่าย<br />(บาร์ / มม.)</th>
                  <th className="py-2.5 px-3 text-center border-r border-sky-800">เวลาระบายตะกอน<br />(เปิด - ปิด / ระยะเวลา)</th>
                  <th className="py-2.5 px-3 text-right border-r border-sky-800">อัตราการไหล<br />(ลบ.ม./ชม.)</th>
                  <th className="py-2.5 px-3 text-right">ปริมาณน้ำสะสม<br />(ลบ.ม.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 font-semibold">
                      กำลังโหลดข้อมูลจากฐานข้อมูล HydrantFlushLogs...
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">
                      {logs.length === 0
                        ? 'ยังไม่มีข้อมูลบันทึกการระบายตะกอนในแท็บ HydrantFlushLogs'
                        : 'ไม่พบข้อมูลการระบายตะกอนตามเงื่อนไขที่กรอง'}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((item, idx) => (
                    <tr key={item.FlushID || idx} className="odd:bg-white even:bg-slate-50/70">
                      <td className="py-2.5 px-2.5 text-center font-bold text-slate-700 border-r border-slate-200">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {item.HydrantCode || '-'}
                          </span>
                          {item.FlushID && (
                            <span className="text-[10px] font-mono bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
                              {item.FlushID}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-sky-700 font-semibold mt-0.5">
                          {item.DmaZone || '-'}
                        </div>
                        {item.Coordinates && (
                          <div className="text-[10px] text-slate-500 font-mono flex items-center gap-0.5 mt-0.5">
                            <MapPin className="w-2.5 h-2.5" /> {item.Coordinates}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-medium text-slate-800 border-r border-slate-200">
                        {formatThaiDate(item.FlushStartTime)}
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-200">
                        <span className="font-bold text-emerald-700 text-sm">
                          {item.PressureBar !== null && !isNaN(item.PressureBar)
                            ? item.PressureBar.toFixed(2)
                            : '-'}
                        </span>
                        <div className="text-[10px] text-slate-500">
                          {item.OrificeDiameterMm ? `ปากจ่าย ${item.OrificeDiameterMm} มม.` : '-'}
                          {item.DischargeCoeff ? ` (Cd=${item.DischargeCoeff})` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-200">
                        <div className="font-bold text-slate-800">
                          {formatThaiTimeOnly(item.FlushStartTime)} – {formatThaiTimeOnly(item.FlushEndTime)}
                        </div>
                        <div className="text-[11px] text-amber-700 font-semibold">
                          {item.DurationMinutes !== null && !isNaN(item.DurationMinutes)
                            ? `(${item.DurationMinutes.toFixed(2)} นาที)`
                            : '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right border-r border-slate-200 font-mono font-semibold text-slate-700">
                        {item.FlowRateM3PerHr !== null && !isNaN(item.FlowRateM3PerHr)
                          ? item.FlowRateM3PerHr.toFixed(2)
                          : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="font-mono font-extrabold text-blue-700 text-sm">
                          {item.FlushVolumeM3 !== null && !isNaN(item.FlushVolumeM3)
                            ? item.FlushVolumeM3.toFixed(3)
                            : '-'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredLogs.length > 0 && (
                <tfoot>
                  <tr className="bg-sky-50 border-t-2 border-sky-800 font-bold text-slate-900">
                    <td colSpan={4} className="py-2.5 px-3 text-right">
                      รวมทั้งสิ้น ({summaryStats.totalPoints} รายการ)
                    </td>
                    <td className="py-2.5 px-3 text-center text-amber-800">
                      {summaryStats.totalDurationMinutes.toFixed(2)} นาที
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500">-</td>
                    <td className="py-2.5 px-3 text-right font-mono text-blue-800 text-sm">
                      {summaryStats.totalVolumeM3.toFixed(3)} ลบ.ม.
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* 📸 ส่วนภาคผนวกภาพถ่ายจากคอลัมน์ P, Q, R (PhotoBeforeUrl / PhotoDuringUrl / PhotoAfterUrl) */}
        {showPhotoEvidence && filteredLogs.length > 0 && (
          <div className="space-y-4 pt-3 border-t border-slate-200">
            <h3 className="keep-with-next text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-orange-600" />
              ภาพถ่ายประกอบการระบายตะกอน (ก่อนระบาย / ระหว่างระบาย / หลังระบาย)
            </h3>

            <div className="space-y-4">
              {filteredLogs.map((item, idx) => {
                const beforeUrl = normalizeDriveImageUrl(item.PhotoBeforeUrl);
                const duringUrl = normalizeDriveImageUrl(item.PhotoDuringUrl);
                const afterUrl = normalizeDriveImageUrl(item.PhotoAfterUrl);

                return (
                  <div
                    key={`photo-card-${item.FlushID || idx}`}
                    className="page-break-inside-avoid border border-slate-300 rounded-2xl p-4 bg-slate-50/40 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="bg-sky-800 text-white text-xs font-bold px-2.5 py-0.5 rounded-lg">
                          รายการที่ {idx + 1}
                        </span>
                        <span className="font-mono font-bold text-sm text-slate-900">
                          รหัสจุดดับเพลิง: {item.HydrantCode || '-'}
                        </span>
                        {item.FlushID && (
                          <span className="text-[11px] font-mono text-slate-500">
                            ({item.FlushID})
                          </span>
                        )}
                        <span className="text-xs font-semibold text-sky-700">
                          {item.DmaZone ? `• ${item.DmaZone}` : ''}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 font-semibold flex flex-wrap items-center gap-3">
                        <span>วันที่: {formatThaiDate(item.FlushStartTime)}</span>
                        <span>
                          เวลา: {formatThaiTimeOnly(item.FlushStartTime)} - {formatThaiTimeOnly(item.FlushEndTime)}
                        </span>
                        <span>
                          แรงดัน: {item.PressureBar !== null ? `${item.PressureBar.toFixed(2)} บาร์` : '-'}
                        </span>
                        <span className="text-blue-700 font-bold">
                          ปริมาณน้ำ: {item.FlushVolumeM3 !== null ? `${item.FlushVolumeM3.toFixed(3)} ลบ.ม.` : '-'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingRecord(item)}
                          className="no-print bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          แก้ไข
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: '1. ก่อนระบายตะกอน', url: beforeUrl },
                        { label: '2. ระหว่างระบายตะกอน', url: duringUrl },
                        { label: '3. หลังระบายตะกอน', url: afterUrl }
                      ].map((slot) => (
                        <div
                          key={slot.label}
                          className="bg-white border border-slate-200 rounded-xl p-2 flex flex-col items-center"
                        >
                          <div className="w-full h-36 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center border border-slate-100">
                            {slot.url ? (
                              <img
                                src={slot.url}
                                alt={slot.label}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="text-center text-slate-400 p-2">
                                <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-50" />
                                <span className="text-[10px]">ไม่มีภาพถ่ายในระบบ</span>
                              </div>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-slate-700 mt-1.5">
                            {slot.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ✍️ ส่วนลงนามรับรองรายงานท้ายหน้ากระดาษ */}
        <div className="page-break-inside-avoid pt-8 grid grid-cols-2 gap-8 text-xs text-slate-700">
          <div className="text-center space-y-6">
            <p>ลงชื่อ ...................................................... ผู้ปฏิบัติงาน/ผู้รายงาน</p>
            <div>
              <p className="font-bold text-slate-900">
                ({inspectorName.trim() || '......................................................'})
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">ตำแหน่ง ......................................................</p>
            </div>
          </div>

          <div className="text-center space-y-6">
            <p>ลงชื่อ ...................................................... ผู้ตรวจสอบ/หัวหน้างาน</p>
            <div>
              <p className="font-bold text-slate-900">(......................................................)</p>
              <p className="text-[11px] text-slate-500 mt-0.5">การประปาส่วนภูมิภาคสาขานครพนม</p>
            </div>
          </div>
        </div>
      </div>

      {/* 🪟 ป๊อบอัพ (Modal) สำหรับแก้ไขแรงดัน ปากจ่าย เวลา และรูปภาพ */}
      {editingRecord && (
        <EditFlushRecordModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
          onSave={handleSaveEditedRecord}
        />
      )}
    </div>
  );
}
