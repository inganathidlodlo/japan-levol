'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import AuthCard from '@/components/AuthCard';
import CompetitionSetup from '@/components/CompetitionSetup';
import Dashboard from '@/components/Dashboard';

interface JoinedRace {
  id: string;
  name: string;
}

export default function Home() {
  const [userId, setUserId] = useState<string | null>(null);
  const [races, setRaces] = useState<JoinedRace[]>([]);
  const [competitionId, setCompetitionId] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadUserAndRaces = useCallback(async (preferredId?: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user?.id || null;
    setUserId(uid);

    if (uid) {
      const { data: memberships } = await supabase
        .from('competition_members')
        .select('competition_id, competitions(id, name)')
        .eq('user_id', uid);

      const joinedList: JoinedRace[] = (memberships || [])
        .map((m: unknown) => {
          const row = m as { competition_id: string; competitions: { id: string; name: string } | null };
          return row.competitions
            ? { id: row.competitions.id, name: row.competitions.name }
            : null;
        })
        .filter((item): item is JoinedRace => item !== null);

      setRaces(joinedList);

      if (preferredId) {
        setCompetitionId(preferredId);
        setShowSetup(false);
      } else if (joinedList.length > 0) {
        setCompetitionId((prev) =>
          prev && joinedList.some((r) => r.id === prev) ? prev : joinedList[0].id
        );
      } else {
        setCompetitionId(null);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadUserAndRaces();
  }, [loadUserAndRaces]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center">
        Loading Trust Fund Babies...
      </div>
    );
  }

  if (!userId) return <AuthCard onAuth={() => loadUserAndRaces()} />;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <nav className="border-b border-zinc-900 px-4 md:px-6 py-3 flex flex-wrap justify-between items-center gap-3">
        <span className="font-bold tracking-wider text-sm text-zinc-300">TRUST FUND BABIES</span>

        <div className="flex items-center gap-2.5">
          {races.length > 0 && (
            <>
              <select
                aria-label="Switch Race"
                value={showSetup ? '__new__' : competitionId || ''}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setShowSetup(true);
                  } else {
                    setShowSetup(false);
                    setCompetitionId(e.target.value);
                  }
                }}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500"
              >
                {races.map((race) => (
                  <option key={race.id} value={race.id}>
                    {race.name}
                  </option>
                ))}
                <option value="__new__">+ Join or Create Another Race</option>
              </select>

              {!showSetup && (
                <button
                  onClick={() => setShowSetup(true)}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 text-xs font-medium px-3 py-1.5 rounded-lg transition"
                >
                  + Join / Create
                </button>
              )}
            </>
          )}

          <button
            onClick={async () => {
              await supabase.auth.signOut();
              setUserId(null);
              setRaces([]);
              setCompetitionId(null);
              setShowSetup(false);
            }}
            className="text-xs text-zinc-400 hover:text-white ml-2"
          >
            Sign Out
          </button>
        </div>
      </nav>

      {!competitionId || showSetup ? (
        <div className="p-4">
          <CompetitionSetup
            userId={userId}
            onJoined={(id) => loadUserAndRaces(id)}
            onCancel={races.length > 0 ? () => setShowSetup(false) : undefined}
          />
        </div>
      ) : (
        <Dashboard competitionId={competitionId} userId={userId} />
      )}
    </main>
  );
}