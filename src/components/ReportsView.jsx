import React, { useState } from 'react';
import { Calendar, TrendingUp, CheckCircle2, Clock, Wrench, FileText, Eye, X, Download, Printer, Info, Hash, Users, Search, ChevronLeft, ChevronRight, Layers, Image as ImageIcon, ShieldAlert, Trash2, Filter, CalendarDays, MapPin, BarChart3 } from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App หลัก
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

export default function ReportsView({ jobs, currentUser, teams = [], workerAccounts = [] }) {
  const [reportType, setReportType] = useState('all');
  
  // 📅 State สำหรับตัวเลือกช่วงวันที่ค้นหา (Custom Date Range)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [tableSearchTerm, setTableSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [selectedJobForPrint, setSelectedJobForPrint] = useState(null);
  const [smart1662Input, setSmart1662Input] = useState('');
  const [selectedJobForPhotos, setSelectedJobForPhotos] = useState(null);
  const [isUnrepairableModalOpen, setIsUnrepairableModalOpen] = useState(false);
  
  // 🟠 State สำหรับเปิด Modal แสดงงานค้างซ่อมทั้งหมด
  const [isPendingModalOpen, setIsPendingModalOpen] = useState(false);

  // 📊 State สำหรับเปิด Modal แสดงกราฟแท่งเปรียบเทียบ รับแจ้ง vs ดำเนินการซ่อม
  const [isComparisonChartModalOpen, setIsComparisonChartModalOpen] = useState(false);

  const [jobToDelete, setJobToDelete] = useState(null);

  const toLocalDateStr = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const todayStr = toLocalDateStr(new Date());

  const normalizeTeamKey = (name) => {
    let clean = String(name || '').trim();
    if (clean.includes('(')) {
      clean = clean.split('(')[0].trim();
    }
    return clean.replace(/\s+/g, ' ').toLowerCase();
  };

  const isContractorEntry = (entry) => {
    if (!entry || typeof entry !== 'object') return false;
    if (entry.isContractor === true || entry.IsContractor === true) return true;

    const combinedText = [
      entry.teamName,
      entry.TeamName,
      entry.name,
      entry.Name,
      entry.role,
      entry.Role,
      entry.type,
      entry.Type,
      entry.teamType,
      entry.TeamType,
      entry.category,
      entry.Category,
      entry.status,
      entry.Status,
      entry.notes,
      entry.Notes,
      entry.remark,
      entry.Remark
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return combinedText.includes('ผู้รับจ้าง') || combinedText.includes('contractor');
  };

  const getTeamsList = () => {
    const rawSource = Array.isArray(teams) && teams.length > 0
      ? teams
      : (teams && typeof teams === 'object' && Object.keys(teams).length > 0
        ? Object.values(teams)
        : (Array.isArray(workerAccounts) && workerAccounts.length > 0
          ? workerAccounts
          : (workerAccounts && typeof workerAccounts === 'object' ? Object.values(workerAccounts) : [])));

    return Array.isArray(rawSource) ? rawSource : [];
  };

  // 👷 ฟังก์ชันจัดรูปแบบชื่อทีมช่าง โดยตรวจสอบจากตาราง Teams และเติม "(ผู้รับจ้างซ่อมท่อ)" ต่อท้ายหากเป็นผู้รับจ้าง
  const formatContractorTeamLabel = (rawTech, job = null) => {
    let baseName = String(rawTech || 'ไม่ระบุทีม').trim();
    if (!baseName) baseName = 'ไม่ระบุทีม';

    if (baseName.includes('(')) {
      baseName = baseName.split('(')[0].trim();
    }

    const normalizedTarget = normalizeTeamKey(baseName);
    const teamsList = getTeamsList();

    const matchedTeam = teamsList.find((t) => {
      const candidateName = t?.teamName || t?.TeamName || t?.name || t?.Name || '';
      return candidateName && normalizeTeamKey(candidateName) === normalizedTarget;
    });

    const matchedIsContractor = matchedTeam ? isContractorEntry(matchedTeam) : false;

    const contractorFlag = String(
      job?.isContractor ||
      job?.IsContractor ||
      job?.contractorType ||
      job?.ContractorType ||
      job?.teamType ||
      job?.TeamType ||
      ''
    ).toLowerCase();

    const isContractor =
      matchedIsContractor ||
      baseName.includes('ผู้รับจ้าง') ||
      contractorFlag.includes('ผู้รับจ้าง') ||
      contractorFlag.includes('contractor');

    const suffix = ' (ผู้รับจ้างซ่อมท่อ)';
    if (isContractor && !baseName.endsWith(suffix) && !baseName.includes('ผู้รับจ้างซ่อมท่อ')) {
      return `${baseName}${suffix}`;
    }

    return baseName;
  };

  // 📅 ฟังก์ชันแปลงวันที่ในรูปแบบ พ.ศ. สำหรับแสดงผลสวยๆ (เช่น 1 ก.ย. 2569)
  const formatShortThaiDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    return `${date.getDate()} ${thaiMonthsShort[date.getMonth()]} ${date.getFullYear() + 543}`;
  };

  // 📅 ฟังก์ชันแปลงรูปแบบวันที่และเวลาเป็นภาษาไทยเต็มรูปแบบ
  const formatThaiDate = (dateInput) => {
    if (!dateInput || dateInput === '-') return '-';
    const parsed = parseJobDate(dateInput);
    if (parsed.getTime() === 0) {
      return dateInput;
    }
    const date = parsed;

    const thaiMonths = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];

    const day = date.getDate();
    const month = thaiMonths[date.getMonth()];
    const year = date.getFullYear() + 543;
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    if (hours === '00' && minutes === '00' && typeof dateInput === 'string' && !dateInput.includes(':')) {
      return `${day} ${month} ${year}`;
    }

    return `${day} ${month} ${year} เวลา ${hours}.${minutes} น.`;
  };

  const THAI_MONTH_MAP = {
    'มกราคม': 0, 'ม.ค.': 0, 'มค': 0,
    'กุมภาพันธ์': 1, 'ก.พ.': 1, 'กพ': 1,
    'มีนาคม': 2, 'มี.ค.': 2, 'มีค': 2,
    'เมษายน': 3, 'เม.ย.': 3, 'เมย': 3,
    'พฤษภาคม': 4, 'พ.ค.': 4, 'พค': 4,
    'มิถุนายน': 5, 'มิ.ย.': 5, 'มิย': 5,
    'กรกฎาคม': 6, 'ก.ค.': 6, 'กค': 6,
    'สิงหาคม': 7, 'ส.ค.': 7, 'สค': 7,
    'กันยายน': 8, 'ก.ย.': 8, 'กย': 8,
    'ตุลาคม': 9, 'ต.ค.': 9, 'ตค': 9,
    'พฤศจิกายน': 10, 'พ.ย.': 10, 'พย': 10,
    'ธันวาคม': 11, 'ธ.ค.': 11, 'ธค': 11
  };

  const parseJobDate = (rawDate) => {
    if (!rawDate || rawDate === '-') return new Date(0);
    if (rawDate instanceof Date) {
      return isNaN(rawDate.getTime()) ? new Date(0) : rawDate;
    }

    const str = String(rawDate).trim();
    if (!str) return new Date(0);

    // รองรับรูปแบบภาษาไทยจาก Google Sheets เช่น "18 ธันวาคม 2569 เวลา 08.57 น." หรือ "21 ธ.ค. 2569 13:59"
    const thaiMatch = str.match(
      /(\d{1,2})\s+([ก-์\.]+)\s+(\d{4})(?:\s*(?:เวลา)?\s*(\d{1,2})[.:](\d{2})(?::(\d{2}))?)?/
    );
    if (thaiMatch) {
      const day = parseInt(thaiMatch[1], 10);
      const monthKey = thaiMatch[2].trim();
      const monthIdx = THAI_MONTH_MAP[monthKey];
      if (monthIdx !== undefined) {
        let year = parseInt(thaiMatch[3], 10);
        if (year > 2400) year -= 543;
        const hours = thaiMatch[4] ? parseInt(thaiMatch[4], 10) : 0;
        const minutes = thaiMatch[5] ? parseInt(thaiMatch[5], 10) : 0;
        const seconds = thaiMatch[6] ? parseInt(thaiMatch[6], 10) : 0;
        const d = new Date(year, monthIdx, day, hours, minutes, seconds);
        return isNaN(d.getTime()) ? new Date(0) : d;
      }
    }

    if (str.includes('/')) {
      const [datePart, timePart] = str.split(/\s+/);
      const parts = datePart.split('/');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        let year = parseInt(parts[2], 10);
        if (year > 2400) year -= 543;
        let hours = 0, minutes = 0, seconds = 0;
        if (timePart) {
          const tParts = timePart.replace('น.', '').split(/[.:]/);
          hours = parseInt(tParts[0] || '0', 10);
          minutes = parseInt(tParts[1] || '0', 10);
          seconds = parseInt(tParts[2] || '0', 10);
        }
        const d = new Date(year, month, day, hours, minutes, seconds);
        return isNaN(d.getTime()) ? new Date(0) : d;
      }
    }

    const parsedDate = new Date(str);
    return isNaN(parsedDate.getTime()) ? new Date(0) : parsedDate;
  };

  const getDisplayReceivedNo = (job) => {
    return job.JobID || job.receivedNo || job.id || '-';
  };

  // 🔍 ตรวจสอบว่าวันที่ตรงตามเงื่อนไขที่เลือกหรือไม่
  const matchesSelectedDateCondition = (targetDate) => {
    if (!targetDate || isNaN(targetDate.getTime()) || targetDate.getTime() === 0) return false;
    const now = new Date();
    const targetDateStr = toLocalDateStr(targetDate);

    if (startDate || endDate) {
      if (startDate && targetDateStr < startDate) return false;
      if (endDate && targetDateStr > endDate) return false;
      return true;
    }

    if (reportType === 'all') return true;
    if (reportType === 'daily') return targetDateStr === todayStr;
    if (reportType === 'weekly') {
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return targetDate >= startOfWeek && targetDate <= endOfToday;
    }
    if (reportType === 'monthly') {
      return targetDate.getMonth() === now.getMonth() && targetDate.getFullYear() === now.getFullYear();
    }
    if (reportType === 'yearly') {
      return targetDate.getFullYear() === now.getFullYear();
    }
    return true;
  };

  // 🔍 ตรวจสอบคำค้นหาในช่อง Search
  const matchesSearchTerm = (job) => {
    if (!tableSearchTerm.trim()) return true;
    const term = tableSearchTerm.trim().toLowerCase();
    const matchNo = String(job.JobID || job.receivedNo || job.id || '').toLowerCase().includes(term);
    const matchSmart = String(job.smart1662No || '').toLowerCase().includes(term);
    const matchName = String(job.ReporterName || job.reporterName || '').toLowerCase().includes(term);
    const matchPhone = String(job.Phone || job.phone || '').toLowerCase().includes(term);
    const matchLocation = String(job.Location || job.location || '').toLowerCase().includes(term);
    const matchTech = String(job.Technician || job.technician || '').toLowerCase().includes(term);
    const matchPipe = String(job.PipeType || job.pipeType || '').toLowerCase().includes(term);
    return matchNo || matchSmart || matchName || matchPhone || matchLocation || matchTech || matchPipe;
  };

  // 📥 กรอง "รายการรับแจ้งทั้งหมด (ตามเงื่อนไข)" โดยอิงฟิลด์ Timestamp อย่างเดียว
  const getReceivedJobsByTimestamp = () => {
    if (!jobs) return [];

    let jobsArray = [];
    if (Array.isArray(jobs)) {
      jobsArray = jobs;
    } else if (typeof jobs === 'object' && jobs !== null) {
      jobsArray = Object.entries(jobs).map(([key, value]) => ({
        sheetRowKey: key,
        ...value
      }));
    }

    const uniqueMap = new Map();
    jobsArray.forEach((job) => {
      const uniqueKey = job.JobID || job.receivedNo || job.id || JSON.stringify(job);
      if (!uniqueMap.has(uniqueKey)) {
        uniqueMap.set(uniqueKey, job);
      }
    });
    const uniqueJobs = Array.from(uniqueMap.values());

    const hasDateFilter = Boolean(startDate || endDate || reportType !== 'all');

    return uniqueJobs.filter((job) => {
      if (!matchesSearchTerm(job)) return false;
      if (!hasDateFilter) return true;

      const rawTimestamp = job.Timestamp;
      if (!rawTimestamp || rawTimestamp === '-') return false;
      const timestampDate = parseJobDate(rawTimestamp);
      return matchesSelectedDateCondition(timestampDate);
    });
  };

  // 📊 คำนวณข้อมูลกราฟแท่งเปรียบเทียบ: "รับแจ้ง" vs "ดำเนินการซ่อม (แยกสีตามทีมซ่อมในแท่งเดียวกัน)"
  const getComparisonChartData = () => {
    if (!jobs) {
      return { receivedCount: 0, repairedTotalCount: 0, teamSegments: [], conditionLabel: 'ทั้งหมด' };
    }

    let jobsArray = [];
    if (Array.isArray(jobs)) {
      jobsArray = jobs;
    } else if (typeof jobs === 'object' && jobs !== null) {
      jobsArray = Object.entries(jobs).map(([key, value]) => ({
        sheetRowKey: key,
        ...value
      }));
    }

    // กำจัดรายการซ้ำตาม JobID / id
    const uniqueMap = new Map();
    jobsArray.forEach(job => {
      const uniqueKey = job.JobID || job.receivedNo || job.id || JSON.stringify(job);
      if (!uniqueMap.has(uniqueKey)) {
        uniqueMap.set(uniqueKey, job);
      }
    });
    const uniqueJobs = Array.from(uniqueMap.values());

    // 1. ยอด "รับแจ้ง" ตามเงื่อนไขช่วงเวลา/วันที่ที่เลือก (อิงจากฟิลด์ Timestamp อย่างเดียว)
    const receivedJobs = getReceivedJobsByTimestamp();

    // 2. ยอด "ดำเนินการซ่อม" ตามเงื่อนไขช่วงเวลา/วันที่ที่เลือก (อิงจากงานที่ซ่อมเสร็จ COMPLETED ตาม ClosedAt)
    const repairedJobs = uniqueJobs.filter(job => {
      if (!matchesSearchTerm(job)) return false;
      const isCompleted = (job.Status === 'COMPLETED' || job.status === 'COMPLETED');
      if (!isCompleted) return false;
      const rawClosedAt = job.ClosedAt || job.closedAt;
      if (!startDate && !endDate && reportType === 'all') return true;
      const closedDate = parseJobDate(rawClosedAt);
      return matchesSelectedDateCondition(closedDate);
    });

    // ชุดสีสำหรับแยกแต่ละทีมซ่อมในแท่งเดียวกัน
    const teamColorPalette = [
      { bg: 'bg-emerald-500', hex: '#10b981', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { bg: 'bg-indigo-500', hex: '#6366f1', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
      { bg: 'bg-amber-500', hex: '#f59e0b', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
      { bg: 'bg-rose-500', hex: '#f43f5e', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
      { bg: 'bg-cyan-500', hex: '#06b6d4', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
      { bg: 'bg-purple-500', hex: '#a855f7', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
      { bg: 'bg-teal-500', hex: '#14b8a6', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
      { bg: 'bg-orange-500', hex: '#f97316', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
      { bg: 'bg-pink-500', hex: '#ec4899', badge: 'bg-pink-50 text-pink-700 border-pink-200' },
      { bg: 'bg-lime-600', hex: '#65a30d', badge: 'bg-lime-50 text-lime-700 border-lime-200' }
    ];

    const teamCountsMap = repairedJobs.reduce((acc, job) => {
      const rawTech = job.Technician || job.technician || 'ไม่ระบุทีม';
      const formattedTeamName = formatContractorTeamLabel(rawTech, job);
      acc[formattedTeamName] = (acc[formattedTeamName] || 0) + 1;
      return acc;
    }, {});

    const teamSegments = Object.entries(teamCountsMap)
      .sort((a, b) => b[1] - a[1])
      .map(([teamName, count], index) => {
        const colorObj = teamColorPalette[index % teamColorPalette.length];
        return {
          teamName,
          count,
          ...colorObj
        };
      });

    let conditionLabel = 'ทั้งหมด';
    if (startDate || endDate) {
      conditionLabel = `ช่วงวันที่ ${startDate ? formatShortThaiDate(startDate) : 'เริ่มต้น'} ถึง ${endDate ? formatShortThaiDate(endDate) : 'ปัจจุบัน'}`;
    } else if (reportType === 'daily') {
      conditionLabel = `วันนี้ (${formatShortThaiDate(todayStr)})`;
    } else if (reportType === 'weekly') {
      conditionLabel = '7 วันที่แล้ว';
    } else if (reportType === 'monthly') {
      conditionLabel = 'เดือนนี้';
    } else if (reportType === 'yearly') {
      conditionLabel = 'ปีนี้';
    }

    return {
      receivedCount: receivedJobs.length,
      repairedTotalCount: repairedJobs.length,
      teamSegments,
      conditionLabel
    };
  };

  const getFilteredJobs = () => {
    if (!jobs) return [];

    let jobsArray = [];
    if (Array.isArray(jobs)) {
      jobsArray = jobs;
    } else if (typeof jobs === 'object' && jobs !== null) {
      jobsArray = Object.entries(jobs).map(([key, value]) => ({
        sheetRowKey: key, 
        ...value
      }));
    }

    const now = new Date();

    const filtered = jobsArray.filter(job => {
      // 1. 🎯 เงื่อนไขการกรองรายงาน: ใช้ "วันที่ซ่อมเสร็จ" (ClosedAt) เป็นเงื่อนไขหลัก
      const rawClosedAt = job.ClosedAt || job.closedAt;
      const isCompletedOrClosed = (job.Status === 'COMPLETED' || job.status === 'COMPLETED' || job.Status === 'UNREPAIRABLE' || job.status === 'UNREPAIRABLE');

      if (startDate || endDate || reportType !== 'all') {
        if (!isCompletedOrClosed || !rawClosedAt || rawClosedAt === '-') return false;

        const closedDate = parseJobDate(rawClosedAt);
        const closedDateStr = toLocalDateStr(closedDate);

        if (startDate || endDate) {
          if (startDate && closedDateStr < startDate) return false;
          if (endDate && closedDateStr > endDate) return false;
        } else {
          if (reportType === 'daily') {
            if (closedDateStr !== todayStr) return false;
          } else if (reportType === 'weekly') {
            const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
            const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
            if (closedDate < startOfWeek || closedDate > endOfToday) return false;
          } else if (reportType === 'monthly') {
            if (closedDate.getMonth() !== now.getMonth() || closedDate.getFullYear() !== now.getFullYear()) return false;
          } else if (reportType === 'yearly') {
            if (closedDate.getFullYear() !== now.getFullYear()) return false;
          }
        }
      }

      // 2. 🛡️ กรองตามคำค้นหาในช่อง Search แบบปลอดภัย ป้องกัน Error
      if (!matchesSearchTerm(job)) return false;

      return true;
    });

    const uniqueMap = new Map();
    filtered.forEach(job => {
      const uniqueKey = job.JobID || job.id || JSON.stringify(job);
      if (!uniqueMap.has(uniqueKey)) {
        uniqueMap.set(uniqueKey, job);
      }
    });

    return Array.from(uniqueMap.values()).sort((a, b) => parseJobDate(b.ClosedAt || b.Timestamp) - parseJobDate(a.ClosedAt || a.Timestamp));
  };

  const receivedConditionCount = getReceivedJobsByTimestamp().length;
  const filteredJobs = getFilteredJobs();
  const completedCount = filteredJobs.filter(j => j.Status === 'COMPLETED' || j.status === 'COMPLETED').length;
  
  // แปลงรายการงานที่ค้างซ่อม / กำลังดำเนินการทั้งหมด
  const allJobsArray = Array.isArray(jobs) ? jobs : (jobs ? Object.values(jobs) : []);
  const pendingJobsList = allJobsArray.filter(j => {
    const s = j.Status || j.status;
    return s === 'DISPATCHED' || s === 'IN_PROGRESS' || s === 'PENDING';
  });
  const inProgressCount = pendingJobsList.length;
  
  const unrepairableJobsList = filteredJobs.filter(j => j.Status === 'UNREPAIRABLE' || j.status === 'UNREPAIRABLE');

  const totalPages = Math.ceil(filteredJobs.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentJobs = filteredJobs.slice(startIndex, startIndex + itemsPerPage);

  const handleTabChange = (type) => {
    setReportType(type);
    setStartDate(''); 
    setEndDate('');
    setCurrentPage(1);
  };

  const handleClearDateFilter = () => {
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  // 👷 สรุปผลงานซ่อมเสร็จ แยกตามทีมช่าง (ตรวจสอบจากตาราง Teams และเติม "(ผู้รับจ้างซ่อมท่อ)" ต่อท้ายหากเป็นผู้รับจ้าง)
  const teamSummary = filteredJobs
    .filter(j => j.Status === 'COMPLETED' || j.status === 'COMPLETED')
    .reduce((acc, job) => {
      const rawTech = job.Technician || job.technician || 'ไม่ระบุทีม';
      const formattedTeamName = formatContractorTeamLabel(rawTech, job);
      acc[formattedTeamName] = (acc[formattedTeamName] || 0) + 1;
      return acc;
    }, {});

  // 📊 สรุปชนิดและขนาดท่อ: ถ้าไม่มีขนาดท่อ ให้แสดงข้อความ "อื่นๆ" และเรียงจากใหญ่ไปเล็ก
  const pipeSummaryMap = filteredJobs
    .filter(j => j.Status === 'COMPLETED' || j.status === 'COMPLETED')
    .reduce((acc, job) => {
      const type = job.PipeType || job.pipeType || '';
      const rawSize = job.PipeSize || job.pipeSize || '';
      const sizeNum = parseFloat(rawSize) || 0;
      
      let key = '';
      let isUnknown = false;

      if (!type || type === '-' || type === 'ไม่ระบุชนิด' || !rawSize) {
        key = 'อื่นๆ';
        isUnknown = true;
      } else {
        key = `${type} (ขนาด ${rawSize} มม.)`;
      }

      if (!acc[key]) {
        acc[key] = { count: 0, sizeNum: sizeNum, isUnknown: isUnknown };
      }
      acc[key].count += 1;
      return acc;
    }, {});

  const pipeSummaryEntries = Object.entries(pipeSummaryMap).sort((a, b) => {
    const itemA = a[1];
    const itemB = b[1];
    if (itemA.isUnknown && !itemB.isUnknown) return 1;
    if (!itemA.isUnknown && itemB.isUnknown) return -1;
    return itemB.sizeNum - itemA.sizeNum;
  });

  const maxPipeCount = Math.max(...pipeSummaryEntries.map(([_, data]) => data.count), 1);

  const parseImages = (imgData) => {
    if (!imgData) return [];
    try {
      let urls = [];
      if (Array.isArray(imgData)) {
        urls = imgData;
      } else if (typeof imgData === 'string') {
        if (imgData.startsWith('[')) {
          try {
            const parsed = JSON.parse(imgData);
            if (Array.isArray(parsed)) urls = parsed;
          } catch {
            urls = [imgData];
          }
        } else if (imgData.includes('\n')) {
          urls = imgData.split('\n');
        } else if (imgData.includes(',')) {
          urls = imgData.split(',');
        } else {
          urls = [imgData];
        }
      }

      return urls
        .map(u => (u ? u.trim() : ''))
        .filter(u => u !== '')
        .map(u => {
          if (u.includes('drive.google.com') || u.includes('docs.google.com')) {
            let fileId = '';
            if (u.includes('/file/d/')) {
              const match = u.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
              if (match && match[1]) fileId = match[1];
            } else if (u.includes('id=')) {
              const urlParams = new URLSearchParams(u.split('?')[1]);
              fileId = urlParams.get('id');
            }
            if (fileId) {
              return `https://lh3.googleusercontent.com/d/${fileId}`;
            }
          }

          if (!u.startsWith('http') && !u.startsWith('data:')) {
            if (u.startsWith('/9j/') || u.startsWith('iVBOR') || u.length > 100) {
              return `data:image/jpeg;base64,${u}`;
            }
          }
          return u;
        });
    } catch (e) {
      console.error("Error parsing images:", e);
    }
    return [];
  };

  const handleDownloadSingleImage = async (url, filename) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename || 'repair-image.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      window.open(url, '_blank');
    }
  };

  const handleExportCSV = () => {
    if (filteredJobs.length === 0) {
      alert("ไม่มีข้อมูลสำหรับส่งออก");
      return;
    }

    const headers = ["JobID", "Timestamp", "ReporterName", "Phone", "Location", "IssueType", "PipeType", "PipeSize", "Description", "Technician", "Status", "ClosedAt", "Latitude", "Longitude"];
    const csvRows = [headers.join(",")];

    filteredJobs.forEach(job => {
      const row = [
        `"${job.JobID || ""}"`,
        `"${job.Timestamp || ""}"`,
        `"${job.ReporterName || ""}"`,
        `"${job.Phone || ""}"`,
        `"${(job.Location || "").replace(/"/g, '""')}"`,
        `"${job.IssueType || ""}"`,
        `"${job.PipeType || ""}"`,
        `"${job.PipeSize || ""}"`,
        `"${(job.Description || "").replace(/"/g, '""')}"`,
        `"${job.Technician || ""}"`,
        `"${job.Status || ""}"`,
        `"${job.ClosedAt || ""}"`,
        `"${job.Latitude || job.latitude || ""}"`,
        `"${job.Longitude || job.longitude || ""}"`
      ];
      csvRows.push(row.join(","));
    });

    const csvBlob = new Blob(["\uFEFF" + csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(csvBlob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("target", "_blank");
    link.setAttribute("download", `PWA_NakhonPhanom_Report_${reportType}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleStartPrint = (job) => {
    setSelectedJobForPrint(job);
    setSmart1662Input(job.smart1662No || '');
  };

  const handleConfirmAndOpenReport = () => {
    if (!selectedJobForPrint) return;

    const job = {
      ...selectedJobForPrint,
      smart1662No: smart1662Input.trim()
    };

    const imagesBefore = parseImages(job.BeforeImg || job.beforeImg);
    const imagesInProg = parseImages(job.InProgImg || job.inProgImg);
    const imagesAfter = parseImages(job.AfterImg || job.afterImg);

    const lat = job.Latitude || job.latitude || '';
    const lng = job.Longitude || job.longitude || '';
    const hasCoords = lat !== '' && lng !== '' && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng));
    const coordsText = hasCoords ? `${lat}, ${lng}` : 'ไม่ระบุพิกัด GPS';
    const mapsLinkHtml = hasCoords
      ? `<a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener noreferrer" style="color: #059669; text-decoration: underline; font-weight: bold;">${coordsText}</a>`
      : `<span style="color: #64748b;">${coordsText}</span>`;

    const displayTechnician = formatContractorTeamLabel(job.Technician || job.technician || '-', job);

    const newWindow = window.open('', '_blank');
    if (!newWindow) {
      alert("กรุณาอนุญาตให้เบราว์เซอร์เปิดหน้าต่างป๊อปอัป (Popup) เพื่อดูรายงาน A4");
      return;
    }

    const logoPath = `${window.location.origin}/pwa.webp`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>ตัวอย่างก่อนพิมพ์</title>
        <meta charset="UTF-8">
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body { font-family: 'Sarabun', 'Tahoma', sans-serif; margin: 0; padding: 15px; color: #1e293b; background: #fff; -webkit-print-color-adjust: exact; }
          .container { max-width: 750px; margin: 0 auto; background: white; }
          .header-wrapper { display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 14px; gap: 12px; }
          .logo { width: 58px; height: 58px; object-fit: contain; flex-shrink: 0; }
          .header-text { flex-grow: 1; text-align: center; }
          .header-text h1 { font-size: 18px; margin: 0; color: #0f172a; font-weight: bold; }
          .header-text h2 { font-size: 14px; margin: 3px 0 0 0; color: #2563eb; font-weight: bold; }
          .header-coord-bar { margin-top: 8px; padding-top: 7px; border-top: 1px dashed #cbd5e1; font-size: 11.5px; color: #0f172a; display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
          .header-spacer { width: 58px; flex-shrink: 0; }
          .info-box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px 15px; border-radius: 8px; margin-bottom: 15px; font-size: 12px; line-height: 1.6; }
          .info-row { display: flex; justify-content: space-between; gap: 12px; margin-top: 6px; border-top: 1px solid #e2e8f0; padding-top: 6px; }
          .section-block { page-break-inside: avoid; margin-bottom: 15px; }
          .section-title { font-weight: bold; font-size: 12px; background: #e2e8f0; color: #1e293b; padding: 6px 10px; margin-bottom: 8px; border-radius: 5px; }
          .img-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
          .img-card { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; min-height: 150px; padding: 6px; display: flex; align-items: center; justify-content: center; background: #f8fafc; page-break-inside: avoid; box-sizing: border-box; }
          .img-card img { width: 100%; height: auto; max-height: 210px; object-fit: contain; display: block; border-radius: 4px; }
          .no-img { font-size: 11px; color: #94a3b8; text-align: center; padding: 12px; border: 1px dashed #cbd5e1; border-radius: 6px; }
          .signature-section { margin-top: 30px; display: flex; justify-content: flex-end; page-break-inside: avoid; }
          .signature-box { text-align: center; width: 240px; font-size: 12px; line-height: 1.8; }
          .print-btn { display: block; width: 100%; background: #059669; color: white; border: none; padding: 10px; font-size: 13px; font-weight: bold; border-radius: 8px; cursor: pointer; margin-bottom: 15px; text-align: center; }
          @media print {
            .print-btn { display: none; }
            body { padding: 0; background: none; }
            .container { border: none; padding: 0; width: 100%; max-width: 100%; }
            .img-card img { max-height: 195px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <button class="print-btn" onclick="window.print()">🖨️ พิมพ์ / บันทึกเป็น PDF (A4)</button>
          <div class="header-wrapper">
            <img src="${logoPath}" alt="โลโก้ กปภ." class="logo" onerror="this.style.display='none'" />
            <div class="header-text">
              <h1>การประปาส่วนภูมิภาคสาขานครพนม</h1>
              <h2>รายงานผลการปฏิบัติงานซ่อมท่อประปา</h2>
              <div class="header-coord-bar">
                <span><strong>เลขที่รับแจ้ง:</strong> <span style="font-family: monospace; color: #2563eb; font-weight: bold;">${job.JobID || job.receivedNo || '-'}</span></span>
                <span><strong>พิกัดจุดซ่อมท่อ:</strong> ${mapsLinkHtml}</span>
              </div>
            </div>
            <div class="header-spacer"></div>
          </div>
          <div class="info-box">
            <div><strong>เลขที่รับแจ้ง:</strong> <span style="font-family: monospace; color: #2563eb; font-weight: bold;">${job.JobID || job.receivedNo}</span></div>
            ${job.smart1662No ? `<div><strong>เลขที่ปิดงานซ่อม Smart 1662:</strong> <span style="font-family: monospace; color: #0891b2; font-weight: bold;">${job.smart1662No}</span></div>` : ''}
            <div><strong>สถานที่ซ่อม:</strong> ${job.Location || '-'}</div>
            <div><strong>พิกัดจุดซ่อมท่อ:</strong> ${mapsLinkHtml}</div>
            ${job.PipeType || job.PipeSize ? `
              <div style="margin-top: 6px; border-top: 1px solid #e2e8f0; padding-top: 6px;">
                <strong>วัสดุท่อที่ซ่อม:</strong> 
                <span style="color: #ea580c; font-weight: bold;">ท่อชนิด ${job.PipeType || 'ไม่ระบุ'} ขนาด ${job.PipeSize ? job.PipeSize + ' มม.' : 'อื่นๆ'}</span>
              </div>
            ` : ''}
            <div class="info-row">
              <span><strong>ผู้แจ้ง:</strong> ${job.ReporterName || '-'} (${job.Phone || '-'})</span>
              <span><strong>ทีมช่างซ่อม:</strong> ${displayTechnician}</span>
            </div>
            <div class="info-row">
              <span><strong>วันเวลาที่รับแจ้ง:</strong> ${formatThaiDate(job.Timestamp)}</span>
              <span><strong>วันเวลาแล้วเสร็จ:</strong> <span style="color: #059669; font-weight: bold;">${job.ClosedAt && job.ClosedAt !== '-' ? formatThaiDate(job.ClosedAt) : 'ยังไม่ปิดงาน'}</span></span>
            </div>
          </div>
          <div class="section-block">
            <div class="section-title">ภาพก่อนซ่อม (${imagesBefore.length} รูป)</div>
            ${imagesBefore.length > 0 ? `<div class="img-grid">${imagesBefore.map(src => `<div class="img-card"><img src="${src}" /></div>`).join('')}</div>` : '<div class="no-img">ไม่มีรูปภาพก่อนซ่อม</div>'}
          </div>
          <div class="section-block">
            <div class="section-title">ภาพระหว่างซ่อม (${imagesInProg.length} รูป)</div>
            ${imagesInProg.length > 0 ? `<div class="img-grid">${imagesInProg.map(src => `<div class="img-card"><img src="${src}" /></div>`).join('')}</div>` : '<div class="no-img">ไม่มีรูปภาพระหว่างซ่อม</div>'}
          </div>
          <div class="section-block">
            <div class="section-title">ภาพหลังซ่อมเสร็จ (${imagesAfter.length} รูป)</div>
            ${imagesAfter.length > 0 ? `<div class="img-grid">${imagesAfter.map(src => `<div class="img-card"><img src="${src}" /></div>`).join('')}</div>` : '<div class="no-img">ไม่มีรูปภาพหลังซ่อม</div>'}
          </div>
          <div className="info-box section-block" style="margin-top: 15px;">
            <strong>รายละเอียด/อุปกรณ์ที่ใช้:</strong> ${job.Equipment || job.equipment || job.Description || job.Notes || '-'}
          </div>
          <div class="signature-section">
            <div class="signature-box">
              <p>ลงชื่อ........................................................</p>
              <p>(........................................................)</p>
              <p>ตำแหน่ง...................................................</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    newWindow.document.write(htmlContent);
    newWindow.document.close();
    setSelectedJobForPrint(null);
  };

  const comparisonChartData = getComparisonChartData();
  const maxComparisonBarVal = Math.max(comparisonChartData.receivedCount, comparisonChartData.repairedTotalCount, 1);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-slate-800 font-sans">
      
      {/* 🌟 ส่วนหัวรายงานและการเลือกช่วงเวลาแบบไทย */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-2xl">
              <TrendingUp className="w-5 h-5" />
            </div>
            รายงานผลการปฏิบัติงานซ่อมท่อประปา
          </h2>
          <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            การประปาส่วนภูมิภาคสาขานครพนม • เชื่อมต่อฐานข้อมูล Google Sheets สำเร็จ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          
          {/* 📅 กล่องเลือกช่วงวันที่แบบไทย */}
          <div className="bg-slate-50 border border-slate-200/80 p-2 rounded-2xl flex flex-wrap items-center gap-2 shadow-2xs">
            <div className="flex items-center gap-1.5 px-2 text-slate-600 text-xs font-bold">
              <CalendarDays className="w-4 h-4 text-blue-600" />
              <span>เลือกช่วงวันที่ (ซ่อมเสร็จ):</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative">
                <input 
                  type="date"
                  value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  title="จากวันที่ซ่อมเสร็จ"
                />
              </div>

              <span className="text-xs text-slate-400 font-bold">ถึง</span>

              <div className="relative">
                <input 
                  type="date"
                  value={endDate}
                  onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  title="ถึงวันที่ซ่อมเสร็จ"
                />
              </div>

              {(startDate || endDate) && (
                <button 
                  onClick={handleClearDateFilter}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  title="ล้างตัวกรองวันที่"
                >
                  <X className="w-3.5 h-3.5" /> ล้าง
                </button>
              )}
            </div>
          </div>

          <button 
            onClick={handleExportCSV}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer ml-auto xl:ml-0"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>

          {/* ปุ่มเลือกช่วงเวลารวดเร็ว และปุ่มดูกราฟแท่งเปรียบเทียบ */}
          <div className="bg-slate-100 p-1.5 rounded-2xl flex flex-wrap items-center gap-1">
            {[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'daily', label: 'ซ่อมเสร็จวันนี้' },
              { id: 'weekly', label: '7 วันที่แล้ว' },
              { id: 'monthly', label: 'เดือนนี้' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  !startDate && !endDate && reportType === tab.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setIsComparisonChartModalOpen(true)}
              className="px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm inline-flex items-center gap-1.5"
              title="ดูกราฟแท่งเปรียบเทียบระหว่างรับแจ้งกับดำเนินการซ่อม"
            >
              <BarChart3 className="w-3.5 h-3.5" /> ดูกราฟแท่งเปรียบเทียบ
            </button>
          </div>

        </div>
      </div>

      {/* แถบแสดงสถานะช่วงวันที่ที่เลือกอยู่ (ถ้ามี) */}
      {(startDate || endDate) && (
        <div className="bg-blue-50 border border-blue-200 px-5 py-3 rounded-2xl flex items-center justify-between text-xs text-blue-900 font-medium">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              กำลังแสดงงานที่ <strong>ซ่อมเสร็จ</strong> ระหว่างวันที่: <strong className="font-bold underline">{startDate ? formatShortThaiDate(startDate) : 'เริ่มต้น'}</strong> ถึง <strong className="font-bold underline">{endDate ? formatShortThaiDate(endDate) : 'ปัจจุบัน'}</strong>
            </span>
          </div>
          <span className="bg-blue-600 text-white px-2.5 py-0.5 rounded-full font-bold text-[11px]">
            พบ {filteredJobs.length} รายการ
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 text-white p-6 rounded-3xl shadow-md space-y-2">
          <p className="text-xs text-blue-100 font-medium">รายการรับแจ้งทั้งหมด (ตามเงื่อนไข)</p>
          <h3 className="text-3xl font-bold">{receivedConditionCount} <span className="text-sm font-normal">เคส</span></h3>
        </div>
        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 rounded-3xl shadow-md space-y-2">
          <p className="text-xs text-emerald-100 font-medium">ดำเนินการเสร็จสิ้น (ปิดงาน)</p>
          <h3 className="text-3xl font-bold">{completedCount} <span className="text-sm font-normal">จุด</span></h3>
        </div>
        
        {/* 🟠 การ์ดสถิติ สามารถคลิกเพื่อเปิด Modal งานค้างซ่อมทั้งหมดได้ */}
        <div 
          onClick={() => setIsPendingModalOpen(true)}
          className="bg-gradient-to-br from-amber-500 to-orange-600 text-white p-6 rounded-3xl shadow-md space-y-2 cursor-pointer hover:shadow-lg transition transform hover:-translate-y-0.5 active:scale-95"
          title="คลิกเพื่อดูรายการงานค้างทั้งหมด"
        >
          <div className="flex justify-between items-center">
            <p className="text-xs text-amber-100 font-medium">กำลังดำเนินการ / ค้างซ่อมทั้งหมด (คลิกเพื่อดู)</p>
            <Eye className="w-4 h-4 text-amber-100 opacity-80" />
          </div>
          <h3 className="text-3xl font-bold">{inProgressCount} <span className="text-sm font-normal">จุด</span></h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-3">
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            สรุปผลงานซ่อมเสร็จ แยกตามทีมช่าง
          </h3>
          {Object.keys(teamSummary).length === 0 ? (
            <p className="text-xs text-slate-400 py-2">ยังไม่มีข้อมูลงานที่ซ่อมเสร็จสิ้น</p>
          ) : (
            <div className="space-y-2">
              {Object.entries(teamSummary).map(([teamName, count]) => (
                <div key={teamName} className="bg-slate-50 border border-slate-200/80 p-3 rounded-2xl flex justify-between items-center shadow-2xs">
                  <span className="text-xs font-bold text-slate-700 truncate">{teamName}</span>
                  <span className="bg-indigo-600 text-white text-xs font-bold px-2.5 py-1 rounded-xl shadow-2xs shrink-0 ml-2">{count} จุด</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 📊 ส่วนสรุปชนิดและขนาดท่อ พร้อมกราฟแท่ง (เรียงจากใหญ่ไปหาเล็ก และเปลี่ยนรายการไม่มีขนาดท่อเป็น "อื่นๆ") */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-3 lg:col-span-2">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <Layers className="w-4 h-4 text-orange-600" />
              สรุปชนิดและขนาดท่อที่ใช้ซ่อม (เรียงจากท่อใหญ่ไปเล็ก) พร้อมกราฟแท่งแสดงผล
            </h3>
            <span className="text-[10px] text-slate-400 bg-slate-100 px-2.5 py-1 rounded-xl font-bold">ตามเงื่อนไขที่เลือก</span>
          </div>

          {pipeSummaryEntries.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">ยังไม่มีข้อมูลชนิดและขนาดท่อในช่วงเวลานี้</p>
          ) : (
            <div className="space-y-3">
              {pipeSummaryEntries.map(([pipeInfo, data], idx) => {
                const percentage = Math.round((data.count / maxPipeCount) * 100);
                return (
                  <div key={pipeInfo} className="bg-slate-50/80 border border-slate-200/80 p-3 rounded-2xl space-y-1.5 shadow-2xs">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <span className="font-mono text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded text-[10px]">#{idx + 1}</span>
                        {pipeInfo}
                      </span>
                      <span className="bg-orange-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-lg shadow-2xs">
                        {data.count} จุด
                      </span>
                    </div>
                    {/* 📊 กราฟแท่งแสดงสัดส่วน */}
                    <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden flex">
                      <div 
                        className="bg-gradient-to-r from-orange-500 to-amber-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${Math.max(percentage, 5)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-3 lg:col-span-3">
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            งานที่ไม่สามารถดำเนินการได้
          </h3>
          <div className="bg-rose-50/70 border border-rose-200 p-4 rounded-2xl flex justify-between items-center shadow-2xs">
            <div>
              <p className="text-xs text-rose-800 font-bold">รวมอุปสรรค / ซ่อมไม่ได้</p>
              <p className="text-[10px] text-rose-600">คลิกเพื่อดูรายละเอียดรายจุด</p>
            </div>
            <button
              onClick={() => setIsUnrepairableModalOpen(true)}
              className="bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-2xs transition active:scale-95 cursor-pointer flex items-center gap-1"
            >
              {unrepairableJobsList.length} จุด <Eye className="w-3.5 h-3.5 ml-0.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-400">ตรวจสอบสาเหตุอุปสรรคหน้างานที่ไม่สามารถซ่อมเสร็จได้</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-50/50">
          <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            งานผลการซ่อม ({filteredJobs.length} รายการ)
          </h3>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <div className="relative w-full sm:w-72">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input 
                type="text"
                value={tableSearchTerm}
                onChange={(e) => {
                  setTableSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="ค้นหาเลขรับแจ้ง, ผู้แจ้ง, ชนิดท่อ..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 shadow-2xs"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 border-b border-slate-100">
                <th className="p-4 font-semibold">เลขที่รับแจ้ง / วันเวลา / ทีมช่าง</th>
                <th className="p-4 font-semibold">ผู้แจ้ง / เบอร์โทร</th>
                <th className="p-4 font-semibold">หัวข้อร้องเรียน</th>
                <th className="p-4 font-semibold">บริเวณ / ชนิดท่อ</th>
                <th className="p-4 font-semibold text-center">สถานะ</th>
                <th className="p-4 font-semibold text-center">รูปภาพ</th>
                <th className="p-4 font-semibold text-center">พิมพ์ A4</th>
                <th className="p-4 font-semibold text-center">พิกัดท่อแตก</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentJobs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-12 text-slate-400">
                    <p className="text-sm font-bold">ไม่พบข้อมูลรายงานตามเงื่อนไขนี้</p>
                    <p className="text-xs text-slate-400 mt-1">ลองเปลี่ยนช่วงวันที่ หรือเลือกคำค้นหาอื่น</p>
                  </td>
                </tr>
              ) : (
                currentJobs.map((job) => {
                  const lat = job.Latitude || job.latitude;
                  const lng = job.Longitude || job.longitude;
                  const hasCoords = lat && lng && !isNaN(lat) && !isNaN(lng);

                  const isDone = (job.Status === 'COMPLETED' || job.status === 'COMPLETED');
                  const isUnrep = (job.Status === 'UNREPAIRABLE' || job.status === 'UNREPAIRABLE');

                  const technicianName = job.Technician || job.technician || '-';
                  const equipmentVal = job.Equipment || job.equipment || '';

                  return (
                    <tr key={job.JobID || job.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-4 space-y-1">
                        <span className="font-mono font-bold text-blue-600">{getDisplayReceivedNo(job)}</span>
                        <p className="text-[11px] text-slate-500">รับแจ้ง: {formatThaiDate(job.Timestamp)}</p>
                        {isDone || isUnrep ? (
                          <p className="text-[11px] text-emerald-600 font-bold">
                            ซ่อมเสร็จ: {job.ClosedAt && job.ClosedAt !== '-' ? formatThaiDate(job.ClosedAt) : '-'}
                          </p>
                        ) : (
                          <p className="text-[11px] text-amber-600 font-medium">
                            สถานะ: รอดำเนินการ / กำลังซ่อม
                          </p>
                        )}
                        <div className="pt-1 border-t border-slate-100 flex items-center gap-1 text-[11px] font-bold text-indigo-700">
                          <Users className="w-3 h-3 text-indigo-500 shrink-0" />
                          <span className="truncate">ทีมช่าง: {technicianName}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="font-bold text-slate-800">{job.ReporterName || 'ไม่ระบุชื่อ'}</p>
                        <p className="text-slate-500 font-mono">{job.Phone || '-'}</p>
                      </td>
                      <td className="p-4 font-medium text-slate-700 max-w-xs truncate">{job.IssueType || '-'}</td>
                      
                      {/* บริเวณ / ชนิดท่อ พร้อมแสดงข้อมูล Equipment เป็นสีเขียวเฉพาะใบงานที่ปิดงานแล้วและไม่มีขนาดท่อ */}
                      <td className="p-4 text-slate-600 max-w-xs space-y-1">
                        <p className="truncate font-medium">{job.Location || '-'}</p>
                        {job.PipeType && job.PipeType !== '-' && job.PipeSize && job.PipeSize !== '-' ? (
                          <p className="text-[10px] font-bold text-orange-600">
                            ท่อ {job.PipeType} ({job.PipeSize} มม.)
                          </p>
                        ) : null}
                        
                        {isDone && (!job.PipeSize || job.PipeSize === '-' || !job.PipeType || job.PipeType === '-') && equipmentVal ? (
                          <p className="text-[11px] font-bold text-emerald-600">
                            {equipmentVal}
                          </p>
                        ) : null}
                      </td>

                      <td className="p-4 text-center">
                        <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] inline-flex items-center gap-1.5 border shadow-2xs ${
                          isDone ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          isUnrep ? 'bg-rose-50 text-rose-700 border-rose-200' :
                          (job.Status === 'IN_PROGRESS' || job.status === 'IN_PROGRESS') ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isDone ? 'bg-emerald-500' :
                            isUnrep ? 'bg-rose-500' :
                            (job.Status === 'IN_PROGRESS' || job.status === 'IN_PROGRESS') ? 'bg-blue-500' : 'bg-amber-500'
                          }`} />
                          {isDone ? 'ปิดงานแล้ว' : 
                           isUnrep ? 'ซ่อมไม่ได้' :
                           (job.Status === 'IN_PROGRESS' || job.status === 'IN_PROGRESS') ? 'กำลังซ่อม' : 'รอดำเนินการ'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => setSelectedJobForPhotos(job)}
                          className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 p-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 shadow-2xs transition active:scale-95 cursor-pointer text-xs"
                        >
                          <ImageIcon className="w-4 h-4" /> ดูรูป
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleStartPrint(job)}
                          className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-xl font-bold inline-flex items-center justify-center shadow-sm transition active:scale-95 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        {hasCoords ? (
                          <a
                            href={`https://www.google.com/maps?q=${lat},${lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 p-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 shadow-2xs transition active:scale-95 text-xs"
                            title={`พิกัด: ${lat}, ${lng}`}
                          >
                            <MapPin className="w-4 h-4 text-emerald-600" /> ดูแผนที่
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">ไม่มีพิกัด GPS</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredJobs.length > 0 && (
          <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50">
            <span className="text-xs text-slate-500 font-medium">
              แสดงข้อมูลรายการที่ <span className="font-bold text-slate-800">{startIndex + 1}</span> ถึง <span className="font-bold text-slate-800">{Math.min(startIndex + itemsPerPage, filteredJobs.length)}</span> จากทั้งหมด <span className="font-bold text-slate-800">{filteredJobs.length}</span> รายการ
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <ChevronLeft className="w-4 h-4" /> ก่อนหน้า
              </button>
              <span className="bg-blue-50 text-blue-700 border border-blue-200 px-3.5 py-1.5 rounded-xl text-xs font-bold font-mono">
                หน้า {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
              >
                ถัดไป <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 📊 MODAL แสดงกราฟแท่งเปรียบเทียบ รับแจ้ง vs ดำเนินการซ่อม (แยกสีตามทีมซ่อมในแท่งเดียวกัน) */}
      {isComparisonChartModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 font-sans">
          <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-gradient-to-r from-blue-700 to-indigo-800 text-white flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">กราฟแท่งเปรียบเทียบ: รับแจ้ง กับ ดำเนินการซ่อม</h3>
                  <p className="text-[11px] text-blue-100 mt-0.5">เงื่อนไขที่เลือก: {comparisonChartData.conditionLabel}</p>
                </div>
              </div>
              <button
                onClick={() => setIsComparisonChartModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 bg-slate-50 flex-1">
              {/* พื้นที่กราฟแท่งแนวตั้งเปรียบเทียบ */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-2xs">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-4 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-700">
                    เปรียบเทียบจำนวนงานรับแจ้ง และงานดำเนินการซ่อม (แยกสีตามทีมซ่อม)
                  </span>
                  <span className="text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full">
                    {comparisonChartData.conditionLabel}
                  </span>
                </div>

                {/* โซนแสดงแท่งกราฟ 2 แท่งหลัก */}
                <div className="pt-10 pb-4 px-4 sm:px-12 grid grid-cols-2 gap-8 sm:gap-16 items-end min-h-[320px] border-b-2 border-slate-200">
                  
                  {/* แท่งที่ 1: รับแจ้ง */}
                  <div className="flex flex-col items-center h-full justify-end">
                    <div className="mb-2 text-center">
                      <span className="inline-block bg-blue-600 text-white font-bold text-sm px-3 py-1 rounded-xl shadow-sm font-mono">
                        {comparisonChartData.receivedCount} เคส
                      </span>
                    </div>
                    <div className="w-24 sm:w-32 bg-slate-100 rounded-t-2xl flex flex-col justify-end overflow-hidden border border-slate-200/70" style={{ height: '210px' }}>
                      <div
                        className="w-full bg-gradient-to-t from-blue-600 to-sky-400 rounded-t-xl transition-all duration-500 flex items-center justify-center text-white font-bold text-xs shadow-inner"
                        style={{
                          height: comparisonChartData.receivedCount > 0
                            ? `${Math.max((comparisonChartData.receivedCount / maxComparisonBarVal) * 100, 12)}%`
                            : '0%'
                        }}
                      >
                        {comparisonChartData.receivedCount > 0 ? comparisonChartData.receivedCount : ''}
                      </div>
                    </div>
                  </div>

                  {/* แท่งที่ 2: ดำเนินการซ่อม (Stacked Bar แยกสีตามแต่ละทีมซ่อมในแท่งเดียวกัน) */}
                  <div className="flex flex-col items-center h-full justify-end">
                    <div className="mb-2 text-center">
                      <span className="inline-block bg-emerald-600 text-white font-bold text-sm px-3 py-1 rounded-xl shadow-sm font-mono">
                        {comparisonChartData.repairedTotalCount} จุด
                      </span>
                    </div>
                    <div className="w-24 sm:w-32 bg-slate-100 rounded-t-2xl flex flex-col justify-end overflow-hidden border border-slate-200/70" style={{ height: '210px' }}>
                      {comparisonChartData.repairedTotalCount > 0 && (
                        <div
                          className="w-full flex flex-col-reverse rounded-t-xl overflow-hidden transition-all duration-500 shadow-inner"
                          style={{
                            height: `${Math.max((comparisonChartData.repairedTotalCount / maxComparisonBarVal) * 100, 12)}%`
                          }}
                        >
                          {comparisonChartData.teamSegments.map((seg) => {
                            const segPercent = (seg.count / comparisonChartData.repairedTotalCount) * 100;
                            return (
                              <div
                                key={seg.teamName}
                                className={`${seg.bg} w-full flex items-center justify-center text-white font-bold text-[11px] border-t border-white/30 first:border-t-0 transition-all duration-300`}
                                style={{ height: `${segPercent}%`, minHeight: '18px' }}
                                title={`${seg.teamName}: ${seg.count} จุด`}
                              >
                                {seg.count}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* ป้ายชื่อแกน X ใต้กราฟทั้งสองแท่ง */}
                <div className="pt-3 px-4 sm:px-12 grid grid-cols-2 gap-8 sm:gap-16 text-center">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-blue-700">รับแจ้ง</p>
                    <p className="text-[11px] text-slate-500">รวม {comparisonChartData.receivedCount} รายการ</p>
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-emerald-700">ดำเนินการซ่อม</p>
                    <p className="text-[11px] text-slate-500">รวม {comparisonChartData.repairedTotalCount} จุด ({comparisonChartData.teamSegments.length} ทีม)</p>
                  </div>
                </div>
              </div>

              {/* คำอธิบายสีแยกตามแต่ละทีมซ่อม (Legend) */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-600" />
                  รายละเอียดสีและจำนวนผลงานแยกตามทีมซ่อม (ในแท่งดำเนินการซ่อม)
                </h4>

                {comparisonChartData.teamSegments.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">ยังไม่มีข้อมูลการดำเนินการซ่อมเสร็จสิ้นตามเงื่อนไขที่เลือก</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {comparisonChartData.teamSegments.map((seg) => (
                      <div
                        key={seg.teamName}
                        className="bg-slate-50 border border-slate-200/80 p-3 rounded-2xl flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-3.5 h-3.5 rounded-md shrink-0 ${seg.bg} shadow-2xs`}></span>
                          <span className="text-xs font-bold text-slate-700 truncate" title={seg.teamName}>
                            {seg.teamName}
                          </span>
                        </div>
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border shrink-0 font-mono ${seg.badge}`}>
                          {seg.count} จุด
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🟠 MODAL แสดงงานค้างซ่อม / กำลังดำเนินการทั้งหมด */}
      {isPendingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 font-sans">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 bg-gradient-to-r from-amber-600 to-orange-700 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-200" />
                <h3 className="font-bold text-sm">รายการงานค้างซ่อม / กำลังดำเนินการทั้งหมด ({pendingJobsList.length} จุด)</h3>
              </div>
              <button onClick={() => setIsPendingModalOpen(false)} className="p-1.5 rounded-xl bg-amber-800 text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 flex-1 bg-slate-50">
              {pendingJobsList.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">ไม่มีงานค้างซ่อมในขณะนี้</p>
              ) : (
                pendingJobsList.map((job) => {
                  const jobId = job.JobID || job.receivedNo || job.id;
                  const statusLabel = job.Status === 'DISPATCHED' ? 'มอบหมายช่างแล้ว' : job.Status === 'IN_PROGRESS' ? 'กำลังดำเนินการซ่อม' : 'รอดำเนินการ';
                  return (
                    <div key={jobId} className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">{jobId}</span>
                        <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">{statusLabel}</span>
                      </div>
                      <p className="text-xs text-slate-700 font-bold"><strong>ผู้แจ้ง:</strong> {job.ReporterName || job.reporterName || '-'} ({job.Phone || job.phone || '-'})</p>
                      <p className="text-xs text-slate-600"><strong>สถานที่:</strong> {job.Location || job.location || '-'}</p>
                      <p className="text-xs text-slate-500"><strong>วันที่แจ้ง:</strong> {formatThaiDate(job.Timestamp || job.timestamp)}</p>
                      <p className="text-xs text-indigo-700 font-medium"><strong>ทีมช่างรับผิดชอบ:</strong> {job.Technician || job.technician || 'ยังไม่ระบุ'}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ⚠️ MODAL แสดงงานซ่อมไม่ได้ */}
      {isUnrepairableModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 font-sans">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 bg-gradient-to-r from-rose-700 to-rose-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-200" />
                <h3 className="font-bold text-sm">งานที่ไม่สามารถดำเนินการได้ ({unrepairableJobsList.length} จุด)</h3>
              </div>
              <button onClick={() => setIsUnrepairableModalOpen(false)} className="p-1.5 rounded-xl bg-rose-800 text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 flex-1 bg-slate-50">
              {unrepairableJobsList.map((job) => {
                const repairReason = job.Equipment || job.equipment || job.Description || '-';
                return (
                  <div key={job.JobID} className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs space-y-2">
                    <span className="font-mono text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg">{job.JobID}</span>
                    <p className="text-xs text-slate-600"><strong>สถานที่:</strong> {job.Location}</p>
                    <p className="text-xs text-slate-500"><strong>วันที่ซ่อมเสร็จ/บันทึก:</strong> {formatThaiDate(job.ClosedAt)}</p>
                    <p className="text-xs text-rose-900"><strong>สาเหตุ :</strong> {repairReason}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 🖼️ MODAL ดูรูปภาพ */}
      {selectedJobForPhotos && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 font-sans">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-gradient-to-r from-slate-900 to-blue-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">รูปภาพ: <span className="font-mono text-cyan-400">{selectedJobForPhotos.JobID}</span></h3>
              <button onClick={() => setSelectedJobForPhotos(null)} className="p-1.5 rounded-xl bg-slate-800 text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-5 flex-1 bg-slate-50">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700">ภาพก่อนซ่อม ({parseImages(selectedJobForPhotos.BeforeImg).length} รูป)</h4>
                {parseImages(selectedJobForPhotos.BeforeImg).length === 0 ? (
                  <p className="text-xs text-slate-400 bg-white p-3 rounded-xl border">ไม่มีรูปภาพก่อนซ่อม</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {parseImages(selectedJobForPhotos.BeforeImg).map((url, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border bg-white shadow-2xs">
                        <img src={url} alt="before" className="w-full h-full object-cover" />
                        <button onClick={() => handleDownloadSingleImage(url, `BEFORE_${selectedJobForPhotos.JobID}_${idx+1}.jpg`)} className="absolute bottom-1 right-1 bg-emerald-600 text-white p-1 rounded text-[10px]">ดาวน์โหลด</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700">ภาพระหว่างซ่อม ({parseImages(selectedJobForPhotos.InProgImg).length} รูป)</h4>
                {parseImages(selectedJobForPhotos.InProgImg).length === 0 ? (
                  <p className="text-xs text-slate-400 bg-white p-3 rounded-xl border">ไม่มีรูปภาพระหว่างซ่อม</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {parseImages(selectedJobForPhotos.InProgImg).map((url, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border bg-white shadow-2xs">
                        <img src={url} alt="inProg" className="w-full h-full object-cover" />
                        <button onClick={() => handleDownloadSingleImage(url, `INPROG_${selectedJobForPhotos.JobID}_${idx+1}.jpg`)} className="absolute bottom-1 right-1 bg-emerald-600 text-white p-1 rounded text-[10px]">ดาวน์โหลด</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700">ภาพหลังซ่อม ({parseImages(selectedJobForPhotos.AfterImg).length} รูป)</h4>
                {parseImages(selectedJobForPhotos.AfterImg).length === 0 ? (
                  <p className="text-xs text-slate-400 bg-white p-3 rounded-xl border">ไม่มีรูปภาพหลังซ่อม</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {parseImages(selectedJobForPhotos.AfterImg).map((url, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border bg-white shadow-2xs">
                        <img src={url} alt="after" className="w-full h-full object-cover" />
                        <button onClick={() => handleDownloadSingleImage(url, `AFTER_${selectedJobForPhotos.JobID}_${idx+1}.jpg`)} className="absolute bottom-1 right-1 bg-emerald-600 text-white p-1 rounded text-[10px]">ดาวน์โหลด</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🖨️ MODAL กรอกเลข Smart 1662 ก่อนพิมพ์ */}
      {selectedJobForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 font-sans">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">ระบุเลขที่ปิดงานซ่อม Smart 1662</h3>
            <p className="text-xs text-slate-500 font-mono">เลขที่รับแจ้ง: {selectedJobForPrint.JobID}</p>
            <input
              type="text"
              value={smart1662Input}
              onChange={(e) => setSmart1662Input(e.target.value)}
              placeholder="กรุณากรอกเลข R เช่น RXXXXXXXX"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono"
              autoFocus
            />
            <div className="flex gap-2">
              <button onClick={() => setSelectedJobForPrint(null)} className="flex-1 bg-slate-100 py-2.5 rounded-xl text-xs font-bold cursor-pointer">ยกเลิก</button>
              <button onClick={handleConfirmAndOpenReport} className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl text-xs font-bold cursor-pointer">พิมพ์รายงาน</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
