import React, { useState, useEffect, useRef } from 'react';
import Navbar from './components/Navbar';
import StatsOverview from './components/StatsOverview';
import TrackingSearch from './components/TrackingSearch';
import CreateJobModal from './components/CreateJobModal';
import JobList from './components/JobPipeline';
import FieldWorkerPortal from './components/FieldWorkerPortal';
import ReportsView from './components/ReportsView';
import RepairCostReportView from './components/RepairCostReportView';
import DMARepairReportView from './components/DMARepairReportView';
import HydrantFlushReport from './components/HydrantFlushReport';
import HydrantFlushForm from './components/HydrantFlushForm';
import RolePortal from './components/RolePortal';
import AdminManagementModal from './components/AdminManagementModal';
import RepairCostForm from './components/RepairCostForm';
import {
  LayoutDashboard,
  Smartphone,
  BarChart3,
  LogOut,
  Shield,
  UserCheck,
  RefreshCw,
  Calculator,
  ChevronDown,
  Menu,
  X,
  FileText,
  MapPin,
  Droplets,
  Wrench,
  PlusCircle,
  ExternalLink,
  Link2
} from 'lucide-react';

// 🌐 URL ของ Google Apps Script Web App
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbydqD3x19rIfyttJPLhZung7NxIBh4LXetkGlZbhW4GmqLtJ-LI6HQ0vX-p_vrJ-QsH9w/exec";

const extractAdminName = (input) => {
  if (!input) return '';
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return extractAdminName(JSON.parse(trimmed));
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (typeof input === 'object') {
    const candidate =
      input.name ||
      input.fullName ||
      input.fullname ||
      input.adminName ||
      input.staffName ||
      input.officerName ||
      input.displayName ||
      input.username ||
      input.user ||
      input.data ||
      input.admin ||
      '';
    return extractAdminName(candidate);
  }
  return '';
};

const findStoredAdminName = (adminsList = []) => {
  const directKeys = [
    'pwa_admin_name',
    'pwa_admin_user',
    'admin_name',
    'adminName',
    'admin_user',
    'logged_in_admin',
    'current_admin',
    'currentUser',
    'user_name',
    'username'
  ];

  for (const key of directKeys) {
    const fromLocal = extractAdminName(localStorage.getItem(key));
    if (fromLocal) return fromLocal;
    const fromSession = extractAdminName(sessionStorage.getItem(key));
    if (fromSession) return fromSession;
  }

  if (Array.isArray(adminsList) && adminsList.length === 1) {
    return extractAdminName(adminsList[0]);
  }

  return '';
};

export default function App() {
  const [userRole, setUserRole] = useState(localStorage.getItem('pwa_user_role') || 'portal');
  const [activeAdminName, setActiveAdminName] = useState(() => findStoredAdminName());
  const [activeAdminUser, setActiveAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('pwa_admin_data');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [activeWorkerTeam, setActiveWorkerTeam] = useState(localStorage.getItem('pwa_worker_team') || '');

  const [currentView, setCurrentView] = useState('dashboard');
  const [isDashboardMenuOpen, setIsDashboardMenuOpen] = useState(false);
  const [isReportsMenuOpen, setIsReportsMenuOpen] = useState(false);
  const [isFlushMenuOpen, setIsFlushMenuOpen] = useState(false);
  const [isLinksMenuOpen, setIsLinksMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileDashboardOpen, setIsMobileDashboardOpen] = useState(true);
  const [isMobileReportsOpen, setIsMobileReportsOpen] = useState(true);
  const [isMobileFlushOpen, setIsMobileFlushOpen] = useState(true);
  const [isMobileLinksOpen, setIsMobileLinksOpen] = useState(true);

  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdminManageOpen, setIsAdminManageOpen] = useState(false);

  const [adminUsers, setAdminUsers] = useState([]);
  const [workerAccounts, setWorkerAccounts] = useState([]);

  const dashboardDropdownRef = useRef(null);
  const reportsDropdownRef = useRef(null);
  const flushDropdownRef = useRef(null);
  const linksDropdownRef = useRef(null);

  const fetchJobsFromSheet = async () => {
    setLoadingJobs(true);
    try {
      const res = await fetch(`${WEB_APP_URL}?action=get_jobs`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setJobs(data);
      } else if (data && data.jobs) {
        setJobs(data.jobs);
      }
    } catch (err) {
      console.error("Error fetching jobs from Google Sheets:", err);
    } finally {
      setLoadingJobs(false);
    }
  };

  const fetchDataFromSheet = async () => {
    try {
      const adminRes = await fetch(`${WEB_APP_URL}?action=admins`);
      const adminData = await adminRes.json();
      if (Array.isArray(adminData)) setAdminUsers(adminData);

      const workerRes = await fetch(`${WEB_APP_URL}?action=teams`);
      const workerData = await workerRes.json();
      if (Array.isArray(workerData)) setWorkerAccounts(workerData);

      await fetchJobsFromSheet();
    } catch (err) {
      console.error("Error fetching data from Google Sheets:", err);
    }
  };

  useEffect(() => {
    fetchDataFromSheet();
  }, []);

  useEffect(() => {
    if (userRole === 'admin' && !activeAdminName) {
      const resolved = findStoredAdminName(adminUsers);
      if (resolved) {
        setActiveAdminName(resolved);
        localStorage.setItem('pwa_admin_name', resolved);
      }
    }
  }, [userRole, activeAdminName, adminUsers]);

  // ปิด Dropdown เมื่อคลิกด้านนอก
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dashboardDropdownRef.current && !dashboardDropdownRef.current.contains(event.target)) {
        setIsDashboardMenuOpen(false);
      }
      if (reportsDropdownRef.current && !reportsDropdownRef.current.contains(event.target)) {
        setIsReportsMenuOpen(false);
      }
      if (flushDropdownRef.current && !flushDropdownRef.current.contains(event.target)) {
        setIsFlushMenuOpen(false);
      }
      if (linksDropdownRef.current && !linksDropdownRef.current.contains(event.target)) {
        setIsLinksMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navigateTo = (view) => {
    setCurrentView(view);
    setIsDashboardMenuOpen(false);
    setIsReportsMenuOpen(false);
    setIsFlushMenuOpen(false);
    setIsLinksMenuOpen(false);
    setIsMobileMenuOpen(false);
  };

  const handleAddAdmin = async (newAdmin) => {
    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "save_admin", data: newAdmin })
      });
      alert("บันทึกแอดมินลง Google Sheets เรียบร้อยแล้ว!");
      fetchDataFromSheet();
    } catch (err) {
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
  };

  const handleEditAdmin = async (id, updatedAdmin) => {
    await handleAddAdmin(updatedAdmin);
  };

  const handleDeleteAdmin = async (username, displayName) => {
    const cleanUsername = username !== undefined && username !== null ? String(username).trim() : '';
    if (!cleanUsername) {
      alert("ไม่พบ Username ของแอดมินที่จะลบ");
      return;
    }

    const label = displayName ? `${displayName} (${cleanUsername})` : cleanUsername;
    if (window.confirm(`คุณต้องการลบแอดมิน "${label}" ใช่หรือไม่?`)) {
      try {
        await fetch(WEB_APP_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "delete_admin", data: { username: cleanUsername } })
        });
        setAdminUsers(prev => prev.filter(a => String(a.username || '').trim() !== cleanUsername));
        alert("ส่งคำขอลบแอดมินเรียบร้อยแล้ว!");
        setTimeout(() => {
          fetchDataFromSheet();
        }, 600);
      } catch (err) {
        console.error("Error deleting admin:", err);
        alert("เกิดข้อผิดพลาดในการลบ");
      }
    }
  };

  const handleAddWorkerAccount = async (newWorker) => {
    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "save_worker", data: newWorker })
      });
      alert("บันทึกทีมช่างลง Google Sheets เรียบร้อยแล้ว!");
      fetchDataFromSheet();
    } catch (err) {
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
  };

  const handleEditWorkerAccount = async (id, updatedWorker) => {
    await handleAddWorkerAccount(updatedWorker);
  };

  const handleDeleteWorkerAccount = async (id, username, teamName) => {
    const cleanUsername = username !== undefined && username !== null ? String(username).trim() : '';
    const cleanTeamName = teamName !== undefined && teamName !== null ? String(teamName).trim() : '';
    const cleanId = id !== undefined && id !== null ? String(id).trim() : '';
    const targetName = cleanTeamName || cleanUsername || cleanId;

    if (!targetName) {
      alert("ไม่พบข้อมูลบัญชีช่างที่จะลบ");
      return;
    }

    if (window.confirm(`คุณต้องการลบบัญชีช่าง "${targetName}" ใช่หรือไม่?`)) {
      try {
        await fetch(WEB_APP_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: "delete_worker",
            data: {
              username: cleanUsername || cleanId,
              teamName: cleanTeamName
            }
          })
        });
        setWorkerAccounts(prev => prev.filter(w => {
          const wUser = String(w.username || '').trim();
          const wTeam = String(w.teamName || '').trim();
          const matchUser = cleanUsername !== '' && wUser === cleanUsername;
          const matchTeam = cleanTeamName !== '' && wTeam === cleanTeamName;
          return !(matchUser || matchTeam);
        }));
        alert("ส่งคำขอลบบัญชีช่างเรียบร้อยแล้ว!");
        setTimeout(() => {
          fetchDataFromSheet();
        }, 600);
      } catch (err) {
        console.error("Error deleting worker:", err);
        alert("เกิดข้อผิดพลาดในการลบ");
      }
    }
  };

  const handleAdminLogin = (adminData) => {
    const resolvedName = extractAdminName(adminData) || findStoredAdminName(adminUsers);

    setUserRole('admin');
    setActiveAdminName(resolvedName);
    localStorage.setItem('pwa_user_role', 'admin');
    if (resolvedName) {
      localStorage.setItem('pwa_admin_name', resolvedName);
    } else {
      localStorage.removeItem('pwa_admin_name');
    }

    // ✅ บันทึกข้อมูลบัญชีแอดมินที่ล็อกอิน (สำหรับตรวจสอบสิทธิ์ใน AdminManagementModal)
    if (adminData && typeof adminData === 'object') {
      setActiveAdminUser(adminData);
      localStorage.setItem('pwa_admin_data', JSON.stringify(adminData));
    } else {
      const matched = adminUsers.find(
        (a) => String(a.name || '').trim() === String(resolvedName).trim() ||
               String(a.username || '').trim() === String(resolvedName).trim()
      ) || { username: resolvedName, name: resolvedName };
      setActiveAdminUser(matched);
      localStorage.setItem('pwa_admin_data', JSON.stringify(matched));
    }

    setCurrentView('dashboard');
  };

  const handleWorkerLogin = (teamName) => {
    setUserRole('worker');
    setActiveWorkerTeam(teamName);
    localStorage.setItem('pwa_user_role', 'worker');
    localStorage.setItem('pwa_worker_team', teamName);
  };

  const handleLogout = () => {
    setUserRole('portal');
    setActiveAdminName('');
    setActiveAdminUser(null);
    setActiveWorkerTeam('');
    localStorage.removeItem('pwa_user_role');
    localStorage.removeItem('pwa_admin_name');
    localStorage.removeItem('pwa_admin_data');
    localStorage.removeItem('pwa_worker_team');
    setCurrentView('dashboard');
    setIsMobileMenuOpen(false);
    setIsDashboardMenuOpen(false);
    setIsReportsMenuOpen(false);
    setIsFlushMenuOpen(false);
    setIsLinksMenuOpen(false);
  };

  const stats = {
    total: jobs.length,
    pending: jobs.filter(j => (j.Status || j.status) === 'PENDING').length,
    inProgress: jobs.filter(j => (j.Status || j.status) === 'DISPATCHED' || (j.Status || j.status) === 'IN_PROGRESS').length,
    completed: jobs.filter(j => (j.Status || j.status) === 'COMPLETED').length,
  };

  const handleCreateJob = async (newJobData) => {
    const jobId = newJobData.receivedNo || `S${Date.now()}`;
    const fullJob = {
      JobID: jobId,
      Timestamp: newJobData.receivedAt || new Date().toISOString().replace('T', ' ').substring(0, 16),
      ReporterName: newJobData.reporterName || '',
      Phone: newJobData.phone || '',
      Location: newJobData.location || '',
      IssueType: newJobData.complaintTopic || newJobData.issueType || '',
      PipeType: newJobData.pipeType || '',
      PipeSize: newJobData.pipeSize || '',
      Description: newJobData.notes || newJobData.description || '',
      Technician: 'ยังไม่ระบุทีมช่าง',
      Status: 'PENDING',
      BeforeImg: newJobData.beforeImg || '',
      InProgImg: newJobData.inProgImg || '',
      AfterImg: newJobData.afterImg || '',
      Notes: newJobData.notes || '',
      ClosedAt: ''
    };

    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "save_job", data: fullJob })
      });
      alert(`บันทึกใบรับแจ้งเรียบร้อยแล้ว! เลขที่รับแจ้ง: ${jobId}`);
      setIsModalOpen(false);
      fetchJobsFromSheet();
    } catch (err) {
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
  };

  const handleStatusChange = async (jobId, newStatus, extraData = {}) => {
    const currentJob = jobs.find(j => j.JobID === jobId || j.id === jobId || j.receivedNo === jobId);
    if (!currentJob) return;

    const assignedTechnician = extraData.technician || (newStatus !== 'PENDING'
      ? (currentJob.Technician && !currentJob.Technician.includes('ยังไม่ระบุ')
          ? currentJob.Technician
          : (workerAccounts[0] ? `${workerAccounts[0].teamName}` : 'ทีมช่าง กปภ.'))
      : currentJob.Technician);

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const updatedData = {
      ...currentJob,
      ...extraData,
      JobID: currentJob.JobID || currentJob.id || jobId,
      Status: newStatus,
      Technician: assignedTechnician,
      ClosedAt: newStatus === 'COMPLETED' ? (extraData.completedAt || nowStr) : (currentJob.ClosedAt || '')
    };

    try {
      await fetch(WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "update_job", data: updatedData })
      });
      fetchJobsFromSheet();
    } catch (err) {
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    }
  };

  if (userRole === 'portal') {
    return (
      <RolePortal
        onSelectRole={(role) => setUserRole(role)}
        adminUsers={adminUsers}
        workerAccounts={workerAccounts}
        onAdminLogin={handleAdminLogin}
        onWorkerLogin={handleWorkerLogin}
        jobs={jobs}
      />
    );
  }

  if (userRole === 'public') {
    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans">
        <div className="bg-slate-900 border-b border-slate-800 p-4 flex justify-between items-center max-w-7xl mx-auto">
          <span className="font-bold text-sm tracking-wide text-cyan-400">PWA EXPRESS TRACKING</span>
          <button onClick={handleLogout} className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1">
            <LogOut className="w-3.5 h-3.5" /> กลับหน้าหลัก
          </button>
        </div>
        <main className="max-w-4xl mx-auto p-4 sm:p-8 pt-10">
          <TrackingSearch jobs={jobs} />
        </main>
      </div>
    );
  }

  if (userRole === 'worker') {
    return (
      <div className="min-h-screen bg-slate-100 font-sans">
        <FieldWorkerPortal
          jobs={jobs}
          onUpdateJobStatus={handleStatusChange}
          teams={workerAccounts.map(w => w.teamName)}
          onLogout={handleLogout}
        />
      </div>
    );
  }

  // ✅ รายการเมนูศูนย์ควบคุม (รวมจำลองหน้าช่างเป็นเมนูย่อย)
  const dashboardMenuItems = [
    { id: 'dashboard', label: 'หน้าหลักศูนย์ควบคุม', icon: LayoutDashboard, desc: 'ติดตามสถานะและจัดการงานซ่อมท่อ' },
    { id: 'field', label: 'จำลองหน้าช่าง', icon: Smartphone, desc: 'ดูมุมมองและทดสอบการใช้งานของทีมช่าง' }
  ];

  // ✅ รายการเมนูจัดการระบายตะกอน
  const flushMenuItems = [
    { id: 'flush_entry', label: 'ลงข้อมูลระบายตะกอน', icon: PlusCircle, desc: 'บันทึกข้อมูลและรูปภาพการระบายตะกอน' },
    { id: 'report_hydrant_flush', label: 'รายงานการระบายตะกอน', icon: Droplets, desc: 'สรุปและตรวจสอบปริมาณน้ำระบายตะกอน' }
  ];

  // ✅ รายการเมนูรายงาน
  const reportMenuItems = [
    { id: 'reports', label: '1. รายงานภาพรวมซ่อมท่อ', icon: BarChart3, desc: 'สรุปสถิติและภาพรวมงานซ่อม' },
    { id: 'report_repair_cost', label: '2. รายงานการเบิกซ่อมท่อ', icon: FileText, desc: 'ตรวจสอบค่าใช้จ่ายและงบประมาณ' },
    { id: 'report_dma_repair', label: '3. รายงานจุดซ่อมท่อในแต่ละ DMA', icon: MapPin, desc: 'วิเคราะห์จุดแตกรั่วแยกตามพื้นที่' }
  ];

  // ✅ รายการเมนูลิงค์ระบบอื่นๆ (เปิดในแท็บใหม่)
  const externalLinkItems = [
    {
      id: 'smart_pump',
      label: 'ระบบควบคุมบูตเตอร์ปั้ม',
      url: 'https://smart-pump-control.vercel.app/',
      icon: ExternalLink,
      desc: 'เปิดระบบควบคุมบูตเตอร์ปั้ม (แท็บใหม่)'
    },
    {
      id: 'dmama3',
      label: 'DMAMA3',
      url: 'https://dmama.pwa.co.th/login',
      icon: ExternalLink,
      desc: 'เข้าสู่ระบบ DMAMA3 ของ กปภ. (แท็บใหม่)'
    }
  ];

  const isDashboardActive = dashboardMenuItems.some(item => item.id === currentView);
  const isFlushActive = flushMenuItems.some(item => item.id === currentView);
  const isReportActive = reportMenuItems.some(item => item.id === currentView);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      {/* ✨ Modern Responsive Navigation Bar (รองรับ มือถือ / iPad / คอมพิวเตอร์) */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800/80 shadow-lg shadow-slate-900/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
          <div className="flex items-center justify-between h-16 gap-3">
            
            {/* ฝั่งซ้าย: แบรนด์ + สถานะ Admin */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-full tracking-wider shrink-0">
                    ADMIN
                  </span>
                  <span className="text-xs text-slate-400 hidden sm:inline truncate">
                    ผู้ดูแลระบบ
                  </span>
                </div>
                <p className="text-sm font-semibold text-white truncate">
                  {activeAdminName ? activeAdminName : 'ยินดีต้อนรับ'}
                </p>
              </div>
            </div>

            {/* ตรงกลาง: เมนูหลักสำหรับจอใหญ่ (Desktop / Laptop: lg ขึ้นไป) */}
            <nav className="hidden lg:flex items-center gap-1.5 bg-slate-800/70 p-1.5 rounded-2xl border border-slate-700/60">
              {/* 🆕 Dropdown ศูนย์ควบคุม (รวมจำลองหน้าช่างเป็นเมนูย่อย) */}
              <div className="relative" ref={dashboardDropdownRef}>
                <button
                  onClick={() => {
                    setIsDashboardMenuOpen(!isDashboardMenuOpen);
                    setIsFlushMenuOpen(false);
                    setIsReportsMenuOpen(false);
                    setIsLinksMenuOpen(false);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer ${
                    isDashboardActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>ศูนย์ควบคุม</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isDashboardMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isDashboardMenuOpen && (
                  <div className="absolute left-0 mt-2.5 w-72 bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
                    {dashboardMenuItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => navigateTo(item.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isActive
                              ? item.id === 'field'
                                ? 'bg-orange-600 text-white shadow-sm'
                                : 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : item.id === 'field'
                                ? 'bg-slate-800 text-orange-400'
                                : 'bg-slate-800 text-blue-400'
                          }`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold leading-snug">{item.label}</div>
                            <div className={`text-[11px] mt-0.5 ${
                              isActive
                                ? item.id === 'field'
                                  ? 'text-orange-100'
                                  : 'text-blue-100'
                                : 'text-slate-400'
                            }`}>{item.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                onClick={() => navigateTo('repair_cost')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer ${
                  currentView === 'repair_cost'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
                }`}
                title="เปิดฟอร์มจ้างซ่อมแบบเต็มหน้าจอ"
              >
                <Calculator className="w-4 h-4" />
                <span>ประมาณการซ่อมท่อ</span>
              </button>

              {/* 🆕 Dropdown จัดการระบายตะกอน */}
              <div className="relative" ref={flushDropdownRef}>
                <button
                  onClick={() => {
                    setIsFlushMenuOpen(!isFlushMenuOpen);
                    setIsDashboardMenuOpen(false);
                    setIsReportsMenuOpen(false);
                    setIsLinksMenuOpen(false);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer ${
                    isFlushActive
                      ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                  <span>จัดการระบายตะกอน</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isFlushMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isFlushMenuOpen && (
                  <div className="absolute left-0 mt-2.5 w-72 bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
                    {flushMenuItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => navigateTo(item.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isActive
                              ? 'bg-cyan-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-cyan-400'}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold leading-snug">{item.label}</div>
                            <div className={`text-[11px] mt-0.5 ${isActive ? 'text-cyan-100' : 'text-slate-400'}`}>{item.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Dropdown รายงาน */}
              <div className="relative" ref={reportsDropdownRef}>
                <button
                  onClick={() => {
                    setIsReportsMenuOpen(!isReportsMenuOpen);
                    setIsDashboardMenuOpen(false);
                    setIsFlushMenuOpen(false);
                    setIsLinksMenuOpen(false);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer ${
                    isReportActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>รายงาน</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isReportsMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isReportsMenuOpen && (
                  <div className="absolute left-0 mt-2.5 w-72 bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
                    {reportMenuItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => navigateTo(item.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isActive
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-sky-400'}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold leading-snug">{item.label}</div>
                            <div className={`text-[11px] mt-0.5 ${isActive ? 'text-sky-100' : 'text-slate-400'}`}>{item.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 🆕 Dropdown ลิงค์ระบบอื่นๆ */}
              <div className="relative" ref={linksDropdownRef}>
                <button
                  onClick={() => {
                    setIsLinksMenuOpen(!isLinksMenuOpen);
                    setIsDashboardMenuOpen(false);
                    setIsFlushMenuOpen(false);
                    setIsReportsMenuOpen(false);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer text-slate-300 hover:text-white hover:bg-slate-700/70"
                >
                  <Link2 className="w-4 h-4" />
                  <span>ลิงค์ระบบอื่นๆ</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isLinksMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isLinksMenuOpen && (
                  <div className="absolute left-0 mt-2.5 w-72 bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
                    {externalLinkItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setIsLinksMenuOpen(false)}
                          className="w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer text-slate-300 hover:bg-slate-800 hover:text-white"
                        >
                          <div className="p-1.5 rounded-lg shrink-0 mt-0.5 bg-slate-800 text-violet-400">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold leading-snug">{item.label}</div>
                            <div className="text-[11px] mt-0.5 text-slate-400">{item.desc}</div>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </nav>

            {/* ฝั่งขวา: ปุ่มจัดการ (รีเฟรช / ตั้งค่า / ออกจากระบบ / Hamburger) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={fetchJobsFromSheet}
                title="รีเฟรชข้อมูล"
                className="flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-200 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingJobs ? 'animate-spin text-blue-400' : ''}`} />
                <span className="hidden xl:inline">รีเฟรช</span>
              </button>

              <button
                onClick={() => setIsAdminManageOpen(true)}
                className="hidden sm:flex items-center gap-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-300 hover:text-indigo-200 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span className="hidden md:inline">ตั้งค่าแอดมิน/ช่าง</span>
              </button>

              <button
                onClick={handleLogout}
                title="ออกจากระบบ"
                className="hidden sm:flex items-center justify-center bg-rose-500/15 hover:bg-rose-600 border border-rose-500/30 hover:border-rose-600 text-rose-300 hover:text-white p-2 rounded-xl transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>

              {/* ปุ่มเมนู Hamburger สำหรับ มือถือ & iPad (< lg) */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label="เปิดเมนู"
                className="lg:hidden flex items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white p-2 rounded-xl transition cursor-pointer"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* 📱 เมนูเลื่อนลงสำหรับ มือถือ & iPad (Tablet/Mobile Drawer) */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-800 bg-slate-900/98 backdrop-blur-xl px-4 py-4 space-y-3 shadow-2xl max-h-[calc(100vh-4rem)] overflow-y-auto">
            {/* 🆕 กลุ่มเมนูศูนย์ควบคุม (รวมจำลองหน้าช่างเป็นเมนูย่อย) */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl overflow-hidden">
              <button
                onClick={() => setIsMobileDashboardOpen(!isMobileDashboardOpen)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-blue-300 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <LayoutDashboard className="w-5 h-5" />
                  <span>ศูนย์ควบคุม</span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform ${isMobileDashboardOpen ? 'rotate-180' : ''}`} />
              </button>

              {isMobileDashboardOpen && (
                <div className="px-2 pb-2 space-y-1">
                  {dashboardMenuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentView === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs transition cursor-pointer ${
                          isActive
                            ? item.id === 'field'
                              ? 'bg-orange-600 text-white font-semibold shadow-sm'
                              : 'bg-blue-600 text-white font-semibold shadow-sm'
                            : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* เมนูหลัก: ประมาณการซ่อมท่อ */}
            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => navigateTo('repair_cost')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${
                  currentView === 'repair_cost'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 font-semibold'
                    : 'bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Calculator className="w-5 h-5 shrink-0" />
                <span>ประมาณการซ่อมท่อ</span>
              </button>
            </div>

            {/* 🆕 กลุ่มเมนูจัดการระบายตะกอน */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl overflow-hidden">
              <button
                onClick={() => setIsMobileFlushOpen(!isMobileFlushOpen)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-cyan-300 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Droplets className="w-5 h-5" />
                  <span>จัดการระบายตะกอน</span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform ${isMobileFlushOpen ? 'rotate-180' : ''}`} />
              </button>

              {isMobileFlushOpen && (
                <div className="px-2 pb-2 space-y-1">
                  {flushMenuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentView === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs transition cursor-pointer ${
                          isActive
                            ? 'bg-cyan-600 text-white font-semibold shadow-sm'
                            : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* กลุ่มเมนูรายงาน */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl overflow-hidden">
              <button
                onClick={() => setIsMobileReportsOpen(!isMobileReportsOpen)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-sky-300 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="w-5 h-5" />
                  <span>รายงานทั้งหมด</span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform ${isMobileReportsOpen ? 'rotate-180' : ''}`} />
              </button>

              {isMobileReportsOpen && (
                <div className="px-2 pb-2 space-y-1">
                  {reportMenuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentView === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs transition cursor-pointer ${
                          isActive
                            ? 'bg-sky-600 text-white font-semibold shadow-sm'
                            : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 🆕 กลุ่มเมนูลิงค์ระบบอื่นๆ */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl overflow-hidden">
              <button
                onClick={() => setIsMobileLinksOpen(!isMobileLinksOpen)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-violet-300 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Link2 className="w-5 h-5" />
                  <span>ลิงค์ระบบอื่นๆ</span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform ${isMobileLinksOpen ? 'rotate-180' : ''}`} />
              </button>

              {isMobileLinksOpen && (
                <div className="px-2 pb-2 space-y-1">
                  {externalLinkItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <a
                        key={item.id}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs transition cursor-pointer text-slate-300 hover:bg-slate-700/70 hover:text-white"
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ปุ่มตั้งค่าและออกจากระบบ (แสดงใน Drawer สำหรับมือถือ/iPad) */}
            <div className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => { setIsAdminManageOpen(true); setIsMobileMenuOpen(false); }}
                className="flex items-center justify-center gap-2 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>ตั้งค่าแอดมิน/ช่าง</span>
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center justify-center gap-2 bg-rose-600/20 hover:bg-rose-600 border border-rose-500/30 text-rose-300 hover:text-white px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ส่วนแสดงผลเนื้อหาหลัก */}
      {currentView === 'dashboard' && (
        <>
          <Navbar onOpenModal={() => setIsModalOpen(true)} />
          <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
            <StatsOverview stats={stats} />
            <TrackingSearch jobs={jobs} />
            <JobList
              jobs={jobs}
              onStatusChange={handleStatusChange}
              workerAccounts={workerAccounts}
            />
          </main>
        </>
      )}

      {currentView === 'repair_cost' && (
        <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
            <div>
              <h1 className="font-bold text-lg text-slate-800">ระบบฟอร์มควบคุมและประมาณการค่าซ่อมท่อ</h1>
              <p className="text-xs text-slate-500">การประปาส่วนภูมิภาคสาขานครพนม (แสดงผลแบบเต็มหน้าจอ)</p>
            </div>
            <button
              onClick={() => navigateTo('dashboard')}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer self-start sm:self-auto"
            >
              ← กลับหน้าศูนย์ควบคุม
            </button>
          </div>

          <RepairCostForm
            jobs={jobs}
            onSubmitCost={async (costPayload) => {
              alert(`บันทึกข้อมูลจ้างเหมาซ่อมท่อสำเร็จ!\nยอดรวมสุทธิ: ฿${costPayload.grandTotal.toLocaleString()} บาท`);
              navigateTo('dashboard');
            }}
          />
        </main>
      )}

      {/* ✅ หน้าลงข้อมูลระบายตะกอน (เชื่อมต่อ HydrantFlushForm.jsx) */}
      {currentView === 'flush_entry' && (
        <HydrantFlushForm onClose={() => navigateTo('dashboard')} />
      )}

      {currentView === 'reports' && (
        <ReportsView
          jobs={jobs}
          teams={workerAccounts}
          workerAccounts={workerAccounts}
        />
      )}
      {currentView === 'report_repair_cost' && <RepairCostReportView jobs={jobs} />}
      {currentView === 'report_dma_repair' && <DMARepairReportView jobs={jobs} />}
      {currentView === 'report_hydrant_flush' && (
        <HydrantFlushReport onClose={() => navigateTo('dashboard')} />
      )}

      {currentView === 'field' && (
        <FieldWorkerPortal
          jobs={jobs}
          onUpdateJobStatus={handleStatusChange}
          teams={workerAccounts.map(w => w.teamName)}
          onLogout={handleLogout}
        />
      )}

      <CreateJobModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateJob}
      />

      <AdminManagementModal
        isOpen={isAdminManageOpen}
        onClose={() => setIsAdminManageOpen(false)}
        adminUsers={adminUsers}
        onAddAdmin={handleAddAdmin}
        onEditAdmin={handleEditAdmin}
        onDeleteAdmin={handleDeleteAdmin}
        workerAccounts={workerAccounts}
        onAddWorkerAccount={handleAddWorkerAccount}
        onEditWorkerAccount={handleEditWorkerAccount}
        onDeleteWorkerAccount={handleDeleteWorkerAccount}
        webAppUrl={WEB_APP_URL}
        currentUser={activeAdminUser}
      />
    </div>
  );
}
