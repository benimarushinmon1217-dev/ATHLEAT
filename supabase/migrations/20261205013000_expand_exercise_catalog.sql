insert into public.exercise_library (
  slug, name, description, primary_muscle, secondary_muscles,
  equipment, category, default_measurement_type
) values
  ('incline-dumbbell-press', 'Incline dumbbell press', 'Press dumbbells upward while supported by an inclined bench.', 'chest', array['shoulders', 'triceps'], 'dumbbell', 'hypertrophy', 'reps_load'),
  ('machine-chest-press', 'Machine chest press', 'Press the handles forward from chest height while seated.', 'chest', array['shoulders', 'triceps'], 'machine', 'strength', 'reps_load'),
  ('pull-up', 'Pull-up', 'Pull your body upward from an overhead bar using an overhand grip.', 'back', array['biceps', 'forearms'], 'bodyweight', 'bodyweight', 'bodyweight_reps'),
  ('chest-supported-dumbbell-row', 'Chest-supported dumbbell row', 'Row the weights toward your torso with your chest supported.', 'back', array['biceps', 'shoulders'], 'dumbbell', 'hypertrophy', 'reps_load'),
  ('cable-reverse-fly', 'Cable reverse fly', 'Draw the cable handles outward with a slight bend at the elbows.', 'shoulders', array['back'], 'cable', 'hypertrophy', 'reps_load'),
  ('dumbbell-hammer-curl', 'Dumbbell hammer curl', 'Curl the dumbbells with your palms facing inward.', 'biceps', array['forearms'], 'dumbbell', 'hypertrophy', 'reps_load'),
  ('overhead-cable-triceps-extension', 'Overhead cable triceps extension', 'Extend your elbows overhead against the cable.', 'triceps', array[]::text[], 'cable', 'hypertrophy', 'reps_load'),
  ('bulgarian-split-squat', 'Dumbbell Bulgarian split squat', 'Perform a split squat with your rear foot supported and dumbbells at your sides.', 'quadriceps', array['glutes', 'core'], 'dumbbell', 'strength', 'reps_load'),
  ('seated-leg-curl', 'Seated leg curl', 'Bend your knees against the machine pad while seated.', 'hamstrings', array['calves'], 'machine', 'hypertrophy', 'reps_load'),
  ('cable-pull-through', 'Cable pull-through', 'Hinge and extend your hips while holding a low cable through your stance.', 'glutes', array['hamstrings', 'core'], 'cable', 'hypertrophy', 'reps_load'),
  ('seated-calf-raise', 'Seated calf raise', 'Raise your heels against a pad while seated.', 'calves', array[]::text[], 'machine', 'hypertrophy', 'reps_load'),
  ('band-pallof-press', 'Band Pallof press', 'Press a resistance band forward while resisting rotation toward its anchor.', 'core', array['shoulders'], 'resistance_band', 'strength', 'bodyweight_reps'),
  ('dumbbell-thruster', 'Dumbbell thruster', 'Combine a squat and overhead press in a continuous repetition.', 'quadriceps', array['glutes', 'shoulders', 'triceps', 'core'], 'dumbbell', 'strength', 'reps_load'),
  ('conventional-deadlift', 'Conventional deadlift', 'Lift a barbell from the floor by extending your hips and knees.', 'glutes', array['hamstrings', 'quadriceps', 'back', 'forearms', 'core'], 'barbell', 'strength', 'reps_load')
on conflict (slug) do nothing;
