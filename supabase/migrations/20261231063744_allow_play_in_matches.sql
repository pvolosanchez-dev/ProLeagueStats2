-- Allow Play-In matches while preserving the supported knockout rounds.
ALTER TABLE public.matches
  DROP CONSTRAINT IF EXISTS matches_playoff_round_check;

ALTER TABLE public.matches
  ADD CONSTRAINT matches_playoff_round_check
  CHECK (
    playoff_round IS NULL
    OR playoff_round IN ('play-in', 'quarterfinal', 'semifinal', 'final')
  );
