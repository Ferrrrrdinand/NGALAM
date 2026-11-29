import React, { useState, useEffect } from 'react';
import { 
  Server, Cpu, HardDrive, Database, Activity, RefreshCw, 
  ShieldAlert, Trash2, CheckCircle2, Clock, Globe, Terminal, Zap, ShieldCheck
} from 'lucide-react';
import { fetchApi } from '../../utils/api';
import NLoadingSpinner from '../../components/NLoadingSpinner';

export default function ServerMonitorTab({ currentUser, onLogsCleared }: { currentUser?: any; onLogsCleared?: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [clearingLogs, setClearingLogs] = useState(false);
  const [clearSuccess, setClearSuccess] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadStatus = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchApi('/api/admin/system-status');
      if (res.ok && res.data.success) {
        setData(res.data.server);
      } else {
        setErrorMsg(res.data?.message || 'Gagal mengambil metrik server.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Koneksi ke endpoint server bermasalah.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    const interval = setInterval(loadStatus, 15000); // Polling status setiap 15 detik
    return () => clearInterval(interval);
  }, []);

  const handleClearAllLogs = async () => {
    if (!window.confirm('PERINGATAN ROOT: Apakah Anda yakin ingin MENGHAPUS SELURUH LOG audit aktivitas secara permanen? Tindakan ini tidak dapat dibatalkan.')) {
      return;
    }

    setClearingLogs(true);
    setClearSuccess('');
    setErrorMsg('');
    try {
      const res = await fetchApi('/api/admin/activity-logs/clear', {
        method: 'DELETE'
      });
      if (res.ok && res.data.success) {
        setClearSuccess(res.data.message || 'Seluruh log audit berhasil dikosongkan.');
        if (onLogsCleared) onLogsCleared();
        loadStatus();
      } else {
        setErrorMsg(res.data?.message || 'Gagal membersihkan log.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Gagal menghubungi server.');
    } finally {
      setClearingLogs(false);
    }
  };

  const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${d > 0 ? `${d}h ` : ''}${h}j ${m}m ${s}d`;
  };

  if (loading && !data) {
    return (
      <div className="py-24 text-center">
        <NLoadingSpinner size="lg" text="Membaca Telemetri Server & Database..." />
      </div>
    );
  }

  const db = data?.database || {};
  const ram = data?.ram || {};
  const cpu = data?.cpu || {};

  return (
    <div className="space-y-6">
      
      {/* Banner Identitas Root Ferdinand */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 text-white p-6 rounded-3xl border border-amber-500/30 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-black tracking-wider uppercase mb-2">
              <Zap className="w-3.5 h-3.5" /> Ferdinand Lead IT &amp; Super Root Authority
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
              <span>Server &amp; Database Health Monitor</span>
              <span className="text-xs font-mono font-normal text-emerald-400 bg-emerald-950/80 border border-emerald-500/30 px-2 py-0.5 rounded-lg">LIVE METRICS</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              Panel kontrol eksklusif IT Lead <b>ferdinand</b>. Memantau beban CPU, alokasi memori RAM server hosting Rumahweb, kapasitas terpakai database, dan wewenang pembersihan log audit.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={loadStatus}
              disabled={loading}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
              <span>Segarkan</span>
            </button>
            <button
              onClick={handleClearAllLogs}
              disabled={clearingLogs}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-rose-900/40 border border-rose-500"
            >
              <Trash2 className="w-4 h-4" />
              <span>{clearingLogs ? 'Membersihkan...' : 'Bersihkan Semua Log'}</span>
            </button>
          </div>
        </div>

        {clearSuccess && (
          <div className="mt-4 p-3 bg-emerald-900/60 border border-emerald-500/50 rounded-xl text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{clearSuccess}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 p-3 bg-rose-900/60 border border-rose-500/50 rounded-xl text-rose-200 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Grid Status Metrik Kunci */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* 1. Database PostgreSQL Storage */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Kapasitas Database</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200">
              <Database className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{db.usagePercent || 0}%</span>
            <span className="text-xs text-slate-500 font-semibold">dari {db.allocatedPretty || '2 GB'}</span>
          </div>
          {/* Progress Bar */}
          <div className="w-full bg-slate-100 rounded-full h-2.5 my-3 overflow-hidden">
            <div 
              className={`h-2.5 rounded-full transition-all duration-500 ${
                db.usagePercent > 80 ? 'bg-rose-500' : db.usagePercent > 50 ? 'bg-amber-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, db.usagePercent || 5))}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>Terpakai: <b>{db.usedPretty || '0 MB'}</b></span>
            <span>Koneksi: <b>{db.activeConnections || 1} Aktif</b></span>
          </div>
        </div>

        {/* 2. RAM Server Usage */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">RAM Server Hosting</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center border border-sky-200">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{ram.usagePercent || 0}%</span>
            <span className="text-xs text-slate-500 font-semibold">Total {ram.total || '0 GB'}</span>
          </div>
          {/* Progress Bar */}
          <div className="w-full bg-slate-100 rounded-full h-2.5 my-3 overflow-hidden">
            <div 
              className={`h-2.5 rounded-full transition-all duration-500 ${
                ram.usagePercent > 85 ? 'bg-rose-500' : ram.usagePercent > 65 ? 'bg-amber-500' : 'bg-sky-600'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, ram.usagePercent || 10))}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>Terpakai: <b>{ram.used || '0 GB'}</b></span>
            <span>Bebas: <b>{ram.free || '0 GB'}</b></span>
          </div>
        </div>

        {/* 3. CPU Server Load */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">CPU Server Load</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{cpu.load1m || '0.00'}</span>
            <span className="text-xs text-slate-500 font-semibold">Load Avg (1 Menit)</span>
          </div>
          <div className="my-3 flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
              {cpu.cores || 1} Cores / vCPU
            </span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>5 Menit: <b>{cpu.load5m || '0.00'}</b></span>
            <span>15 Menit: <b>{cpu.load15m || '0.00'}</b></span>
          </div>
        </div>

        {/* 4. Server Uptime & Node Environment */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Uptime Server</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            {formatUptime(data?.processUptimeSeconds || 0)}
          </div>
          <div className="my-2.5 text-xs text-slate-500 truncate">
            Sistem: <b>{data?.platform} ({data?.hostname})</b>
          </div>
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>Node: <b>{data?.nodeVersion}</b></span>
            <span>Heap: <b>{ram.processHeapUsed || '0 MB'}</b></span>
          </div>
        </div>

      </div>

      {/* Rincian Jumlah Data per Tabel Database */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Database className="w-4 h-4 text-amber-600" />
          <span>Statistik Jumlah Baris Tabel Database PostgreSQL</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
            <span className="text-[11px] text-slate-500 block">Total Pengguna</span>
            <strong className="text-lg font-black text-slate-900">{db.tableCounts?.users || 0}</strong>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
            <span className="text-[11px] text-slate-500 block">Tiket Servis</span>
            <strong className="text-lg font-black text-slate-900">{db.tableCounts?.orders || 0}</strong>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
            <span className="text-[11px] text-slate-500 block">Faktur Transaksi</span>
            <strong className="text-lg font-black text-slate-900">{db.tableCounts?.transactions || 0}</strong>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
            <span className="text-[11px] text-slate-500 block">Jurnal Keuangan</span>
            <strong className="text-lg font-black text-slate-900">{db.tableCounts?.finances || 0}</strong>
          </div>
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-center">
            <span className="text-[11px] text-rose-700 block font-semibold">Log Audit Keamanan</span>
            <strong className="text-lg font-black text-rose-900">{db.tableCounts?.activity_logs || 0}</strong>
          </div>
        </div>
      </div>

    </div>
  );
}
