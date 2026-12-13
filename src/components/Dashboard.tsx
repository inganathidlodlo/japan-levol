'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Trophy,
  PlusCircle,
  Copy,
  ExternalLink,
  Flame,
  Eye,
  EyeOff,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

interface LeaderboardRow {
  user_id: string;
  username: string;
  target_amount: number;
  total_earned: number;
  progress_pct: number;
  surplus_amount: number;
}

interface EarningFeedItem {
  id: string;
  user_id: string;
  amount: number;
  source_note: string | null;
  proof_url: string | null;
  earned_date: string;
  profiles: { username: string };
}

export default function Dashboard({
  competitionId,
  userId,
}: {
  competitionId: string;
  userId: string;
}) {
  const [comp, setComp] = useState<{ name: string; invite_code: string; currency: string } | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [feed, setFeed] = useState<EarningFeedItem[]>([]);
  const [sortBy, setSortBy] = useState<'total_earned' | 'progress_pct'>('total_earned');

  // Self-privacy toggle (hides your own amounts from yourself while keeping ranks & % visible)
  const [hideMyAmounts, setHideMyAmounts] = useState(false);

  // Edit target state
  const [editingTarget, setEditingTarget] = useState(false);
  const [newTarget, setNewTarget] = useState('');
  const [savingTarget, setSavingTarget] = useState(false);

  // Form state
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const savedPref = localStorage.getItem(`trust_fund_babies_hide_own_${userId}`);
    if (savedPref === 'true') setHideMyAmounts(true);
  }, [userId]);

  const toggleHideMyAmounts = () => {
    setHideMyAmounts((prev) => {
      const next = !prev;
      localStorage.setItem(`trust_fund_babies_hide_own_${userId}`, String(next));
      return next;
    });
  };

  const loadData = useCallback(async () => {
    const { data: compData } = await supabase
      .from('competitions')
      .select('name, invite_code, currency')
      .eq('id', competitionId)
      .single();
    if (compData) setComp(compData);

    const { data: lbData } = await supabase
      .from('leaderboard_view')
      .select('*')
      .eq('competition_id', competitionId)
      .order(sortBy, { ascending: false });
    if (lbData) setRows(lbData);

    const { data: feedData } = await supabase
      .from('earnings')
      .select('id, user_id, amount, source_note, proof_url, earned_date, profiles(username)')
      .eq('competition_id', competitionId)
      .order('created_at', { ascending: false })
      .limit(10);
    if (feedData) setFeed(feedData as unknown as EarningFeedItem[]);
  }, [competitionId, sortBy]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myRow = rows.find((r) => r.user_id === userId);

  const startEditingTarget = () => {
    setNewTarget(myRow ? String(myRow.target_amount) : '');
    setEditingTarget(true);
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(newTarget);
    if (isNaN(parsed) || parsed <= 0) return;

    setSavingTarget(true);
    const { error } = await supabase
      .from('competition_members')
      .update({ target_amount: parsed })
      .eq('competition_id', competitionId)
      .eq('user_id', userId);

    setSavingTarget(false);
    if (!error) {
      setEditingTarget(false);
      loadData();
    }
  };

  const handleAddEarning = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    let proof_url: string | null = null;

    if (proofFile) {
      const ext = proofFile.name.split('.').pop();
      const filePath = `${competitionId}/${userId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('proofs').upload(filePath, proofFile);
      if (!upErr) {
        const { data } = supabase.storage.from('proofs').getPublicUrl(filePath);
        proof_url = data.publicUrl;
      }
    }

    await supabase.from('earnings').insert({
      competition_id: competitionId,
      user_id: userId,
      amount: parseFloat(amount),
      source_note: note || null,
      proof_url,
    });

    setAmount('');
    setNote('');
    setProofFile(null);
    setSubmitting(false);
    loadData();
  };

  const curr = comp?.currency || 'ZAR';
  const totalSquadEarned = rows.reduce((acc, r) => acc + Number(r.total_earned), 0);
  const totalSquadTarget = rows.reduce((acc, r) => acc + Number(r.target_amount), 0);

  // Mask your own bar values on the chart when hideMyAmounts is active so you can't deduce your total
  const chartData = rows.map((r) =>
    hideMyAmounts && r.user_id === userId
      ? { ...r, total_earned: 0, target_amount: 0 }
      : r
  );

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Trust Fund Babies</span>
          <h1 className="text-3xl font-bold text-white mt-0.5">{comp?.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Self-Privacy Toggle */}
          <button
            type="button"
            onClick={toggleHideMyAmounts}
            className={`px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition ${
              hideMyAmounts
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white'
            }`}
            title="Hide your own monetary figures from yourself while keeping leader ranks and percentages visible"
          >
            {hideMyAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {hideMyAmounts ? 'My Amounts Hidden' : 'Hide My Amounts'}
          </button>

          {/* Edit Target Trigger */}
          {myRow && !editingTarget && (
            <button
              type="button"
              onClick={startEditingTarget}
              className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-2 transition"
            >
              <Pencil className="w-3.5 h-3.5 text-emerald-400" />
              Edit My Target
            </button>
          )}

          {/* Invite Code */}
          <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl flex items-center gap-3">
            <span className="text-xs text-zinc-400">Invite Code:</span>
            <code className="text-emerald-400 font-mono font-bold tracking-widest">{comp?.invite_code}</code>
            <button
              onClick={() => navigator.clipboard.writeText(comp?.invite_code || '')}
              className="text-zinc-400 hover:text-white"
              title="Copy Invite Code"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Target Editor Banner */}
      {editingTarget && (
        <form
          onSubmit={handleSaveTarget}
          className="bg-zinc-900 border border-emerald-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold text-white">Update Your Personal Target ({curr})</p>
            <p className="text-xs text-zinc-400">Your leaderboard percentage will recalculate automatically.</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              required
              min="1"
              step="any"
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              className="w-40 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={savingTarget}
              className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Check className="w-4 h-4" /> {savingTarget ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => setEditingTarget(false)}
              className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-3 py-2 rounded-lg text-xs inline-flex items-center gap-1"
            >
              <X className="w-4 h-4" /> Cancel
            </button>
          </div>
        </form>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Squad Total Earned</p>
          <p className="text-2xl font-bold text-white mt-1">
            {hideMyAmounts ? `${curr} ••••••` : `${curr} ${totalSquadEarned.toLocaleString()}`}
          </p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Combined Squad Target</p>
          <p className="text-2xl font-bold text-zinc-300 mt-1">
            {hideMyAmounts ? `${curr} ••••••` : `${curr} ${totalSquadTarget.toLocaleString()}`}
          </p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Squad Completion</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {totalSquadTarget > 0 ? ((totalSquadEarned / totalSquadTarget) * 100).toFixed(1) : 0}%
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Leaderboard & Progress Bars (2 cols) */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-semibold text-white">Live Leaderboard</h2>
            </div>
            <div className="flex bg-zinc-950 rounded-lg p-1 border border-zinc-800 text-xs">
              <button
                onClick={() => setSortBy('total_earned')}
                className={`px-2.5 py-1 rounded ${sortBy === 'total_earned' ? 'bg-zinc-800 text-white' : 'text-zinc-400'}`}
              >
                By Amount
              </button>
              <button
                onClick={() => setSortBy('progress_pct')}
                className={`px-2.5 py-1 rounded ${sortBy === 'progress_pct' ? 'bg-zinc-800 text-white' : 'text-zinc-400'}`}
              >
                By Target %
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {rows.map((member, index) => {
              const isMe = member.user_id === userId;
              const maskThisRow = hideMyAmounts && isMe;
              const surpassed = Number(member.progress_pct) >= 100;
              const barWidth = Math.min(Number(member.progress_pct), 100);

              return (
                <div
                  key={member.user_id}
                  className={`bg-zinc-950/70 border rounded-xl p-4 ${
                    isMe ? 'border-emerald-500/30' : 'border-zinc-800/80'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-zinc-800 text-xs font-bold flex items-center justify-center text-zinc-300">
                        {index + 1}
                      </span>
                      <span className="font-semibold text-white">
                        {member.username} {isMe && <span className="text-xs text-emerald-400 font-normal">(You)</span>}
                      </span>
                      {surpassed && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          <Flame className="w-3 h-3" />{' '}
                          {maskThisRow
                            ? 'Over Target'
                            : `+${curr} ${Number(member.surplus_amount).toLocaleString()} Over Target`}
                        </span>
                      )}
                    </div>
                    <div className="text-right flex items-center gap-2">
                      <div>
                        <span className="font-bold text-white">
                          {maskThisRow ? `${curr} ••••••` : `${curr} ${Number(member.total_earned).toLocaleString()}`}
                        </span>
                        <span className="text-xs text-zinc-400">
                          {' '}
                          / {maskThisRow ? `${curr} ••••••` : `${curr} ${Number(member.target_amount).toLocaleString()}`}{' '}
                          ({member.progress_pct}%)
                        </span>
                      </div>
                      {isMe && !editingTarget && (
                        <button
                          type="button"
                          onClick={startEditingTarget}
                          className="text-zinc-500 hover:text-emerald-400 transition"
                          title="Edit Target"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${barWidth}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${
                        surpassed
                          ? 'bg-gradient-to-r from-emerald-500 to-amber-400'
                          : 'bg-emerald-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Comparison Bar Chart */}
          <div className="pt-4 border-t border-zinc-800">
            <h3 className="text-xs uppercase tracking-wider text-zinc-400 mb-4">
              Earned vs. Individual Target {hideMyAmounts && '(Your figures hidden)'}
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="username" stroke="#a1a1aa" fontSize={12} />
                  <YAxis stroke="#a1a1aa" fontSize={12} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '0.75rem' }}
                  />
                  <Legend />
                  <Bar dataKey="total_earned" name="Earned" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="target_amount" name="Target" fill="#3f3f46" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Submit Earnings + Activity Feed (1 col) */}
        <div className="space-y-6">
          <form onSubmit={handleAddEarning} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-semibold text-white">Log Earnings</h2>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Amount ({curr})</label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Source / Note (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Client deposit, payout, side hustle"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Proof Screenshot / Receipt (Optional)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-zinc-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-800 file:text-zinc-200 hover:file:bg-zinc-700"
              />
            </div>

            <button
              disabled={submitting}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 rounded-lg text-sm transition disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Add to Leaderboard'}
            </button>
          </form>

          {/* Recent Submissions Feed */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">Recent Submissions</h3>
            {feed.length === 0 && <p className="text-xs text-zinc-500">No earnings logged yet.</p>}
            <div className="space-y-3">
              {feed.map((item) => {
                const maskFeedAmount = hideMyAmounts && item.user_id === userId;
                return (
                  <div key={item.id} className="flex items-center justify-between text-xs border-b border-zinc-800/70 pb-2.5">
                    <div>
                      <p className="text-zinc-200 font-medium">
                        {item.profiles?.username}{' '}
                        <span className="text-emerald-400">
                          {maskFeedAmount ? `+${curr} ••••••` : `+${curr} ${Number(item.amount).toLocaleString()}`}
                        </span>
                      </p>
                      {item.source_note && <p className="text-zinc-500 mt-0.5">{item.source_note}</p>}
                    </div>
                    {item.proof_url && (
                      <a
                        href={item.proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-zinc-400 hover:text-emerald-400"
                      >
                        Proof <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}