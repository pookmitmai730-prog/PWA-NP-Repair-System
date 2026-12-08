import React, { useState, useEffect, useRef } from 'react';
import { Clock, Wrench, User, Phone, MapPin, AlertCircle, Users, X, AlertTriangle, Search, Edit3, Hash, Trash2, ExternalLink, Image as ImageIcon, Globe, Layers, Upload, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App ล่าสุด
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

// 🔔 [สวิตช์ควบคุม Telegram] เปิดใช้งานการแจ้งเตือนอัตโนมัติ
const ENABLE_TELEGRAM_NOTIFY = true; 
const TELEGRAM_BOT_TOKEN = "8601147798:AAFNBUcoRYH4tvZfyvWgxaXP9xrWiR4D6kk";
const TELEGRAM_CHAT_ID = "-1003925252865";

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม'
];

export default function JobPipeline({ jobs, onStatusChange, workerAccounts = [] }) {
  const [selectedJobForDispatch, setSelectedJobForDispatch] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [urgencyLevel, setUrgencyLevel] = useState('ปกติ');
  
  // 📍 State สำหรับระบุ/แก้ไขพิกัดจุดรั่วตอนจ่ายงาน
  const [dispatchLat, setDispatchLat] = useState('');
  const [dispatchLng, setDispatchLng] = useState('');

  // 📸 State สำหรับอัปโหลดรูปภาพตอนจ่ายงาน
  const [dispatchImageFile, setDispatchImageFile] = useState(null);
  const [dispatchImagePreview, setDispatchImagePreview] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // 🗺️ State สำหรับเปิด Modal แผนที่เลือกพิกัด
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [tempLat, setTempLat] = useState('');
  const [tempLng, setTempLng] = useState('');
  const [mapType, setMapType] = useState('streets');
  
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markerRef = useRef(null);

  // 🔔 Ref กันการส่งแจ้งเตือน Telegram ซ้ำซ้อน
  const sentTelegramKeysRef = useRef(new Set());
  const inFlightTelegramKeysRef = useRef(new Set());

  const [pipelineSearch, setPipelineSearch] = useState('');

  // 📄 State สำหรับการแบ่งหน้าสถานะ "มอบหมายช่างแล้ว" และ "ซ่อมเสร็จสิ้น" (หน้าละ 10 รายการ)
  const [dispatchedPage, setDispatchedPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const itemsPerPage = 10;

  const [editingTeamJob, setEditingTeamJob] = useState(null);
  const [newSelectedTeam, setNewSelectedTeam] = useState('');

  // 📍 State สำหรับเปลี่ยนพิกัดตอนเปลี่ยนทีมช่าง
  const [changeTeamLat, setChangeTeamLat] = useState('');
  const [changeTeamLng, setChangeTeamLng] = useState('');

  // 📸 State สำหรับอัปโหลดรูปตอนเปลี่ยนทีมช่าง
  const [changeTeamImageFile, setChangeTeamImageFile] = useState(null);
  const [changeTeamImagePreview, setChangeTeamImagePreview] = useState('');

  // 🔴 State สำหรับ Modal แก้ไขข้อมูลของแอดมิน
  const [editingAdminJob, setEditingAdminJob] = useState(null);
  const [isSavingAdminEdit, setIsSavingAdminEdit] = useState(false);
  const [adminEditForm, setAdminEditForm] = useState({
    oldReceivedNo: '',
    receivedNo: '',
    waysReport: 'Smart 1662', // 📢 ช่องทางรับแจ้ง
    reporterName: '',
    phone: '',
    location: '',
    complaintTopic: '',
    urgency: 'ปกติ'
  });

  const columns = [
    { id: 'PENDING', title: 'รอรับเรื่อง / มอบหมาย', color: 'bg-amber-500', bgLight: 'bg-amber-50/50', border: 'border-amber-200' },
    { id: 'DISPATCHED', title: 'มอบหมายช่างแล้ว', color: 'bg-cyan-500', bgLight: 'bg-cyan-50/50', border: 'border-cyan-200' },
    { id: 'IN_PROGRESS', title: 'กำลังดำเนินการซ่อม', color: 'bg-blue-600', bgLight: 'bg-blue-50/50', border: 'border-blue-200' },
    { id: 'COMPLETED', title: 'ซ่อมเสร็จสิ้น (ปิดงาน)', color: 'bg-emerald-600', bgLight: 'bg-emerald-50/50', border: 'border-emerald-200' },
  ];

  // 🖼️ ฟังก์ชันแปลง URL รูปภาพ Google Drive เพื่อแสดง Thumbnail
  const getDisplayImageUrl = (url) => {
    if (!url || typeof url !== 'string' || !url.trim()) return null;
    const cleanUrl = url.trim();
    if (cleanUrl.includes('drive.google.com')) {
      const match = cleanUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/id=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w800`;
      }
    }
    return cleanUrl;
  };

  // 📱 ฟังก์ชันสำหรับฟอร์แมตเบอร์โทรศัพท์
  const formatPhoneForSheet = (phoneStr) => {
    if (!phoneStr || phoneStr === '-') return '-';
    const cleanPhone = String(phoneStr).trim().replace(/^'/, '');
    if (!cleanPhone || cleanPhone === '-') return '-';
    return `'${cleanPhone}`;
  };

  // 🗓️ ฟอร์แมตวันที่และเวลาเป็นภาษาไทย พ.ศ. เช่น "26 พฤศจิกายน 2569 เวลา 15.22 น."
  const formatThaiBuddhistDateTime = (dateInput) => {
    if (!dateInput) return '-';
    const rawStr = String(dateInput).trim();
    if (!rawStr || rawStr === '-') return '-';

    // กรณีเป็นรูปแบบ "26 พฤศจิกายน 2569 เวลา 15.22 น." หรือคล้ายกันอยู่แล้ว
    const alreadyFullThaiMatch = rawStr.match(/^(\d{1,2})\s+([ก-์]+)\s+(\d{4})\s+เวลา\s+(\d{1,2})[:.](\d{2})\s*น\.?$/);
    if (alreadyFullThaiMatch) {
      const day = parseInt(alreadyFullThaiMatch[1], 10);
      const monthName = alreadyFullThaiMatch[2];
      const yearNum = parseInt(alreadyFullThaiMatch[3], 10);
      const buddhistYear = yearNum < 2400 ? yearNum + 543 : yearNum;
      const hh = String(alreadyFullThaiMatch[4]).padStart(2, '0');
      const min = String(alreadyFullThaiMatch[5]).padStart(2, '0');
      return `${day} ${monthName} ${buddhistYear} เวลา ${hh}.${min} น.`;
    }

    // กรณีเป็นรูปแบบ YYYY-MM-DD HH:mm หรือ YYYY-MM-DDTHH:mm:ss
    const isoLikeMatch = rawStr.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/);
    if (isoLikeMatch) {
      const hasExplicitTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(rawStr);
      let year = parseInt(isoLikeMatch[1], 10);
      let monthIndex = parseInt(isoLikeMatch[2], 10) - 1;
      let day = parseInt(isoLikeMatch[3], 10);
      let hour = isoLikeMatch[4] !== undefined ? parseInt(isoLikeMatch[4], 10) : 0;
      let minute = isoLikeMatch[5] !== undefined ? parseInt(isoLikeMatch[5], 10) : 0;
      const second = isoLikeMatch[6] !== undefined ? parseInt(isoLikeMatch[6], 10) : 0;

      if (hasExplicitTimezone) {
        const utcDate = new Date(Date.UTC(year, monthIndex, day, hour, minute, second));
        const thaiDate = new Date(utcDate.getTime() + (7 * 60 * 60 * 1000));
        year = thaiDate.getUTCFullYear();
        monthIndex = thaiDate.getUTCMonth();
        day = thaiDate.getUTCDate();
        hour = thaiDate.getUTCHours();
        minute = thaiDate.getUTCMinutes();
      }

      const buddhistYear = year < 2400 ? year + 543 : year;
      const monthName = THAI_MONTHS_FULL[monthIndex] || '';
      const hh = String(hour).padStart(2, '0');
      const min = String(minute).padStart(2, '0');

      if (monthName) {
        return `${day} ${monthName} ${buddhistYear} เวลา ${hh}.${min} น.`;
      }
    }

    // กรณีเป็นรูปแบบ DD/MM/YYYY หรือ DD/MM/YYYY HH:mm
    const dmyMatch = rawStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?$/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const monthIndex = parseInt(dmyMatch[2], 10) - 1;
      const yearNum = parseInt(dmyMatch[3], 10);
      const buddhistYear = yearNum < 2400 ? yearNum + 543 : yearNum;
      const monthName = THAI_MONTHS_FULL[monthIndex] || '';
      const hh = String(dmyMatch[4] || '00').padStart(2, '0');
      const min = String(dmyMatch[5] || '00').padStart(2, '0');
      if (monthName) {
        return `${day} ${monthName} ${buddhistYear} เวลา ${hh}.${min} น.`;
      }
    }

    const parsedDate = new Date(dateInput);
    if (!isNaN(parsedDate.getTime())) {
      const thaiTime = new Date(parsedDate.getTime() + (7 * 60 * 60 * 1000));
      const day = thaiTime.getUTCDate();
      const monthName = THAI_MONTHS_FULL[thaiTime.getUTCMonth()] || '';
      const buddhistYear = thaiTime.getUTCFullYear() + 543;
      const hh = String(thaiTime.getUTCHours()).padStart(2, '0');
      const min = String(thaiTime.getUTCMinutes()).padStart(2, '0');
      if (monthName) {
        return `${day} ${monthName} ${buddhistYear} เวลา ${hh}.${min} น.`;
      }
    }

    return rawStr;
  };

  // 🕒 แปลงวันที่และเวลาเป็นรูปแบบ ค.ศ. ปี-เดือน-วัน เวลาประเทศไทย (YYYY-MM-DD HH:mm)
  const formatThaiDateTimeString = (dateInput) => {
    if (!dateInput) return '-';
    const rawStr = String(dateInput).trim();

    const plainMatch = rawStr.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    if (plainMatch && !rawStr.endsWith('Z') && !rawStr.includes('+')) {
      return `${plainMatch[1]} ${plainMatch[2]}`;
    }

    const date = new Date(dateInput);
    if (isNaN(date.getTime())) {
      return rawStr.replace('T', ' ');
    }

    const thaiTime = new Date(date.getTime() + (7 * 60 * 60 * 1000));
    const yyyy = thaiTime.getUTCFullYear();
    const mm = String(thaiTime.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(thaiTime.getUTCDate()).padStart(2, '0');
    const hh = String(thaiTime.getUTCHours()).padStart(2, '0');
    const min = String(thaiTime.getUTCMinutes()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
  };

  // 🕒 ดึงเวลาปัจจุบันของประเทศไทยในรูปแบบ ค.ศ. ปี-เดือน-วัน เวลา (YYYY-MM-DD HH:mm)
  const getThaiTimestamp = () => {
    const now = new Date();
    const thaiTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    const yyyy = thaiTime.getUTCFullYear();
    const mm = String(thaiTime.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(thaiTime.getUTCDate()).padStart(2, '0');
    const hh = String(thaiTime.getUTCHours()).padStart(2, '0');
    const min = String(thaiTime.getUTCMinutes()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
  };

  const normalizeStatus = (status) => {
    if (!status) return 'PENDING';
    const s = String(status).trim().toUpperCase();
    if (s === 'รอดำเนินการ' || s === 'PENDING') return 'PENDING';
    if (s === 'มอบหมายช่างแล้ว' || s === 'DISPATCHED') return 'DISPATCHED';
    if (s === 'กำลังดำเนินการซ่อม' || s === 'IN_PROGRESS' || s === 'UNREPAIRABLE' || s.includes('CANNOT_FIX') || s.includes('ซ่อมไม่ได้')) return 'IN_PROGRESS';
    if (s === 'ซ่อมเสร็จสิ้น (ปิดงาน)' || s === 'COMPLETED') return 'COMPLETED';
    return s;
  };

  const getDisplayReceivedNo = (job) => {
    return job.receivedNo || job.JobID || job.id || '-';
  };

  const getDisplayOldJobId = (job) => {
    return job.OldJobID || job.oldJobId || '';
  };

  // 🕒 ฟังก์ชันช่วยแปลงวันที่สำหรับนำมาเรียงลำดับ (จากปัจจุบันย้อนไปยังอดีต)
  const getJobDateValue = (job) => {
    const dateStr = job.receivedAt || job.Timestamp || job.createdAt || job.closedAt || job.ClosedAt || '';
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  };

  // 📸 ฟังก์ชันจัดการเลือกไฟล์รูปภาพ (ตอนจ่ายงาน)
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setDispatchImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setDispatchImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // 📸 ฟังก์ชันจัดการเลือกไฟล์รูปภาพ (ตอนเปลี่ยนทีมช่าง)
  const handleChangeTeamImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setChangeTeamImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setChangeTeamImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // 🗺️ โหลด Leaflet CSS และ JS สำหรับ Interactive Map
  useEffect(() => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    if (!document.getElementById('leaflet-js')) {
      const script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      document.body.appendChild(script);
    }
  }, []);

  // 🗺️ ฟังก์ชันสร้างแผนที่ Leaflet สไตล์ Google Maps เมื่อเปิด Modal
  useEffect(() => {
    if (isMapModalOpen && mapContainerRef.current) {
      const initMap = () => {
        if (!window.L) return;

        const initialLat = parseFloat(tempLat) || 17.4157;
        const initialLng = parseFloat(tempLng) || 104.7877;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const map = window.L.map(mapContainerRef.current, {
          zoomControl: true,
          attributionControl: false
        }).setView([initialLat, initialLng], 16);

        const googleStreets = window.L.tileLayer('https://mt1.google.com/vt/lyrs=m&hl=th&x={x}&y={y}&z={z}', {
          maxZoom: 20
        });
        googleStreets.addTo(map);
        tileLayerRef.current = googleStreets;

        const googlePinIcon = window.L.divIcon({
          className: 'custom-google-pin',
          html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
                  <div style="width:28px;height:28px;background:#EA4335;border:2px solid #FFFFFF;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 3px 6px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;">
                    <div style="width:10px;height:10px;background:#811411;border-radius:50%;"></div>
                  </div>
                 </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });

        const marker = window.L.marker([initialLat, initialLng], { draggable: true, icon: googlePinIcon }).addTo(map);
        markerRef.current = marker;
        mapInstanceRef.current = map;

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const formattedLat = pos.lat.toFixed(6);
          const formattedLng = pos.lng.toFixed(6);
          setTempLat(formattedLat);
          setTempLng(formattedLng);

          if (selectedJobForDispatch) {
            setDispatchLat(formattedLat);
            setDispatchLng(formattedLng);
          } else if (editingTeamJob) {
            setChangeTeamLat(formattedLat);
            setChangeTeamLng(formattedLng);
          }
        });

        map.on('click', (e) => {
          const { lat, lng } = e.latlng;
          const formattedLat = lat.toFixed(6);
          const formattedLng = lng.toFixed(6);

          marker.setLatLng([lat, lng]);
          setTempLat(formattedLat);
          setTempLng(formattedLng);

          if (selectedJobForDispatch) {
            setDispatchLat(formattedLat);
            setDispatchLng(formattedLng);
          } else if (editingTeamJob) {
            setChangeTeamLat(formattedLat);
            setChangeTeamLng(formattedLng);
          }
        });

        setTimeout(() => {
          map.invalidateSize();
        }, 250);
      };

      if (window.L) {
        initMap();
      } else {
        const timer = setInterval(() => {
          if (window.L) {
            clearInterval(timer);
            initMap();
          }
        }, 100);
      }
    }
  }, [isMapModalOpen]);

  const handleChangeMapType = (type) => {
    setMapType(type);
    if (!mapInstanceRef.current || !window.L) return;

    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    let newGoogleLayer;
    if (type === 'satellite') {
      newGoogleLayer = window.L.tileLayer('https://mt1.google.com/vt/lyrs=y&hl=th&x={x}&y={y}&z={z}', {
        maxZoom: 20
      });
    } else {
      newGoogleLayer = window.L.tileLayer('https://mt1.google.com/vt/lyrs=m&hl=th&x={x}&y={y}&z={z}', {
        maxZoom: 20
      });
    }

    newGoogleLayer.addTo(mapInstanceRef.current);
    tileLayerRef.current = newGoogleLayer;
  };

  const handleOpenStreetView = () => {
    const lat = tempLat || '17.4157';
    const lng = tempLng || '104.7877';
    const streetViewUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
    window.open(streetViewUrl, '_blank');
  };

  const handleConfirmMapLocation = () => {
    if (selectedJobForDispatch) {
      setDispatchLat(tempLat);
      setDispatchLng(tempLng);
    } else if (editingTeamJob) {
      setChangeTeamLat(tempLat);
      setChangeTeamLng(tempLng);
    }
    setIsMapModalOpen(false);
  };

  const sendTelegramNotification = async (jobPayload) => {
    if (!ENABLE_TELEGRAM_NOTIFY) return; 
    if (!TELEGRAM_BOT_TOKEN || TELEGRAM_BOT_TOKEN === "YOUR_BOT_TOKEN_HERE") return;

    const dedupKey = [
      String(jobPayload.receivedNo || '').trim(),
      String(jobPayload.status || '').trim(),
      String(jobPayload.technician || '').trim(),
      String(jobPayload.dispatchedAt || '').trim(),
      String(jobPayload.urgency || '').trim()
    ].join('|');

    if (sentTelegramKeysRef.current.has(dedupKey) || inFlightTelegramKeysRef.current.has(dedupKey)) {
      return;
    }

    inFlightTelegramKeysRef.current.add(dedupKey);
    const displayPhone = jobPayload.phone ? String(jobPayload.phone).replace(/^'/, '') : '-';

    try {
      const message = `🛠 *แจ้งมอบหมายงานซ่อม (กปภ.)* 🛠\n\n` +
        `📌 *เลขที่รับแจ้ง:* \`${jobPayload.receivedNo}\`\n` +
        `👤 *ผู้แจ้ง:* ${jobPayload.reporterName} (${displayPhone})\n` +
        `📍 *สถานที่:* ${jobPayload.location}\n` +
        (jobPayload.latitude && jobPayload.longitude ? `🗺 *พิกัดจุดรั่ว:* [เปิดแผนที่ Google Maps](https://maps.google.com/?q=${jobPayload.latitude},${jobPayload.longitude})\n` : '') +
        `🔧 *ปัญหา:* ${jobPayload.complaintTopic}\n` +
        `👷‍♂️ *ทีมช่างผู้รับผิดชอบ:* *${jobPayload.technician}*\n` +
        `⚡ *ความเร่งด่วน:* ${jobPayload.urgency}\n` +
        `📅 *เวลาสั่งงาน:* ${jobPayload.dispatchedAt}`;

      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: message, parse_mode: "Markdown" })
      });

      if (jobPayload.beforeImg) {
        await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            chat_id: TELEGRAM_CHAT_ID, 
            photo: jobPayload.beforeImg, 
            caption: `📸 ภาพถ่ายหน้างาน (เลขที่รับแจ้ง: ${jobPayload.receivedNo})` 
          })
        });
      }

      sentTelegramKeysRef.current.add(dedupKey);
    } catch (err) {
      console.error("Telegram error:", err);
    } finally {
      inFlightTelegramKeysRef.current.delete(dedupKey);
    }
  };

  const handleConfirmDispatch = async () => {
    if (!selectedTeam) {
      alert("กรุณาเลือกทีมช่างก่อนทำการจ่ายงาน");
      return;
    }

    setIsUploadingImage(true);
    let uploadedImageUrl = selectedJobForDispatch.beforeImg || selectedJobForDispatch.BeforeImg || '';

    if (dispatchImageFile) {
      try {
        const reader = new FileReader();
        const base64Data = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = error => reject(error);
          reader.readAsDataURL(dispatchImageFile);
        });

        const uploadResponse = await fetch(WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "upload_image",
            fileData: base64Data,
            fileName: dispatchImageFile.name,
            mimeType: dispatchImageFile.type
          })
        });

        const uploadResult = await uploadResponse.json();
        if (uploadResult && uploadResult.url) {
          uploadedImageUrl = uploadResult.url;
        }
      } catch (uploadErr) {
        console.error("Error uploading image:", uploadErr);
        alert("อัปโหลดรูปภาพไม่สำเร็จ แต่จะดำเนินการจ่ายงานต่อ");
      }
    }

    const workerObj = workerAccounts.find(w => w.teamName === selectedTeam);
    const workerPhoneFormatted = workerObj && workerObj.phone && workerObj.phone !== '-' 
      ? formatPhoneForSheet(workerObj.phone)
      : '-';
    
    const techDetails = workerObj ? `${workerObj.teamName} (${String(workerPhoneFormatted).replace(/^'/, '')})` : selectedTeam;
    
    const currentDateTime = getThaiTimestamp();
    const originalReceivedNo = getDisplayReceivedNo(selectedJobForDispatch);
    const existingOldJobId = getDisplayOldJobId(selectedJobForDispatch);

    const rawPhone = selectedJobForDispatch.phone || selectedJobForDispatch.Phone || '-';
    const formattedPhone = formatPhoneForSheet(rawPhone);

    const finalLat = dispatchLat || selectedJobForDispatch.latitude || selectedJobForDispatch.Latitude || '';
    const finalLng = dispatchLng || selectedJobForDispatch.longitude || selectedJobForDispatch.Longitude || '';

    const dispatchPayload = {
      action: "dispatch_job",
      id: selectedJobForDispatch.id || selectedJobForDispatch.JobID || originalReceivedNo,
      JobID: originalReceivedNo,
      receivedNo: originalReceivedNo,
      OldJobID: existingOldJobId,
      oldJobId: existingOldJobId,
      reporterName: selectedJobForDispatch.reporterName || selectedJobForDispatch.ReporterName || 'ไม่ระบุชื่อ',
      ReporterName: selectedJobForDispatch.reporterName || selectedJobForDispatch.ReporterName || 'ไม่ระบุชื่อ',
      phone: formattedPhone,
      Phone: formattedPhone,
      location: selectedJobForDispatch.location || selectedJobForDispatch.Location || '-',
      Location: selectedJobForDispatch.location || selectedJobForDispatch.Location || '-',
      complaintTopic: selectedJobForDispatch.complaintTopic || selectedJobForDispatch.issueType || selectedJobForDispatch.IssueType || '-',
      IssueType: selectedJobForDispatch.complaintTopic || selectedJobForDispatch.issueType || selectedJobForDispatch.IssueType || '-',
      technician: techDetails,
      Technician: techDetails,
      techName: workerObj?.teamName || selectedTeam,
      techPhone: workerPhoneFormatted,
      urgency: urgencyLevel,
      Notes: urgencyLevel,
      status: 'DISPATCHED',
      Status: 'DISPATCHED',
      dispatchedAt: currentDateTime,
      assignedAt: currentDateTime,
      AssignedAt: currentDateTime,
      latitude: finalLat,
      Latitude: finalLat,
      longitude: finalLng,
      Longitude: finalLng,
      beforeImg: uploadedImageUrl,
      BeforeImg: uploadedImageUrl
    };

    try {
      await fetch(WEB_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "dispatch_job",
          jobData: dispatchPayload
        })
      });

      await sendTelegramNotification(dispatchPayload);
    } catch (err) {
      console.error("Error sending dispatch to Google Sheets:", err);
    } finally {
      setIsUploadingImage(false);
    }

    onStatusChange(selectedJobForDispatch.id || selectedJobForDispatch.JobID, 'DISPATCHED', { 
      receivedNo: originalReceivedNo,
      OldJobID: existingOldJobId,
      oldJobId: existingOldJobId,
      phone: formattedPhone,
      Phone: formattedPhone,
      technician: techDetails,
      techName: workerObj?.teamName || selectedTeam,
      techPhone: String(workerPhoneFormatted).replace(/^'/, ''),
      dispatchedAt: currentDateTime,
      assignedAt: currentDateTime,
      AssignedAt: currentDateTime,
      urgency: urgencyLevel,
      Notes: urgencyLevel,
      latitude: finalLat,
      longitude: finalLng,
      beforeImg: uploadedImageUrl
    });

    setSelectedJobForDispatch(null);
    setSelectedTeam('');
    setUrgencyLevel('ปกติ');
    setDispatchLat('');
    setDispatchLng('');
    setDispatchImageFile(null);
    setDispatchImagePreview('');
    alert("จ่ายงานช่างและบันทึกลง Google Sheets สำเร็จ!");
  };

  const handleConfirmChangeTeam = async () => {
    if (!newSelectedTeam || !editingTeamJob) return;

    setIsUploadingImage(true);
    let uploadedImageUrl = editingTeamJob.beforeImg || editingTeamJob.BeforeImg || '';

    if (changeTeamImageFile) {
      try {
        const reader = new FileReader();
        const base64Data = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = error => reject(error);
          reader.readAsDataURL(changeTeamImageFile);
        });

        const uploadResponse = await fetch(WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "upload_image",
            fileData: base64Data,
            fileName: changeTeamImageFile.name,
            mimeType: changeTeamImageFile.type
          })
        });

        const uploadResult = await uploadResponse.json();
        if (uploadResult && uploadResult.url) {
          uploadedImageUrl = uploadResult.url;
        }
      } catch (uploadErr) {
        console.error("Error uploading image during change team:", uploadErr);
        alert("อัปโหลดรูปภาพไม่สำเร็จ แต่จะดำเนินการเปลี่ยนทีมช่างต่อ");
      }
    }

    const workerObj = workerAccounts.find(w => w.teamName === newSelectedTeam);
    const workerPhoneFormatted = workerObj && workerObj.phone && workerObj.phone !== '-' 
      ? formatPhoneForSheet(workerObj.phone)
      : '-';

    const techDetails = workerObj ? `${workerObj.teamName} (${String(workerPhoneFormatted).replace(/^'/, '')})` : newSelectedTeam;
    const originalReceivedNo = getDisplayReceivedNo(editingTeamJob);
    const existingOldJobId = getDisplayOldJobId(editingTeamJob);
    const currentDateTime = getThaiTimestamp();
    const existingInProgressAt = editingTeamJob.inProgressAt || editingTeamJob.InProgressAt
      ? formatThaiDateTimeString(editingTeamJob.inProgressAt || editingTeamJob.InProgressAt)
      : currentDateTime;

    const rawPhone = editingTeamJob.phone || editingTeamJob.Phone || '-';
    const formattedPhone = formatPhoneForSheet(rawPhone);

    const finalLat = changeTeamLat || editingTeamJob.latitude || editingTeamJob.Latitude || '';
    const finalLng = changeTeamLng || editingTeamJob.longitude || editingTeamJob.Longitude || '';

    const changeTeamPayload = {
      action: "dispatch_job",
      id: editingTeamJob.id || editingTeamJob.JobID || originalReceivedNo,
      JobID: originalReceivedNo,
      receivedNo: originalReceivedNo,
      OldJobID: existingOldJobId,
      oldJobId: existingOldJobId,
      reporterName: editingTeamJob.reporterName || editingTeamJob.ReporterName || 'ไม่ระบุชื่อ',
      phone: formattedPhone,
      Phone: formattedPhone,
      location: editingTeamJob.location || editingTeamJob.Location || '-',
      complaintTopic: editingTeamJob.complaintTopic || editingTeamJob.issueType || editingTeamJob.IssueType || '-',
      urgency: editingTeamJob.Notes || editingTeamJob.urgency || 'ปกติ',
      technician: techDetails,
      Technician: techDetails,
      techName: workerObj?.teamName || newSelectedTeam,
      techPhone: workerPhoneFormatted,
      status: 'IN_PROGRESS', 
      Status: 'IN_PROGRESS',
      dispatchedAt: currentDateTime,
      inProgressAt: existingInProgressAt,
      InProgressAt: existingInProgressAt,
      latitude: finalLat,
      Latitude: finalLat,
      longitude: finalLng,
      Longitude: finalLng,
      beforeImg: uploadedImageUrl,
      BeforeImg: uploadedImageUrl
    };

    try {
      await fetch(WEB_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "dispatch_job",
          jobData: changeTeamPayload
        })
      });

      await sendTelegramNotification(changeTeamPayload);
    } catch (err) {
      console.error("Error changing team in Google Sheets:", err);
    } finally {
      setIsUploadingImage(false);
    }

    onStatusChange(editingTeamJob.id || editingTeamJob.JobID, 'IN_PROGRESS', {
      ...changeTeamPayload,
      techPhone: String(workerPhoneFormatted).replace(/^'/, ''),
      latitude: finalLat,
      longitude: finalLng,
      beforeImg: uploadedImageUrl
    });

    setEditingTeamJob(null);
    setNewSelectedTeam('');
    setChangeTeamLat('');
    setChangeTeamLng('');
    setChangeTeamImageFile(null);
    setChangeTeamImagePreview('');
    alert("เปลี่ยนทีมช่างและอัปเดตข้อมูลเรียบร้อยแล้ว");
  };

  const handleOpenAdminEdit = (job) => {
    setEditingAdminJob(job);
    const currentUrgency = job.Notes || job.notes || job.urgency || job.Urgency || job.urgencyLevel || 'ปกติ';
    const rawPhone = job.phone || job.Phone || '';
    const currentReceivedNo = getDisplayReceivedNo(job);
    const existingOldJobId = getDisplayOldJobId(job);
    const currentWaysReport = job.WaysReport || job.waysReport || 'Smart 1662';
    
    setAdminEditForm({
      oldReceivedNo: existingOldJobId || currentReceivedNo,
      receivedNo: currentReceivedNo,
      waysReport: currentWaysReport, // 📢 โหลดค่าช่องทางรับแจ้งเดิม
      reporterName: job.reporterName || job.ReporterName || '',
      phone: rawPhone ? String(rawPhone).replace(/^'/, '') : '',
      location: job.location || job.Location || '',
      complaintTopic: job.complaintTopic || job.issueType || job.IssueType || '',
      urgency: currentUrgency
    });
  };

  const handleSaveAdminEdit = async (e) => {
    e.preventDefault();
    if (!editingAdminJob) return;

    const currentJobStatus = editingAdminJob.status || editingAdminJob.Status || 'PENDING';
    const cleanNewReceivedNo = String(adminEditForm.receivedNo || '').trim();
    const previousJobNo = String(getDisplayReceivedNo(editingAdminJob) || '').trim();
    const existingOldJobId = String(getDisplayOldJobId(editingAdminJob) || '').trim();

    if (!cleanNewReceivedNo) {
      alert("กรุณาระบุเลขที่รับแจ้ง");
      return;
    }

    setIsSavingAdminEdit(true);

    const formattedPhone = formatPhoneForSheet(adminEditForm.phone);
    // คง id / เลขเดิมไว้เพื่ออัปเดตแถวเดิมในชีท ไม่สร้างเรคคอร์ดใหม่
    const targetId = editingAdminJob.id || editingAdminJob.JobID || previousJobNo;
    const rawReceivedSource = editingAdminJob.receivedAt || editingAdminJob.Timestamp || editingAdminJob.createdAt;
    const preservedTimestamp = rawReceivedSource
      ? formatThaiBuddhistDateTime(rawReceivedSource)
      : formatThaiBuddhistDateTime(new Date());

    const preservedCompletedAt = editingAdminJob.completedAt || editingAdminJob.CompletedAt || editingAdminJob.closedAt || editingAdminJob.ClosedAt || '';
    const isJobIdChanged = previousJobNo !== cleanNewReceivedNo;
    const finalOldJobId = isJobIdChanged ? previousJobNo : existingOldJobId;

    const updatedData = {
      action: "update_job",
      id: targetId,
      updateExistingOnly: true,
      skipTelegramNotify: true,
      previousJobId: previousJobNo,
      oldJobId: finalOldJobId,
      OldJobID: finalOldJobId,
      JobID: cleanNewReceivedNo,
      receivedNo: cleanNewReceivedNo,
      WaysReport: adminEditForm.waysReport, // 📢 บันทึกคอลัมน์ WaysReport
      waysReport: adminEditForm.waysReport,
      receivedAt: preservedTimestamp,
      timestamp: preservedTimestamp,
      Timestamp: preservedTimestamp,
      reporterName: adminEditForm.reporterName,
      ReporterName: adminEditForm.reporterName,
      phone: formattedPhone,
      Phone: formattedPhone,
      location: adminEditForm.location,
      Location: adminEditForm.location,
      complaintTopic: adminEditForm.complaintTopic,
      issueType: adminEditForm.complaintTopic,
      IssueType: adminEditForm.complaintTopic,
      description: adminEditForm.complaintTopic,
      Description: adminEditForm.complaintTopic,
      urgency: adminEditForm.urgency,
      Notes: adminEditForm.urgency, 
      status: currentJobStatus,
      Status: currentJobStatus,
      technician: editingAdminJob.technician || editingAdminJob.Technician || '-',
      completedAt: preservedCompletedAt,
      CompletedAt: preservedCompletedAt,
      closedAt: preservedCompletedAt,
      ClosedAt: preservedCompletedAt
    };

    try {
      // 1. อัปเดตข้อมูลใบงานเดิมแทนเลขที่รับแจ้งเดิม และเก็บเลขเดิมไว้ที่คอลัมน์สุดท้าย OldJobID
      await fetch(WEB_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "update_job",
          jobData: updatedData
        })
      });

      // 2. หากมีการแก้ไขเลขที่รับแจ้ง ให้ตรวจสอบและอัปเดตในตาราง RepairCosts (Repaircost) ด้วย
      let repairCostSyncMsg = "";
      if (isJobIdChanged) {
        const syncRes = await fetch(WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "sync_repair_cost_job_id",
            oldJobId: previousJobNo,
            newJobId: cleanNewReceivedNo,
            newLocation: adminEditForm.location
          })
        });
        const syncResult = await syncRes.json();
        if (syncResult && syncResult.updatedCount > 0) {
          repairCostSyncMsg = `\n(พบและอัปเดตเลขที่ใบงานในตาราง RepairCosts จำนวน ${syncResult.updatedCount} รายการเรียบร้อยแล้ว)`;
        } else {
          repairCostSyncMsg = `\n(ตรวจสอบตาราง RepairCosts แล้ว ยังไม่มีใบเบิกจ้างซ่อมของเลขที่เดิม)`;
        }
      }

      onStatusChange(targetId, currentJobStatus, updatedData);
      setEditingAdminJob(null);
      alert(`อัปเดตข้อมูลเรียบร้อยแล้ว${repairCostSyncMsg}`);
    } catch (err) {
      console.error("Error updating job in Google Sheets:", err);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsSavingAdminEdit(false);
    }
  };

  const handleDeleteJob = async (jobToDelete) => {
    if (normalizeStatus(jobToDelete.status || jobToDelete.Status) === 'COMPLETED') return;

    const targetId = jobToDelete.id || jobToDelete.JobID || getDisplayReceivedNo(jobToDelete);
    if (!window.confirm(`คุณต้องการลบใบงานเลขที่ ${getDisplayReceivedNo(jobToDelete)} ใช่หรือไม่?`)) return;

    try {
      await fetch(WEB_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "delete_job",
          jobData: { id: targetId }
        })
      });

      setTimeout(() => {
        window.location.reload(); 
      }, 500);
    } catch (err) {
      console.error("Error deleting job:", err);
      alert("เกิดข้อผิดพลาดในการลบใบงาน");
    }
  };

  const handleOpenMapPicker = () => {
    setMapType('streets');
    setTempLat(selectedJobForDispatch ? (dispatchLat || '17.4157') : (changeTeamLat || '17.4157'));
    setTempLng(selectedJobForDispatch ? (dispatchLng || '104.7877') : (changeTeamLng || '104.7877'));
    setIsMapModalOpen(true);
  };

  return (
    <div className="space-y-4 font-sans">
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-3">
        <h3 className="font-bold text-slate-800 text-base flex items-center gap-2 shrink-0">
          <Wrench className="w-5 h-5 text-blue-600" />
          กระดานติดตามสถานะงานซ่อม
        </h3>

        <div className="relative w-full sm:w-72">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            value={pipelineSearch}
            onChange={(e) => {
              setPipelineSearch(e.target.value);
              setDispatchedPage(1);
              setCompletedPage(1);
            }}
            placeholder="ค้นหาเลขรับแจ้ง, ชื่อ, สถานที่..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
          {pipelineSearch && (
            <button
              onClick={() => {
                setPipelineSearch('');
                setDispatchedPage(1);
                setCompletedPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {columns.map((col) => {
          let colJobs = (jobs || []).filter(j => {
            const normalizedStatus = normalizeStatus(j.status || j.Status);
            const matchStatus = normalizedStatus === col.id;
            if (!matchStatus) return false;

            if (!pipelineSearch.trim()) return true;
            const q = pipelineSearch.trim().toLowerCase();
            const receivedNo = String(getDisplayReceivedNo(j)).toLowerCase();
            const oldJobId = String(getDisplayOldJobId(j)).toLowerCase();
            const reporterName = String(j.reporterName || j.ReporterName || '').toLowerCase();
            const phone = String(j.phone || j.Phone || '').toLowerCase();
            const location = String(j.location || j.Location || '').toLowerCase();
            const issue = String(j.complaintTopic || j.issueType || j.IssueType || '').toLowerCase();

            return receivedNo.includes(q) || oldJobId.includes(q) || reporterName.includes(q) || phone.includes(q) || location.includes(q) || issue.includes(q);
          });

          if (col.id === 'IN_PROGRESS') {
            colJobs.sort((a, b) => {
              const statusA = String(a.status || a.Status || '').trim().toUpperCase();
              const statusB = String(b.status || b.Status || '').trim().toUpperCase();
              const isUnrepairableA = statusA === 'UNREPAIRABLE' || statusA.includes('CANNOT_FIX') || statusA.includes('ซ่อมไม่ได้');
              const isUnrepairableB = statusB === 'UNREPAIRABLE' || statusB.includes('CANNOT_FIX') || statusB.includes('ซ่อมไม่ได้');

              if (isUnrepairableA && !isUnrepairableB) return -1;
              if (!isUnrepairableA && isUnrepairableB) return 1;

              return getJobDateValue(b) - getJobDateValue(a);
            });
          } else {
            colJobs.sort((a, b) => getJobDateValue(b) - getJobDateValue(a));
          }

          let paginatedJobs = colJobs;
          let totalPages = 1;
          const isPaginatedColumn = col.id === 'DISPATCHED' || col.id === 'COMPLETED';
          const currentPage = col.id === 'DISPATCHED' ? dispatchedPage : completedPage;

          if (isPaginatedColumn) {
            totalPages = Math.ceil(colJobs.length / itemsPerPage) || 1;
            const safePage = Math.min(currentPage, totalPages);
            const startIndex = (safePage - 1) * itemsPerPage;
            paginatedJobs = colJobs.slice(startIndex, startIndex + itemsPerPage);
          }

          return (
            <div key={col.id} className={`rounded-3xl border ${col.border} ${col.bgLight} p-4 flex flex-col min-h-[500px]`}>
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-200/60">
                <div className="flex items-center space-x-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${col.color}`}></div>
                  <h4 className="font-bold text-xs text-slate-700">{col.title}</h4>
                </div>
                <span className="bg-white px-2 py-0.5 rounded-full text-[11px] font-bold text-slate-600 border border-slate-200 shadow-sm">
                  {colJobs.length}
                </span>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto pr-1">
                {paginatedJobs.length === 0 ? (
                  <div className="h-32 flex flex-col items-center justify-center text-slate-400 text-xs text-center border border-dashed border-slate-200 rounded-2xl bg-white/40">
                    <AlertCircle className="w-5 h-5 mb-1 opacity-40" />
                    <span>ไม่มีรายการในหมวดนี้</span>
                  </div>
                ) : (
                  paginatedJobs.map((job, index) => {
                    const uniqueJobKey = job.id || job.JobID || job.receivedNo || `job-${col.id}-${index}`;
                    
                    const currentUrgency = job.Notes || job.notes || job.urgency || job.Urgency || job.urgencyLevel || 'ปกติ';
                    const displayPhone = job.phone || job.Phone ? String(job.phone || job.Phone).replace(/^'/, '') : '-';

                    const rawReceivedAt = job.receivedAt || job.Timestamp || job.createdAt;
                    const formattedReceivedAt = rawReceivedAt ? formatThaiBuddhistDateTime(rawReceivedAt) : '-';

                    const rawDispatchedAt = job.dispatchedAt || job.AssignedAt || job.assignedAt;
                    const formattedDispatchedAt = rawDispatchedAt ? formatThaiDateTimeString(rawDispatchedAt) : '';

                    const isCompletedJob = normalizeStatus(job.status || job.Status) === 'COMPLETED';
                    const rawCompletedAt = isCompletedJob ? (job.completedAt || job.CompletedAt || job.closedAt || job.ClosedAt) : '';
                    const formattedCompletedAt = rawCompletedAt ? formatThaiDateTimeString(rawCompletedAt) : '';

                    const rawTechPhone = job.techPhone || job.TechPhone;
                    const displayTechPhone = rawTechPhone && rawTechPhone !== '-' ? String(rawTechPhone).replace(/^'/, '') : '';

                    const rawImg = job.beforeImg || job.BeforeImg;
                    const jobLat = job.latitude || job.Latitude;
                    const jobLng = job.longitude || job.Longitude;

                    const currentJobStatus = String(job.status || job.Status || '').trim().toUpperCase();
                    const isUnrepairable = currentJobStatus === 'UNREPAIRABLE' || currentJobStatus.includes('CANNOT_FIX') || currentJobStatus.includes('ซ่อมไม่ได้');

                    const repairReason = job.equipment || job.Equipment || job.detailNotRepair || job.DetailNotRepair || '';

                    return (
                      <div key={uniqueJobKey} className={`bg-white p-4 rounded-2xl shadow-sm border transition space-y-2.5 relative ${isUnrepairable ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-100 hover:shadow-md'}`}>
                        
                        <button
                          onClick={() => handleOpenAdminEdit(job)}
                          className="absolute top-3 right-3 p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                          title="แก้ไขข้อมูล"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <div className="flex justify-between items-start pr-6">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-blue-600 text-xs bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                              {getDisplayReceivedNo(job)}
                            </span>
                            
                            {currentUrgency && currentUrgency !== 'ปกติ' && (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5 ${
                                currentUrgency === 'ด่วนมาก' 
                                  ? 'bg-rose-100 text-rose-700 border border-rose-200 animate-pulse' 
                                  : 'bg-amber-100 text-amber-700 border border-amber-200'
                              }`}>
                                <AlertTriangle className="w-3 h-3" /> {currentUrgency}
                              </span>
                            )}
                          </div>
                        </div>

                        {isUnrepairable && (
                          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-2 rounded-xl text-[11px] font-bold flex items-start gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>ซ่อมไม่ได้{repairReason ? `: ${repairReason}` : ''}</span>
                          </div>
                        )}

                        <div className="text-[10px] text-slate-400 space-y-0.5">
                          <span className="block"><Clock className="w-3 h-3 inline mr-0.5" /> แจ้ง: {formattedReceivedAt}</span>
                          {formattedDispatchedAt && (
                            <span className="text-cyan-600 font-semibold block">สั่งงาน: {formattedDispatchedAt}</span>
                          )}
                          {formattedCompletedAt && (
                            <span className="text-emerald-600 font-bold block">เสร็จ: {formattedCompletedAt}</span>
                          )}
                        </div>

                        <div>
                          <h5 className="font-bold text-slate-800 text-xs leading-snug line-clamp-2">
                            {job.complaintTopic || job.issueType || job.IssueType || '-'}
                          </h5>
                          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                            <User className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{job.reporterName || job.ReporterName} ({displayPhone})</span>
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-start gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-rose-400 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{job.location || job.Location}</span>
                          </p>
                        </div>

                        {(rawImg || (jobLat && jobLng)) && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {rawImg && (
                              <a
                                href={rawImg}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 transition shadow-xs"
                              >
                                <ImageIcon className="w-3 h-3 text-blue-600" /> ดูรูปถ่ายแจ้งซ่อม
                              </a>
                            )}
                            {jobLat && jobLng && (
                              <a
                                href={`https://maps.google.com/?q=${jobLat},${jobLng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 transition shadow-xs border border-blue-200"
                              >
                                <MapPin className="w-3 h-3 text-rose-500" /> เปิดแผนที่จุดรั่ว <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        )}

                        {normalizeStatus(job.status || job.Status) !== 'PENDING' && (
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px] space-y-1 relative">
                            <div className="flex justify-between items-center">
                              <p className="font-bold text-blue-700 flex items-center gap-1">
                                <Users className="w-3 h-3" /> ทีมรับงาน: {job.techName || job.technician || job.Technician}
                              </p>
                              
                              {normalizeStatus(job.status || job.Status) !== 'COMPLETED' && (
                                <button
                                  onClick={() => {
                                    setEditingTeamJob(job);
                                    setNewSelectedTeam(job.techName || job.technician || workerAccounts[0]?.teamName || '');
                                    setChangeTeamLat(job.latitude || job.Latitude || '');
                                    setChangeTeamLng(job.longitude || job.Longitude || '');
                                    setChangeTeamImageFile(null);
                                    setChangeTeamImagePreview(job.beforeImg || job.BeforeImg || '');
                                  }}
                                  className="text-[10px] bg-blue-100 hover:bg-blue-200 text-blue-800 px-2 py-0.5 rounded-md font-bold flex items-center gap-1 transition cursor-pointer"
                                  title="เปลี่ยนทีมช่าง"
                                >
                                  <Edit3 className="w-3 h-3" /> เปลี่ยนทีม
                                </button>
                              )}
                            </div>
                            
                            {displayTechPhone && (
                              <p className="text-slate-600 flex items-center gap-1 font-mono">
                                <Phone className="w-3 h-3 text-emerald-600" /> โทร: {displayTechPhone}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-medium">จัดการสถานะ</span>
                          <div className="flex gap-1">
                            {col.id === 'PENDING' && (
                              <button
                                onClick={() => {
                                  setSelectedJobForDispatch(job);
                                  setSelectedTeam(workerAccounts[0]?.teamName || '');
                                  setUrgencyLevel('ปกติ');
                                  setDispatchLat(job.latitude || job.Latitude || '');
                                  setDispatchLng(job.longitude || job.Longitude || '');
                                  setDispatchImageFile(null);
                                  setDispatchImagePreview(job.beforeImg || job.BeforeImg || '');
                                }}
                                className="bg-cyan-600 hover:bg-cyan-700 text-white px-2.5 py-1 rounded-lg font-bold transition shadow-sm cursor-pointer"
                              >
                                จ่ายงานช่าง
                              </button>
                            )}
                            {col.id === 'DISPATCHED' && (
                              <span className="text-[11px] text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1">
                                ⏳ รอช่างเข้าตรวจสอบ
                              </span>
                            )}
                            {col.id === 'IN_PROGRESS' && (
                              isUnrepairable ? (
                                <button
                                  onClick={() => {
                                    setEditingTeamJob(job);
                                    setNewSelectedTeam(job.techName || job.technician || workerAccounts[0]?.teamName || '');
                                    setChangeTeamLat(job.latitude || job.Latitude || '');
                                    setChangeTeamLng(job.longitude || job.Longitude || '');
                                    setChangeTeamImageFile(null);
                                    setChangeTeamImagePreview(job.beforeImg || job.BeforeImg || '');
                                  }}
                                  className="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg font-bold transition shadow-sm cursor-pointer flex items-center gap-1 animate-pulse"
                                >
                                  <Edit3 className="w-3 h-3" /> เปลี่ยนทีมซ่อมใหม่
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400 italic bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
                                  รอช่างปิดงาน
                                </span>
                              )
                            )}
                            {col.id === 'COMPLETED' && (
                              <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1">
                                ✓ ปิดงานแล้ว
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* 📄 แผงควบคุมการเปลี่ยนหน้า (Pagination) สำหรับคอลัมน์ DISPATCHED และ COMPLETED */}
              {isPaginatedColumn && colJobs.length > itemsPerPage && (
                <div className="pt-3 mt-3 border-t border-slate-200/60 flex items-center justify-between text-xs font-medium text-slate-600">
                  <button
                    onClick={() => {
                      if (col.id === 'DISPATCHED') {
                        setDispatchedPage(prev => Math.max(prev - 1, 1));
                      } else {
                        setCompletedPage(prev => Math.max(prev - 1, 1));
                      }
                    }}
                    disabled={currentPage === 1}
                    className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> ก่อนหน้า
                  </button>
                  <span className="font-bold text-slate-700 font-mono">
                    {Math.min(currentPage, totalPages)} / {totalPages}
                  </span>
                  <button
                    onClick={() => {
                      if (col.id === 'DISPATCHED') {
                        setDispatchedPage(prev => Math.min(prev + 1, totalPages));
                      } else {
                        setCompletedPage(prev => Math.min(prev + 1, totalPages));
                      }
                    }}
                    disabled={currentPage >= totalPages}
                    className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    ถัดไป <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal จ่ายงานซ่อม */}
      {selectedJobForDispatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="font-bold text-slate-800 text-sm">จ่ายงานซ่อม: {getDisplayReceivedNo(selectedJobForDispatch)}</h4>
              <button onClick={() => setSelectedJobForDispatch(null)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">เลือกระดับความเร่งด่วน *</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'ปกติ', label: '1. ปกติ', activeClass: 'bg-slate-700 text-white border-slate-700' },
                    { id: 'ด่วน', label: '2. ด่วน', activeClass: 'bg-amber-500 text-white border-amber-500' },
                    { id: 'ด่วนมาก', label: '3. ด่วนมาก', activeClass: 'bg-rose-600 text-white border-rose-600 animate-pulse' }
                  ].map((level) => (
                    <button
                      key={level.id}
                      type="button"
                      onClick={() => setUrgencyLevel(level.id)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        urgencyLevel === level.id 
                          ? level.activeClass 
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {level.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">เลือกทีมช่างผู้รับผิดชอบ *</label>
                <select
                  value={selectedTeam}
                  onChange={(e) => setSelectedTeam(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-white font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  {workerAccounts.length === 0 ? (
                    <option value="">ไม่มีบัญชีช่าง (กรุณาเพิ่มบัญชีช่างในตั้งค่าแอดมินก่อน)</option>
                  ) : (
                    workerAccounts.map((worker, wIndex) => (
                      <option key={worker.id || worker.teamName || `worker-${wIndex}`} value={worker.teamName}>
                        {worker.teamName} {worker.phone && worker.phone !== '-' ? `(โทร: ${String(worker.phone).replace(/^'/, '')})` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" /> รูปถ่ายสภาพหน้างาน (ท่อแตก/ท่อรั่ว)
                </label>
                
                <div className="flex items-center gap-3">
                  <label className="flex-1 cursor-pointer bg-white border border-dashed border-blue-300 hover:border-blue-500 rounded-xl p-3 text-center transition flex flex-col items-center justify-center gap-1 group">
                    <Upload className="w-4 h-4 text-blue-500 group-hover:scale-110 transition" />
                    <span className="text-[11px] font-bold text-slate-600">คลิกเลือกรูปภาพหน้างาน</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageChange} 
                      className="hidden" 
                    />
                  </label>
                </div>

                {dispatchImagePreview && (
                  <div className="relative mt-2 rounded-xl overflow-hidden border border-slate-200 bg-black/5 h-32 flex items-center justify-center">
                    <img 
                      src={getDisplayImageUrl(dispatchImagePreview) || dispatchImagePreview} 
                      alt="Preview" 
                      className="h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => { setDispatchImageFile(null); setDispatchImagePreview(''); }}
                      className="absolute top-2 right-2 bg-rose-600 text-white p-1 rounded-full text-xs shadow-md hover:bg-rose-700 cursor-pointer"
                      title="ลบรูปภาพ"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" /> พิกัดจุดท่อแตกรั่ว
                  </label>
                  <button
                    type="button"
                    onClick={handleOpenMapPicker}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 transition shadow-xs cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" /> คลิกเลือกพิกัดจากแผนที่
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Latitude (ละติจูด)</span>
                    <input
                      type="text"
                      value={dispatchLat}
                      onChange={(e) => setDispatchLat(e.target.value)}
                      placeholder="เช่น 17.380340"
                      className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-mono font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Longitude (ลองจิจูด)</span>
                    <input
                      type="text"
                      value={dispatchLng}
                      onChange={(e) => setDispatchLng(e.target.value)}
                      placeholder="เช่น 104.786512"
                      className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-mono font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {dispatchLat && dispatchLng && (
                  <a
                    href={`https://maps.google.com/?q=${dispatchLat},${dispatchLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-blue-600 font-bold flex items-center gap-1 pt-0.5 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" /> ตรวจสอบตำแหน่งพิกัดนี้บน Google Maps
                  </a>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setSelectedJobForDispatch(null)}
                disabled={isUploadingImage}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2.5 rounded-xl cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleConfirmDispatch}
                disabled={workerAccounts.length === 0 || isUploadingImage}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 rounded-xl shadow-md disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isUploadingImage && <Loader2 className="w-4 h-4 animate-spin" />}
                {isUploadingImage ? 'กำลังอัปโหลดรูปและจ่ายงาน...' : 'ยืนยันการจ่ายงาน'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🗺️ Modal แผนที่เลือกพิกัดสไตล์ Google Maps */}
      {isMapModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl p-5 space-y-3 text-slate-100 flex flex-col h-[82vh]">
            
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <div>
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-rose-500" />
                  เลือกตำแหน่งจุดเกิดเหตุบนแผนที่ (Google Maps)
                </h4>
                <p className="text-[11px] text-slate-400">ลากหมุดสีแดงหรือคลิกบนแผนที่ไปยังตำแหน่งที่ต้องการ</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmMapLocation}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5 cursor-pointer transition"
                >
                  ✓ ตกลง (ยืนยันพิกัด)
                </button>
                <button onClick={() => setIsMapModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-2 rounded-2xl border border-slate-800 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-bold flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-cyan-400"/> รูปแบบแผนที่:
                </span>
                <button
                  type="button"
                  onClick={() => handleChangeMapType('streets')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${mapType === 'streets' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  แผนที่ถนน (Google)
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeMapType('satellite')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${mapType === 'satellite' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  🛰️ ภาพถ่ายดาวเทียม
                </button>
              </div>

              <button
                type="button"
                onClick={handleOpenStreetView}
                className="bg-cyan-600/20 border border-cyan-500/40 hover:bg-cyan-600/30 text-cyan-300 px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" /> ดูสตรีทวิว
              </button>
            </div>

            <div className="flex-1 w-full relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
              <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" style={{ minHeight: '280px' }} />
            </div>

            <div className="bg-slate-950 p-2.5 rounded-2xl border border-slate-800 flex justify-between items-center text-xs">
              <span className="font-mono text-cyan-400 font-bold">
                🎯 พิกัดเลือก: {tempLat}, {tempLng}
              </span>
              <button
                type="button"
                onClick={() => setIsMapModalOpen(false)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-1.5 rounded-xl font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal สำหรับเปลี่ยนทีมช่าง */}
      {editingTeamJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="font-bold text-slate-800 text-sm">เปลี่ยนทีมช่างใหม่: {getDisplayReceivedNo(editingTeamJob)}</h4>
              <button onClick={() => setEditingTeamJob(null)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                ทีมช่างเดิม: <span className="font-bold text-slate-800">{editingTeamJob.techName || editingTeamJob.technician}</span>
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">เลือกทีมช่างใหม่ *</label>
                <select
                  value={newSelectedTeam}
                  onChange={(e) => setNewSelectedTeam(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-white font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  {workerAccounts.map((worker, wIndex) => (
                    <option key={worker.id || worker.teamName || `new-worker-${wIndex}`} value={worker.teamName}>
                      {worker.teamName} {worker.phone && worker.phone !== '-' ? `(โทร: ${String(worker.phone).replace(/^'/, '')})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" /> รูปถ่ายสภาพหน้างาน (ท่อแตก/ท่อรั่ว)
                </label>
                
                <div className="flex items-center gap-3">
                  <label className="flex-1 cursor-pointer bg-white border border-dashed border-blue-300 hover:border-blue-500 rounded-xl p-3 text-center transition flex flex-col items-center justify-center gap-1 group">
                    <Upload className="w-4 h-4 text-blue-500 group-hover:scale-110 transition" />
                    <span className="text-[11px] font-bold text-slate-600">คลิกเปลี่ยนรูปภาพหน้างาน</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleChangeTeamImageChange} 
                      className="hidden" 
                    />
                  </label>
                </div>

                {changeTeamImagePreview && (
                  <div className="relative mt-2 rounded-xl overflow-hidden border border-slate-200 bg-black/5 h-32 flex items-center justify-center">
                    <img 
                      src={getDisplayImageUrl(changeTeamImagePreview) || changeTeamImagePreview} 
                      alt="Preview" 
                      className="h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => { setChangeTeamImageFile(null); setChangeTeamImagePreview(''); }}
                      className="absolute top-2 right-2 bg-rose-600 text-white p-1 rounded-full text-xs shadow-md hover:bg-rose-700 cursor-pointer"
                      title="ลบรูปภาพ"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" /> พิกัดจุดท่อแตกรั่ว
                  </label>
                  <button
                    type="button"
                    onClick={handleOpenMapPicker}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 transition shadow-xs cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" /> คลิกเลือกพิกัดจากแผนที่
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Latitude (ละติจูด)</span>
                    <input
                      type="text"
                      value={changeTeamLat}
                      onChange={(e) => setChangeTeamLat(e.target.value)}
                      placeholder="เช่น 17.380340"
                      className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-mono font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Longitude (ลองจิจูด)</span>
                    <input
                      type="text"
                      value={changeTeamLng}
                      onChange={(e) => setChangeTeamLng(e.target.value)}
                      placeholder="เช่น 104.786512"
                      className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-mono font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {changeTeamLat && changeTeamLng && (
                  <a
                    href={`https://maps.google.com/?q=${changeTeamLat},${changeTeamLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-blue-600 font-bold flex items-center gap-1 pt-0.5 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" /> ตรวจสอบตำแหน่งพิกัดนี้บน Google Maps
                  </a>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setEditingTeamJob(null)}
                disabled={isUploadingImage}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2.5 rounded-xl cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleConfirmChangeTeam}
                disabled={isUploadingImage}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isUploadingImage && <Loader2 className="w-4 h-4 animate-spin" />}
                {isUploadingImage ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนทีม (ย้ายเข้ากำลังซ่อม)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal สำหรับแอดมินแก้ไขข้อมูล */}
      {editingAdminJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all">
            
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/10 rounded-xl backdrop-blur-sm">
                  <Hash className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="font-bold text-sm tracking-wide">แก้ไขข้อมูลใบงาน</h4>
                  <p className="text-[11px] text-blue-100 opacity-90">แก้ไขข้อมูลรับแจ้ง (ระบบจะซิงค์เลขที่รับแจ้งกับตาราง RepairCosts อัตโนมัติ)</p>
                </div>
              </div>
              <button 
                onClick={() => setEditingAdminJob(null)} 
                disabled={isSavingAdminEdit}
                className="p-1.5 hover:bg-white/10 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <form onSubmit={handleSaveAdminEdit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span>เลขที่รับแจ้ง / Smart 1662 (สามารถแก้ไขได้) <span className="text-rose-500">*</span></span>
                  {getDisplayReceivedNo(editingAdminJob) !== adminEditForm.receivedNo && (
                    <span className="text-[10px] text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                      เดิม (OldJobID): {getDisplayReceivedNo(editingAdminJob)}
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input 
                    type="text"
                    required
                    value={adminEditForm.receivedNo}
                    onChange={(e) => setAdminEditForm(prev => ({ ...prev, receivedNo: e.target.value }))}
                    placeholder="ระบุเลขที่รับแจ้ง..."
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-mono font-bold text-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm"
                  />
                </div>
              </div>

              {/* 📢 ลิสบอก หัวข้อ ช่องทางรับแจ้ง */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ช่องทางรับแจ้ง <span className="text-rose-500">*</span></label>
                <select
                  value={adminEditForm.waysReport}
                  onChange={(e) => setAdminEditForm(prev => ({ ...prev, waysReport: e.target.value }))}
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3 py-3 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm cursor-pointer"
                >
                  <option value="Smart 1662">Smart 1662</option>
                  <option value="พนักงานเดินสำรวจหาท่อแตก/รั่ว">พนักงานเดินสำรวจหาท่อแตก/รั่ว</option>
                  <option value="ALC">ALC</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">ชื่อผู้แจ้ง</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="w-3.5 h-3.5" />
                    </span>
                    <input 
                      type="text"
                      value={adminEditForm.reporterName}
                      onChange={(e) => setAdminEditForm(prev => ({ ...prev, reporterName: e.target.value }))}
                      placeholder="ระบุชื่อผู้แจ้ง"
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">เบอร์โทรศัพท์</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <input 
                      type="text"
                      value={adminEditForm.phone}
                      onChange={(e) => setAdminEditForm(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="ระบุเบอร์โทร"
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-xs font-mono font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <span>สถานที่เกิดเหตุ</span>
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute top-3 left-3.5 pointer-events-none text-slate-400">
                    <MapPin className="w-3.5 h-3.5" />
                  </span>
                  <textarea 
                    rows="2"
                    value={adminEditForm.location}
                    onChange={(e) => setAdminEditForm(prev => ({ ...prev, location: e.target.value }))}
                    required
                    placeholder="ระบุสถานที่ หรือจุดสังเกต..."
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm resize-none"
                  ></textarea>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">หัวข้อปัญหา</label>
                  <input 
                    type="text"
                    value={adminEditForm.complaintTopic}
                    onChange={(e) => setAdminEditForm(prev => ({ ...prev, complaintTopic: e.target.value }))}
                    placeholder="เช่น ท่อแตก, น้ำไม่ไหล"
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">ระดับความเร่งด่วน</label>
                  <select
                    value={adminEditForm.urgency}
                    onChange={(e) => setAdminEditForm(prev => ({ ...prev, urgency: e.target.value }))}
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3 py-3 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm cursor-pointer"
                  >
                    <option value="ปกติ">ปกติ</option>
                    <option value="ด่วน">ด่วน</option>
                    <option value="ด่วนมาก">ด่วนมาก</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-4 border-t border-slate-100">
                {normalizeStatus(editingAdminJob.status || editingAdminJob.Status) !== 'COMPLETED' && (
                  <button
                    type="button"
                    disabled={isSavingAdminEdit}
                    onClick={() => handleDeleteJob(editingAdminJob)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold py-3 px-4 rounded-2xl cursor-pointer border border-rose-200/60 flex items-center gap-1.5 transition shadow-sm disabled:opacity-50"
                    title="ลบใบงาน"
                  >
                    <Trash2 className="w-4 h-4" /> 
                    <span>ลบ</span>
                  </button>
                )}
                
                <button
                  type="button"
                  disabled={isSavingAdminEdit}
                  onClick={() => setEditingAdminJob(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold py-3 rounded-2xl transition cursor-pointer disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                
                <button
                  type="submit"
                  disabled={isSavingAdminEdit}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold py-3 rounded-2xl shadow-lg shadow-blue-500/25 transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingAdminEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isSavingAdminEdit ? 'กำลังบันทึกและตรวจสอบ...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
