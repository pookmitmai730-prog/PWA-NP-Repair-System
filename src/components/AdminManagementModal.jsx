import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Smartphone, 
  Trash2, 
  Edit2, 
  X, 
  KeyRound, 
  UserCheck, 
  Phone,
  Briefcase,
  FileText,
  UserPlus,
  Loader2,
  Search
} from 'lucide-react';

export default function AdminManagementModal({ 
  isOpen, 
  onClose, 
  adminUsers, 
  onAddAdmin, 
  onEditAdmin, 
  onDeleteAdmin,
  workerAccounts,
  onAddWorkerAccount,
  onEditWorkerAccount,
  onDeleteWorkerAccount,
  webAppUrl,
  currentUser // ✅ เพิ่ม prop รับข้อมูลผู้ใช้งานที่ล็อกอินอยู่
}) {
  const [activeTab, setActiveTab] = useState('admins');

  // ✅ ตรวจสอบสิทธิ์ Super Admin (user: mai และ password: 12348)
  const loggedInUsername = currentUser?.username !== undefined && currentUser?.username !== null 
    ? String(currentUser.username).trim() 
    : '';
  const loggedInPassword = currentUser?.password !== undefined && currentUser?.password !== null 
    ? String(currentUser.password).replace(/^'/, '').trim() 
    : '';
  const isSuperAdmin = loggedInUsername === 'mai' && loggedInPassword === '12348';

  // Search States
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [workerSearchQuery, setWorkerSearchQuery] = useState('');
  const [signerSearchQuery, setSignerSearchQuery] = useState('');

  // Form State: Admin
  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminNameInput, setAdminNameInput] = useState('');
  const [adminPositionInput, setAdminPositionInput] = useState('');
  const [adminPhoneInput, setAdminPhoneInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [editingAdminUsername, setEditingAdminUsername] = useState(null);

  // Form State: Worker
  const [workerTeamNameInput, setWorkerTeamNameInput] = useState('');
  const [workerPositionInput, setWorkerPositionInput] = useState('');
  const [workerPhoneInput, setWorkerPhoneInput] = useState('');
  const [workerUsernameInput, setWorkerUsernameInput] = useState('');
  const [workerPasswordInput, setWorkerPasswordInput] = useState('');
  const [editingWorkerUsername, setEditingWorkerUsername] = useState(null);

  // Form State: Document Signers
  const [signersData, setSignersData] = useState({
    committeeCheck: [],
    committeeReceive: [],
    managers: []
  });
  const [isLoadingSigners, setIsLoadingSigners] = useState(false);
  const [signerCategory, setSignerCategory] = useState('committeeCheck'); 
  const [signerNameInput, setSignerNameInput] = useState('');
  const [signerPositionInput, setSignerPositionInput] = useState('');
  const [editingSignerId, setEditingSignerId] = useState(null);

  // 📥 ดึงข้อมูลผู้ลงนามจาก Google Sheets
  useEffect(() => {
    if (isOpen && activeTab === 'documents' && webAppUrl) {
      const fetchSigners = async () => {
        setIsLoadingSigners(true);
        try {
          const res = await fetch(`${webAppUrl}?action=document_signers`);
          const data = await res.json();
          if (data && !data.status) {
            setSignersData(data);
          }
        } catch (err) {
          console.error("Error fetching document signers:", err);
        } finally {
          setIsLoadingSigners(false);
        }
      };
      fetchSigners();
    }
  }, [isOpen, activeTab, webAppUrl]);

  if (!isOpen) return null;

  // --- Handlers Admin ---
  const handleSaveAdmin = (e) => {
    e.preventDefault();
    if (!adminUsernameInput.trim() || !adminNameInput.trim() || !adminPasswordInput.trim()) return;

    // ✅ ป้องกันไม่ให้แอดมินทั่วไปเพิ่มหรือแก้ไขข้อมูลคนอื่น
    if (!isSuperAdmin) {
      if (!editingAdminUsername || String(editingAdminUsername).trim() !== loggedInUsername) {
        return;
      }
    }

    const trimmedPhone = adminPhoneInput.trim();
    const trimmedPassword = adminPasswordInput.trim();

    const payload = {
      username: adminUsernameInput.trim(),
      name: adminNameInput.trim(),
      position: adminPositionInput.trim() || 'แอดมิน',
      phone: trimmedPhone ? (trimmedPhone.startsWith("'") ? trimmedPhone : `'${trimmedPhone}`) : '-',
      password: trimmedPassword ? (trimmedPassword.startsWith("'") ? trimmedPassword : `'${trimmedPassword}`) : '',
      role: 'admin'
    };

    if (editingAdminUsername) {
      onEditAdmin(editingAdminUsername, payload);
    } else {
      onAddAdmin(payload);
    }
    resetAdminForm();
  };

  const handleEditAdminClick = (admin) => {
    // ✅ ป้องกันไม่ให้แอดมินทั่วไปกดแก้ไขข้อมูลคนอื่น
    const targetUsername = admin?.username !== undefined && admin?.username !== null ? String(admin.username).trim() : '';
    if (!isSuperAdmin && targetUsername !== loggedInUsername) return;

    setEditingAdminUsername(String(admin.username));
    setAdminUsernameInput(admin.username !== undefined && admin.username !== null ? String(admin.username) : '');
    setAdminNameInput(admin.name || '');
    setAdminPositionInput(admin.position && admin.position !== '-' ? String(admin.position) : '');
    setAdminPhoneInput(admin.phone && admin.phone !== '-' ? String(admin.phone).replace(/^'/, '') : '');
    setAdminPasswordInput(admin.password !== undefined && admin.password !== null ? String(admin.password).replace(/^'/, '') : '');
  };

  const resetAdminForm = () => {
    setEditingAdminUsername(null);
    setAdminUsernameInput('');
    setAdminNameInput('');
    setAdminPositionInput('');
    setAdminPhoneInput('');
    setAdminPasswordInput('');
  };

  const handleDeleteAdminClick = (admin) => {
    if (!isSuperAdmin) return; // ✅ เฉพาะ Super Admin เท่านั้นที่ลบได้
    const targetUsername = admin?.username !== undefined && admin?.username !== null ? String(admin.username).trim() : '';
    const targetName = admin?.name ? String(admin.name).trim() : targetUsername;
    if (!onDeleteAdmin || !targetUsername) return;
    onDeleteAdmin(targetUsername, targetName);
  };

  // --- Handlers Worker ---
  const handleSaveWorker = (e) => {
    e.preventDefault();
    if (!workerUsernameInput.trim() || !workerPasswordInput.trim()) return;

    const trimmedPhone = workerPhoneInput.trim();
    const trimmedPassword = workerPasswordInput.trim();

    const payload = {
      teamName: workerTeamNameInput.trim() || workerUsernameInput.trim(),
      position: workerPositionInput.trim() || 'ช่างภาคสนาม',
      phone: trimmedPhone ? (trimmedPhone.startsWith("'") ? trimmedPhone : `'${trimmedPhone}`) : '-',
      username: workerUsernameInput.trim(),
      password: trimmedPassword ? (trimmedPassword.startsWith("'") ? trimmedPassword : `'${trimmedPassword}`) : '',
      role: 'tech'
    };

    if (editingWorkerUsername) {
      onEditWorkerAccount(editingWorkerUsername, payload);
    } else {
      onAddWorkerAccount(payload);
    }
    resetWorkerForm();
  };

  const handleEditWorkerClick = (worker) => {
    setEditingWorkerUsername(String(worker.username || worker.teamName || ''));
    setWorkerTeamNameInput(worker.teamName ? String(worker.teamName) : '');
    setWorkerPositionInput(worker.position && worker.position !== '-' ? String(worker.position) : '');
    setWorkerPhoneInput(worker.phone && worker.phone !== '-' ? String(worker.phone).replace(/^'/, '') : '');
    setWorkerUsernameInput(worker.username ? String(worker.username) : '');
    setWorkerPasswordInput(worker.password !== undefined && worker.password !== null ? String(worker.password).replace(/^'/, '') : '');
  };

  const resetWorkerForm = () => {
    setEditingWorkerUsername(null);
    setWorkerTeamNameInput('');
    setWorkerPositionInput('');
    setWorkerPhoneInput('');
    setWorkerUsernameInput('');
    setWorkerPasswordInput('');
  };

  const handleDeleteWorkerClick = (worker) => {
    const cleanUsername = worker?.username !== undefined && worker?.username !== null ? String(worker.username).trim() : '';
    const cleanTeamName = worker?.teamName !== undefined && worker?.teamName !== null ? String(worker.teamName).trim() : '';
    const cleanId = worker?.id !== undefined && worker?.id !== null ? String(worker.id).trim() : cleanUsername;
    if (!onDeleteWorkerAccount) return;
    onDeleteWorkerAccount(cleanId, cleanUsername, cleanTeamName);
  };

  // --- Handlers Document Signers ---
  const handleSaveSignerToSheet = async (newSignersData) => {
    if (!webAppUrl) return;
    try {
      const response = await fetch(webAppUrl, {
        method: 'POST',
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          action: 'save_document_signers',
          signers: newSignersData
        })
      });
      const result = await response.json();
      if (result.status !== 'success') {
        alert("เกิดข้อผิดพลาดในการบันทึก: " + (result.message || 'ไม่ทราบสาเหตุ'));
      }
    } catch (err) {
      console.error("Error saving signers to sheet:", err);
      alert("เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกข้อมูลผู้ลงนาม");
    }
  };

  const handleSaveSigner = (e) => {
    e.preventDefault();
    if (!signerNameInput.trim()) return;

    const updatedData = { ...signersData };

    if (editingSignerId) {
      updatedData[signerCategory] = (updatedData[signerCategory] || []).map(item => 
        String(item.id) === String(editingSignerId)
          ? { ...item, name: signerNameInput.trim(), position: signerPositionInput.trim() }
          : item
      );
    } else {
      const newItem = {
        id: String(Date.now()),
        name: signerNameInput.trim(),
        position: signerPositionInput.trim() || (signerCategory === 'managers' ? 'ผู้จัดการ' : 'กรรมการฯ')
      };
      updatedData[signerCategory] = [...(updatedData[signerCategory] || []), newItem];
    }

    setSignersData(updatedData);
    handleSaveSignerToSheet(updatedData);
    resetSignerForm();
  };

  const handleEditSignerClick = (category, item) => {
    setSignerCategory(category);
    setEditingSignerId(item.id);
    setSignerNameInput(item.name || '');
    setSignerPositionInput(item.position || '');
  };

  const handleDeleteSigner = (category, id) => {
    if (!window.confirm("คุณต้องการลบรายชื่อผู้ลงนามนี้ใช่หรือไม่?")) return;
    const updatedData = { ...signersData };
    updatedData[category] = (updatedData[category] || []).filter(item => String(item.id) !== String(id));
    setSignersData(updatedData);
    handleSaveSignerToSheet(updatedData);
  };

  const resetSignerForm = () => {
    setEditingSignerId(null);
    setSignerNameInput('');
    setSignerPositionInput('');
  };

  // Filtered Lists for Search
  // ✅ กรองรายชื่อแอดมินตามสิทธิ์: ถ้าไม่ใช่ mai / 12348 จะเห็นเฉพาะข้อมูลตัวเอง
  const visibleAdminUsers = isSuperAdmin
    ? adminUsers
    : adminUsers.filter(a => String(a.username || '').trim() === loggedInUsername);

  const filteredAdmins = visibleAdminUsers.filter(a => {
    const q = adminSearchQuery.toLowerCase();
    return (
      (a.name && String(a.name).toLowerCase().includes(q)) ||
      (a.username !== undefined && a.username !== null && String(a.username).toLowerCase().includes(q)) ||
      (a.position && String(a.position).toLowerCase().includes(q)) ||
      (a.phone && String(a.phone).toLowerCase().includes(q))
    );
  });

  const filteredWorkers = workerAccounts.filter(w => {
    const q = workerSearchQuery.toLowerCase();
    return (
      (w.teamName && String(w.teamName).toLowerCase().includes(q)) ||
      (w.username !== undefined && w.username !== null && String(w.username).toLowerCase().includes(q)) ||
      (w.position && String(w.position).toLowerCase().includes(q)) ||
      (w.phone && String(w.phone).toLowerCase().includes(q))
    );
  });

  const filterSignerList = (list) => {
    if (!signerSearchQuery.trim()) return list || [];
    const q = signerSearchQuery.toLowerCase();
    return (list || []).filter(item => 
      (item.name && String(item.name).toLowerCase().includes(q)) ||
      (item.position && String(item.position).toLowerCase().includes(q))
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 font-sans">
      <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-500/20 border border-indigo-500/30 rounded-xl text-indigo-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">จัดการระบบและตั้งค่าเอกสาร (Admin Dashboard)</h3>
              <p className="text-xs text-slate-400">จัดการสิทธิ์ผู้ใช้งานและรายชื่อผู้ลงนามในแบบฟอร์มซ่อมท่อ</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition cursor-pointer">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 bg-slate-50 p-2 gap-2 text-xs font-bold shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab('admins')}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'admins' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>จัดการแอดมิน</span>
          </button>

          <button
            onClick={() => setActiveTab('workers')}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'workers' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>จัดการทีมช่าง</span>
          </button>

          <button
            onClick={() => setActiveTab('documents')}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'documents' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>ตั้งค่าผู้ลงนามเอกสาร</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          
          {/* TAB 1: Admins */}
          {activeTab === 'admins' && (
            <div className="space-y-5">
              {/* ✅ แสดงฟอร์มเพิ่ม/แก้ไขเฉพาะ Super Admin หรือตอนที่แอดมินทั่วไปกดแก้ไขข้อมูลตัวเอง */}
              {(isSuperAdmin || editingAdminUsername) && (
                <form onSubmit={handleSaveAdmin} className="bg-indigo-50/60 border border-indigo-100 p-4 rounded-2xl space-y-3">
                  <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-indigo-600" />
                    {editingAdminUsername ? 'แก้ไขบัญชีแอดมิน' : 'เพิ่มบัญชีผู้ดูแลระบบ (Admin) ใหม่'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Username *</label>
                      <input
                        type="text"
                        disabled={!!editingAdminUsername}
                        value={adminUsernameInput}
                        onChange={(e) => setAdminUsernameInput(e.target.value)}
                        placeholder="เช่น admin1"
                        required
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 font-medium disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">ชื่อ-สกุล *</label>
                      <input
                        type="text"
                        value={adminNameInput}
                        onChange={(e) => setAdminNameInput(e.target.value)}
                        placeholder="เช่น สมชาย ใจดี"
                        required
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">ตำแหน่ง</label>
                      <input
                        type="text"
                        value={adminPositionInput}
                        onChange={(e) => setAdminPositionInput(e.target.value)}
                        placeholder="เช่น หัวหน้างาน"
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">เบอร์โทร</label>
                      <input
                        type="text"
                        value={adminPhoneInput}
                        onChange={(e) => setAdminPhoneInput(e.target.value)}
                        placeholder="เช่น 0812345678"
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Password *</label>
                      <input
                        type="text"
                        value={adminPasswordInput}
                        onChange={(e) => setAdminPasswordInput(e.target.value)}
                        placeholder="เช่น 1234"
                        required
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    {editingAdminUsername && (
                      <button
                        type="button"
                        onClick={resetAdminForm}
                        className="bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    )}
                    <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-1.5 rounded-xl shadow-xs cursor-pointer">
                      {editingAdminUsername ? 'บันทึกแก้ไข' : '+ เพิ่มแอดมิน'}
                    </button>
                  </div>
                </form>
              )}

              {/* Search Bar for Admins (แสดงเฉพาะ Super Admin) */}
              {isSuperAdmin && (
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={adminSearchQuery}
                    onChange={(e) => setAdminSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อ, Username, ตำแหน่ง หรือเบอร์โทรแอดมิน..."
                    className="w-full bg-transparent text-xs outline-none text-slate-700"
                  />
                  {adminSearchQuery && (
                    <button onClick={() => setAdminSearchQuery('')} className="text-slate-400 hover:text-slate-600 text-xs">ล้าง</button>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {isSuperAdmin
                    ? `รายชื่อแอดมินใน Google Sheets (${filteredAdmins.length} / ${adminUsers.length})`
                    : `ข้อมูลบัญชีของคุณ`}
                </p>
                {filteredAdmins.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">ไม่พบข้อมูลแอดมินที่ค้นหา</p>
                ) : (
                  filteredAdmins.map((a, idx) => (
                    <div key={`${String(a.username)}-${idx}`} className="flex justify-between items-center bg-white border border-slate-200 px-4 py-3 rounded-2xl text-xs shadow-xs">
                      <div>
                        <p className="font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                          <span>{a.name}</span>
                          <span className="text-[11px] font-normal text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                            {a.position || 'แอดมิน'}
                          </span>
                          {a.phone && String(a.phone) !== '-' && (
                            <span className="text-[11px] font-normal text-slate-500 flex items-center gap-1">
                              <Phone className="w-3 h-3 text-indigo-600" /> {String(a.phone).replace(/^'/, '')}
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500 font-mono text-[11px] mt-0.5">
                          Username: <span className="text-indigo-600 font-bold">{String(a.username)}</span> | Password: <span className="text-slate-700 font-bold">{a.password !== undefined && a.password !== null ? String(a.password).replace(/^'/, '') : ''}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleEditAdminClick(a)} className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer" title="แก้ไข">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isSuperAdmin && (
                          <button onClick={() => handleDeleteAdminClick(a)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="ลบ">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Workers */}
          {activeTab === 'workers' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveWorker} className="bg-emerald-50/60 border border-emerald-100 p-4 rounded-2xl space-y-3">
                <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  {editingWorkerUsername ? 'แก้ไขบัญชีช่างภาคสนาม' : 'เพิ่มทีมช่าง และกำหนดรหัสผ่าน'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">ชื่อทีมช่าง *</label>
                    <input
                      type="text"
                      value={workerTeamNameInput}
                      onChange={(e) => setWorkerTeamNameInput(e.target.value)}
                      placeholder="เช่น ทีมช่างซ่อม 1"
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">ตำแหน่ง</label>
                    <input
                      type="text"
                      value={workerPositionInput}
                      onChange={(e) => setWorkerPositionInput(e.target.value)}
                      placeholder="เช่น ช่างตระเวนสาย"
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">เบอร์โทร</label>
                    <input
                      type="text"
                      value={workerPhoneInput}
                      onChange={(e) => setWorkerPhoneInput(e.target.value)}
                      placeholder="เช่น 0812345678"
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Username *</label>
                    <input
                      type="text"
                      disabled={!!editingWorkerUsername}
                      value={workerUsernameInput}
                      onChange={(e) => setWorkerUsernameInput(e.target.value)}
                      placeholder="เช่น team1"
                      required
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 font-medium disabled:bg-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Password *</label>
                    <input
                      type="text"
                      value={workerPasswordInput}
                      onChange={(e) => setWorkerPasswordInput(e.target.value)}
                      placeholder="เช่น 123"
                      required
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  {editingWorkerUsername && (
                    <button
                      type="button"
                      onClick={resetWorkerForm}
                      className="bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  )}
                  <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-1.5 rounded-xl shadow-xs cursor-pointer">
                    {editingWorkerUsername ? 'บันทึกแก้ไข' : '+ เพิ่มทีมช่าง'}
                  </button>
                </div>
              </form>

              {/* Search Bar for Workers */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={workerSearchQuery}
                  onChange={(e) => setWorkerSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อทีม, Username, ตำแหน่ง หรือเบอร์โทรช่าง..."
                  className="w-full bg-transparent text-xs outline-none text-slate-700"
                />
                {workerSearchQuery && (
                  <button onClick={() => setWorkerSearchQuery('')} className="text-slate-400 hover:text-slate-600 text-xs">ล้าง</button>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  บัญชีทีมช่างใน Google Sheets ({filteredWorkers.length} / {workerAccounts.length})
                </p>
                {filteredWorkers.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">ไม่พบข้อมูลทีมช่างที่ค้นหา</p>
                ) : (
                  filteredWorkers.map((w, idx) => (
                    <div key={`${String(w.username || w.teamName)}-${idx}`} className="flex justify-between items-center bg-white border border-slate-200 px-4 py-3 rounded-2xl text-xs shadow-xs">
                      <div>
                        <p className="font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                          <span>{w.teamName}</span>
                          {w.position && String(w.position) !== '-' && (
                            <span className="text-[11px] font-normal text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                              <Briefcase className="w-3 h-3 inline mr-0.5" /> {w.position}
                            </span>
                          )}
                          {w.phone && String(w.phone) !== '-' && (
                            <span className="text-[11px] font-normal text-slate-500 flex items-center gap-1">
                              <Phone className="w-3 h-3 text-emerald-600" /> {String(w.phone).replace(/^'/, '')}
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500 font-mono text-[11px] mt-0.5">
                          Username: <span className="text-emerald-700 font-bold">{String(w.username || '')}</span> | Password: <span className="text-slate-700 font-bold">{w.password !== undefined && w.password !== null ? String(w.password).replace(/^'/, '') : ''}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleEditWorkerClick(w)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer" title="แก้ไข">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteWorkerClick(w)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="ลบ">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ตั้งค่าผู้ลงนามเอกสาร */}
          {activeTab === 'documents' && (
            <div className="space-y-5">
              {isLoadingSigners ? (
                <div className="flex justify-center items-center py-12 text-slate-400 gap-2 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
                  <span>กำลังโหลดข้อมูลผู้ลงนามจาก Google Sheets...</span>
                </div>
              ) : (
                <>
                  <form onSubmit={handleSaveSigner} className="bg-amber-50/60 border border-amber-100 p-4 rounded-2xl space-y-3">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4 text-amber-600" />
                      {editingSignerId ? 'แก้ไขรายชื่อผู้ลงนาม' : 'เพิ่มรายชื่อคณะกรรมการ / ผู้บริหาร สำหรับลงนามในเอกสาร'}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">หมวดส่วนลงนาม *</label>
                        <select
                          value={signerCategory}
                          onChange={(e) => setSignerCategory(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none shadow-xs"
                        >
                          <option value="committeeCheck">1. คณะกรรมการตรวจสอบท่อ และอุปกรณ์เดิม</option>
                          <option value="committeeReceive">2. คณะกรรมการตรวจรับพัสดุ</option>
                          <option value="managers">3. หัวหน้างานบริการฯ และ ผู้จัดการ</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">ชื่อ - สกุล *</label>
                        <input
                          type="text"
                          value={signerNameInput}
                          onChange={(e) => setSignerNameInput(e.target.value)}
                          placeholder="เช่น นายใหม่ ผูกมิตร"
                          required
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-amber-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">ตำแหน่ง *</label>
                        <input
                          type="text"
                          value={signerPositionInput}
                          onChange={(e) => setSignerPositionInput(e.target.value)}
                          placeholder="เช่น ประธานฯ / กรรมการฯ"
                          required
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      {editingSignerId && (
                        <button
                          type="button"
                          onClick={resetSignerForm}
                          className="bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      )}
                      <button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-1.5 rounded-xl shadow-xs cursor-pointer">
                        {editingSignerId ? 'บันทึกการแก้ไข' : '+ เพิ่มรายชื่อ'}
                      </button>
                    </div>
                  </form>

                  {/* Search Bar for Signers */}
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={signerSearchQuery}
                      onChange={(e) => setSignerSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อ หรือตำแหน่งผู้ลงนาม..."
                      className="w-full bg-transparent text-xs outline-none text-slate-700"
                    />
                    {signerSearchQuery && (
                      <button onClick={() => setSignerSearchQuery('')} className="text-slate-400 hover:text-slate-600 text-xs">ล้าง</button>
                    )}
                  </div>

                  <div className="space-y-4">
                    {/* ส่วนที่ 1: คณะกรรมการตรวจสอบท่อ และอุปกรณ์เดิม */}
                    <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-2.5">
                      <h4 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-1.5">
                        1. คณะกรรมการตรวจสอบท่อ และอุปกรณ์เดิม ({filterSignerList(signersData.committeeCheck).length} คน)
                      </h4>
                      <div className="space-y-1.5">
                        {filterSignerList(signersData.committeeCheck).length === 0 ? (
                          <p className="text-[11px] text-slate-400 italic">ไม่พบข้อมูล</p>
                        ) : (
                          filterSignerList(signersData.committeeCheck).map((item) => (
                            <div key={item.id} className="flex justify-between items-center bg-slate-50 px-3 py-2 rounded-xl text-xs border border-slate-100">
                              <div>
                                <span className="font-bold text-slate-800">{item.name}</span>
                                <span className="ml-2 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-semibold">{item.position}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button onClick={() => handleEditSignerClick('committeeCheck', item)} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer" title="แก้ไข">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleDeleteSigner('committeeCheck', item.id)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="ลบ">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* ส่วนที่ 2: คณะกรรมการตรวจรับพัสดุ */}
                    <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-2.5">
                      <h4 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-1.5">
                        2. คณะกรรมการตรวจรับพัสดุ ({filterSignerList(signersData.committeeReceive).length} คน)
                      </h4>
                      <div className="space-y-1.5">
                        {filterSignerList(signersData.committeeReceive).length === 0 ? (
                          <p className="text-[11px] text-slate-400 italic">ไม่พบข้อมูล</p>
                        ) : (
                          filterSignerList(signersData.committeeReceive).map((item) => (
                            <div key={item.id} className="flex justify-between items-center bg-slate-50 px-3 py-2 rounded-xl text-xs border border-slate-100">
                              <div>
                                <span className="font-bold text-slate-800">{item.name}</span>
                                <span className="ml-2 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-semibold">{item.position}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button onClick={() => handleEditSignerClick('committeeReceive', item)} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer" title="แก้ไข">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleDeleteSigner('committeeReceive', item.id)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="ลบ">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* ส่วนที่ 3: หัวหน้างานบริการฯ และ ผู้จัดการ */}
                    <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-2.5">
                      <h4 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-1.5">
                        3. หัวหน้างานบริการฯ และ ผู้จัดการ ({filterSignerList(signersData.managers).length} คน)
                      </h4>
                      <div className="space-y-1.5">
                        {filterSignerList(signersData.managers).length === 0 ? (
                          <p className="text-[11px] text-slate-400 italic">ไม่พบข้อมูล</p>
                        ) : (
                          filterSignerList(signersData.managers).map((item) => (
                            <div key={item.id} className="flex justify-between items-center bg-slate-50 px-3 py-2 rounded-xl text-xs border border-slate-100">
                              <div>
                                <span className="font-bold text-slate-800">{item.name}</span>
                                <span className="ml-2 text-[11px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-semibold">{item.position}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button onClick={() => handleEditSignerClick('managers', item)} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer" title="แก้ไข">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleDeleteSigner('managers', item.id)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="ลบ">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
