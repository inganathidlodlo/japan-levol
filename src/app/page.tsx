'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import AuthCard from '@/components/AuthCard';
import CompetitionSetup from '@/components/CompetitionSetup';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  const [userId, setUserId] = useState<string | null>(null);
  const [competitionId, setCompetitionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const checkSession = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user?.id || null;
    setUserId(uid);

    if (uid) {
      const { data: membership } = await supabase
        .from('competition_members')
        .select('competition_id')
        .eq('user_id', uid)
        .limit(1)
        .single();
      if (membership) setCompetitionId(membership.competition_id);
    }
    setLoading(false);
  };

  useEffect(() => {
    checkSession();
  }, []);

  if (loading) {
    return <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center">Loading Japan Levol...</div>;
  }

  if (!userId) return <AuthCard onAuth={checkSession} />;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <nav className="border-b border-zinc-900 px-6 py-3 flex justify-between items-center">
        <span className="font-bold tracking-wider text-sm text-zinc-300">JAPAN LEVOL</span>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            setUserId(null);
            setCompetitionId(null);
          }}
          className="text-xs text-zinc-400 hover:text-white"
        >
          Sign Out
        </button>
      </nav>

      {!competitionId ? (
        <div className="p-4">
          <CompetitionSetup userId={userId} onJoined={(id) => setCompetitionId(id)} />
        </div>
      ) : (
        <Dashboard competitionId={competitionId} userId={userId} />
      )}
    </main>
  );
}