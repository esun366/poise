import { useEffect, useState } from 'react';
import type { ExerciseDef } from './exercises';
import {
  applySession,
  loadProfile,
  refreshQuests,
  saveProfile,
  type Profile,
  type SessionEvents,
} from './game/profile';
import type { SessionSummary } from './game/session';
import { fanfare, setSoundEnabled } from './game/sfx';
import { setVoiceEnabled } from './game/speech';
import { api, getToken, type ApiUser } from './api/client';
import { HomeScreen } from './components/HomeScreen';
import { WorkoutScreen } from './components/WorkoutScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { SocialScreen } from './components/SocialScreen';

type Screen =
  | { name: 'home' }
  | { name: 'social' }
  | { name: 'workout'; exercise: ExerciseDef }
  | { name: 'summary'; exercise: ExerciseDef; session: SessionSummary; events: SessionEvents };

export default function App() {
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [user, setUser] = useState<ApiUser | null>(null);

  useEffect(() => {
    setSoundEnabled(profile.settings.sound);
    setVoiceEnabled(profile.settings.voiceCues);
    saveProfile(profile);
  }, [profile]);

  // Restore the logged-in user on load; stay quiet if the API is unreachable.
  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => {});
  }, []);

  function startWorkout(exercise: ExerciseDef) {
    setProfile(refreshQuests);
    setScreen({ name: 'workout', exercise });
  }

  function finishWorkout(exercise: ExerciseDef, session: SessionSummary) {
    if (session.reps.length === 0) {
      setScreen({ name: 'home' });
      return;
    }
    const { profile: next, events } = applySession(profile, session);
    setProfile(next);
    if (events.leveledUpTo !== null || events.completedQuests.length > 0) fanfare();
    setScreen({ name: 'summary', exercise, session, events });

    // Sync to the leaderboard if logged in; never block the workout flow on it.
    if (getToken()) {
      api
        .postSession({
          exerciseId: session.exerciseId,
          reps: session.reps.length,
          xp: events.xpGained,
          avgForm: session.avgForm,
        })
        .then((r) => setUser(r.user))
        .catch(() => {});
    }
  }

  function toggleSetting(key: 'voiceCues' | 'sound') {
    setProfile((p) => ({ ...p, settings: { ...p.settings, [key]: !p.settings[key] } }));
  }

  return (
    <div className="app">
      {screen.name === 'home' && (
        <HomeScreen
          profile={profile}
          user={user}
          onStart={startWorkout}
          onToggleSetting={toggleSetting}
          onOpenSocial={() => setScreen({ name: 'social' })}
        />
      )}
      {screen.name === 'social' && (
        <SocialScreen
          user={user}
          onUser={setUser}
          localTotals={{ xp: profile.xp, reps: profile.totals.reps }}
          onBack={() => setScreen({ name: 'home' })}
        />
      )}
      {screen.name === 'workout' && (
        <WorkoutScreen
          key={screen.exercise.id}
          exercise={screen.exercise}
          onFinish={(session) => finishWorkout(screen.exercise, session)}
        />
      )}
      {screen.name === 'summary' && (
        <SummaryScreen
          session={screen.session}
          events={screen.events}
          onDone={() => setScreen({ name: 'home' })}
          onGoAgain={() => startWorkout(screen.exercise)}
        />
      )}
    </div>
  );
}
