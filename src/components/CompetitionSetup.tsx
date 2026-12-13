'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ArrowLeft } from 'lucide-react';

export default function CompetitionSetup({
  userId,
  onJoined,
  onCancel,
}: {
  userId: string;
  onJoined: (competitionId: string) => void;
  onCancel?: () => void;
}) {
  const [compName, setCompName] = useState('');
  const [currency, setCurrency] = useState('ZAR');
  const [createTarget, setCreateTarget] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [joinTarget, setJoinTarget] = useState('');
  const [error, setError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const { data: comp, error: compErr } = await supabase
      .from('competitions')
      .insert({ name: compName, currency, created_by: userId })
      .select()
      .single();

    if (compErr || !comp) return setError(compErr?.message || 'Failed to create');

    const { error: memErr } = await supabase.from('competition_members').insert({
      competition_id: comp.id,
      user_id: userId,
      target_amount: parseFloat(createTarget),
    });

    if (memErr) return setError(memErr.message);
    onJoined(comp.id);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const { data: comp, error: findErr } = await supabase
      .from('competitions')
      .select('id')
      .eq('invite_code', inviteCode.trim().toUpperCase())
      .single();

    if (findErr || !comp) return setError('Invalid invite code.');

    // Check if already a member of this race
    const { data: existing } = await supabase
      .from('competition_members')
      .select('competition_id')
      .eq('competition_id', comp.id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      onJoined(comp.id);
      return;
    }

    const { error: joinErr } = await supabase.from('competition_members').insert({
      competition_id: comp.id,
      user_id: userId,
      target_amount: parseFloat(joinTarget),
    });

    if (joinErr) return setError(joinErr.message);
    onJoined(comp.id);
  };

  return (
    <div className="max-w-4xl mx-auto mt-8 space-y-4">
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Active Race
        </button>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Create Competition */}
        <form onSubmit={handleCreate} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Start a New Competition</h2>
          <p className="text-xs text-zinc-400">Generate an invite code for your squad and set your personal target.</p>
          <input
            type="text"
            required
            placeholder="Competition Name (e.g. Q1 Hustle)"
            value={compName}
            onChange={(e) => setCompName(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm"
          />
          <div className="grid grid-cols-3 gap-3">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm"
            >
              <option value="ZAR">ZAR (R)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
            <input
              type="number"
              required
              min="1"
              step="any"
              placeholder="Your Target Amount"
              value={createTarget}
              onChange={(e) => setCreateTarget(e.target.value)}
              className="col-span-2 bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm"
            />
          </div>
          <button className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 rounded-lg text-sm">
            Create & Get Invite Code
          </button>
        </form>

        {/* Join via Invite Code */}
        <form onSubmit={handleJoin} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Join with Invite Code</h2>
          <p className="text-xs text-zinc-400">Enter a friend&apos;s 6-character code and set your own financial goal.</p>
          <input
            type="text"
            required
            maxLength={6}
            placeholder="Invite Code (e.g. A8F29C)"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            className="w-full uppercase bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm tracking-widest"
          />
          <input
            type="number"
            required
            min="1"
            step="any"
            placeholder="Your Individual Target"
            value={joinTarget}
            onChange={(e) => setJoinTarget(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm"
          />
          <button className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-semibold py-2.5 rounded-lg text-sm">
            Join Competition
          </button>
        </form>

        {error && <p className="md:col-span-2 text-center text-rose-400 text-sm">{error}</p>}
      </div>
    </div>
  );
}