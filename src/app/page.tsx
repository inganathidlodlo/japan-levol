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
  const [username, setUsername] = useState<string>('');
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState('');

  const [races, setRaces] = useState<JoinedRace[]>([]);
  const [competitionId, setCompetitionId] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadUserAndRaces = useCallback(async (preferredId?: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user?.id || null;
    setUserId(uid);

    if (uid) {
      // Load current username from profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', uid)
        .maybeSingle();

      const currentName = profile?.username?.trim() || '';
      setUsername(currentName);
      setUsernameInput(currentName);
      if (!currentName) setEditingUsername(true);

      // Load joined races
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

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const cleaned = usernameInput.trim();
    if (!cleaned) return;

    setSavingUsername(true);
    setUsernameError('');

    const { error } = await supabase
      .from('profiles')
      .upsert({ id: userId, username: cleaned }, { onConflict: 'id' });

    if (!error) {
      await supabase.auth.updateUser({ data: { username: cleaned } });
      setUsername(cleaned);
      setEditingUsername(false);
    } else {
      setUsernameError(error.message);
    }
    setSavingUsername(false);
  };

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

        <div className="flex flex-wrap items-center gap-2.5">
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

          {/* Username Button */}
          <button
            onClick={() => {
              setUsernameInput(username);
              setUsernameError('');
              setEditingUsername((prev) => !prev);
            }}
            className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium px-3 py-1.5 rounded-lg transition"
            title="Set or update your display username"
          >
            {username ? `@${username}` : '+ Set Username'}
          </button>

          <button
            onClick={async () => {
              await supabase.auth.signOut();
              setUserId(null);
              setUsername('');
              setRaces([]);
              setCompetitionId(null);
              setShowSetup(false);
            }}
            className="text-xs text-zinc-400 hover:text-white ml-1"
          >
            Sign Out
          </button>
        </div>
      </nav>

      {/* Username Editor Banner */}
      {editingUsername && (
        <div className="max-w-6xl mx-auto px-4 md:px-8 pt-4">
          <form
            onSubmit={handleSaveUsername}
            className="bg-zinc-900 border border-emerald-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <p className="text-sm font-semibold text-white">
                {username ? 'Change Your Display Username' : 'Set Your Display Username'}
              </p>
              <p className="text-xs text-zinc-400">
                This name appears on all race leaderboards and earnings feeds.
              </p>
              {usernameError && <p className="text-xs text-rose-400 mt-1">{usernameError}</p>}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                maxLength={24}
                placeholder="e.g. Ace"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="w-44 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={savingUsername}
                className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold px-3.5 py-2 rounded-lg text-xs disabled:opacity-50"
              >
                {savingUsername ? 'Saving...' : 'Save'}
              </button>
              {username && (
                <button
                  type="button"
                  onClick={() => setEditingUsername(false)}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-3 py-2 rounded-lg text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {!competitionId || showSetup ? (
        <div className="p-4">
          <CompetitionSetup
            userId={userId}
            onJoined={(id) => loadUserAndRaces(id)}
            onCancel={races.length > 0 ? () => setShowSetup(false) : undefined}
          />
        </div>
      ) : (
        <Dashboard key={`${competitionId}-${username}`} competitionId={competitionId} userId={userId} />
      )}
    </main>
  );
}