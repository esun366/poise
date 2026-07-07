import { useEffect, useState } from 'react';
import { getExercise, type ExerciseDef } from './exercises';
import {
  applyWorkout,
  loadProfile,
  refreshQuests,
  saveProfile,
  type Profile,
  type WorkoutEvents,
} from './game/profile';
import {
  cardioXp,
  type CardioActivity,
  type SessionSummary,
  type WorkoutEvent,
} from './game/session';
import { fanfare, setSoundEnabled } from './game/sfx';
import { setVoiceEnabled } from './game/speech';
import type { ProgramDef } from './programs';
import { api, getToken, type ApiUser } from './api/client';
import { HomeScreen } from './components/HomeScreen';
import { WorkoutScreen } from './components/WorkoutScreen';
import { ProgramScreen } from './components/ProgramScreen';
import { CardioScreen } from './components/CardioScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { SocialScreen } from './components/SocialScreen';

type Screen =
  | { name: 'home' }
  | { name: 'social' }
  | { name: 'workout'; exercise: ExerciseDef }
  | { name: 'program'; program: ProgramDef }
  | { name: 'cardio'; activity: CardioActivity }
  | {
      name: 'summary';
      segments: SessionSummary[];
      program?: ProgramDef;
      events: WorkoutEvents;
    };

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

  /** Apply any workout to the profile, celebrate, and sync to the server. */
  function recordWorkout(event: WorkoutEvent, programBonusXp = 0): WorkoutEvents {
    const { profile: next, events } = applyWorkout(profile, event, programBonusXp);
    setProfile(next);
    if (events.leveledUpTo !== null || events.completedQuests.length > 0) fanfare();

    if (getToken()) {
      const payload =
        event.kind === 'strength'
          ? {
              exerciseId:
                event.segments.length > 1 ? 'program' : event.segments[0].exerciseId,
              reps: event.segments.reduce((s, seg) => s + seg.reps.length, 0),
              xp: events.xpGained,
              avgForm: event.segments[0].avgForm,
            }
          : {
              exerciseId: `cardio-${event.cardio.activity}`,
              reps: 0,
              xp: events.xpGained,
              avgForm: 0,
            };
      api
        .postSession(payload)
        .then((r) => setUser(r.user))
        .catch(() => {});
    }
    return events;
  }

  function startWorkout(exercise: ExerciseDef) {
    setProfile(refreshQuests);
    setScreen({ name: 'workout', exercise });
  }

  function startProgram(program: ProgramDef) {
    setProfile(refreshQuests);
    setScreen({ name: 'program', program });
  }

  function finishSingle(session: SessionSummary) {
    if (session.reps.length === 0) {
      setScreen({ name: 'home' });
      return;
    }
    const events = recordWorkout({ kind: 'strength', segments: [session], isProgram: false });
    setScreen({ name: 'summary', segments: [session], events });
  }

  function finishProgram(program: ProgramDef, segments: SessionSummary[], completedAll: boolean) {
    const withReps = segments.filter((s) => s.reps.length > 0);
    if (withReps.length === 0) {
      setScreen({ name: 'home' });
      return;
    }
    const events = recordWorkout(
      { kind: 'strength', segments: withReps, isProgram: completedAll },
      completedAll ? program.bonusXp : 0,
    );
    setScreen({ name: 'summary', segments: withReps, program, events });
  }

  function logCardio(activity: CardioActivity, km: number, minutes: number): WorkoutEvents {
    const rounded = Math.round(km * 100) / 100;
    return recordWorkout({
      kind: 'cardio',
      cardio: { activity, km: rounded, minutes, xp: cardioXp(activity, rounded, minutes) },
    });
  }

  function toggleSetting(key: 'voiceCues' | 'sound' | 'units') {
    setProfile((p) => ({
      ...p,
      settings: {
        ...p.settings,
        [key]: key === 'units' ? (p.settings.units === 'mi' ? 'km' : 'mi') : !p.settings[key],
      },
    }));
  }

  return (
    <div className="app">
      {screen.name === 'home' && (
        <HomeScreen
          profile={profile}
          user={user}
          onStart={startWorkout}
          onStartProgram={startProgram}
          onStartCardio={(activity) => setScreen({ name: 'cardio', activity })}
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
          onFinish={finishSingle}
        />
      )}
      {screen.name === 'program' && (
        <ProgramScreen
          key={screen.program.id}
          program={screen.program}
          onFinish={(segments, completedAll) =>
            finishProgram(screen.program, segments, completedAll)
          }
        />
      )}
      {screen.name === 'cardio' && (
        <CardioScreen
          initialActivity={screen.activity}
          units={profile.settings.units}
          onLog={logCardio}
          onBack={() => setScreen({ name: 'home' })}
        />
      )}
      {screen.name === 'summary' && (
        <SummaryScreen
          segments={screen.segments}
          program={screen.program}
          events={screen.events}
          onDone={() => setScreen({ name: 'home' })}
          onGoAgain={() => {
            if (screen.program) startProgram(screen.program);
            else startWorkout(getFirstExercise(screen.segments));
          }}
        />
      )}
    </div>
  );
}

function getFirstExercise(segments: SessionSummary[]): ExerciseDef {
  return getExercise(segments[0].exerciseId);
}
