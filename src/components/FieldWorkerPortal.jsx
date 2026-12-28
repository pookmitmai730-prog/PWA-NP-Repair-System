import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Lock,
  Wrench,
  LogOut,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  User,
  Phone,
  MapPin,
  Image as ImageIcon,
  ExternalLink,
  Navigation,
  Truck,
  RotateCcw,
  Search,
  X,
  Edit3,
  Plus,
  Save,
  Loader2,
  Camera,
  Send,
  Crosshair,
  Layers,
  Eye,
  EyeOff,
  Flame
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';

// ⚠️ ตรวจสอบ URL ของ Web App และไฟล์ GeoPackage จุดดับเพลิงให้ตรงกับโปรเจกต์ของคุณ
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";
const FIREHYDRANT_GPKG_URL = "/B5522027_FIREHYDRANT.gpkg";

const THAI_MONTHS = {
  'ม.ค.': 0, 'มกราคม': 0,
  'ก.พ.': 1, 'กุมภาพันธ์': 1,
  'มี.ค.': 2, 'มีนาคม': 2,
  'เม.ย.': 3, 'เมษายน': 3,
  'พ.ค.': 4, 'พฤษภาคม': 4,
  'มิ.ย.': 5, 'มิถุนายน': 5,
  'ก.ค.': 6, 'กรกฎาคม': 6,
  'ส.ค.': 7, 'สิงหาคม': 7,
  'ก.ย.': 8, 'กันยายน': 8,
  'ต.ค.': 9, 'ตุลาคม': 9,
  'พ.ย.': 10, 'พฤศจิกายน': 10,
  'ธ.ค.': 11, 'ธันวาคม': 11
};

const THAI_FULL_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

const DEFAULT_EQUIPMENT_LIST = [
  { id: 1, name: 'ข้อต่อตรง HDPE', unit: 'ตัว' },
  { id: 2, name: 'ข้องอ 90 HDPE', unit: 'ตัว' },
  { id: 3, name: 'แคลมป์รัดแยก (Saddle)', unit: 'ตัว' },
  { id: 4, name: 'เทปพันเกลียว', unit: 'ม้วน' },
  { id: 5, name: 'กาวทาท่อ PVC', unit: 'กระป๋อง' },
  { id: 6, name: 'ข้อต่อตรง PVC', unit: 'ตัว' },
  { id: 7, name: 'ซ่อมแตกรั่ว (Repair Clamp)', unit: 'ตัว' }
];

const pipeTypes = ['HDPE', 'PVC', 'ST', 'GSP', 'AC', 'DI','PB' 'อื่นๆ'];
const pipeSizes = ['20', '25', '32', '40', '50', '63', '75', '80', '90', '100', '110', '150', '160', '200', '225', '250', '300', '315', '350', '400', '500', 'อื่นๆ'];
const unrepairableReasons = [
  'น้ำท่วมขัง / ระดับน้ำสูง',
  'ติดอุปสรรคสิ่งปลูกสร้าง / แนวสายไฟ',
  'รอรถขุด / เครื่องจักรหนักสนับสนุน',
  'ไม่มีอุปกรณ์ / อะไหล่เฉพาะทาง',
  'ติดต่อผู้แจ้งไม่ได้ / ไม่พบจุดรั่ว',
  'อื่นๆ (ระบุในรายละเอียด)'
];

// 📍 ไอคอนสำหรับแผนที่ Leaflet
const smallRedDotIcon = L.divIcon({
  className: 'custom-red-dot',
  html: `<div style="width:14px;height:14px;background:#ef4444;border:2px solid #ffffff;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  popupAnchor: [0, -8]
});

const smallGreenDotIcon = L.divIcon({
  className: 'custom-green-dot',
  html: `<div style="width:14px;height:14px;background:#10b981;border:2px solid #ffffff;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  popupAnchor: [0, -8]
});

const fireHydrantIcon = L.icon({
  iconUrl: '/Firehydrant100.png', // วางไฟล์ไว้ในโฟลเดอร์ public/Firehydrant100.png
  iconSize: [6, 8],            // ปรับขนาดไอคอนได้ตามต้องการ [กว้าง, สูง]
  iconAnchor: [14, 14],          // จุดกึ่งกลางของไอคอน (ครึ่งหนึ่งของ iconSize)
  popupAnchor: [0, -14],         // ตำแหน่งที่ Popup จะเด้งขึ้นด้านบนไอคอน
  className: 'custom-hydrant-img'
});

const userLocationIcon = L.divIcon({
  className: 'custom-user-location',
  html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
    <span style="position:absolute;width:20px;height:20px;border-radius:50%;background:rgba(37,99,235,0.28);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>
    <span style="position:relative;width:12px;height:12px;border-radius:50%;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></span>
  </div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
  popupAnchor: [0, -10]
});

// 🧭 คอนโทรลเลอร์สำหรับเลื่อนแผนที่ไปยังตำแหน่งปัจจุบันเมื่อกดปุ่ม "ตำแหน่งฉัน" หรือโหลดครั้งแรก
function MapCenterController({ userLocation, shouldCenter, onCentered }) {
  const map = useMap();
  useEffect(() => {
    if (shouldCenter && userLocation?.lat && userLocation?.lng) {
      map.flyTo([userLocation.lat, userLocation.lng], 15, { duration: 1.0 });
      onCentered();
    }
  }, [shouldCenter, userLocation, map, onCentered]);
  return null;
}

// ฟังก์ชันบีบอัดรูปภาพก่อนอัปโหลด
const compressImage = (file, maxWidth = 1024, quality = 0.7) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

// ===== ฟังก์ชันช่วยอ่านไฟล์ GeoPackage (.gpkg) ด้วย sql.js และ WKB =====
const pickAttrValue = (attrs, candidates) => {
  if (!attrs) return '';
  const keys = Object.keys(attrs);
  for (const cand of candidates) {
    const found = keys.find((k) => k.toLowerCase() === cand.toLowerCase());
    if (found !== undefined && attrs[found] !== null && attrs[found] !== undefined && String(attrs[found]).trim() !== '') {
      return attrs[found];
    }
  }
  return '';
};

const createWkbReader = (rawBytes) => {
  if (!rawBytes || rawBytes.length < 8) return null;
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // ข้ามส่วนหัว GeoPackage Binary (GP)
  let offset = 0;
  if (bytes[0] === 0x47 && bytes[1] === 0x50) {
    const flags = bytes[3];
    const envelopeIndicator = (flags >> 1) & 0x07;
    const envelopeSizes = [0, 32, 48, 48, 64];
    offset = 8 + (envelopeSizes[envelopeIndicator] || 0);
  }

  if (offset + 5 > bytes.length) return null;

  const readPointCoords = (le, hasZ, hasM) => {
    const x = view.getFloat64(offset, le); offset += 8;
    const y = view.getFloat64(offset, le); offset += 8;
    if (hasZ) offset += 8;
    if (hasM) offset += 8;
    return [y, x]; // คืนค่า [lat, lng] สำหรับ Leaflet
  };

  return {
    view,
    bytes,
    getOffset: () => offset,
    setOffset: (v) => { offset = v; },
    readUint8: () => { const v = view.getUint8(offset); offset += 1; return v; },
    readUint32: (le) => { const v = view.getUint32(offset, le); offset += 4; return v; },
    readPointCoords,
    readGeomHeader: () => {
      if (offset + 5 > bytes.length) return null;
      const le = view.getUint8(offset) === 1; offset += 1;
      const rawType = view.getUint32(offset, le); offset += 4;
      let geomType = rawType;
      let hasZ = false;
      let hasM = false;
      if (rawType >= 3000) { geomType = rawType - 3000; hasZ = true; hasM = true; }
      else if (rawType >= 2000) { geomType = rawType - 2000; hasM = true; }
      else if (rawType >= 1000) { geomType = rawType - 1000; hasZ = true; }
      else {
        hasZ = (rawType & 0x80000000) !== 0;
        hasM = (rawType & 0x40000000) !== 0;
        const hasSrid = (rawType & 0x20000000) !== 0;
        geomType = rawType & 0xff;
        if (hasSrid) offset += 4;
      }
      return { le, geomType, hasZ, hasM };
    }
  };
};

const parseGeoPackagePoint = (rawBytes) => {
  const reader = createWkbReader(rawBytes);
  if (!reader) return null;

  const readPoint = () => {
    const hdr = reader.readGeomHeader();
    if (!hdr) return null;
    if (hdr.geomType === 1) {
      return reader.readPointCoords(hdr.le, hdr.hasZ, hdr.hasM);
    }
    if (hdr.geomType === 4) {
      const count = reader.readUint32(hdr.le);
      for (let i = 0; i < count; i++) {
        const pt = readPoint();
        if (pt) return pt;
      }
    }
    return null;
  };

  return readPoint();
};

const withGpkgDatabase = async (url, callback) => {
  const SQL = await initSqlJs({
    locateFile: () => sqlWasmUrl
  });

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`โหลดไฟล์ ${url} ไม่สำเร็จ (HTTP ${response.status})`);
  }

  const buffer = await response.arrayBuffer();
  const db = new SQL.Database(new Uint8Array(buffer));

  try {
    const contentRes = db.exec("SELECT table_name FROM gpkg_contents WHERE data_type = 'features' LIMIT 1");
    if (!contentRes.length || !contentRes[0].values.length) {
      throw new Error(`ไม่พบตารางข้อมูลแผนที่ (features) ในไฟล์ ${url}`);
    }
    const tableName = contentRes[0].values[0][0];

    const geomColRes = db.exec(`SELECT column_name FROM gpkg_geometry_columns WHERE table_name = '${String(tableName).replace(/'/g, "''")}' LIMIT 1`);
    const geomCol = (geomColRes.length && geomColRes[0].values.length)
      ? geomColRes[0].values[0][0]
      : 'geom';

    const rowsRes = db.exec(`SELECT * FROM "${String(tableName).replace(/"/g, '""')}"`);
    if (!rowsRes.length) return [];

    const { columns, values } = rowsRes[0];
    const geomIdx = columns.indexOf(geomCol);
    if (geomIdx === -1) {
      throw new Error(`ไม่พบคอลัมน์เรขาคณิต (${geomCol}) ในตาราง ${tableName}`);
    }

    return callback({ columns, values, geomIdx });
  } finally {
    db.close();
  }
};

const extractFeatureAttrs = (columns, row, geomIdx) => {
  const attrs = {};
  columns.forEach((col, cIdx) => {
    if (cIdx !== geomIdx) attrs[col] = row[cIdx];
  });
  return attrs;
};

const loadFireHydrantsFromGpkg = async (url) => {
  return withGpkgDatabase(url, ({ columns, values, geomIdx }) => {
    const hydrants = [];
    values.forEach((row, idx) => {
      const point = parseGeoPackagePoint(row[geomIdx]);
      if (!point || isNaN(point[0]) || isNaN(point[1])) return;
      const attrs = extractFeatureAttrs(columns, row, geomIdx);
      const hydrantCode = pickAttrValue(attrs, ['hydrantcode', 'hydrant_code', 'code', 'id', 'fid']) || '-';
      const hydrantSize = pickAttrValue(attrs, ['size', 'hydrantsize', 'hydrant_size', 'diameter', 'dn']) || '-';
      hydrants.push({
        id: `hydrant-${idx}-${hydrantCode}`,
        lat: point[0],
        lng: point[1],
        hydrantCode: String(hydrantCode),
        hydrantSize: String(hydrantSize)
      });
    });
    return hydrants;
  });
};

// ฟังก์ชันแปลงข้อมูลจุดดับเพลิงจาก JSON/GeoJSON หรือ GPKG Array (รองรับทั้งไฟล์ JSON และ GeoJSON)
const parseHydrantFeatures = (rawData) => {
  if (!rawData) return [];
  const features = Array.isArray(rawData)
    ? rawData
    : Array.isArray(rawData.features)
      ? rawData.features
      : [];

  return features
    .map((f, idx) => {
      const props = f.properties || f;
      let lat = parseFloat(props.lat ?? props.latitude ?? props.Latitude ?? f.lat);
      let lng = parseFloat(props.lng ?? props.longitude ?? props.Longitude ?? f.lng);

      if ((isNaN(lat) || isNaN(lng)) && f.geometry && Array.isArray(f.geometry.coordinates)) {
        lng = parseFloat(f.geometry.coordinates[0]);
        lat = parseFloat(f.geometry.coordinates[1]);
      }

      if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return null;

      return {
        id: props.id || props.OBJECTID || props.HydrantCode || `hydrant-${idx}`,
        hydrantCode: props.HydrantCode || props.hydrantCode || props.code || props.CODE || '-',
        hydrantSize: props.Size || props.size || props.HydrantSize || '-',
        lat,
        lng
      };
    })
    .filter(Boolean);
};

export default function Field2({ jobs = [], teams = [], onUpdateJobStatus, onJobCreated, onLogout }) {
  const [currentTeam, setCurrentTeam] = useState(() => localStorage.getItem('pwa_worker_team') || '');
  const [teamListFromSheet, setTeamListFromSheet] = useState([]);
  const [isLoadingTeams, setIsLoadingTeams] = useState(false);

  const [activeTab, setActiveTab] = useState('assigned'); // 'assigned' | 'dma' | 'map'
  const [selectedJob, setSelectedJob] = useState(null);
  const [editingPhotoJob, setEditingPhotoJob] = useState(null);
  const [completedSearchTerm, setCompletedSearchTerm] = useState('');

  const [equipmentList, setEquipmentList] = useState(DEFAULT_EQUIPMENT_LIST);
  const [isLoadingEquipment, setIsLoadingEquipment] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [selectedEquipmentItem, setSelectedEquipmentItem] = useState(null);
  const [equipmentQuantity, setEquipmentQuantity] = useState(1);
  const [equipmentUnitInput, setEquipmentUnitInput] = useState('');
  const [selectedEquipmentList, setSelectedEquipmentList] = useState([]);

  const [notes, setNotes] = useState('');
  const [pipeType, setPipeType] = useState('HDPE');
  const [pipeSize, setPipeSize] = useState('110');
  const [images, setImages] = useState({ before: [], inProgress: [], after: [] });
  const [coords, setCoords] = useState({ lat: null, lng: null });
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isNoEquipmentUsed, setIsNoEquipmentUsed] = useState(false);
  const [isSurfaceRestored, setIsSurfaceRestored] = useState(false);
  const [isUnrepairable, setIsUnrepairable] = useState(false);
  const [unrepairableReasonType, setUnrepairableReasonType] = useState(unrepairableReasons[0]);
  const [customUnrepairableReason, setCustomUnrepairableReason] = useState('');
  const [unrepairableDetails, setUnrepairableDetails] = useState('');

  const [isAdHocModalOpen, setIsAdHocModalOpen] = useState(false);
  const [adHocData, setAdHocData] = useState({
    receivedNo: '',
    reporterName: '',
    phone: '',
    location: '',
    complaintTopicType: 'ท่อแตกรั่ว',
    customComplaintTopic: '',
    urgency: 'ด่วน'
  });

  const [pageOpenedAtMs] = useState(() => Date.now());

  // 🗺️ State สำหรับแท็บ "แผนที่จุดรับแจ้ง"
  const defaultCenter = [17.4135, 104.7912];
  const [mapLayerMode, setMapLayerMode] = useState('streets');
  const [showPendingMarkers, setShowPendingMarkers] = useState(true);
  const [showCompletedMarkers, setShowCompletedMarkers] = useState(false); // ซ่อนสีเขียวไว้ก่อน
  const [showFireHydrants, setShowFireHydrants] = useState(false);    // ซ่อนดับเพลิงไว้ก่อน
  const [fireHydrants, setFireHydrants] = useState([]);
  const [loadingHydrants, setLoadingHydrants] = useState(false);
  const [hydrantsError, setHydrantsError] = useState('');
  const hasLoadedHydrantsRef = useRef(false);

  // 📡 State สำหรับตำแหน่งปัจจุบัน (Real-time GPS)
  const [userLocation, setUserLocation] = useState({ lat: null, lng: null, accuracy: null, updatedAt: '' });
  const [userLocationError, setUserLocationError] = useState('');
  const [shouldCenterMap, setShouldCenterMap] = useState(false);
  const hasInitialCenteredRef = useRef(false);

  // 🔥 โหลดข้อมูลจุดดับเพลิงจากไฟล์ .gpkg ด้วย sql.js
  const fetchFireHydrants = async () => {
    setLoadingHydrants(true);
    setHydrantsError('');
    try {
      const hydrants = await loadFireHydrantsFromGpkg(FIREHYDRANT_GPKG_URL);
      hasLoadedHydrantsRef.current = true;
      setFireHydrants(hydrants);
    } catch (error) {
      console.error("Error loading fire hydrant file:", error);
      setHydrantsError(error?.message || `ไม่สามารถโหลดไฟล์ ${FIREHYDRANT_GPKG_URL} ได้`);
      setFireHydrants([]);
    } finally {
      setLoadingHydrants(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'map' && showFireHydrants && !hasLoadedHydrantsRef.current) {
      fetchFireHydrants();
    }
  }, [activeTab, showFireHydrants]);

  // 📡 ติดตามตำแหน่งปัจจุบัน (Real-time GPS watchPosition) เมื่อเปิดแท็บ "แผนที่จุดรับแจ้ง"
  useEffect(() => {
    if (activeTab !== 'map') return;
    if (!navigator.geolocation) {
      setUserLocationError('อุปกรณ์หรือเบราว์เซอร์ไม่รองรับการระบุตำแหน่ง GPS');
      return;
    }

    setUserLocationError('');
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const nextLoc = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          updatedAt: new Date().toLocaleTimeString('th-TH', { hour12: false })
        };
        setUserLocation(nextLoc);
        setUserLocationError('');

        if (!hasInitialCenteredRef.current) {
          setShouldCenterMap(true);
          hasInitialCenteredRef.current = true;
        }
      },
      (error) => {
        console.error('GPS Watch Error:', error);
        setUserLocationError('ไม่สามารถระบุตำแหน่งปัจจุบันได้ กรุณาเปิด GPS และอนุญาตสิทธิ์เข้าถึงตำแหน่ง');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [activeTab]);

  // 🧭 ฟังก์ชันเปิดระบบนำทางแบบทันสมัย (Google Maps Directions พร้อมจุดเริ่มต้นเป็นตำแหน่งปัจจุบันถ้ามี)
  const buildNavigationUrl = (destLat, destLng) => {
    if (userLocation?.lat && userLocation?.lng) {
      return `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${destLat},${destLng}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`;
  };

  // 📲 แจ้งเตือนรายงานไปยัง Telegram เฉพาะตอนช่างปิดงาน / บันทึกผลซ่อม (ไม่เรียกตอนแก้ไขใบงานที่ปิดแล้ว)
  const sendCloseJobTelegramReport = async (jobPayload) => {
    const statusLabel = jobPayload.status === 'UNREPAIRABLE'
      ? '⚠️ *รายงานซ่อมไม่ได้ (ระบบ กปภ.)* ⚠️'
      : '✅ *แจ้งปิดงานซ่อมสำเร็จ (กปภ.)* ✅';

    const latVal = jobPayload.latitude || '';
    const lngVal = jobPayload.longitude || '';
    const mapLinkText = latVal && lngVal
      ? `\n📍 [คลิกเปิดดูตำแหน่งบน Google Maps](https://www.google.com/maps?q=${latVal},${lngVal})`
      : '';

    const pipeSummaryText = jobPayload.pipeSize && jobPayload.pipeSize !== '-'
      ? `${jobPayload.pipeType || '-'} (${jobPayload.pipeSize} มม.)`
      : (jobPayload.pipeType || '-');

    const firstPhoto = Array.isArray(jobPayload.afterImg) && jobPayload.afterImg.length > 0
      ? jobPayload.afterImg[0]
      : (typeof jobPayload.afterImg === 'string' && jobPayload.afterImg.trim() !== ''
        ? jobPayload.afterImg.split(',')[0].trim()
        : '');

    const messageLines = [
      statusLabel,
      '',
      `📌 *เลขที่รับแจ้ง:* \`${jobPayload.receivedNo || '-'}\``,
      `📍 *สถานที่:* ${jobPayload.location || '-'}${mapLinkText}`,
      `🔧 *ปัญหา:* ${jobPayload.issueType || '-'}`,
      `🚰 *ชนิด/ขนาดท่อ:* ${pipeSummaryText}`,
      `🛠 *อุปกรณ์/รายละเอียด:* ${jobPayload.equipment || '-'}`,
      `👷‍♂️ *ทีมซ่อมผู้ปฏิบัติงาน:* ${jobPayload.technician || '-'}`,
      `🕒 *เวลาปิดงาน:* ${jobPayload.closedAt || '-'}`,
      ...(firstPhoto && firstPhoto.startsWith('http') ? ['', `🔗 [คลิกดูรูปภาพ/ผลการซ่อม](${firstPhoto})`] : [])
    ];

    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'send_telegram_close_job',
          message: messageLines.join('\n'),
          jobData: jobPayload
        })
      });
    } catch (tgErr) {
      console.error("Error sending Telegram report:", tgErr);
    }
  };

  const convertGoogleDriveUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    const cleanUrl = url.trim();
    const match = cleanUrl.match(/\/d\/([a-zA-Z0-9_-]+)|id=([a-zA-Z0-9_-]+)/);
    if (match && (match[1] || match[2])) {
      const fileId = match[1] || match[2];
      return `https://lh3.googleusercontent.com/d/${fileId}=s800`;
    }
    return cleanUrl;
  };

  const parseImages = (imgData) => {
    if (!imgData) return [];
    try {
      let extractedUrls = [];
      if (Array.isArray(imgData)) {
        extractedUrls = imgData.filter(url => url && typeof url === 'string' && url.trim() !== '');
      } else if (typeof imgData === 'string') {
        let cleanData = imgData.trim();
        if (cleanData === '' || cleanData === '-') return [];

        if (cleanData.startsWith('[')) {
          try {
            const parsed = JSON.parse(cleanData);
            if (Array.isArray(parsed)) {
              extractedUrls = parsed.filter(url => url && typeof url === 'string' && url.trim() !== '');
            }
          } catch (e) {
            extractedUrls = [cleanData];
          }
        } else if (cleanData.includes('\n') || cleanData.includes(',') || cleanData.includes(' ')) {
          extractedUrls = cleanData.split(/[\n,\s]+/).map(u => u.trim()).filter(u => u !== '');
        } else {
          extractedUrls = [cleanData];
        }
      }

      const formattedUrls = extractedUrls.map(u => convertGoogleDriveUrl(u));
      return Array.from(new Set(formattedUrls));
    } catch (e) {
      console.error("Error parsing images:", e);
    }
    return [];
  };

  useEffect(() => {
    const fetchEquipmentFromSheets = async () => {
      setIsLoadingEquipment(true);
      try {
        const response = await fetch(`${WEB_APP_URL}?action=equipment`);
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          setEquipmentList(data);
        } else {
          setEquipmentList(DEFAULT_EQUIPMENT_LIST);
        }
      } catch (err) {
        console.error("Error fetching equipment:", err);
        setEquipmentList(DEFAULT_EQUIPMENT_LIST);
      } finally {
        setIsLoadingEquipment(false);
      }
    };

    const fetchTeamsFromSheet = async () => {
      setIsLoadingTeams(true);
      try {
        const response = await fetch(`${WEB_APP_URL}?action=teams`);
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          setTeamListFromSheet(data);
        }
      } catch (err) {
        console.error("Error fetching teams:", err);
      } finally {
        setIsLoadingTeams(false);
      }
    };

    fetchEquipmentFromSheets();
    fetchTeamsFromSheet();
  }, []);

  const handleSearchEquipmentChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (selectedEquipmentItem) {
      const matchedName = String(
        selectedEquipmentItem.name || selectedEquipmentItem.itemName || selectedEquipmentItem.อุปกรณ์ || ''
      ).trim();
      if (value.trim() !== matchedName) {
        setSelectedEquipmentItem(null);
      }
    }
    
    if (!value || !value.trim()) {
      setSuggestions([]);
    } else {
      const query = value.trim().toLowerCase();
      const filtered = equipmentList
        .filter(item => {
          const itemName = String(
            item.name || item.itemName || item.ชื่ออุปกรณ์ || item.รายการ || item.อุปกรณ์ || ''
          ).trim().toLowerCase();
          return itemName.includes(query);
        })
        .sort((a, b) => {
          const nameA = String(a.name || a.itemName || a.อุปกรณ์ || '').toLowerCase();
          const nameB = String(b.name || b.itemName || b.อุปกรณ์ || '').toLowerCase();
          if (nameA.startsWith(query) && !nameB.startsWith(query)) return -1;
          if (!nameA.startsWith(query) && nameB.startsWith(query)) return 1;
          return nameA.localeCompare(nameB, 'th');
        });
      
      setSuggestions(filtered);
    }
  };

  const handleSelectEquipmentSuggestion = (item) => {
    const itemName = item.name || item.itemName || item.อุปกรณ์ || '';
    const itemUnit = item.unit || item.หน่วยนับ || item.หน่วย || '';
    setSelectedEquipmentItem(item);
    setSearchTerm(itemName);
    setEquipmentUnitInput(itemUnit);
    setSuggestions([]);
  };

  const handleAddEquipmentToList = () => {
    if (!searchTerm.trim()) {
      alert("กรุณาพิมพ์หรือเลือกชื่ออุปกรณ์");
      return;
    }

    const itemName = searchTerm.trim();
    const fallbackUnit = selectedEquipmentItem
      ? (selectedEquipmentItem.unit || selectedEquipmentItem.หน่วยนับ || selectedEquipmentItem.หน่วย || 'หน่วย')
      : 'หน่วย';
    const itemUnit = (equipmentUnitInput || '').trim() || fallbackUnit;

    const newItem = {
      id: Date.now(),
      name: itemName,
      quantity: Number(equipmentQuantity) || 1,
      unit: itemUnit
    };

    const updatedList = [...selectedEquipmentList, newItem];
    setSelectedEquipmentList(updatedList);

    const summaryText = updatedList.map(i => `${i.name} (${i.quantity} ${i.unit})`).join(', ');
    setNotes(summaryText);

    setSearchTerm('');
    setSelectedEquipmentItem(null);
    setEquipmentUnitInput('');
    setEquipmentQuantity(1);
    setSuggestions([]);
  };

  const handleRemoveEquipmentItem = (id) => {
    const updatedList = selectedEquipmentList.filter(item => item.id !== id);
    setSelectedEquipmentList(updatedList);
    const summaryText = updatedList.map(i => `${i.name} (${i.quantity} ${i.unit})`).join(', ');
    setNotes(summaryText);
  };

  const handleClearAllEquipment = () => {
    if (selectedEquipmentList.length === 0) return;
    if (window.confirm("คุณต้องการยกเลิกอุปกรณ์ที่เลือกทั้งหมดใช่หรือไม่?")) {
      setSelectedEquipmentList([]);
      setNotes('');
    }
  };

  const handleToggleNoEquipment = (checked) => {
    setIsNoEquipmentUsed(checked);
    if (checked) {
      setIsSurfaceRestored(false);
      setSelectedEquipmentList([]);
      setSearchTerm('');
      setEquipmentUnitInput('');
      setNotes('น้ำไหลปกติแล้ว ไม่ได้ใช้อุปกรณ์');
    } else {
      setNotes('');
    }
  };

  const handleToggleSurfaceRestored = (checked) => {
    setIsSurfaceRestored(checked);
    if (checked) {
      setIsNoEquipmentUsed(false);
      setSelectedEquipmentList([]);
      setSearchTerm('');
      setEquipmentUnitInput('');
      setNotes('ซ่อมคืนผิวหลังซ่อมท่อเรียบร้อยแล้ว');
    } else {
      setNotes('');
    }
  };

  const handleLogin = (teamName) => {
    setCurrentTeam(teamName);
    localStorage.setItem('pwa_worker_team', teamName);
  };

  const handleLogoutAction = () => {
    setCurrentTeam('');
    localStorage.removeItem('pwa_worker_team');
    localStorage.removeItem('pwa_worker_pos');
    localStorage.removeItem('pwa_worker_phone');
    setSelectedJob(null);
    setEditingPhotoJob(null);
    setActiveTab('assigned');
    if (onLogout) {
      onLogout();
    }
  };

  const generateAutoReceivedNo = () => {
    const now = new Date();
    const thaiTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    
    const yy = String(thaiTime.getFullYear()).slice(-2);
    const mm = String(thaiTime.getMonth() + 1).padStart(2, '0');
    const dd = String(thaiTime.getDate()).padStart(2, '0');
    const hh = String(thaiTime.getHours()).padStart(2, '0');
    const min = String(thaiTime.getMinutes()).padStart(2, '0');
    const dateCode = `${yy}${mm}${dd}-${hh}${min}`;

    const runningNo = String((jobs ? jobs.length : 0) + 1).padStart(2, '0');
    const teamShortName = currentTeam || 'ทีมช่าง';

    return `${teamShortName}-${dateCode}-${runningNo}`;
  };

  const handleOpenAdHocModal = () => {
    setAdHocData({
      receivedNo: generateAutoReceivedNo(),
      reporterName: '',
      phone: '',
      location: '',
      complaintTopicType: 'ท่อแตกรั่ว',
      customComplaintTopic: '',
      urgency: 'ด่วน'
    });
    setIsAdHocModalOpen(true);
  };

  const getUrgencyWeight = (urgency) => {
    const u = String(urgency || '').trim();
    if (u === 'ด่วนมาก') return 3;
    if (u === 'ด่วน') return 2;
    return 1;
  };

  const getRawReceivedDate = (job) => {
    return (
      job?.receivedAt ||
      job?.ReceivedAt ||
      job?.Timestamp ||
      job?.timestamp ||
      job?.createdAt ||
      job?.CreatedAt ||
      job?.reportDate ||
      job?.ReportDate ||
      ''
    );
  };

  const parseReceivedTimestamp = (job) => {
    const raw = getRawReceivedDate(job);
    if (!raw || raw === '-') return 0;

    if (raw instanceof Date) {
      const t = raw.getTime();
      return isNaN(t) ? 0 : t;
    }

    const str = String(raw).trim();
    if (!str) return 0;

    const thaiMatch = str.match(/(\d{1,2})\s+([ก-์\.]+)\s+(\d{4})(?:\s*(?:เวลา)?\s*(\d{1,2})[:\.](\d{2})(?:[:\.](\d{2}))?)?/);
    if (thaiMatch) {
      const day = parseInt(thaiMatch[1], 10);
      const monthName = thaiMatch[2].trim();
      const monthIndex = THAI_MONTHS[monthName];
      let year = parseInt(thaiMatch[3], 10);
      if (year > 2400) year -= 543;
      const hours = thaiMatch[4] ? parseInt(thaiMatch[4], 10) : 0;
      const minutes = thaiMatch[5] ? parseInt(thaiMatch[5], 10) : 0;
      const seconds = thaiMatch[6] ? parseInt(thaiMatch[6], 10) : 0;

      if (monthIndex !== undefined && !isNaN(day) && !isNaN(year)) {
        const d = new Date(year, monthIndex, day, hours, minutes, seconds);
        if (!isNaN(d.getTime())) return d.getTime();
      }
    }

    if (str.includes('/') && !str.includes('T')) {
      const [datePart, timePart] = str.split(/\s+/);
      const parts = datePart.split('/');
      if (parts.length === 3) {
        let day = parseInt(parts[0], 10);
        let month = parseInt(parts[1], 10);
        let year = parseInt(parts[2], 10);
        if (year > 2400) year -= 543;
        if (month > 12 && day <= 12) {
          const tmp = day;
          day = month;
          month = tmp;
        }
        const mm = String(month).padStart(2, '0');
        const dd = String(day).padStart(2, '0');
        const timeStr = timePart ? timePart.replace(/\./g, ':') : '00:00:00';
        const parsed = new Date(`${year}-${mm}-${dd}T${timeStr}`).getTime();
        if (!isNaN(parsed)) return parsed;
      }
    }

    const ymdMatch = str.match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?(Z|[+-]\d{2}:?\d{2})?$/i);
    if (ymdMatch) {
      let year = parseInt(ymdMatch[1], 10);
      if (year < 1000) year = 2500 + year;
      if (year > 2400) year -= 543;

      const mm = String(parseInt(ymdMatch[2], 10)).padStart(2, '0');
      const dd = String(parseInt(ymdMatch[3], 10)).padStart(2, '0');
      const rawTime = ymdMatch[4] || '00:00:00';
      const timeWithoutMs = rawTime.split('.')[0];
      const normalizedTime = timeWithoutMs.length === 5 ? `${timeWithoutMs}:00` : timeWithoutMs;
      const tzSuffix = ymdMatch[5] ? ymdMatch[5].toUpperCase() : '';

      const isoCandidate = `${String(year).padStart(4, '0')}-${mm}-${dd}T${normalizedTime}${tzSuffix}`;
      const parsed = new Date(isoCandidate).getTime();
      if (!isNaN(parsed)) return parsed;
    }

    const ts = new Date(str).getTime();
    return isNaN(ts) ? 0 : ts;
  };

  const formatReceivedDateDisplay = (job) => {
    const raw = getRawReceivedDate(job);
    if (!raw || String(raw).trim() === '' || String(raw).trim() === '-') {
      return 'ไม่ระบุวันที่รับแจ้ง';
    }

    const str = String(raw).trim();
    const ts = parseReceivedTimestamp(job);

    if (ts > 0) {
      const hasTime =
        /(?:\d{1,2}[:\.]\d{2})/.test(str) ||
        str.includes('T') ||
        str.includes('เวลา');

      const isIsoWithZone = /T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(str);
      const displayDate = isIsoWithZone ? new Date(ts + 7 * 60 * 60 * 1000) : new Date(ts);

      const day = isIsoWithZone ? displayDate.getUTCDate() : displayDate.getDate();
      const monthIdx = isIsoWithZone ? displayDate.getUTCMonth() : displayDate.getMonth();
      const ceYear = isIsoWithZone ? displayDate.getUTCFullYear() : displayDate.getFullYear();
      const thaiYear = ceYear + 543;
      const monthName = THAI_FULL_MONTHS[monthIdx] || '';

      if (hasTime) {
        const hh = String(isIsoWithZone ? displayDate.getUTCHours() : displayDate.getHours()).padStart(2, '0');
        const mm = String(isIsoWithZone ? displayDate.getUTCMinutes() : displayDate.getMinutes()).padStart(2, '0');
        return `${day} ${monthName} ${thaiYear} เวลา ${hh}.${mm} น.`;
      }
      return `${day} ${monthName} ${thaiYear}`;
    }

    return str;
  };

  const getReceivedDurationInfo = (job) => {
    const receivedMs = parseReceivedTimestamp(job);
    if (!receivedMs || receivedMs <= 0) {
      return { days: 0, label: 'รับแจ้งมาแล้ว 0 วัน' };
    }

    const deviceNowMs = pageOpenedAtMs || new Date().getTime();
    const diffMs = Math.max(0, deviceNowMs - receivedMs);
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    return {
      days,
      label: `รับแจ้งมาแล้ว ${days} วัน`
    };
  };

  const sortJobsByUrgencyAndReceivedTime = (a, b) => {
    const urgencyA = a?.Notes || a?.notes || a?.urgency || a?.Urgency || 'ปกติ';
    const urgencyB = b?.Notes || b?.notes || b?.urgency || b?.Urgency || 'ปกติ';
    const weightA = getUrgencyWeight(urgencyA);
    const weightB = getUrgencyWeight(urgencyB);
    if (weightA !== weightB) return weightB - weightA;

    const timeA = parseReceivedTimestamp(a);
    const timeB = parseReceivedTimestamp(b);
    return timeA - timeB;
  };

  const getRawStatusValue = (job) => {
    if (!job || typeof job !== 'object') return '';
    if (job.Status !== undefined && job.Status !== null) return String(job.Status).trim();
    if (job.status !== undefined && job.status !== null) return String(job.status).trim();
    const matchedKey = Object.keys(job).find(k => k.toLowerCase().trim() === 'status');
    return matchedKey ? String(job[matchedKey] ?? '').trim() : '';
  };

  const isStatusComplete = (job) => {
    const rawStatus = getRawStatusValue(job).toLowerCase();
    return rawStatus === 'complete' || rawStatus === 'completed';
  };

  const getActionDmaValue = (job) => {
    if (!job || typeof job !== 'object') return '';
    const candidateKeys = ['ActionDma', 'actionDma', 'actionDMA', 'ACTIONDMA', 'action_dma', 'Action_Dma', 'dma', 'DMA'];
    let val = '';

    for (const key of candidateKeys) {
      if (job[key] !== undefined && job[key] !== null) {
        val = job[key];
        break;
      }
    }

    if (val === '') {
      const matchedKey = Object.keys(job).find(k => k.toLowerCase().replace(/[\s_-]/g, '') === 'actiondma');
      if (matchedKey) {
        val = job[matchedKey];
      }
    }

    const str = String(val ?? '').trim();
    if (!str || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined') {
      return '';
    }
    return str;
  };

  const stripTeamPhoneSuffix = (rawName) => {
    let text = String(rawName || '').trim();
    if (!text) return '';

    text = text.replace(/[\(\[（【]\s*(?:โทร\.?|เบอร์โทร|เบอร์|tel\.?|phone)?\s*[:\-]?\s*[0-9\-\s]{6,}\s*[\)\]）】]$/i, '');
    text = text.replace(/(?:\s+|[\-\–—\/|:,]+)\s*(?:โทร\.?|เบอร์โทร|เบอร์|tel\.?|phone)?\s*[:\-]?\s*0[0-9\-\s]{7,}$/i, '');
    text = text.replace(/\s+[0-9\-]{8,}$/, '');

    return text.replace(/\s+/g, ' ').trim().toLowerCase();
  };

  const sortDmaJobsByNameGroup = (a, b) => {
    const dmaA = getActionDmaValue(a);
    const dmaB = getActionDmaValue(b);
    const dmaCompare = dmaA.localeCompare(dmaB, 'th', { sensitivity: 'base' });
    if (dmaCompare !== 0) return dmaCompare;
    return sortJobsByUrgencyAndReceivedTime(a, b);
  };

  const normalizeStatus = (status) => {
    if (!status) return 'PENDING';
    const s = String(status).trim().toUpperCase();
    if (s === 'รอดำเนินการ' || s === 'PENDING') return 'PENDING';
    if (s === 'มอบหมายช่างแล้ว' || s === 'DISPATCHED') return 'DISPATCHED';
    if (s === 'กำลังดำเนินการซ่อม' || s === 'IN_PROGRESS') return 'IN_PROGRESS';
    if (s === 'ซ่อมไม่สำเร็จ' || s === 'UNREPAIRABLE') return 'UNREPAIRABLE';
    if (s === 'ซ่อมเสร็จสิ้น (ปิดงาน)' || s === 'ปิดงานแล้ว' || s === 'COMPLETED' || s === 'COMPLETE' || s === 'CLOSED') return 'COMPLETED';
    return s;
  };

  const isJobClosedOrCompleted = (job) => {
    if (!job) return true;
    const normStatus = normalizeStatus(job.status || job.Status);
    if (normStatus === 'COMPLETED' || normStatus === 'CLOSED') return true;
    const closedTime = String(job.closedAt || job.ClosedAt || job.completedAt || '').trim();
    if (closedTime && closedTime !== '-' && closedTime.toLowerCase() !== 'null') {
      return true;
    }
    return false;
  };

  const isTeamMatch = (rawAssignee, teamName) => {
    const assignee = String(rawAssignee || '').trim().toLowerCase();
    const myTeam = String(teamName || '').trim().toLowerCase();
    if (!myTeam) return true;
    if (!assignee) return false;
    return assignee === myTeam || assignee.includes(myTeam) || myTeam.includes(assignee);
  };

  const isDmaTeamMatch = (rawAssignee, teamName) => {
    const myTeamClean = stripTeamPhoneSuffix(teamName);
    if (!myTeamClean) return true;

    const assigneeClean = stripTeamPhoneSuffix(rawAssignee);
    if (!assigneeClean) return false;

    return assigneeClean === myTeamClean;
  };

  const activeJobs = (jobs || [])
    .filter(j => {
      if (!j || isJobClosedOrCompleted(j)) return false;
      const jobTech = j.technician || j.Technician || j.techName || '';
      const isMyTeam = isTeamMatch(jobTech, currentTeam);
      
      const currentNormStatus = normalizeStatus(j.status || j.Status);
      const isValidStatus = ['PENDING', 'DISPATCHED', 'IN_PROGRESS', 'UNREPAIRABLE'].includes(currentNormStatus);
      return isMyTeam && isValidStatus;
    })
    .sort(sortJobsByUrgencyAndReceivedTime);

  const dmaAssignedJobs = (jobs || [])
    .filter(j => {
      if (!j) return false;
      if (isStatusComplete(j)) return false;

      const actionDmaVal = getActionDmaValue(j);
      if (!actionDmaVal) return false;

      const jobTech = j.technician || j.Technician || j.techName || '';
      return isDmaTeamMatch(jobTech, currentTeam);
    })
    .sort(sortDmaJobsByNameGroup);

  const displayedJobsInCurrentTab = activeTab === 'dma' ? dmaAssignedJobs : activeJobs;

  // 🗺️ ข้อมูลจุดซ่อมสำหรับแท็บ "แผนที่จุดรับแจ้ง" (กรองเฉพาะงานของทีมที่ล็อกอินอยู่)
  const mapCompletedJobs = useMemo(() => {
    return (jobs || []).filter(job => {
      if (!job) return false;
      const status = (job.Status || job.status || '').toUpperCase();
      if (status !== 'COMPLETED' && status !== 'COMPLETE') return false;

      const jobTech = job.technician || job.Technician || job.techName || '';
      if (!isTeamMatch(jobTech, currentTeam)) return false;

      const lat = parseFloat(job.Latitude || job.latitude);
      const lng = parseFloat(job.Longitude || job.longitude);
      return !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
    });
  }, [jobs, currentTeam]);

  const mapPendingJobs = useMemo(() => {
    return (jobs || []).filter(job => {
      if (!job) return false;
      const status = (job.Status || job.status || '').toUpperCase();
      if (status === 'COMPLETED' || status === 'COMPLETE' || status === 'UNREPAIRABLE') return false;

      const jobTech = job.technician || job.Technician || job.techName || '';
      if (!isTeamMatch(jobTech, currentTeam)) return false;

      const lat = parseFloat(job.Latitude || job.latitude);
      const lng = parseFloat(job.Longitude || job.longitude);
      return !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
    });
  }, [jobs, currentTeam]);

  const getMapTileLayerConfig = () => {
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

  const currentMapTile = getMapTileLayerConfig();

  const myCompletedJobs = (jobs || []).filter(j => {
    if (!j) return false;
    const jobTech = String(j.technician || j.Technician || j.techName || '').trim().toLowerCase();
    const myTeam = String(currentTeam || '').trim().toLowerCase();
    const isMyTeam = !myTeam || jobTech.includes(myTeam) || myTeam.includes(jobTech);
    
    const currentNormStatus = normalizeStatus(j.status || j.Status);
    const isClosed = ['COMPLETED', 'CLOSED', 'UNREPAIRABLE'].includes(currentNormStatus) || isJobClosedOrCompleted(j);
    
    if (!isMyTeam || !isClosed) return false;

    if (completedSearchTerm.trim()) {
      const term = completedSearchTerm.trim().toLowerCase();
      const matchNo = String(j.receivedNo || j.JobID || j.id || '').toLowerCase().includes(term);
      const matchName = String(j.reporterName || j.ReporterName || '').toLowerCase().includes(term);
      const matchPhone = String(j.phone || j.Phone || '').toLowerCase().includes(term);
      const matchLocation = String(j.location || j.Location || '').toLowerCase().includes(term);
      return matchNo || matchName || matchPhone || matchLocation;
    }

    return true;
  });

  const handleOpenEditPhotosModal = (job) => {
    setEditingPhotoJob(job);
    setImages({
      before: parseImages(job.BeforeImg || job.beforeImg || job.beforeImgBase64 || job.before_img),
      inProgress: parseImages(job.InProgImg || job.inProgImg || job.inProgImgBase64 || job.inprog_img),
      after: parseImages(job.AfterImg || job.afterImg || job.afterImgBase64 || job.after_img)
    });
    setCoords({
      lat: job.latitude || job.Latitude || '',
      lng: job.longitude || job.Longitude || ''
    });
    setPipeType(job.pipeType || job.PipeType || 'HDPE');
    setPipeSize(job.pipeSize || job.PipeSize || '110');
    
    const existingEquipment = job.equipment || job.Equipment || job.description || job.Description || '';
    setNotes(existingEquipment);
    setSelectedEquipmentList([]);
    setSearchTerm('');
    setEquipmentUnitInput('');
  };

  const handleSaveUpdatedPhotos = async () => {
    if (!editingPhotoJob || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const targetId = editingPhotoJob.id || editingPhotoJob.JobID;
      const cleanBeforeImg = Array.from(new Set(images.before));
      const cleanInProgImg = Array.from(new Set(images.inProgress));
      const cleanAfterImg = Array.from(new Set(images.after));

      const jobDataPayload = {
        action: "archive_job",
        skipTelegram: true,
        jobData: {
          id: targetId,
          JobID: targetId,
          receivedNo: editingPhotoJob.receivedNo || editingPhotoJob.JobID || targetId,
          timestamp: editingPhotoJob.receivedAt || editingPhotoJob.Timestamp || new Date().toLocaleString("th-TH"),
          Timestamp: editingPhotoJob.receivedAt || editingPhotoJob.Timestamp || new Date().toLocaleString("th-TH"),
          reporterName: editingPhotoJob.reporterName || editingPhotoJob.ReporterName || 'ไม่ระบุชื่อ',
          ReporterName: editingPhotoJob.reporterName || editingPhotoJob.ReporterName || 'ไม่ระบุชื่อ',
          phone: editingPhotoJob.phone || editingPhotoJob.Phone || '-',
          Phone: editingPhotoJob.phone || editingPhotoJob.Phone || '-',
          location: editingPhotoJob.location || editingPhotoJob.Location || '-',
          Location: editingPhotoJob.location || editingPhotoJob.Location || '-',
          issueType: editingPhotoJob.complaintTopic || editingPhotoJob.IssueType || 'ท่อแตกรั่ว',
          IssueType: editingPhotoJob.complaintTopic || editingPhotoJob.IssueType || 'ท่อแตกรั่ว',
          pipeType: pipeType,
          PipeType: pipeType,
          pipeSize: pipeSize,
          PipeSize: pipeSize,
          description: editingPhotoJob.details || editingPhotoJob.Description || '-',
          Description: editingPhotoJob.details || editingPhotoJob.Description || '-',
          technician: currentTeam,
          Technician: currentTeam,
          status: editingPhotoJob.status || editingPhotoJob.Status || 'COMPLETED',
          Status: editingPhotoJob.status || editingPhotoJob.Status || 'COMPLETED',
          beforeImg: cleanBeforeImg,
          BeforeImg: cleanBeforeImg,
          inProgImg: cleanInProgImg,
          InProgImg: cleanInProgImg,
          afterImg: cleanAfterImg,
          AfterImg: cleanAfterImg,
          Notes: editingPhotoJob.Notes || editingPhotoJob.notes || 'ปกติ',
          closedAt: editingPhotoJob.closedAt || editingPhotoJob.ClosedAt || new Date().toLocaleString("th-TH"),
          ClosedAt: editingPhotoJob.closedAt || editingPhotoJob.ClosedAt || new Date().toLocaleString("th-TH"),
          equipment: notes,
          Equipment: notes,
          latitude: coords.lat || '',
          Latitude: coords.lat || '',
          longitude: coords.lng || '',
          Longitude: coords.lng || ''
        }
      };

      const res = await fetch(WEB_APP_URL, {
        method: 'POST',
        body: JSON.stringify(jobDataPayload)
      });

      const responseText = await res.text();
      let result = {};
      try {
        result = JSON.parse(responseText);
      } catch (parseErr) {
        result = { status: 'success' };
      }

      const updatedData = {
        ...editingPhotoJob,
        pipeType: pipeType,
        pipeSize: pipeSize,
        equipment: notes,
        beforeImg: result.beforeImgUrl ? parseImages(result.beforeImgUrl) : cleanBeforeImg,
        afterImg: result.afterImgUrl ? parseImages(result.afterImgUrl) : cleanAfterImg,
        inProgImg: result.inProgImgUrl ? parseImages(result.inProgImgUrl) : cleanInProgImg,
        latitude: coords.lat || '',
        longitude: coords.lng || ''
      };

      await onUpdateJobStatus(targetId, editingPhotoJob.status || editingPhotoJob.Status, updatedData);
      alert("อัปเดตข้อมูล, รูปภาพ และพิกัดเรียบร้อยแล้ว!");
      setEditingPhotoJob(null);
      setImages({ before: [], inProgress: [], after: [] });
      setCoords({ lat: null, lng: null });
    } catch (err) {
      console.error("Error updating info:", err);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMultipleImagesChange = async (type, e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    try {
      const compressedList = [];
      for (let i = 0; i < files.length; i++) {
        const compressedBase64 = await compressImage(files[i], 1024, 0.7);
        if (compressedBase64) {
          compressedList.push(compressedBase64);
        }
      }

      setImages(prev => {
        const combined = [...prev[type], ...compressedList];
        return {
          ...prev,
          [type]: Array.from(new Set(combined))
        };
      });
    } catch (err) {
      console.error("Image compression error:", err);
      alert("เกิดข้อผิดพลาดในการโหลดรูปภาพ");
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveImage = (type, index) => {
    setImages(prev => ({
      ...prev,
      [type]: prev[type].filter((_, i) => i !== index)
    }));
  };

  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      alert("เบราว์เซอร์ของคุณไม่รองรับการระบุตำแหน่ง GPS");
      return;
    }

    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6)
        });
        setIsGettingLocation(false);
      },
      (error) => {
        console.error("Geolocation error:", error);
        alert("ไม่สามารถดึงพิกัดได้ (กรุณาอนุญาตการเข้าถึงตำแหน่ง GPS)");
        setIsGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const formatPhoneForSheet = (rawPhone) => {
    const cleaned = String(rawPhone || '').trim();
    if (!cleaned || cleaned === '-') return '-';
    if (/^0\d+$/.test(cleaned)) {
      return `'${cleaned}`;
    }
    return cleaned;
  };

  const handleSaveAdHocJob = async (e) => {
    e.preventDefault();
    if (!adHocData.location.trim()) {
      alert("กรุณาระบุบริเวณที่เกิดเหตุ");
      return;
    }

    const now = new Date();
    const thaiTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    const currentDateTime = thaiTime.toISOString().replace('T', ' ').substring(0, 16);

    const finalComplaintTopic = adHocData.complaintTopicType === 'อื่นๆ' 
      ? (adHocData.customComplaintTopic.trim() || 'อื่นๆ') 
      : adHocData.complaintTopicType;

    const cleanPhone = adHocData.phone.trim() || '-';
    const sheetPhone = formatPhoneForSheet(cleanPhone);

    const newAdHocJob = {
      id: 'JOB-' + Date.now().toString().slice(-6),
      JobID: adHocData.receivedNo,
      receivedNo: adHocData.receivedNo,
      receivedAt: currentDateTime,
      Timestamp: currentDateTime,
      channel: 'พบเหตุหน้างาน/แจ้งฉุกเฉิน',
      complaintType: finalComplaintTopic,
      complainantInfo: cleanPhone,
      complaintTopic: finalComplaintTopic,
      IssueType: finalComplaintTopic,
      details: 'เปิดใบงานด่วนโดยช่างภาคสนามระหว่างปฏิบัติงาน',
      Description: 'เปิดใบงานด่วนโดยช่างภาคสนามระหว่างปฏิบัติงาน',
      location: adHocData.location,
      Location: adHocData.location,
      reporterName: adHocData.reporterName.trim() || 'ไม่ระบุชื่อ',
      ReporterName: adHocData.reporterName.trim() || 'ไม่ระบุชื่อ',
      phone: cleanPhone,
      Phone: cleanPhone,
      receiverName: currentTeam + ' (ภาคสนาม)',
      status: 'IN_PROGRESS',
      Status: 'IN_PROGRESS',
      Notes: adHocData.urgency,
      technician: currentTeam,
      Technician: currentTeam,
      dispatchedAt: currentDateTime,
      inProgressAt: currentDateTime
    };

    try {
      const jobDataPayload = {
        action: "archive_job",
        jobData: {
          id: newAdHocJob.id,
          JobID: newAdHocJob.receivedNo,
          receivedNo: newAdHocJob.receivedNo,
          timestamp: newAdHocJob.receivedAt,
          Timestamp: newAdHocJob.receivedAt,
          reporterName: newAdHocJob.reporterName,
          ReporterName: newAdHocJob.reporterName,
          phone: sheetPhone,
          Phone: sheetPhone,
          complainantInfo: sheetPhone,
          location: newAdHocJob.location,
          Location: newAdHocJob.location,
          issueType: newAdHocJob.complaintTopic,
          IssueType: newAdHocJob.complaintTopic,
          pipeType: '-',
          PipeType: '-',
          pipeSize: '-',
          PipeSize: '-',
          description: newAdHocJob.details,
          Description: newAdHocJob.details,
          technician: currentTeam,
          Technician: currentTeam,
          status: 'IN_PROGRESS',
          Status: 'IN_PROGRESS',
          Notes: adHocData.urgency,
          closedAt: '-',
          ClosedAt: '-'
        }
      };

      await fetch(WEB_APP_URL, {
        method: 'POST',
        body: JSON.stringify(jobDataPayload)
      });

      if (onJobCreated) onJobCreated(newAdHocJob);
      
      setIsAdHocModalOpen(false);
      setSelectedJob(newAdHocJob);
      setIsUnrepairable(false);
      setIsNoEquipmentUsed(false);
      setIsSurfaceRestored(false);
      setCoords({ lat: null, lng: null });
      alert("สร้างเลขที่รับแจ้งสำเร็จ! กรุณาถ่ายภาพและบันทึกผลการซ่อม");
    } catch (err) {
      console.error("Error saving ad-hoc job:", err);
      alert("ไม่สามารถบันทึกใบงานด่วนได้");
    }
  };

  const handleSubmitFix = async (e) => {
    e.preventDefault();
    if (!selectedJob || isSubmitting) return;

    setIsSubmitting(true);
    const now = new Date();
    const thaiTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    const currentDateTime = thaiTime.toISOString().replace('T', ' ').substring(0, 16);

    let finalReason = '';
    if (isUnrepairable) {
      finalReason = unrepairableReasonType === 'อื่นๆ (ระบุในรายละเอียด)' 
        ? (customUnrepairableReason.trim() || 'ไม่ระบุสาเหตุ') 
        : unrepairableReasonType;

      if (!unrepairableDetails.trim()) {
        alert("กรุณากรอกรายละเอียดอุปสรรคหน้างานที่ไม่สามารถซ่อมได้");
        setIsSubmitting(false);
        return;
      }
    }

    let finalEquipment = '';
    if (isUnrepairable) {
      finalEquipment = `❌ ไม่สามารถซ่อมได้เนื่องจาก: ${finalReason} (${unrepairableDetails.trim()})`;
    } else if (isNoEquipmentUsed) {
      finalEquipment = 'น้ำไหลปกติแล้ว ไม่ได้ใช้อุปกรณ์';
    } else if (isSurfaceRestored) {
      finalEquipment = 'ซ่อมคืนผิวหลังซ่อมท่อเรียบร้อยแล้ว';
    } else {
      finalEquipment = notes || selectedEquipmentList.map(i => `${i.name} (${i.quantity} ${i.unit})`).join(', ') || '-';
    }

    const targetJobId = selectedJob.id || selectedJob.JobID;
    const cleanBeforeImg = Array.from(new Set(images.before));
    const cleanInProgImg = Array.from(new Set(images.inProgress));
    const cleanAfterImg = Array.from(new Set(images.after));

    const targetStatus = isUnrepairable ? 'UNREPAIRABLE' : 'COMPLETED';

    const jobDataPayload = {
      action: "archive_job",
      fromWorkerClose: true,
      jobData: {
        id: targetJobId,
        JobID: targetJobId,
        receivedNo: selectedJob.receivedNo || selectedJob.JobID || targetJobId,
        timestamp: selectedJob.receivedAt || selectedJob.Timestamp || currentDateTime,
        Timestamp: selectedJob.receivedAt || selectedJob.Timestamp || currentDateTime,
        reporterName: selectedJob.reporterName || selectedJob.ReporterName || 'ไม่ระบุชื่อ',
        ReporterName: selectedJob.reporterName || selectedJob.ReporterName || 'ไม่ระบุชื่อ',
        phone: formatPhoneForSheet(selectedJob.phone || selectedJob.Phone || '-'),
        Phone: formatPhoneForSheet(selectedJob.phone || selectedJob.Phone || '-'),
        location: selectedJob.location || selectedJob.Location || '-',
        Location: selectedJob.location || selectedJob.Location || '-',
        issueType: selectedJob.complaintTopic || selectedJob.IssueType || 'ท่อแตกรั่ว',
        IssueType: selectedJob.complaintTopic || selectedJob.IssueType || 'ท่อแตกรั่ว',
        pipeType: (isUnrepairable || isNoEquipmentUsed || isSurfaceRestored) ? '-' : pipeType,
        PipeType: (isUnrepairable || isNoEquipmentUsed || isSurfaceRestored) ? '-' : pipeType,
        pipeSize: (isUnrepairable || isNoEquipmentUsed || isSurfaceRestored) ? '-' : pipeSize,
        PipeSize: (isUnrepairable || isNoEquipmentUsed || isSurfaceRestored) ? '-' : pipeSize,
        description: selectedJob.details || selectedJob.Description || 'ดำเนินการซ่อมเสร็จสิ้น',
        Description: selectedJob.details || selectedJob.Description || 'ดำเนินการซ่อมเสร็จสิ้น',
        technician: currentTeam,
        Technician: currentTeam,
        status: targetStatus,
        Status: targetStatus,
        beforeImg: cleanBeforeImg,
        BeforeImg: cleanBeforeImg,
        inProgImg: cleanInProgImg,
        InProgImg: cleanInProgImg,
        afterImg: cleanAfterImg,
        AfterImg: cleanAfterImg,
        Notes: selectedJob.Notes || selectedJob.notes || selectedJob.urgency || 'ปกติ',
        closedAt: currentDateTime,
        ClosedAt: currentDateTime,
        equipment: finalEquipment,
        Equipment: finalEquipment,
        latitude: coords.lat || selectedJob.latitude || selectedJob.Latitude || '',
        Latitude: coords.lat || selectedJob.latitude || selectedJob.Latitude || '',
        longitude: coords.lng || selectedJob.longitude || selectedJob.Longitude || '',
        Longitude: coords.lng || selectedJob.longitude || selectedJob.Longitude || ''
      }
    };

    try {
      const response = await fetch(WEB_APP_URL, {
        method: 'POST',
        body: JSON.stringify(jobDataPayload)
      });

      const responseText = await response.text();
      let result = {};
      try {
        result = JSON.parse(responseText);
      } catch (parseErr) {
        result = { status: 'success' };
      }

      if (result && result.status === 'error') {
        throw new Error(result.message || 'Unknown server error');
      }

      const finalUpdatedData = {
        ...jobDataPayload.jobData,
        phone: selectedJob.phone || selectedJob.Phone || '-',
        Phone: selectedJob.phone || selectedJob.Phone || '-',
        beforeImg: result.beforeImgUrl ? parseImages(result.beforeImgUrl) : cleanBeforeImg,
        inProgImg: result.inProgImgUrl ? parseImages(result.inProgImgUrl) : cleanInProgImg,
        afterImg: result.afterImgUrl ? parseImages(result.afterImgUrl) : cleanAfterImg
      };

      await sendCloseJobTelegramReport(finalUpdatedData);

      if (onUpdateJobStatus) {
        await onUpdateJobStatus(targetJobId, targetStatus, finalUpdatedData);
      }

      alert(isUnrepairable 
        ? `บันทึกรายงานซ่อมไม่ได้เรียบร้อยแล้ว` 
        : `ปิดงานซ่อมเรียบร้อยแล้ว!`
      );

      setSelectedJob(null);
      setImages({ before: [], inProgress: [], after: [] });
      setNotes('');
      setSelectedEquipmentList([]);
      setEquipmentUnitInput('');
      setIsUnrepairable(false);
      setIsNoEquipmentUsed(false);
      setIsSurfaceRestored(false);
      setUnrepairableDetails('');
      setCustomUnrepairableReason('');
      setPipeType('HDPE');
      setPipeSize('110');
      setCoords({ lat: null, lng: null });

    } catch (err) {
      console.error("Error submitting fix:", err);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล: " + (err.message || 'กรุณาลองใหม่อีกครั้ง'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentTeam) {
    return (
      <div className="max-w-md mx-auto min-h-screen bg-slate-900 text-white p-6 flex flex-col justify-center space-y-6 font-sans">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-blue-600/20 border border-blue-500/30 rounded-3xl flex items-center justify-center mx-auto text-cyan-400">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold">เข้าสู่ระบบช่างภาคสนาม</h2>
          <p className="text-xs text-slate-400">กรุณาเลือกทีมช่างผู้ปฏิบัติงาน เพื่อเข้าดูงานที่ได้รับมอบหมาย</p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 p-5 rounded-3xl space-y-3 shadow-xl">
          <label className="block text-xs font-bold text-slate-300">เลือกทีมช่าง / ผู้ปฏิบัติงาน *</label>
          
          {isLoadingTeams ? (
            <div className="text-center py-4 text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-400" /> กำลังโหลดรายชื่อผู้ใช้งานจาก Google Sheets...
            </div>
          ) : teamListFromSheet.length > 0 ? (
            teamListFromSheet.map((t, idx) => (
              <button
                key={`team-sheet-${t.teamName || idx}`}
                onClick={() => {
                  handleLogin(t.teamName);
                  localStorage.setItem('pwa_worker_pos', t.position || '-');
                  localStorage.setItem('pwa_worker_phone', t.phone || '-');
                }}
                className="w-full bg-slate-700/90 hover:bg-blue-600 text-white p-3.5 rounded-2xl text-xs flex justify-between items-center transition shadow-sm active:scale-95 cursor-pointer text-left"
              >
                <div>
                  <div className="font-bold text-sm text-white">{t.teamName}</div>
                  <div className="text-[11px] text-slate-300 flex items-center gap-2 mt-0.5">
                    <span>🪪 {t.position || '-'}</span>
                    <span>📞 {t.phone || '-'}</span>
                  </div>
                </div>
                <span className="text-[10px] text-cyan-300 bg-blue-950/80 border border-blue-500/30 px-2 py-1 rounded-lg shrink-0">
                  เข้าสู่ระบบ
                </span>
              </button>
            ))
          ) : (!teams || teams.length === 0) ? (
            <p className="text-xs text-rose-400 text-center py-2">ยังไม่มีการเพิ่มบัญชีช่างใน Google Sheets (ชีต Teams)</p>
          ) : (
            teams.map((t, idx) => {
              const teamName = typeof t === 'string' ? t : t.teamName;
              return (
                <button
                  key={`team-fallback-${teamName || idx}`}
                  onClick={() => handleLogin(teamName)}
                  className="w-full bg-slate-700 hover:bg-blue-600 text-white font-bold p-3.5 rounded-2xl text-xs flex justify-between items-center transition shadow-sm active:scale-95 cursor-pointer"
                >
                  <span>{teamName}</span>
                  <span className="text-[10px] text-cyan-300 bg-blue-950 px-2 py-1 rounded-lg">เข้าสู่ระบบ</span>
                </button>
              );
            })
          )}
        </div>

        <button
          onClick={handleLogoutAction}
          className="w-full text-xs text-slate-400 hover:text-white py-2 flex items-center justify-center gap-1 cursor-pointer"
        >
          <LogOut className="w-3 h-3" /> กลับหน้าหลักเลือกสิทธิ์
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto bg-slate-100 min-h-screen pb-10 border-x border-slate-200 font-sans">
      <div className="bg-gradient-to-r from-slate-900 to-blue-900 text-white p-4 sticky top-0 z-20 shadow-md flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-blue-500/20 rounded-lg">
            <Wrench className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="font-bold text-sm">{currentTeam}</h2>
            <p className="text-[10px] text-slate-300">
              {localStorage.getItem('pwa_worker_pos') || 'กปภ.สาขานครพนม'} {localStorage.getItem('pwa_worker_phone') && `(${localStorage.getItem('pwa_worker_phone')})`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenAdHocModal}
            className="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
            title="เปิดใบงานด่วนหน้างาน"
          >
            <PlusCircle className="w-3.5 h-3.5" /> เปิดใบงานด่วน
          </button>
          
          <button 
            onClick={handleLogoutAction} 
            className="p-1.5 bg-slate-800 hover:bg-rose-600 rounded-lg text-slate-300 hover:text-white transition cursor-pointer" 
            title="ออกจากระบบไปหน้าหลัก"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {!selectedJob && !editingPhotoJob ? (
          <div className="space-y-6">
            <div className="space-y-3">
              {/* แทบรายการงานซ่อมค้างรับผิดชอบ + แทบจุดซ่อมท่อ DMA + แทบแผนที่จุดรับแจ้ง */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('assigned')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    activeTab === 'assigned'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  รายการงานซ่อมค้างรับผิดชอบ ({activeJobs.length} งาน)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('dma')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    activeTab === 'dma'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  จุดซ่อมท่อ DMA ({dmaAssignedJobs.length} งาน)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('map')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    activeTab === 'map'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  แผนที่จุดรับแจ้ง
                </button>
              </div>

              {activeTab === 'map' ? (
                /* 🗺️ หน้าแผนที่จุดรับแจ้ง (แสดงเฉพาะ จุดรอดำเนินการ, จุดดำเนินการแล้ว, จุดดับเพลิง และตำแหน่งปัจจุบัน) */
                <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                  {/* สถานะตำแหน่งปัจจุบัน Real-time */}
                  <div className="flex items-center justify-between gap-2 bg-blue-50/80 border border-blue-200 px-3 py-2 rounded-xl text-[11px]">
                    <div className="min-w-0">
                      <div className="font-bold text-blue-900 flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${userLocation.lat ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                        ตำแหน่งปัจจุบัน (อัปเดตอัตโนมัติ)
                      </div>
                      {userLocation.lat && userLocation.lng ? (
                        <div className="text-blue-700 font-mono text-[10px] truncate mt-0.5">
                          {userLocation.lat.toFixed(6)}, {userLocation.lng.toFixed(6)}
                          {userLocation.updatedAt ? ` • ${userLocation.updatedAt}` : ''}
                        </div>
                      ) : (
                        <div className="text-amber-700 text-[10px] mt-0.5">
                          {userLocationError || 'กำลังค้นหาสัญญาณ GPS...'}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (userLocation.lat && userLocation.lng) {
                          setShouldCenterMap(true);
                        } else if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              setUserLocation({
                                lat: pos.coords.latitude,
                                lng: pos.coords.longitude,
                                accuracy: pos.coords.accuracy,
                                updatedAt: new Date().toLocaleTimeString('th-TH', { hour12: false })
                              });
                              setShouldCenterMap(true);
                            },
                            () => setUserLocationError('ไม่สามารถดึงตำแหน่งได้ กรุณาเปิด GPS')
                          );
                        }
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95"
                    >
                      <Crosshair className="w-3.5 h-3.5" /> ตำแหน่งฉัน
                    </button>
                  </div>

                  {/* ปุ่มเลือกรูปแบบแผนที่ */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mr-1">
                      <Layers className="w-3.5 h-3.5 text-blue-600" /> พื้นหลัง:
                    </span>
                    {[
                      { id: 'streets', label: 'ถนน' },
                      { id: 'satellite', label: 'ดาวเทียม' },
                      { id: 'topo', label: 'ภูมิประเทศ' }
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setMapLayerMode(mode.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          mapLayerMode === mode.id
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  {/* เลเยอร์ข้อมูล (เฉพาะ 3 เลเยอร์ตามต้องการ) */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setShowPendingMarkers((prev) => !prev)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        showPendingMarkers
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-white border-slate-200 text-slate-400'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-white shadow-xs" />
                      <span>รอดำเนินการ ({mapPendingJobs.length})</span>
                      {showPendingMarkers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCompletedMarkers((prev) => !prev)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        showCompletedMarkers
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-white border-slate-200 text-slate-400'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white shadow-xs" />
                      <span>ดำเนินการแล้ว ({mapCompletedJobs.length})</span>
                      {showCompletedMarkers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFireHydrants((prev) => !prev)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        showFireHydrants
                          ? 'bg-orange-50 border-orange-200 text-orange-700'
                          : 'bg-white border-slate-200 text-slate-400'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5 text-orange-600" />
                      <span>จุดดับเพลิง{loadingHydrants ? ' (โหลด...)' : hasLoadedHydrantsRef.current ? ` (${fireHydrants.length})` : ''}</span>
                      {showFireHydrants ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </div>

                  {hydrantsError && (
                    <p className="text-[11px] text-rose-600 font-medium">{hydrantsError}</p>
                  )}

                  {/* ตัวแผนที่ Leaflet */}
                  <div className="w-full h-[500px] rounded-2xl overflow-hidden border border-slate-200 relative z-0">
                    <MapContainer
                      center={userLocation.lat && userLocation.lng ? [userLocation.lat, userLocation.lng] : defaultCenter}
                      zoom={13}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <TileLayer attribution={currentMapTile.attribution} url={currentMapTile.url} />
                      <MapCenterController
                        userLocation={userLocation}
                        shouldCenter={shouldCenterMap}
                        onCentered={() => setShouldCenterMap(false)}
                      />

                      {/* 🔵 ตำแหน่งปัจจุบันของคนเปิดหน้านี้ */}
                      {userLocation.lat && userLocation.lng && (
                        <>
                          {userLocation.accuracy && (
                            <Circle
                              center={[userLocation.lat, userLocation.lng]}
                              radius={Math.min(userLocation.accuracy, 200)}
                              pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.12, weight: 1 }}
                            />
                          )}
                          <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationIcon}>
                            <Popup>
                              <div className="p-1 text-xs font-sans text-slate-800 space-y-1">
                                <p className="font-bold text-blue-700">ตำแหน่งปัจจุบันของคุณ</p>
                                <p className="font-mono text-[11px] text-slate-600">
                                  {userLocation.lat.toFixed(6)}, {userLocation.lng.toFixed(6)}
                                </p>
                                {userLocation.updatedAt && (
                                  <p className="text-[10px] text-slate-500">อัปเดตล่าสุด: {userLocation.updatedAt}</p>
                                )}
                              </div>
                            </Popup>
                          </Marker>
                        </>
                      )}

                      {/* 🔴 จุดซ่อมที่รอดำเนินการ */}
                      {showPendingMarkers && mapPendingJobs.map((job, idx) => {
                        const lat = parseFloat(job.Latitude || job.latitude);
                        const lng = parseFloat(job.Longitude || job.longitude);
                        const navUrl = buildNavigationUrl(lat, lng);
                        return (
                          <Marker
                            key={`map-pending-${job.JobID || job.receivedNo || job.id || idx}`}
                            position={[lat, lng]}
                            icon={smallRedDotIcon}
                          >
                            <Popup>
                              <div className="p-1 space-y-1.5 text-xs font-sans text-slate-800 min-w-[200px]">
                                {/* ปุ่มนำทางด้านบนป๊อบอัพ */}
                                <a
                                  href={navUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: '#ffffff', textDecoration: 'none' }}
                                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 !text-white py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition no-underline"
                                >
                                  <Navigation className="w-3.5 h-3.5" style={{ color: '#ffffff' }} />
                                  <span style={{ color: '#ffffff' }}>นำทางไปยังจุดนี้</span>
                                </a>
                                <div className="flex items-center justify-between gap-2 border-b pb-1 pt-0.5">
                                  <span className="font-mono font-bold text-blue-600">{job.JobID || job.receivedNo || '-'}</span>
                                  <span className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded-full">รอดำเนินการ</span>
                                </div>
                                <p><strong>สถานที่:</strong> {job.Location || job.location || '-'}</p>
                                <p><strong>ปัญหา:</strong> {job.IssueType || job.complaintTopic || '-'}</p>
                                <p className="text-[11px] text-slate-500"><strong>แจ้ง:</strong> {formatReceivedDateDisplay(job)}</p>
                                <p className="text-[11px] text-slate-700"><strong>ทีมซ่อม:</strong> {job.Technician || job.technician || '-'}</p>
                              </div>
                            </Popup>
                          </Marker>
                        );
                      })}

                      {/* 🟢 จุดซ่อมที่ดำเนินการแล้ว */}
                      {showCompletedMarkers && mapCompletedJobs.map((job, idx) => {
                        const lat = parseFloat(job.Latitude || job.latitude);
                        const lng = parseFloat(job.Longitude || job.longitude);
                        const navUrl = buildNavigationUrl(lat, lng);
                        return (
                          <Marker
                            key={`map-done-${job.JobID || job.receivedNo || job.id || idx}`}
                            position={[lat, lng]}
                            icon={smallGreenDotIcon}
                          >
                            <Popup>
                              <div className="p-1 space-y-1.5 text-xs font-sans text-slate-800 min-w-[200px]">
                                {/* ปุ่มนำทางด้านบนป๊อบอัพ */}
                                <a
                                  href={navUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: '#ffffff', textDecoration: 'none' }}
                                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 !text-white py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition no-underline"
                                >
                                 <Navigation className="w-3.5 h-3.5" style={{ color: '#ffffff' }} />
                                <span style={{ color: '#ffffff' }}>นำทางไปยังจุดนี้</span>
                                </a>
                                <div className="flex items-center justify-between gap-2 border-b pb-1 pt-0.5">
                                  <span className="font-mono font-bold text-blue-600">{job.JobID || job.receivedNo || '-'}</span>
                                  <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">ดำเนินการแล้ว</span>
                                </div>
                                <p><strong>สถานที่:</strong> {job.Location || job.location || '-'}</p>
                                <p>
                                  <strong>ชนิด/ขนาดท่อ:</strong>{' '}
                                  <span className="text-orange-600 font-bold">
                                    {job.PipeType && job.PipeType !== '-' && job.PipeSize && job.PipeSize !== '-'
                                      ? `${job.PipeType} (${job.PipeSize} มม.)`
                                      : (job.Equipment || job.equipment || 'อื่นๆ')}
                                  </span>
                                </p>
                                <p className="text-[11px] text-slate-500"><strong>ซ่อมเสร็จ:</strong> {job.ClosedAt || job.closedAt || '-'}</p>
                                <p className="text-[11px] text-slate-700"><strong>ทีมซ่อม:</strong> {job.Technician || job.technician || '-'}</p>
                              </div>
                            </Popup>
                          </Marker>
                        );
                      })}

                      {/* 🔥 จุดดับเพลิง */}
                      {showFireHydrants && fireHydrants.map((hydrant) => {
                        const navUrl = buildNavigationUrl(hydrant.lat, hydrant.lng);
                        return (
                          <Marker
                            key={hydrant.id}
                            position={[hydrant.lat, hydrant.lng]}
                            icon={fireHydrantIcon}
                          >
                            <Popup>
                              <div className="p-1 space-y-1.5 text-xs font-sans text-slate-800 min-w-[200px]">
                                {/* ปุ่มนำทางด้านบนป๊อบอัพ */}
                                <a
                                  href={navUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: '#ffffff', textDecoration: 'none' }}
                                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 !text-white py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition no-underline"
                                >
                                  <Navigation className="w-3.5 h-3.5" style={{ color: '#ffffff' }} />
                                  <span style={{ color: '#ffffff' }}>นำทางไปยังจุดนี้</span>
                                </a>
                                <div className="flex items-center justify-between gap-2 border-b pb-1 pt-0.5">
                                  <span className="font-bold text-orange-700">รายละเอียดจุดดับเพลิง</span>
                                  <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded-full">จุดดับเพลิง</span>
                                </div>
                                <p className="text-[11px] text-slate-700"><strong>รหัสดับเพลิง:</strong> <span className="font-mono font-bold text-slate-900">{hydrant.hydrantCode}</span></p>
                                <p className="text-[11px] text-slate-700"><strong>ขนาดดับเพลิง:</strong> {hydrant.hydrantSize}</p>
                                <p className="text-[11px] text-slate-700"><strong>พิกัด:</strong> <span className="font-mono">{hydrant.lat.toFixed(6)}, {hydrant.lng.toFixed(6)}</span></p>
                              </div>
                            </Popup>
                          </Marker>
                        );
                      })}
                    </MapContainer>
                  </div>
                </div>
              ) : displayedJobsInCurrentTab.length === 0 ? (
                <div className="bg-white p-6 rounded-2xl text-center space-y-2 border border-slate-200">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">
                    {activeTab === 'dma' ? 'ไม่มีใบงานที่มีข้อมูลในคอลัมน์ ActionDma ของทีมนี้' : 'ไม่มีงานค้างรับผิดชอบ'}
                  </p>
                  <p className="text-xs text-slate-400">หากพบท่อแตกระหว่างทาง สามารถกดปุ่ม "เปิดใบงานด่วน" ด้านบนได้ทันที</p>
                </div>
              ) : (
                displayedJobsInCurrentTab.map((job, index) => {
                  const currentUrgency = job.Notes || job.notes || job.urgency || job.Urgency || 'ปกติ';
                  const jobNo = job.receivedNo || job.JobID || job.id || `JOB-${index}`;
                  const reporter = job.reporterName || job.ReporterName || 'ไม่ระบุชื่อ';
                  const phoneNum = job.phone || job.Phone || '-';
                  const locationText = job.location || job.Location || 'ไม่ระบุสถานที่';
                  const topicText = job.complaintTopic || job.IssueType || job.issueType || 'ท่อแตกรั่ว';
                  const actionDmaName = getActionDmaValue(job);
                  const jobTechDisplay = String(job.technician || job.Technician || job.techName || '-').trim();
                  const uniqueJobKey = `${activeTab}-${job.id || job.JobID || job.receivedNo || `worker-job-${index}`}`;
                  const currentStatus = normalizeStatus(job.status || job.Status);
                  const receivedDuration = getReceivedDurationInfo(job);
                  const receivedDateText = formatReceivedDateDisplay(job);
                  
                  const jobLat = job.latitude || job.Latitude;
                  const jobLng = job.longitude || job.Longitude;

                  const rawCitizenImg = job.beforeImg || job.BeforeImg;
                  const parsedCitizenImages = parseImages(rawCitizenImg);

                  return (
                    <div key={uniqueJobKey} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 relative overflow-hidden">
                      <div className={`absolute top-0 left-0 bottom-0 w-1.5 ${
                        currentStatus === 'UNREPAIRABLE' ? 'bg-purple-600' :
                        currentUrgency === 'ด่วนมาก' ? 'bg-rose-600' :
                        currentUrgency === 'ด่วน' ? 'bg-amber-500' : 'bg-slate-300'
                      }`} />

                      <div className="flex justify-between items-start pl-2 gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                            {jobNo}
                          </span>

                          {actionDmaName && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                              DMA: {actionDmaName}
                            </span>
                          )}

                          {activeTab === 'dma' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                              ทีม: {jobTechDisplay || '-'}
                            </span>
                          )}

                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5 ${
                            currentUrgency === 'ด่วนมาก' 
                              ? 'bg-rose-100 text-rose-700 border border-rose-200 animate-pulse' 
                              : currentUrgency === 'ด่วน'
                              ? 'bg-amber-100 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}>
                            {currentUrgency === 'ด่วนมาก' && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                            {currentUrgency}
                          </span>

                          {receivedDuration && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 border ${
                              receivedDuration.days >= 3
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : receivedDuration.days >= 1
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-sky-50 text-sky-700 border-sky-200'
                            }`}>
                              <Clock className="w-3 h-3 shrink-0" />
                              {receivedDuration.label}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ml-1 ${
                            currentStatus === 'UNREPAIRABLE' ? 'bg-purple-100 text-purple-700 border border-purple-200' :
                            currentStatus === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' : 
                            currentStatus === 'PENDING' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {currentStatus === 'UNREPAIRABLE' ? 'ซ่อมไม่ได้ (รอแก้ไข)' :
                             currentStatus === 'IN_PROGRESS' ? 'กำลังซ่อม' : 
                             currentStatus === 'PENDING' || currentStatus === 'DISPATCHED' ? 'รอเริ่มซ่อม' : 'รอเริ่มซ่อม'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1 pl-2">
                        <h4 className="font-bold text-slate-800 text-sm">{topicText}</h4>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>วันที่รับแจ้ง: <strong className="text-slate-700">{receivedDateText}</strong></span>
                        </p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <span className="font-semibold">{reporter}</span>
                          <a href={`tel:${phoneNum}`} className="text-blue-600 hover:underline flex items-center gap-0.5 ml-auto font-mono">
                            <Phone className="w-3 h-3" /> {phoneNum}
                          </a>
                        </p>
                        <p className="text-xs text-slate-600 flex items-start gap-1.5 mt-1">
                          <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                          <span>{locationText}</span>
                        </p>

                        {parsedCitizenImages.length > 0 && (
                          <div className="pt-2">
                            <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                              <ImageIcon className="w-3.5 h-3.5 text-blue-600" /> ภาพถ่ายสภาพหน้างาน (จากเจ้าหน้าที่จ่ายงาน):
                            </span>
                            <div className="grid grid-cols-3 gap-2">
                              {parsedCitizenImages.map((imgUrl, imgIdx) => (
                                <a 
                                  key={`dispatch-img-${activeTab}-${index}-${imgIdx}`} 
                                  href={imgUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="relative rounded-xl overflow-hidden aspect-square border border-slate-200 hover:opacity-90 transition shadow-xs group"
                                >
                                  <img src={imgUrl} alt="Dispatch Site" className="w-full h-full object-cover" />
                                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                                    <ExternalLink className="w-4 h-4 text-white" />
                                  </div>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {jobLat && jobLng && (
                          <div className="pt-2 flex flex-wrap gap-1.5">
                            <a
                              href={`https://maps.google.com/?q=${jobLat},${jobLng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition shadow-xs border border-blue-200"
                            >
                              <MapPin className="w-3.5 h-3.5 text-rose-500" /> ดูแผนที่จุดท่อรั่ว
                            </a>
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${jobLat},${jobLng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition shadow-xs border border-emerald-200"
                            >
                              <Navigation className="w-3.5 h-3.5 text-emerald-600" /> นำทางไปยังจุดเกิดเหตุ <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex gap-2 pl-2">
                        {(currentStatus === 'DISPATCHED' || currentStatus === 'PENDING') && (
                          <button 
                            onClick={() => {
                              const now = new Date();
                              const thaiTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
                              const currentDateTime = thaiTime.toISOString().replace('T', ' ').substring(0, 16);
                              onUpdateJobStatus(job.id || job.JobID, 'IN_PROGRESS', { inProgressAt: currentDateTime });
                            }}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <Truck className="w-4 h-4" /> เริ่มเดินทาง / รับงาน
                          </button>
                        )}

                        {currentStatus === 'IN_PROGRESS' && (
                          <button 
                            onClick={() => {
                              setSelectedJob(job);
                              setIsUnrepairable(false);
                              setIsNoEquipmentUsed(false);
                              setIsSurfaceRestored(false);
                              setCoords({ 
                                lat: job.latitude || job.Latitude || null, 
                                lng: job.longitude || job.Longitude || null 
                              });
                            }}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" /> บันทึกผลซ่อม / ปิดงาน
                          </button>
                        )}

                        {currentStatus === 'UNREPAIRABLE' && (
                          <button 
                            onClick={() => {
                              setSelectedJob(job);
                              setIsUnrepairable(false);
                              setIsNoEquipmentUsed(false);
                              setIsSurfaceRestored(false);
                              setCoords({ 
                                lat: job.latitude || job.Latitude || null, 
                                lng: job.longitude || job.Longitude || null 
                              });
                            }}
                            className="flex-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" /> กลับมาซ่อมอีกครั้ง / บันทึกปิดงาน
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-200 relative z-10">
              <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-indigo-600" />
                จัดการแก้ไขรูปภาพและข้อมูลใบงานที่ปิดแล้ว ({myCompletedJobs.length} งาน)
              </h3>

              <div className="relative z-10 flex items-center bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-xs focus-within:ring-2 focus-within:ring-indigo-500">
                <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={completedSearchTerm}
                  onChange={(e) => setCompletedSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.preventDefault();
                  }}
                  placeholder="ค้นหาเลขรับแจ้ง, ผู้แจ้ง, สถานที่ซ่อม..."
                  className="w-full bg-transparent text-xs font-medium outline-none text-slate-800"
                />
                {completedSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setCompletedSearchTerm('')}
                    className="text-slate-400 hover:text-slate-600 ml-1.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {myCompletedJobs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4 bg-white rounded-2xl border border-slate-200">
                  ไม่พบรายการใบงานที่ปิดแล้วตามคำค้นหา
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {myCompletedJobs.map((job, cIdx) => (
                    <div key={job.id || job.JobID || `completed-${cIdx}`} className="bg-white p-3 rounded-2xl border border-slate-200 flex justify-between items-center hover:border-indigo-300 transition shadow-xs">
                      <div>
                        <span className="font-mono font-bold text-xs text-blue-600">{job.receivedNo || job.JobID || job.id}</span>
                        <p className="text-xs font-bold text-slate-800 truncate max-w-[200px]">{job.location || job.Location}</p>
                        <p className="text-[10px] text-slate-400">เสร็จเมื่อ: {job.completedAt || job.closedAt || job.ClosedAt || '-'}</p>
                      </div>

                      <button
                        onClick={() => handleOpenEditPhotosModal(job)}
                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> แก้ไขข้อมูล / รูป
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : editingPhotoJob ? (
          <div className="bg-white p-5 rounded-2xl shadow-lg border border-slate-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-indigo-600" />
                  แก้ไขใบงาน: <span className="font-mono text-blue-600">{editingPhotoJob.receivedNo || editingPhotoJob.JobID || editingPhotoJob.id}</span>
                </h3>
                <p className="text-xs text-slate-500">เลขที่ใบแจ้งซ่อมถูกล็อกไว้ ไม่สามารถแก้ไขได้</p>
              </div>
              <button 
                onClick={() => setEditingPhotoJob(null)} 
                className="p-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">ชนิดท่อ</label>
                <select
                  value={pipeType}
                  onChange={(e) => setPipeType(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                >
                  {pipeTypes.map((t, idx) => (
                    <option key={`edit-ptype-${idx}`} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">ขนาดท่อ (มม.)</label>
                <select
                  value={pipeSize}
                  onChange={(e) => setPipeSize(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                >
                  {pipeSizes.map((s, idx) => (
                    <option key={`edit-psize-${idx}`} value={s}>{s} มม.</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5 text-blue-600" /> เพิ่ม/เลือกอุปกรณ์ซ่อมท่อ
                </label>
                {selectedEquipmentList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllEquipment}
                    className="text-[10px] text-rose-600 hover:underline font-bold"
                  >
                    ล้างรายการที่เลือกเพิ่ม
                  </button>
                )}
              </div>

              <div className="relative space-y-2">
                <div className="flex gap-1.5 items-center">
                  <div className="relative flex-1 min-w-0">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={handleSearchEquipmentChange}
                      placeholder="พิมพ์ค้นหาชื่ออุปกรณ์..."
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                    />
                    {suggestions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-30 max-h-40 overflow-y-auto divide-y divide-slate-100">
                        {suggestions.map((item, sIndex) => (
                          <button
                            key={`edit-suggestion-item-${item.id || sIndex}`}
                            type="button"
                            onClick={() => handleSelectEquipmentSuggestion(item)}
                            className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition font-medium text-slate-700 flex justify-between"
                          >
                            <span>{item.name || item.itemName || item.อุปกรณ์}</span>
                            <span className="text-[10px] text-slate-400">{item.unit || 'หน่วย'}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <input
                    type="number"
                    min="1"
                    value={equipmentQuantity}
                    onChange={(e) => setEquipmentQuantity(e.target.value)}
                    title="จำนวน"
                    className="w-14 bg-white border border-slate-200 rounded-xl px-1.5 py-2 text-xs font-bold text-center focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none shrink-0"
                  />

                  <input
                    type="text"
                    value={equipmentUnitInput}
                    onChange={(e) => setEquipmentUnitInput(e.target.value)}
                    placeholder="หน่วย"
                    title="หน่วยของอุปกรณ์ (แก้ไขได้)"
                    className="w-16 bg-white border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-center focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none shrink-0"
                  />

                  <button
                    type="button"
                    onClick={handleAddEquipmentToList}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                  >
                    เพิ่ม
                  </button>
                </div>

                {selectedEquipmentList.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {selectedEquipmentList.map((item, eqIdx) => {
                      const uniqueEqKey = item.id || `edit-selected-equipment-${eqIdx}`;
                      return (
                        <div key={uniqueEqKey} className="bg-white p-2 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                          <span className="font-semibold text-slate-700">{item.name} x {item.quantity} {item.unit}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveEquipmentItem(item.id)}
                            className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">รายการอุปกรณ์ที่ใช้ซ่อม / หมายเหตุ (แก้ไขในช่องนี้ได้)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ระบุอุปกรณ์ที่ใช้ซ่อม..."
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">ข้อมูลเดิมจะแสดงในช่องนี้ คุณสามารถแก้ไขหรือลบออกได้ก่อนกดบันทึก</span>
            </div>

            <div className="bg-blue-50/60 p-3.5 rounded-2xl border border-blue-200 space-y-2.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-blue-900 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" /> พิกัดจุดซ่อม (GPS)
                </label>
                <button
                  type="button"
                  onClick={handleGetGPS}
                  disabled={isGettingLocation}
                  className="bg-blue-600 text-white hover:bg-blue-700 px-2.5 py-1 rounded-xl text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  {isGettingLocation ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                  ดึงพิกัดปัจจุบัน
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-0.5">ละติจูด (Latitude)</span>
                  <input
                    type="text"
                    value={coords.lat || ''}
                    onChange={(e) => setCoords({ ...coords, lat: e.target.value })}
                    placeholder="เช่น 17.4135"
                    className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block mb-0.5">ลองจิจูด (Longitude)</span>
                  <input
                    type="text"
                    value={coords.lng || ''}
                    onChange={(e) => setCoords({ ...coords, lng: e.target.value })}
                    placeholder="เช่น 104.7912"
                    className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-700">📸 ภาพก่อนซ่อม ({images.before.length} รูป)</label>
                  <label className="bg-blue-50 text-blue-600 hover:bg-blue-100 px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> เพิ่มรูป
                    <input type="file" accept="image/*" multiple onChange={(e) => handleMultipleImagesChange('before', e)} className="hidden" />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {images.before.map((img, idx) => (
                    <div key={`edit-before-${idx}`} className="relative rounded-xl overflow-hidden aspect-square border border-slate-200 group">
                      <img src={img} alt="before" className="w-full h-full object-cover" />
                      <button type="button" onClick={() => handleRemoveImage('before', idx)} className="absolute top-1 right-1 bg-rose-600 text-white p-1 rounded-full shadow-md">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-700">📸 ภาพระหว่างซ่อม ({images.inProgress.length} รูป)</label>
                  <label className="bg-blue-50 text-blue-600 hover:bg-blue-100 px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> เพิ่มรูป
                    <input type="file" accept="image/*" multiple onChange={(e) => handleMultipleImagesChange('inProgress', e)} className="hidden" />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {images.inProgress.map((img, idx) => (
                    <div key={`edit-inprog-${idx}`} className="relative rounded-xl overflow-hidden aspect-square border border-slate-200 group">
                      <img src={img} alt="inProgress" className="w-full h-full object-cover" />
                      <button type="button" onClick={() => handleRemoveImage('inProgress', idx)} className="absolute top-1 right-1 bg-rose-600 text-white p-1 rounded-full shadow-md">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-700">📸 ภาพหลังซ่อมเสร็จ ({images.after.length} รูป)</label>
                  <label className="bg-blue-50 text-blue-600 hover:bg-blue-100 px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> เพิ่มรูป
                    <input type="file" accept="image/*" multiple onChange={(e) => handleMultipleImagesChange('after', e)} className="hidden" />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {images.after.map((img, idx) => (
                    <div key={`edit-after-${idx}`} className="relative rounded-xl overflow-hidden aspect-square border border-slate-200 group">
                      <img src={img} alt="after" className="w-full h-full object-cover" />
                      <button type="button" onClick={() => handleRemoveImage('after', idx)} className="absolute top-1 right-1 bg-rose-600 text-white p-1 rounded-full shadow-md">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex gap-2">
              <button
                type="button"
                onClick={() => setEditingPhotoJob(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3 rounded-2xl font-bold text-xs transition cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSaveUpdatedPhotos}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-2xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-md disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                บันทึกการแก้ไขข้อมูล
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white p-5 rounded-2xl shadow-lg border border-slate-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">บันทึกผลการทำงาน: {selectedJob.receivedNo || selectedJob.JobID || selectedJob.id}</h3>
                <p className="text-xs text-slate-500">{selectedJob.reporterName || selectedJob.ReporterName} ({selectedJob.phone || selectedJob.Phone})</p>
              </div>
              <button onClick={() => setSelectedJob(null)} className="text-xs text-slate-400 hover:text-slate-600 font-bold cursor-pointer">
                ยกเลิก
              </button>
            </div>

            <form onSubmit={handleSubmitFix} className="space-y-4">
              {!isUnrepairable && (
                <div className="space-y-2">
                  <div className={`p-3.5 rounded-2xl border transition-all ${
                    isNoEquipmentUsed ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={isNoEquipmentUsed}
                        onChange={(e) => handleToggleNoEquipment(e.target.checked)}
                        className="w-5 h-5 text-emerald-600 rounded-lg focus:ring-emerald-500 border-slate-300 cursor-pointer"
                      />
                      <div>
                        <span className={`text-xs font-bold block ${isNoEquipmentUsed ? 'text-emerald-700' : 'text-slate-700'}`}>
                          💧 น้ำไหลปกติแล้ว / ไม่ได้ใช้อุปกรณ์ซ่อม
                        </span>
                        <span className="text-[10px] text-slate-500">ติ๊กถูกหากตรวจสอบแล้วพบว่าน้ำไหลปกติและไม่ได้ใช้อุปกรณ์ใดๆ</span>
                      </div>
                    </label>
                  </div>

                  <div className={`p-3.5 rounded-2xl border transition-all ${
                    isSurfaceRestored ? 'bg-blue-50 border-blue-300' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={isSurfaceRestored}
                        onChange={(e) => handleToggleSurfaceRestored(e.target.checked)}
                        className="w-5 h-5 text-blue-600 rounded-lg focus:ring-blue-500 border-slate-300 cursor-pointer"
                      />
                      <div>
                        <span className={`text-xs font-bold block ${isSurfaceRestored ? 'text-blue-700' : 'text-slate-700'}`}>
                          🛣️ ซ่อมคืนผิวหลังซ่อมท่อ (ไม่ต้องเบิกอุปกรณ์)
                        </span>
                        <span className="text-[10px] text-slate-500">ติ๊กถูกกรณีงานคืนผิวทาง เทคอนกรีต/ยางมะตอย โดยไม่ได้ใช้อุปกรณ์ท่อเพิ่ม</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {!isNoEquipmentUsed && !isSurfaceRestored && (
                <div className={`p-3.5 rounded-2xl border transition-all ${
                  isUnrepairable ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'
                }`}>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={isUnrepairable}
                      onChange={(e) => {
                        setIsUnrepairable(e.target.checked);
                        if (e.target.checked) {
                          setIsNoEquipmentUsed(false);
                          setIsSurfaceRestored(false);
                        }
                      }}
                      className="w-5 h-5 text-rose-600 rounded-lg focus:ring-rose-500 border-slate-300 cursor-pointer"
                    />
                    <div>
                      <span className={`text-xs font-bold block ${isUnrepairable ? 'text-rose-700' : 'text-slate-700'}`}>
                        ⚠️ ไม่สามารถดำเนินการซ่อมได้ในขณะนี้
                      </span>
                      <span className="text-[10px] text-slate-500">ติ๊กถูกหากพบอุปสรรคที่ไม่สามารถดำเนินการซ่อมเสร็จได้</span>
                    </div>
                  </label>

                  {isUnrepairable && (
                    <div className="mt-3 space-y-3 pt-3 border-t border-rose-200">
                      <div>
                        <label className="block text-xs font-bold text-rose-800 mb-1">สาเหตุอุปสรรคที่ไม่สามารถซ่อมได้ *</label>
                        <select
                          value={unrepairableReasonType}
                          onChange={(e) => setUnrepairableReasonType(e.target.value)}
                          className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-rose-500 text-slate-800 outline-none"
                        >
                          {unrepairableReasons.map((r, rIdx) => (
                            <option key={`reason-opt-${rIdx}`} value={r}>{r}</option>
                          ))}
                        </select>
                      </div>

                      {unrepairableReasonType === 'อื่นๆ (ระบุในรายละเอียด)' && (
                        <div>
                          <label className="block text-xs font-bold text-rose-800 mb-1">ระบุสาเหตุอื่นๆ *</label>
                          <input
                            type="text"
                            value={customUnrepairableReason}
                            onChange={(e) => setCustomUnrepairableReason(e.target.value)}
                            placeholder="กรอกสาเหตุที่ไม่สามารถซ่อมได้..."
                            className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-rose-500 text-slate-800 outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-rose-800 mb-1">รายละเอียดเพิ่มเติม/แนวทางแก้ไข *</label>
                        <textarea
                          rows="2"
                          value={unrepairableDetails}
                          onChange={(e) => setUnrepairableDetails(e.target.value)}
                          placeholder="ระบุสิ่งที่ต้องการการสนับสนุน เช่น ต้องการรถขุด..."
                          className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-rose-500 text-slate-800 outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!isUnrepairable && !isNoEquipmentUsed && !isSurfaceRestored && (
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">ชนิดท่อที่ซ่อม *</label>
                    <select
                      value={pipeType}
                      onChange={(e) => setPipeType(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                    >
                      {pipeTypes.map((t, tIdx) => (
                        <option key={`pipe-type-opt-${tIdx}`} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">ขนาดท่อ (มม.) *</label>
                    <select
                      value={pipeSize}
                      onChange={(e) => setPipeSize(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                    >
                      {pipeSizes.map((s, sIdx) => (
                        <option key={`pipe-size-opt-${sIdx}`} value={s}>{s} มม.</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {!isUnrepairable && !isNoEquipmentUsed && !isSurfaceRestored && (
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Wrench className="w-3.5 h-3.5 text-blue-600" /> เบิก/ใช้อุปกรณ์ซ่อมท่อ
                    </label>
                    {selectedEquipmentList.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllEquipment}
                        className="text-[10px] text-rose-600 hover:underline font-bold"
                      >
                        ล้างรายการทั้งหมด
                      </button>
                    )}
                  </div>

                  <div className="relative space-y-2">
                    <div className="flex gap-1.5 items-center">
                      <div className="relative flex-1 min-w-0">
                        <input
                          type="text"
                          value={searchTerm}
                          onChange={handleSearchEquipmentChange}
                          placeholder="พิมพ์ค้นหาชื่ออุปกรณ์..."
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                        />
                        {suggestions.length > 0 && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-30 max-h-40 overflow-y-auto divide-y divide-slate-100">
                            {suggestions.map((item, sIndex) => (
                              <button
                                key={`suggestion-item-${item.id || sIndex}`}
                                type="button"
                                onClick={() => handleSelectEquipmentSuggestion(item)}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition font-medium text-slate-700 flex justify-between"
                              >
                                <span>{item.name || item.itemName || item.อุปกรณ์}</span>
                                <span className="text-[10px] text-slate-400">{item.unit || 'หน่วย'}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <input
                        type="number"
                        min="1"
                        value={equipmentQuantity}
                        onChange={(e) => setEquipmentQuantity(e.target.value)}
                        title="จำนวน"
                        className="w-14 bg-white border border-slate-200 rounded-xl px-1.5 py-2 text-xs font-bold text-center focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none shrink-0"
                      />

                      <input
                        type="text"
                        value={equipmentUnitInput}
                        onChange={(e) => setEquipmentUnitInput(e.target.value)}
                        placeholder="หน่วย"
                        title="หน่วยของอุปกรณ์ (แก้ไขได้)"
                        className="w-16 bg-white border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-center focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none shrink-0"
                      />

                      <button
                        type="button"
                        onClick={handleAddEquipmentToList}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                      >
                        เพิ่ม
                      </button>
                    </div>

                    {selectedEquipmentList.length > 0 && (
                      <div className="space-y-1.5 pt-2">
                        {selectedEquipmentList.map((item, eqIdx) => {
                          const uniqueEqKey = item.id || `selected-equipment-${eqIdx}`;
                          return (
                            <div key={uniqueEqKey} className="bg-white p-2 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                              <span className="font-semibold text-slate-700">{item.name} x {item.quantity} {item.unit}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveEquipmentItem(item.id)}
                                className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700">📸 แนบรูปภาพปฏิบัติงาน *</label>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 block text-center">ก่อนซ่อม</span>
                    <label className="border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50 rounded-xl p-2 flex flex-col items-center justify-center gap-1 cursor-pointer min-h-[70px] transition">
                      <Camera className="w-5 h-5 text-slate-400" />
                      <span className="text-[9px] text-slate-500 font-bold">+ เพิ่มรูป</span>
                      <input type="file" accept="image/*" multiple onChange={(e) => handleMultipleImagesChange('before', e)} className="hidden" />
                    </label>
                    {images.before.length > 0 && <p className="text-[10px] text-emerald-600 font-bold text-center">{images.before.length} รูป</p>}
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 block text-center">ระหว่างซ่อม</span>
                    <label className="border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50 rounded-xl p-2 flex flex-col items-center justify-center gap-1 cursor-pointer min-h-[70px] transition">
                      <Camera className="w-5 h-5 text-slate-400" />
                      <span className="text-[9px] text-slate-500 font-bold">+ เพิ่มรูป</span>
                      <input type="file" accept="image/*" multiple onChange={(e) => handleMultipleImagesChange('inProgress', e)} className="hidden" />
                    </label>
                    {images.inProgress.length > 0 && <p className="text-[10px] text-emerald-600 font-bold text-center">{images.inProgress.length} รูป</p>}
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 block text-center">หลังซ่อม</span>
                    <label className="border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50 rounded-xl p-2 flex flex-col items-center justify-center gap-1 cursor-pointer min-h-[70px] transition">
                      <Camera className="w-5 h-5 text-slate-400" />
                      <span className="text-[9px] text-slate-500 font-bold">+ เพิ่มรูป</span>
                      <input type="file" accept="image/*" multiple onChange={(e) => handleMultipleImagesChange('after', e)} className="hidden" />
                    </label>
                    {images.after.length > 0 && <p className="text-[10px] text-emerald-600 font-bold text-center">{images.after.length} รูป</p>}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-blue-600" /> พิกัดหน้างาน (GPS)
                  </label>
                  <button
                    type="button"
                    onClick={handleGetGPS}
                    disabled={isGettingLocation}
                    className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    {isGettingLocation ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                    ดึงพิกัดปัจจุบัน
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5">ละติจูด (Latitude)</span>
                    <input
                      type="text"
                      value={coords.lat || ''}
                      onChange={(e) => setCoords({ ...coords, lat: e.target.value })}
                      placeholder="เช่น 17.4135"
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5">ลองจิจูด (Longitude)</span>
                    <input
                      type="text"
                      value={coords.lng || ''}
                      onChange={(e) => setCoords({ ...coords, lng: e.target.value })}
                      placeholder="เช่น 104.7912"
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3 rounded-2xl font-bold text-xs transition cursor-pointer"
                >
                  ยกเลิก
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`flex-1 text-white py-3 rounded-2xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-md ${
                    isUnrepairable ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {isUnrepairable ? 'บันทึกรายงานซ่อมไม่ได้' : 'ยืนยันปิดงานซ่อม'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {isAdHocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-rose-600" />
                เปิดใบงานด่วน (หน้างาน)
              </h3>
              <button onClick={() => setIsAdHocModalOpen(false)} className="p-1 rounded-xl bg-slate-100 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdHocJob} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">เลขที่รับแจ้ง</label>
                <input
                  type="text"
                  readOnly
                  value={adHocData.receivedNo}
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-blue-600 outline-none cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">บริเวณที่เกิดเหตุ / สถานที่ซ่อม *</label>
                <textarea
                  rows="2"
                  required
                  value={adHocData.location}
                  onChange={(e) => setAdHocData({ ...adHocData, location: e.target.value })}
                  placeholder="ระบุบ้านเลขที่, ถนน, ซอย หรือจุดสังเกต..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ชื่อผู้แจ้ง (ถ้ามี)</label>
                  <input
                    type="text"
                    value={adHocData.reporterName}
                    onChange={(e) => setAdHocData({ ...adHocData, reporterName: e.target.value })}
                    placeholder="ไม่ระบุชื่อ"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">เบอร์โทรศัพท์ (ถ้ามี)</label>
                  <input
                    type="tel"
                    value={adHocData.phone}
                    onChange={(e) => setAdHocData({ ...adHocData, phone: e.target.value })}
                    placeholder="-"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">หัวข้อปัญหา/ความชำรุด *</label>
                <select
                  value={adHocData.complaintTopicType}
                  onChange={(e) => setAdHocData({ ...adHocData, complaintTopicType: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                >
                  <option value="ท่อแตกรั่ว">ท่อแตกรั่ว</option>
                  <option value="น้ำไม่ไหล/น้ำไหลอ่อน">น้ำไม่ไหล/น้ำไหลอ่อน</option>
                  <option value="อื่นๆ">อื่นๆ (ระบุ)</option>
                </select>
              </div>

              {adHocData.complaintTopicType === 'อื่นๆ' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ระบุหัวข้อปัญหา *</label>
                  <input
                    type="text"
                    required
                    value={adHocData.customComplaintTopic}
                    onChange={(e) => setAdHocData({ ...adHocData, customComplaintTopic: e.target.value })}
                    placeholder="ระบุรายละเอียดปัญหา..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">ความเร่งด่วน *</label>
                <select
                  value={adHocData.urgency}
                  onChange={(e) => setAdHocData({ ...adHocData, urgency: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-bold focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                >
                  <option value="ปกติ">ปกติ</option>
                  <option value="ด่วน">ด่วน</option>
                  <option value="ด่วนมาก">ด่วนมาก</option>
                </select>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdHocModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-2xl font-bold transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-2xl font-bold transition cursor-pointer shadow-md"
                >
                  สร้างใบงานด่วน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
