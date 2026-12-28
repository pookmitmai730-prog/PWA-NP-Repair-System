import React, { useState, useEffect, useRef } from 'react';
import { X, AlertCircle, FileText, Loader2, AlertTriangle, User, Phone, MapPin, Calendar, Hash, Navigation, Check, Trash2 } from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App หลักสำหรับบันทึกข้อมูล
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

// 🔔 เปิดการใช้งานการแจ้งเตือน Telegram
const ENABLE_TELEGRAM_NOTIFY = true; 
const TELEGRAM_BOT_TOKEN = "8601147798:AAFNBUcoRYH4tvZfyvWgxaXP9xrWiR4D6kk";
const TELEGRAM_CHAT_ID = "-1003925252865";

// 📍 พิกัดเริ่มต้นแผนที่ (นครพนม)
const DEFAULT_MAP_CENTER = { lat: 17.4108, lng: 104.7785 };

// 🗺️ โหลด Leaflet CSS/JS จาก CDN อัตโนมัติ (ไม่ต้องติดตั้ง package เพิ่ม)
const loadLeafletAssets = () => {
  return new Promise((resolve, reject) => {
    if (window.L) {
      resolve(window.L);
      return;
    }
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const existingScript = document.getElementById('leaflet-js');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.L));
      existingScript.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.id = 'leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = reject;
    document.body.appendChild(script);
  });
};

export default function CreateJobModal({ isOpen, onClose, onJobCreated }) {
  if (!isOpen) return null;

  const getThaiNowForInput = () => {
    const now = new Date();
    const thaiTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    return thaiTime.toISOString().slice(0, 16);
  };

  const formatThaiDateTimeString = (dateInput) => {
    if (!dateInput) return '-';
    let date = new Date(dateInput);
    if (isNaN(date.getTime())) {
      return String(dateInput).replace('T', ' '); 
    }

    const thaiMonths = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];

    const day = date.getDate();
    const month = thaiMonths[date.getMonth()];
    const year = date.getFullYear() + 543;
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day} ${month} ${year} เวลา ${hours}.${minutes} น.`;
  };

  // 📱 ฟังก์ชันจัดฟอร์แมตเบอร์โทรศัพท์ให้ใส่ Single Quote (') นำหน้า ป้องกัน Google Sheets ตัดเลข 0
  const formatPhoneForSheet = (phoneStr) => {
    if (!phoneStr || phoneStr === '-') return '-';
    const cleanPhone = String(phoneStr).trim().replace(/^'/, '');
    if (!cleanPhone || cleanPhone === '-') return '-';
    return `'${cleanPhone}`;
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // 🗺️ State สำหรับป๊อบอัพแผนที่เลือกพิกัด
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [mapLoading, setMapLoading] = useState(false);
  const [tempCoords, setTempCoords] = useState(DEFAULT_MAP_CENTER);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const [formData, setFormData] = useState({
    receivedNo: '', 
    receivedAt: getThaiNowForInput(),
    reporterName: '',
    phone: '',
    location: '',
    latitude: '',
    longitude: '',
    complaintTopic: 'ท่อแตกรั่ว',
    customComplaintTopic: '',
    urgency: 'ปกติ',
    waysReport: 'Smart 1662', // 📢 ช่องทางรับแจ้ง
    channel: 'รับแจ้งทางโทรศัพท์',
    status: 'PENDING'
  });

  // 🗺️ เริ่มต้นและจัดการแผนที่เมื่อเปิดป๊อบอัพเลือกพิกัด
  useEffect(() => {
    if (!isMapOpen) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    let isCancelled = false;
    setMapLoading(true);

    const startLat = formData.latitude && !isNaN(parseFloat(formData.latitude))
      ? parseFloat(formData.latitude)
      : DEFAULT_MAP_CENTER.lat;
    const startLng = formData.longitude && !isNaN(parseFloat(formData.longitude))
      ? parseFloat(formData.longitude)
      : DEFAULT_MAP_CENTER.lng;

    setTempCoords({ lat: startLat, lng: startLng });

    loadLeafletAssets()
      .then((L) => {
        if (isCancelled || !mapContainerRef.current) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
        }

        const map = L.map(mapContainerRef.current, {
          center: [startLat, startLng],
          zoom: 16,
          zoomControl: true
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19
        }).addTo(map);

        // 📍 สร้างหมุดที่สามารถลากย้ายพิกัดได้โดยตรง
        const marker = L.marker([startLat, startLng], { draggable: true }).addTo(map);
        markerRef.current = marker;

        // อัปเดตพิกัดเมื่อลากหมุด
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const lat = Number(pos.lat.toFixed(6));
          const lng = Number(pos.lng.toFixed(6));
          setTempCoords({ lat, lng });
          map.panTo([lat, lng], { animate: true });
        });

        // อัปเดตพิกัดและย้ายหมุดตามกลางจอเมื่อเลื่อนแผนที่
        map.on('move', () => {
          const center = map.getCenter();
          const lat = Number(center.lat.toFixed(6));
          const lng = Number(center.lng.toFixed(6));
          setTempCoords({ lat, lng });
          if (markerRef.current) {
            markerRef.current.setLatLng(center);
          }
        });

        // ย้ายหมุดและแผนที่ไปยังจุดที่คลิก/แตะ
        map.on('click', (e) => {
          const lat = Number(e.latlng.lat.toFixed(6));
          const lng = Number(e.latlng.lng.toFixed(6));
          setTempCoords({ lat, lng });
          if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
          }
          map.panTo([lat, lng], { animate: true });
        });

        mapInstanceRef.current = map;
        setTimeout(() => {
          if (!isCancelled && mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize();
          }
        }, 150);
      })
      .catch((err) => {
        console.error('Leaflet load error:', err);
        setError('ไม่สามารถโหลดแผนที่ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต');
      })
      .finally(() => {
        if (!isCancelled) setMapLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [isMapOpen]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('เบราว์เซอร์ของคุณไม่รองรับการระบุตำแหน่ง GPS');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setTempCoords({ lat, lng });
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        }
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([lat, lng], 17, { animate: true });
        }
      },
      () => {
        alert('ไม่สามารถดึงตำแหน่งปัจจุบันได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง (Location)');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // 💾 บันทึกพิกัดลงในช่อง Text Box และปิดป๊อบอัพแผนที่อัตโนมัติ
  const handleConfirmMapLocation = () => {
    setFormData((prev) => ({
      ...prev,
      latitude: String(tempCoords.lat),
      longitude: String(tempCoords.lng)
    }));
    setIsMapOpen(false);
  };

  const handleClearCoords = () => {
    setFormData((prev) => ({
      ...prev,
      latitude: '',
      longitude: ''
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // 🔍 ตรวจสอบเลขที่ใบแจ้งซ้ำในฐานข้อมูล Google Sheets
  const checkDuplicateJobId = async (jobIdToCheck) => {
    const normalizedTarget = String(jobIdToCheck || '').trim().toLowerCase();
    if (!normalizedTarget) return false;

    const response = await fetch(`${WEB_APP_URL}?action=get_jobs&t=${Date.now()}`, {
      method: 'GET'
    });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('ไม่สามารถอ่านข้อมูลเพื่อตรวจสอบเลขที่ใบแจ้งซ้ำได้');
    }

    let list = [];
    if (Array.isArray(data)) {
      list = data;
    } else if (Array.isArray(data?.jobs)) {
      list = data.jobs;
    } else if (Array.isArray(data?.data)) {
      list = data.data;
    } else if (data && typeof data === 'object') {
      list = Object.values(data);
    }

    return list.some((item) => {
      if (!item || typeof item !== 'object') return false;
      const existingId = String(item.JobID || item.receivedNo || item.id || '').trim().toLowerCase();
      return existingId !== '' && existingId === normalizedTarget;
    });
  };

  const sendTelegramNotification = async (jobPayload) => {
    if (!ENABLE_TELEGRAM_NOTIFY) return;
    if (!TELEGRAM_BOT_TOKEN || TELEGRAM_BOT_TOKEN === "YOUR_BOT_TOKEN_HERE") return;

    const displayPhone = jobPayload.phone ? String(jobPayload.phone).replace(/^'/, '') : '-';
    const hasCoords = jobPayload.latitude && jobPayload.longitude;

    const message = `🚨 *รับแจ้งซ่อมใหม่ (ระบบ กปภ.)* 🚨\n\n` +
      `📌 *เลขที่รับแจ้ง:* \`${jobPayload.receivedNo}\`\n` +
      (jobPayload.WaysReport ? `📢 *ช่องทางรับแจ้ง:* ${jobPayload.WaysReport}\n` : '') +
      `👤 *ผู้แจ้ง:* ${jobPayload.reporterName} (${displayPhone})\n` +
      `📍 *สถานที่:* ${jobPayload.location}\n` +
      (hasCoords ? `🗺️ *พิกัด:* [${jobPayload.latitude}, ${jobPayload.longitude}](https://www.google.com/maps?q=${jobPayload.latitude},${jobPayload.longitude})\n` : '') +
      `🔧 *ปัญหา:* ${jobPayload.complaintTopic}\n` +
      `⚡ *ความเร่งด่วน:* ${jobPayload.urgency}\n` +
      `📅 *เวลา:* ${jobPayload.receivedAt}`;

    try {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: message,
          parse_mode: "Markdown"
        })
      });
    } catch (err) {
      console.error("Failed to send Telegram notification:", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.receivedNo.trim()) {
      alert("กรุณากรอกเลขที่รับแจ้ง");
      return;
    }
    if (!formData.receivedAt) {
      alert("กรุณากรอกวัน-เวลารับแจ้ง");
      return;
    }
    if (!formData.reporterName.trim()) {
      alert("กรุณากรอกชื่อผู้แจ้ง");
      return;
    }
    if (!formData.phone.trim()) {
      alert("กรุณากรอกเบอร์โทรศัพท์");
      return;
    }
    if (!formData.location.trim()) {
      alert("กรุณากรอกบริเวณที่เกิดเหตุ / สถานที่");
      return;
    }
    if (formData.complaintTopic === 'อื่นๆ' && !formData.customComplaintTopic.trim()) {
      alert("กรุณาระบุหัวข้อปัญหาเพิ่มเติม");
      return;
    }

    setLoading(true);
    setError(null);

    const finalTopic = formData.complaintTopic === 'อื่นๆ' 
      ? formData.customComplaintTopic.trim() 
      : formData.complaintTopic;

    const thaiDateTimeFormatted = formatThaiDateTimeString(formData.receivedAt);
    const manualReceivedNo = formData.receivedNo.trim();

    // 🔍 ตรวจสอบเลขที่ใบแจ้งซ้ำในฐานข้อมูลก่อนบันทึก
    try {
      const isDuplicate = await checkDuplicateJobId(manualReceivedNo);
      if (isDuplicate) {
        const dupMsg = `พบเลขที่ใบแจ้งซ้ำในระบบ (${manualReceivedNo}) กรุณาตรวจสอบอีกครั้ง ระบบจะไม่บันทึกข้อมูลนี้`;
        setError(dupMsg);
        alert(`⚠️ ${dupMsg}`);
        setLoading(false);
        return;
      }
    } catch (checkErr) {
      console.error('Duplicate check error:', checkErr);
      setError('ไม่สามารถตรวจสอบเลขที่ใบแจ้งซ้ำได้ กรุณาลองใหม่อีกครั้ง');
      setLoading(false);
      return;
    }

    // 🔴 ฟอร์แมตเบอร์โทรศัพท์ด้วย formatPhoneForSheet
    const formattedPhone = formatPhoneForSheet(formData.phone);

    const jobPayload = {
      action: "create_job",
      receivedNo: manualReceivedNo,
      JobID: manualReceivedNo,
      id: manualReceivedNo,
      WaysReport: formData.waysReport, // 📢 บันทึกคอลัมน์ WaysReport
      waysReport: formData.waysReport,
      receivedAt: thaiDateTimeFormatted, 
      Timestamp: thaiDateTimeFormatted,
      timestamp: thaiDateTimeFormatted,
      receivedAtThai: thaiDateTimeFormatted,
      reporterName: formData.reporterName.trim(),
      ReporterName: formData.reporterName.trim(),
      phone: formattedPhone,
      Phone: formattedPhone,
      location: formData.location.trim(),
      Location: formData.location.trim(),
      latitude: formData.latitude.trim(),
      Latitude: formData.latitude.trim(),
      longitude: formData.longitude.trim(),
      Longitude: formData.longitude.trim(),
      complaintTopic: finalTopic,
      issueType: finalTopic,
      IssueType: finalTopic,
      customComplaintTopic: formData.customComplaintTopic.trim() || finalTopic,
      description: formData.customComplaintTopic.trim() || finalTopic,
      Description: formData.customComplaintTopic.trim() || finalTopic,
      urgency: formData.urgency,
      Notes: formData.urgency,
      status: 'PENDING',
      Status: 'PENDING'
    };

    try {
      await fetch(WEB_APP_URL, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({
          action: "create_job",
          jobData: jobPayload
        })
      });

      await sendTelegramNotification(jobPayload);

      if (onJobCreated) {
        onJobCreated(jobPayload);
      }

      onClose();
      
      alert(
        `บันทึกใบแจ้งซ่อมลง Google Sheets สำเร็จ!\n\n` +
        `📌 เลขที่รับแจ้ง: ${manualReceivedNo}\n` +
        `📢 ช่องทางรับแจ้ง: ${formData.waysReport}\n` +
        `📍 สถานที่: ${formData.location}\n` +
        (formData.latitude && formData.longitude ? `🗺️ พิกัด: ${formData.latitude}, ${formData.longitude}\n` : '') +
        `\n*** ระบบกำลังโหลดหน้าใหม่เพื่อซิงค์ข้อมูลล่าสุด... ***`
      );

      setTimeout(() => {
        window.location.reload();
      }, 500);

    } catch (err) {
      console.error('Google Sheets Save Error:', err);
      setError('ไม่สามารถบันทึกข้อมูลลง Google Sheets ได้');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 overflow-y-auto font-sans animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden my-8 border border-slate-100 transform transition-all">
        
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 flex justify-between items-center text-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl backdrop-blur-sm">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wide">เพิ่มใบแจ้งซ่อมใหม่</h2>
              <p className="text-[11px] text-blue-100 opacity-90">บันทึกข้อมูลรับแจ้งปัญหาพร้อมระบุพิกัดจุดรับแจ้ง</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-1.5 hover:bg-white/10 rounded-full transition cursor-pointer"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-slate-400" />
                  <span>เลขที่รับแจ้ง / Smart 1662</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  name="receivedNo" 
                  value={formData.receivedNo} 
                  onChange={handleChange} 
                  required
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-mono font-bold text-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm" 
                  placeholder="พิมพ์เลขที่รับแจ้ง..." 
                />
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>วัน-เวลารับแจ้ง (เวลาไทย)</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="datetime-local" 
                  name="receivedAt" 
                  value={formData.receivedAt} 
                  onChange={handleChange} 
                  required
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm" 
                />
              </div>
            </div>

            {/* 📢 ลิสบอก หัวข้อ ช่องทางรับแจ้ง */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span>ช่องทางรับแจ้ง</span>
                <span className="text-rose-500">*</span>
              </label>
              <select
                name="waysReport"
                value={formData.waysReport}
                onChange={handleChange}
                required
                className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm cursor-pointer"
              >
                <option value="Smart 1662">Smart 1662</option>
                <option value="พนักงานเดินสำรวจหาท่อแตก/รั่ว">พนักงานเดินสำรวจหาท่อแตก/รั่ว</option>
                <option value="ALC">ALC</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>ชื่อผู้แจ้ง</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  name="reporterName" 
                  value={formData.reporterName} 
                  onChange={handleChange} 
                  required
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm" 
                  placeholder="ชื่อ-นามสกุล ผู้แจ้ง"
                />
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>เบอร์โทรศัพท์</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="tel" 
                  name="phone" 
                  value={formData.phone} 
                  onChange={handleChange} 
                  required
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-mono font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm" 
                  placeholder="เบอร์โทรติดต่อ"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>บริเวณที่เกิดเหตุ / สถานที่</span>
                <span className="text-rose-500">*</span>
              </label>
              <input 
                type="text" 
                name="location" 
                value={formData.location} 
                onChange={handleChange} 
                required
                className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm" 
                placeholder="ระบุสถานที่ บ้านเลขที่ ถนน ซอย" 
              />
            </div>

            {/* 📍 พิกัดจุดรับแจ้ง (Latitude / Longitude + ป๊อบอัพแผนที่) */}
            <div className="p-3.5 bg-gradient-to-br from-emerald-50/70 to-teal-50/70 border border-emerald-200/80 rounded-2xl space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>พิกัดจุดรับแจ้ง (GPS)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {(formData.latitude || formData.longitude) && (
                    <button
                      type="button"
                      onClick={handleClearCoords}
                      className="px-2 py-1 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      title="ล้างพิกัด"
                    >
                      <Trash2 className="w-3 h-3" /> ล้าง
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsMapOpen(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" /> เลือกพิกัดบนแผนที่
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  name="latitude"
                  value={formData.latitude}
                  onChange={handleChange}
                  placeholder="Latitude (เช่น 17.4108)"
                  className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <input
                  type="text"
                  name="longitude"
                  value={formData.longitude}
                  onChange={handleChange}
                  placeholder="Longitude (เช่น 104.7785)"
                  className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>หัวข้อปัญหา</span>
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  name="complaintTopic"
                  value={formData.complaintTopic}
                  onChange={handleChange}
                  required
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm cursor-pointer"
                >
                  <option value="ท่อแตกรั่ว">ท่อแตกรั่ว</option>
                  <option value="น้ำไม่ไหล/น้ำไหลอ่อน">น้ำไม่ไหล/น้ำไหลอ่อน</option>
                  <option value="มาตรวัดน้ำชำรุด">มาตรวัดน้ำชำรุด</option>
                  <option value="อื่นๆ">อื่นๆ (ระบุเอง)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  <span>ระดับความเร่งด่วน</span>
                </label>
                <select
                  name="urgency"
                  value={formData.urgency}
                  onChange={handleChange}
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm cursor-pointer"
                >
                  <option value="ปกติ" className="text-slate-700 font-medium">ปกติ</option>
                  <option value="ด่วน" className="text-amber-600 font-bold">ด่วน</option>
                  <option value="ด่วนมาก" className="text-rose-600 font-bold">ด่วนมาก</option>
                </select>
              </div>
            </div>

            {formData.complaintTopic === 'อื่นๆ' && (
              <div className="animate-fadeIn">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ระบุหัวข้อปัญหาเพิ่มเติม *</label>
                <input 
                  type="text" 
                  name="customComplaintTopic" 
                  value={formData.customComplaintTopic} 
                  onChange={handleChange} 
                  required
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition shadow-sm" 
                  placeholder="ระบุลักษณะปัญหา..."
                />
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-4 border-t border-slate-100">
              <button 
                type="button" 
                onClick={onClose} 
                className="flex-1 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl font-bold text-xs cursor-pointer transition"
              >
                ยกเลิก
              </button>
              <button 
                type="submit" 
                disabled={loading} 
                className="flex-1 px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-bold text-xs shadow-lg shadow-blue-500/25 disabled:opacity-50 cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {loading ? 'กำลังตรวจสอบและบันทึก...' : 'บันทึกใบแจ้งซ่อม'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* 🗺️ ป๊อบอัพแผนที่สำหรับเลื่อนแผนที่หรือลากหมุดเลือกพิกัด */}
      {isMapOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
            {/* ส่วนหัว */}
            <div className="shrink-0 bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3.5 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <MapPin className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">เลื่อนแผนที่หรือลากหมุดเพื่อเลือกพิกัด</h3>
                  <p className="text-[11px] text-emerald-100">ลากแผนที่ ลากหมุด หรือแตะจุดที่ต้องการ แล้วกด "บันทึกพิกัด"</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMapOpen(false)}
                className="p-1.5 hover:bg-white/15 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* พื้นที่แผนที่ (กำหนดความสูงตายตัว ไม่ให้ flex บีบหาย) */}
            <div className="relative w-full shrink-0 bg-slate-100" style={{ height: 'min(52vh, 380px)' }}>
              <div ref={mapContainerRef} className="w-full h-full z-0" />

              {mapLoading && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center z-20 gap-2 text-emerald-700 text-xs font-bold">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>กำลังโหลดแผนที่...</span>
                </div>
              )}

              {/* ปุ่มดึงตำแหน่ง GPS ปัจจุบัน */}
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="absolute bottom-3 right-3 z-[400] bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 px-3.5 py-2 rounded-2xl shadow-lg text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" /> ตำแหน่งปัจจุบัน
              </button>
            </div>

            {/* แถบล่าง + ปุ่มบันทึกพิกัด */}
            <div className="shrink-0 p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-700 font-mono bg-white border border-slate-200 px-3.5 py-2 rounded-xl w-full sm:w-auto text-center">
                <span className="text-slate-400 font-sans font-bold mr-1.5">พิกัดที่เลือก:</span>
                <strong className="text-emerald-700">{tempCoords.lat}, {tempCoords.lng}</strong>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsMapOpen(false)}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmMapLocation}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Check className="w-4 h-4" /> บันทึกพิกัด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
